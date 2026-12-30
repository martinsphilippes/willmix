import "server-only";

import { z } from "zod";
import {
  SERVICE_PRICE_UNITS,
  getStore,
  type PartnerServicePrice,
  type User,
} from "@/lib/db";
import { isSchemaMissing } from "@/lib/db/errors";
import { isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { partnerStepsOf, stepId } from "@/lib/flow";
import { NEGOTIATION_STEP } from "@/lib/partner-activity";
import { SERVICE_ROLES } from "@/lib/partner-roles";
import { audit } from "./audit";

/*
 * Tabela de preços dos serviços dos parceiros (docs/PARTNER_DASHBOARDS.md):
 * quanto a Wellmix paga por cada serviço, por parceiro, serviço (passo),
 * família, grupo e Supplier do pedido. Só estima o valor dos serviços no
 * dashboard; não gera título nem vai ao Sankhya. Mantida por quem abre o
 * financeiro (administrador).
 */

export const PRICE_CURRENCIES = ["BRL", "USD", "CNY"] as const;

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const optionalId = ID.nullable();
const DAY = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable();

export const servicePriceInput = z
  .object({
    role: z.enum(SERVICE_ROLES),
    partyId: optionalId,
    step: z
      .string()
      .regex(/^[a-z0-9-]+\/[a-z0-9-]+$/)
      .nullable(),
    familyCode: z.string().max(40).nullable(),
    lineId: optionalId,
    supplierId: optionalId,
    unit: z.enum(SERVICE_PRICE_UNITS),
    price: z.number().positive().max(100_000_000),
    currency: z.enum(PRICE_CURRENCIES),
    validFrom: DAY,
    validTo: DAY,
    note: z.string().max(300).nullable(),
  })
  .refine((v) => !v.validFrom || !v.validTo || v.validFrom <= v.validTo, {
    path: ["validTo"],
  });
export type ServicePriceInput = z.infer<typeof servicePriceInput>;

/** Serviços (passos) que o papel faz, na ordem do fluxo. */
export const servicesOf = (role: string): string[] => [
  // A resposta de Pre-order vem antes do pedido, só no Fornecedor.
  ...(role === "supplier" ? [NEGOTIATION_STEP] : []),
  ...partnerStepsOf(role).map(stepId),
];

export async function listServicePrices(): Promise<PartnerServicePrice[]> {
  try {
    return await getStore().list("partner_service_prices", {
      orderBy: "createdAt",
    });
  } catch (e) {
    if (isSchemaMissing(e)) return [];
    throw e;
  }
}

function assertPrices(user: User) {
  if (!isWellmix(user)) throw new Error("forbidden");
  assertScreen(user, "partnerFinance");
}

/** A mesma combinação de dimensões e validade já tem preço? */
const sameRule = (a: PartnerServicePrice, b: ServicePriceInput) =>
  a.active &&
  (
    [
      "role",
      "partyId",
      "step",
      "familyCode",
      "lineId",
      "supplierId",
      "validFrom",
      "validTo",
    ] as const
  ).every((k) => (a[k] ?? null) === (b[k] ?? null));

export async function saveServicePrice(
  user: User,
  id: string | null,
  raw: unknown,
): Promise<PartnerServicePrice> {
  assertPrices(user);
  const input = servicePriceInput.parse(raw);
  const store = getStore();
  const rows = await listServicePrices();
  if (rows.some((r) => r.id !== id && sameRule(r, input)))
    throw new Error("service_price_taken");
  const before = id ? rows.find((r) => r.id === id) : null;
  if (id && !before) throw new Error("not_found");
  const saved = before
    ? await store.update("partner_service_prices", before.id, input)
    : await store.create("partner_service_prices", {
        ...input,
        active: true,
        createdByUserId: user.id,
      });
  await audit(
    user,
    before ? "service_price.update" : "service_price.create",
    "partner_service_price",
    saved.id,
    `Preço de serviço (${input.role}): ${input.currency} ${input.price}`,
    before ?? null,
    saved,
  );
  return saved;
}

/** Tira o preço da tabela (a linha fica guardada, inativa). */
export async function retireServicePrice(user: User, id: string) {
  assertPrices(user);
  const store = getStore();
  const before = await store.get("partner_service_prices", ID.parse(id));
  if (!before) throw new Error("not_found");
  await store.update("partner_service_prices", before.id, { active: false });
  await audit(
    user,
    "service_price.retire",
    "partner_service_price",
    before.id,
    `Preço de serviço retirado (${before.role})`,
    before,
    { active: false },
  );
}
