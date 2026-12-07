import { z } from "zod";
import { getStore, PAYMENT_TERM_BASES, type Party, type User } from "@/lib/db";
import type { PaymentTermInstallment } from "@/lib/db/schema";
import { parseNumberInput } from "@/lib/number-input";
import { MAX_TERM_DAYS, MAX_TERM_INSTALLMENTS } from "@/lib/supplier-terms";
import { audit } from "@/lib/services/audit";

/*
 * Gravação do cadastro do parceiro ou do cliente, por partes (dono,
 * 06/12/2026; docs/EQUIPE_ACESSOS.md, "Ficha em abas"). A ficha ganhou abas
 * e um Salvar só (`savePartyRecordAction`), que lê e confere tudo antes de
 * gravar; as ações antigas de cada quadro (`savePartyAction`,
 * `updatePartyExtraAction`, `saveSupplierTermsAction`) usam as mesmas
 * funções, e continuam funcionando.
 */

const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
};

/* ------------------------------------------------------------------------ */
/* Cadastro (tipo, nome, país, e-mail, telefone, CNPJ, RCA, observação)      */
/* ------------------------------------------------------------------------ */

const partyMainSchema = z.object({
  // Tipo de fábrica ("agency") ou criado no painel ("custom:<id>").
  type: z.string().regex(/^(custom:)?[A-Za-z0-9_-]{1,64}$/),
  name: z.string().min(2),
  country: z.string().nullable(),
  email: z.string().email().nullable(),
  phone: z.string().nullable(),
  taxId: z.string().nullable(),
  notes: z.string().nullable(),
  active: z.boolean(),
});

export type PartyMainInput = z.infer<typeof partyMainSchema>;

/** Campos do cadastro e o RCA ("0" = sem RCA; nulo = o campo não veio). */
export function parsePartyMainInput(
  form: FormData,
  editing: boolean,
): { input: PartyMainInput; rcaCode: string | null } {
  const input = partyMainSchema.parse({
    type: text(form, "type"),
    name: text(form, "name"),
    country: text(form, "country") || null,
    email: text(form, "email") || null,
    phone: text(form, "phone") || null,
    taxId: text(form, "taxId") || null,
    notes: text(form, "notes") || null,
    // Cadastro novo nasce ativo: o formulário de criação não tem a caixa
    // de status, e sem isto todo parceiro novo nascia inativo e ficava
    // fora das listas de escolha (ex.: responsável pelo booking). Na
    // edição vale a caixa (o hidden "off" vem antes do checkbox: só a
    // lista diz se "on" foi enviado).
    active: editing ? form.getAll("active").includes("on") : true,
  });
  // RCA responsável (só no cadastro de cliente; docs/CUSTOMER_RCA.md): o
  // código do vendedor do Sankhya, "0" = sem RCA.
  const rcaCode = form.has("rcaCode")
    ? z
        .string()
        .regex(/^\d{1,10}$/)
        .parse(text(form, "rcaCode"))
    : null;
  return { input, rcaCode };
}

export interface PartyMainChange {
  id: string;
  existing: Party;
  parsed: PartyMainInput & { partnerTypeId?: string | null };
  /** Tipo gravado (o do catálogo resolvido). */
  type: Party["type"];
  rcaCode: string | null;
}

/** Lê e confere o cadastro de um parceiro que já existe (nada é gravado). */
export async function preparePartyMain(
  id: string,
  form: FormData,
): Promise<PartyMainChange> {
  const { input, rcaCode } = parsePartyMainInput(form, true);
  const existing = await getStore().get("parties", id);
  if (!existing) throw new Error("not_found");
  // O tipo sai do catálogo (docs/PARTNER_TYPES.md): inativo só continua no
  // cadastro que já o tinha.
  const { resolvePartyType } = await import("@/lib/services/partner-types");
  const resolved = await resolvePartyType(input.type, existing);
  // A coluna do tipo criado só vai ao banco quando há o que gravar (o
  // cadastro continua salvando antes de o esquema ser publicado).
  const parsed = {
    ...input,
    type: resolved.type,
    ...(resolved.partnerTypeId || existing.partnerTypeId
      ? { partnerTypeId: resolved.partnerTypeId }
      : {}),
  };
  return { id, existing, parsed, type: resolved.type, rcaCode };
}

/** Grava o cadastro lido por `preparePartyMain` e o manda ao Sankhya. */
export async function applyPartyMain(
  user: User,
  change: PartyMainChange,
): Promise<Party["type"]> {
  const { id, parsed, rcaCode } = change;
  await getStore().update("parties", id, parsed as Partial<Party>);
  await audit(user, "party.update", "party", id, parsed.name);
  if (rcaCode !== null && change.type === "customer") {
    const { setCustomerRca } = await import("@/lib/services/rca");
    await setCustomerRca(user, id, rcaCode);
  }
  // Fornecedor/cliente alterado vai para o Sankhya (fase 3).
  const { syncSoon } = await import("@/lib/integrations/sankhya-sync");
  await syncSoon(user, "party", id);
  return change.type;
}

/* ------------------------------------------------------------------------ */
/* Sourcing e banco (cidade, endereço, contato, WeChat, loja, banco)         */
/* ------------------------------------------------------------------------ */

const optionalText = (max: number) => z.string().max(max).nullable();

const partyExtraSchema = z.object({
  city: optionalText(80),
  address: optionalText(255),
  contactName: optionalText(120),
  wechat: optionalText(80),
  storeNumber: optionalText(60),
  bankBeneficiary: optionalText(160),
  bankName: optionalText(160),
  bankAccount: optionalText(80),
  bankSwift: optionalText(20),
  bankAddress: optionalText(255),
});

export type PartyExtraInput = z.infer<typeof partyExtraSchema>;

export function parsePartyExtra(form: FormData): PartyExtraInput {
  return partyExtraSchema.parse({
    city: text(form, "city") || null,
    address: text(form, "address") || null,
    contactName: text(form, "contactName") || null,
    wechat: text(form, "wechat") || null,
    storeNumber: text(form, "storeNumber") || null,
    bankBeneficiary: text(form, "bankBeneficiary") || null,
    bankName: text(form, "bankName") || null,
    bankAccount: text(form, "bankAccount") || null,
    bankSwift: text(form, "bankSwift")
      ? text(form, "bankSwift").toUpperCase()
      : null,
    bankAddress: text(form, "bankAddress") || null,
  });
}

/**
 * Grava os campos de sourcing e banco. `sync`: manda ao Sankhya (o Salvar
 * único manda uma vez só, no fim).
 */
export async function applyPartyExtra(
  user: User,
  party: Party,
  parsed: PartyExtraInput,
  form: FormData,
  { sync = true }: { sync?: boolean } = {},
) {
  // Dados bancários só vão para o banco quando mudam: editar o parceiro
  // continua funcionando mesmo antes de as colunas novas serem publicadas.
  const bankKeys = [
    "bankBeneficiary",
    "bankName",
    "bankAccount",
    "bankSwift",
    "bankAddress",
    "storeNumber",
  ] as const;
  const update: Partial<PartyExtraInput> = {
    city: parsed.city,
    address: parsed.address,
    contactName: parsed.contactName,
    wechat: parsed.wechat,
  };
  for (const key of bankKeys)
    // Só o campo que veio no formulário: o que a tela não mostra fica.
    if (form.has(key) && parsed[key] !== (party[key] ?? null))
      update[key] = parsed[key];
  await getStore().update("parties", party.id, update);
  if (sync) {
    const { syncSoon } = await import("@/lib/integrations/sankhya-sync");
    await syncSoon(user, "party", party.id);
  }
  await audit(
    user,
    "party.update",
    "party",
    party.id,
    party.name,
    {
      city: party.city,
      address: party.address,
      contactName: party.contactName,
      wechat: party.wechat,
      storeNumber: party.storeNumber ?? null,
      bankBeneficiary: party.bankBeneficiary,
      bankName: party.bankName,
      bankAccount: party.bankAccount,
      bankSwift: party.bankSwift,
      bankAddress: party.bankAddress,
    },
    parsed,
  );
}

/* ------------------------------------------------------------------------ */
/* Condição de pagamento ao fornecedor                                       */
/* ------------------------------------------------------------------------ */

const termSchema = z.object({
  percent: z.number().gt(0).max(100),
  base: z.enum(PAYMENT_TERM_BASES),
  days: z.number().int().min(0).max(MAX_TERM_DAYS),
});

/** Parcelas do formulário: termPercent/termBase/termDays repetidos, uma por linha. */
export function parseSupplierTermsForm(form: FormData): {
  terms: PaymentTermInstallment[];
  note: string | null;
} {
  const value = (v: FormDataEntryValue) =>
    typeof v === "string" ? v.trim() : "";
  const percents = form.getAll("termPercent").map(value);
  const bases = form.getAll("termBase").map(value);
  const days = form.getAll("termDays").map(value);
  const rows = percents
    .map((percent, i) => ({
      percent,
      base: bases[i] ?? "",
      days: days[i] ?? "",
    }))
    // Linha sem % e sem dias é linha vazia (ex.: a última, ainda não usada).
    .filter((row) => row.percent !== "" || row.days !== "");
  if (rows.length > MAX_TERM_INSTALLMENTS) throw new Error("terms_too_many");
  const terms = rows.map((row) => {
    const parsed = termSchema.safeParse({
      percent: parseNumberInput(row.percent),
      base: row.base,
      days: row.days === "" ? 0 : parseNumberInput(row.days, { int: true }),
    });
    // Código próprio: o aviso aparece no card da condição, com o motivo.
    if (!parsed.success) throw new Error("terms_invalid");
    return parsed.data;
  });
  const note = z
    .string()
    .max(500)
    .nullable()
    .parse(text(form, "paymentTermsNote") || null);
  return { terms, note };
}

/** Prazo em dias de um campo (vazio = o padrão das Configurações). */
export function parseDaysField(form: FormData, key: string): number | null {
  const raw = text(form, key);
  return raw === "" ? null : z.coerce.number().int().min(0).max(365).parse(raw);
}
