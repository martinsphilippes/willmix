import "server-only";

import {
  getStore,
  type Family,
  type Party,
  type ProductFamilyRow,
  type ProductLine,
  type User,
} from "@/lib/db";
import { listByIds, listColumns } from "@/lib/db/lookup";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { BOOK_SUPPLIER_TYPES } from "@/lib/booking-lots";
import {
  byNameAndCode,
  familiesOfTree,
  familyCodeOf,
  groupCode,
  servesFamilies,
  type GroupNode,
} from "@/lib/party-families";
import { audit } from "./audit";
import { familyKey } from "./product-origin";
import {
  resetSankhyaProductFamilies,
  sankhyaProductGroups,
} from "./sankhya-product-families";

/*
 * Categorias do grupo do Sankhya e as Famílias do parceiro
 * (docs/PARTNER_FAMILIES.md).
 *
 * - A Categoria do grupo (`product_families`) é o 1º nível da árvore de
 *   grupos (TGFGRU), gravada com o código. Vem do Sankhya: sozinha quando o
 *   cadastro está vazio e pelo "Atualizar do Sankhya" do administrador. A
 *   que sumiu de lá fica inativa; nada é apagado.
 * - A categoria de cada linha (`product_lines.familyCode`) é calculada da
 *   mesma árvore (sobe até o topo).
 * - A Família (dono, 23/12/2026; src/lib/services/families.ts) agrega as
 *   categorias. O parceiro (Fornecedor, Trading, Supplier, Factory) marca as
 *   Famílias que atende (`party_families`) e entra na cotação de compra
 *   delas (src/lib/services/purchase-quote.ts).
 */

export class PartyFamilyError extends Error {
  constructor(
    readonly code:
      | "forbidden"
      | "not_found"
      | "family_party_type"
      | "family_unknown"
      | "family_supplier_unknown"
      | "families_sankhya_unavailable",
  ) {
    super(code);
  }
}

/** Categorias do grupo, por nome e código (com `includeInactive`, todas). */
export async function listGroupCategories(
  options: { includeInactive?: boolean } = {},
): Promise<ProductFamilyRow[]> {
  const rows = await getStore()
    .list("product_families")
    .catch(() => [] as ProductFamilyRow[]);
  return rows
    .filter((f) => options.includeInactive || f.active)
    .sort(byNameAndCode);
}

/** Resultado de uma atualização do cadastro pelo Sankhya. */
export interface FamilySyncResult {
  families: number;
  created: number;
  updated: number;
  inactivated: number;
  lines: number;
}

/**
 * Atualiza o cadastro de famílias e a família de cada linha pela árvore de
 * grupos do Sankhya. Sem o Sankhya (não configurado ou fora do ar): nulo, e
 * nada muda. (A conversão dos vínculos antigos "Linhas atendidas",
 * `supplier_lines`, saiu em 03/12/2026: a tabela está vazia em produção.)
 */
export async function syncProductFamilies(
  user: User | null,
  options: { fresh?: boolean } = {},
): Promise<FamilySyncResult | null> {
  if (options.fresh) resetSankhyaProductFamilies();
  const groups = await sankhyaProductGroups();
  if (!groups.size) return null;
  return applyFamilyTree(user, groups);
}

/** A árvore já lida: grava as famílias e a família das linhas. */
export async function applyFamilyTree(
  user: User | null,
  groups: ReadonlyMap<string, GroupNode>,
): Promise<FamilySyncResult> {
  const store = getStore();
  const now = new Date().toISOString();
  const tree = familiesOfTree(groups);
  const current = await store
    .list("product_families")
    .catch(() => [] as ProductFamilyRow[]);
  const byCode = new Map(current.map((f) => [f.code, f]));
  let created = 0;
  let updated = 0;
  let inactivated = 0;
  for (const f of tree) {
    const nameKey = familyKey(f.name);
    const have = byCode.get(f.code);
    if (!have) {
      await store.create("product_families", {
        code: f.code,
        name: f.name,
        nameKey,
        active: true,
        syncedAt: now,
      });
      created++;
    } else if (
      have.name !== f.name ||
      !have.active ||
      have.nameKey !== nameKey
    ) {
      await store.update("product_families", have.id, {
        name: f.name,
        nameKey,
        active: true,
        syncedAt: now,
      });
      updated++;
    } else await store.update("product_families", have.id, { syncedAt: now });
  }
  // Família que não está mais na árvore: inativa (os vínculos ficam).
  const inTree = new Set(tree.map((f) => f.code));
  for (const f of current)
    if (f.active && !inTree.has(f.code)) {
      await store.update("product_families", f.id, { active: false });
      inactivated++;
    }
  // Família de cada linha, pela mesma árvore. Em lotes por família (~1 mil
  // linhas na carga do Sankhya: uma ida ao banco por lote, não por linha).
  const lines = await store.list("product_lines");
  const changes = new Map<string, string[]>();
  for (const line of lines) {
    const family = familyCodeOf(line.sankhyaCode, groups);
    if (!family || family === (line.familyCode ?? null)) continue;
    changes.set(family, [...(changes.get(family) ?? []), line.id]);
  }
  let changedLines = 0;
  for (const [family, ids] of changes)
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      if (store.updateWhere)
        await store.updateWhere(
          "product_lines",
          { id: chunk },
          { familyCode: family },
        );
      else
        for (const id of chunk)
          await store.update("product_lines", id, { familyCode: family });
      changedLines += chunk.length;
    }
  await audit(
    user,
    "product_families.sync",
    "product_family",
    "sankhya",
    `Categorias do grupo do Sankhya: ${tree.length} (${created} novas, ${updated} alteradas, ${inactivated} inativadas); ${changedLines} linha(s) com a categoria`,
  );
  return {
    families: tree.length,
    created,
    updated,
    inactivated,
    lines: changedLines,
  };
}

let lastAttempt = 0;
let pendingFill: Promise<void> | null = null;
const RETRY_MS = 10 * 60 * 1000;

/**
 * Cadastro vazio: carrega do Sankhya uma vez (autocorreção, como os resumos
 * dos pedidos). Sem o Sankhya, tenta de novo depois de 10 minutos.
 */
export async function ensureFamilyRegistry(): Promise<void> {
  const any = await getStore()
    .list("product_families", { limit: 1 })
    .catch(() => null);
  // Tabela ainda não publicada (esquema): nada a fazer.
  if (!any || any.length) return;
  if (Date.now() - lastAttempt < RETRY_MS) return;
  lastAttempt = Date.now();
  pendingFill ??= syncProductFamilies(null)
    .then(() => undefined)
    .catch((error) => {
      console.error("[families] carga do cadastro de famílias", error);
    })
    .finally(() => {
      pendingFill = null;
    });
  await pendingFill;
}

/**
 * Famílias das linhas (para a cotação de compra), pela Categoria do grupo de
 * cada uma. Linha ainda sem a categoria gravada: calculada pela árvore do
 * Sankhya e gravada (autocorreção).
 */
export async function familyCodesForLines(
  lineIds: readonly string[],
): Promise<string[]> {
  const ids = [...new Set(lineIds.filter(Boolean))];
  if (!ids.length) return [];
  const store = getStore();
  const lines = (await store.list("product_lines", {
    filter: { id: ids },
  })) as ProductLine[];
  const codes = new Set<string>();
  const missing = lines.filter(
    (l) => !l.familyCode && groupCode(l.sankhyaCode),
  );
  for (const l of lines) if (l.familyCode) codes.add(l.familyCode);
  if (missing.length) {
    const groups = await sankhyaProductGroups().catch(
      () => new Map<string, GroupNode>(),
    );
    for (const l of missing) {
      const family = familyCodeOf(l.sankhyaCode, groups);
      if (!family) continue;
      codes.add(family);
      await store
        .update("product_lines", l.id, { familyCode: family })
        .catch(() => undefined);
    }
  }
  const { familyIndex } = await import("./families");
  const index = await familyIndex();
  // Categoria com "-" no mapeamento: sem Família.
  return [
    ...new Set(
      [...codes].map((c) => index.familyOf(c)).filter((c) => c !== null),
    ),
  ].sort();
}

/** As famílias que o parceiro atende (códigos). */
export async function partyFamilyCodes(partyId: string): Promise<string[]> {
  const rows = await getStore()
    .list("party_families", { filter: { partyId } })
    .catch(() => []);
  return [...new Set(rows.map((r) => r.familyCode))].sort();
}

/**
 * Grava as famílias que o parceiro atende (troca a lista inteira). Mesma
 * regra das "Linhas atendidas": a equipe Wellmix com a tela Cadastros.
 */
export async function setPartyFamilies(
  user: User,
  partyId: string,
  familyCodes: readonly string[],
): Promise<{ added: number; removed: number }> {
  if (!isWellmix(user)) throw new PartyFamilyError("forbidden");
  assertScreen(user, "parties");
  const store = getStore();
  const party = await store.get("parties", partyId);
  if (!party) throw new PartyFamilyError("not_found");
  if (!servesFamilies(party.type))
    throw new PartyFamilyError("family_party_type");
  const wanted = new Set(familyCodes.map((c) => c.trim()).filter(Boolean));
  const { listFamilies } = await import("./families");
  const known = new Set((await listFamilies()).map((f) => f.code));
  for (const code of wanted)
    if (!known.has(code)) throw new PartyFamilyError("family_unknown");
  const current = await store.list("party_families", { filter: { partyId } });
  const before = [...new Set(current.map((r) => r.familyCode))].sort();
  let removed = 0;
  for (const row of current)
    if (!wanted.has(row.familyCode)) {
      await store.remove("party_families", row.id);
      removed++;
    }
  const have = new Set(current.map((r) => r.familyCode));
  let added = 0;
  for (const code of wanted)
    if (!have.has(code)) {
      await store.create("party_families", {
        partyId,
        familyCode: code,
        createdByUserId: user.id,
      });
      have.add(code);
      added++;
    }
  if (added || removed)
    await audit(
      user,
      "party.families",
      "party",
      partyId,
      `Grupos de produto (famílias) de ${party.name}: ${[...wanted].sort().join(", ") || "nenhum"}`,
      { families: before },
      { families: [...wanted].sort() },
    );
  return { added, removed };
}

/* ------------------------------------------------------------------------ */
/* Os Suppliers da Família (dono, 23/12/2026): o mesmo vínculo, editado pela  */
/* Família em /app/registry/family                                            */
/* ------------------------------------------------------------------------ */

export type FamilySupplier = Pick<Party, "id" | "name" | "active"> & {
  /** Código do parceiro no Sankhya. */
  code: string | null;
  city: string | null;
  country: string | null;
};

const isFamilySupplier = (party: Pick<Party, "type"> | null | undefined) =>
  !!party && (BOOK_SUPPLIER_TYPES as readonly string[]).includes(party.type);

/**
 * Os Suppliers para escolher (os ativos, mais os inativos ainda vinculados),
 * por nome, e os de cada Família. O vínculo da Factory e do Fornecedor antigo
 * fica na ficha deles e não aparece aqui.
 */
export async function familySuppliers(): Promise<{
  options: FamilySupplier[];
  ofFamily(code: string): FamilySupplier[];
}> {
  const store = getStore();
  const [parties, links] = await Promise.all([
    listColumns(
      store,
      "parties",
      ["name", "active", "sankhyaCode", "city", "country"],
      {
        filter: { type: [...BOOK_SUPPLIER_TYPES] },
      },
    ),
    store.list("party_families"),
  ]);
  const linked = new Set(links.map((l) => l.partyId));
  const options = parties
    .filter((p) => p.active || linked.has(p.id))
    .map((p) => ({
      id: p.id,
      name: p.name,
      active: p.active,
      city: p.city ?? null,
      country: p.country ?? null,
      code: p.sankhyaCode || null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt"));
  return {
    options,
    ofFamily: (code) => {
      const ids = new Set(
        links.filter((l) => l.familyCode === code).map((l) => l.partyId),
      );
      return options.filter((p) => ids.has(p.id));
    },
  };
}

export interface FamilySuppliersPlan {
  before: string[];
  after: string[];
  add: string[];
  /** Ids das linhas de `party_families` que saem. */
  remove: string[];
  names: string[];
}

/**
 * Confere a lista de Suppliers da Família, sem gravar. Só mexe em vínculo de
 * Supplier: o da Factory e o do Fornecedor antigo continuam.
 */
export async function planFamilySuppliers(
  user: User,
  family: Pick<Family, "code">,
  partyIds: readonly string[],
): Promise<FamilySuppliersPlan> {
  if (!isWellmix(user)) throw new PartyFamilyError("forbidden");
  assertScreen(user, "lines");
  const store = getStore();
  const wanted = [...new Set(partyIds.map((id) => id.trim()).filter(Boolean))];
  const links = await store.list("party_families", {
    filter: { familyCode: family.code },
  });
  const parties = new Map(
    (
      await listByIds(store, "parties", [
        ...new Set([...wanted, ...links.map((l) => l.partyId)]),
      ])
    ).map((p) => [p.id, p]),
  );
  const mine = links.filter((l) => isFamilySupplier(parties.get(l.partyId)));
  const have = new Set(mine.map((l) => l.partyId));
  // O inativo só continua onde já estava.
  for (const id of wanted) {
    const party = parties.get(id);
    if (!isFamilySupplier(party) || (!party!.active && !have.has(id)))
      throw new PartyFamilyError("family_supplier_unknown");
  }
  return {
    before: [...have].sort(),
    after: [...wanted].sort(),
    add: wanted.filter((id) => !have.has(id)),
    remove: mine.filter((l) => !wanted.includes(l.partyId)).map((l) => l.id),
    names: wanted.map((id) => parties.get(id)!.name).sort(),
  };
}

/** Grava a lista conferida, com a Auditoria. Devolve se algo mudou. */
export async function applyFamilySuppliers(
  user: User,
  family: Pick<Family, "code" | "name">,
  plan: FamilySuppliersPlan,
): Promise<boolean> {
  if (!plan.add.length && !plan.remove.length) return false;
  const store = getStore();
  for (const partyId of plan.add)
    await store.create("party_families", {
      partyId,
      familyCode: family.code,
      createdByUserId: user.id,
    });
  for (const id of plan.remove) await store.remove("party_families", id);
  await audit(
    user,
    "family.suppliers",
    "family",
    family.code,
    `Suppliers de ${family.name}: ${plan.names.join(", ") || "nenhum"}`,
    { suppliers: plan.before },
    { suppliers: plan.after },
  );
  return true;
}

/** Atualizar do Sankhya (botão do administrador). */
export async function refreshFamiliesFromSankhya(
  user: User,
): Promise<FamilySyncResult> {
  if (!isAdmin(user)) throw new PartyFamilyError("forbidden");
  const result = await syncProductFamilies(user, { fresh: true });
  if (!result) throw new PartyFamilyError("families_sankhya_unavailable");
  return result;
}
