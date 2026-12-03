import "server-only";

import { getStore, type Material, type User } from "@/lib/db";
import { isAdmin } from "@/lib/auth/permissions";
import { can } from "@/lib/auth/function-access";
import {
  MATERIAL_SEED,
  materialKey,
  materialSeedId,
  seedKeyFor,
  type MaterialOption,
} from "@/lib/materials";
import { audit } from "./audit";

/*
 * Catálogo de materiais (dono, 21/11/2026; docs/PURCHASE_DEMAND.md, "Inner
 * do cliente, material do catálogo e Sem peso"). O fornecedor escolhe daqui
 * o material da ficha técnica na cotação; o servidor só aceita ids ativos.
 *
 * Desde 03/12/2026 (dono; mesma seção, "Materiais = Composição do Sankhya")
 * a fonte é uma só: a lista de composições do Sankhya (AD_COMPOSICOES,
 * CODIGO e DESCRICAO), a mesma do Cadastrar produto. A tabela `materials`
 * é a cópia dela (`sankhyaCode`, `name`), atualizada pela leitura das listas
 * do Sankhya (`registrationLookups`): no botão "Atualizar do Sankhya" e no
 * job diário. O portal não inclui nem renomeia material.
 *
 * - Vazio e antes da primeira leitura do Sankhya (modo memória, testes),
 *   vale a lista inicial (src/lib/materials.ts), carregada uma vez.
 * - Na leitura, cada material da lista inicial vira a composição de mesmo
 *   nome (o id fica: as fichas que o citam continuam valendo); os que não
 *   batem com nenhuma e as composições que saíram do Sankhya ficam inativos.
 *   Nada é apagado: o inativo some da escolha, mas as fichas que já o citam
 *   continuam lendo o nome.
 */

export class MaterialError extends Error {}

const toOption = (m: Material): MaterialOption => {
  const name = (m.name ?? "").trim() || m.namePt;
  return {
    id: m.id,
    code: m.sankhyaCode ?? null,
    name,
    otherNames: [
      ...new Set([m.namePt, m.nameEn, m.nameZh].filter((n) => n && n !== name)),
    ],
    active: m.active,
  };
};

/** A lista inicial no banco, quando o catálogo está vazio (uma vez). */
async function seedWhenEmpty(rows: Material[]): Promise<Material[]> {
  if (rows.length) return rows;
  const store = getStore();
  const created: Material[] = [];
  for (const seed of MATERIAL_SEED) {
    try {
      created.push(
        await store.create("materials", {
          // Id fixo da lista inicial (o mesmo em todo banco).
          id: materialSeedId(seed.pt),
          namePt: seed.pt,
          nameEn: seed.en,
          nameZh: seed.zh,
          nameKey: materialKey(seed.pt),
          active: true,
          createdByUserId: null,
          updatedByUserId: null,
        }),
      );
    } catch {
      // Outra carga ao mesmo tempo (o índice único pelo nome segura a cópia).
    }
  }
  return created.length ? created : store.list("materials");
}

async function allRows(): Promise<Material[]> {
  return seedWhenEmpty(await getStore().list("materials"));
}

/**
 * O catálogo, pelo código do Sankhya e depois pelo nome (com
 * `includeInactive`, todos). Antes do esquema publicado (sem a tabela), vazio.
 */
export async function listMaterials(
  options: { includeInactive?: boolean } = {},
): Promise<MaterialOption[]> {
  let rows: Material[];
  try {
    rows = await allRows();
  } catch {
    return [];
  }
  return rows
    .filter((m) => options.includeInactive || m.active)
    .map(toOption)
    .sort(
      (a, b) =>
        Number(!a.code) - Number(!b.code) ||
        (Number(a.code) || 0) - (Number(b.code) || 0) ||
        a.name.localeCompare(b.name, "pt"),
    );
}

/** Id → material (todos, para ler fichas que citam um desativado). */
export async function materialCatalog(): Promise<Map<string, MaterialOption>> {
  const all = await listMaterials({ includeInactive: true });
  return new Map(all.map((m) => [m.id, m]));
}

/**
 * Confere a escolha do fornecedor: só ids ativos do catálogo, sem repetir,
 * na ordem da escolha. Qualquer outro valor é recusado (não vira texto).
 */
export function checkMaterialIds(
  ids: readonly string[],
  catalog: ReadonlyMap<string, MaterialOption>,
): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const m = catalog.get(id);
    if (!m || !m.active) throw new MaterialError("material_not_in_catalog");
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** Quem atualiza o catálogo pelo Sankhya na tela: administrador ou Cadastro. */
export const canRefreshMaterials = (user: User) =>
  isAdmin(user) || can(user, "materials.manage");

/** Id da linha de uma composição que não era da lista inicial. */
export const compositionMaterialId = (code: string) =>
  `snk-comp-${code.replace(/[^A-Za-z0-9_.-]/g, "")}`.slice(0, 64);

export interface MaterialSyncResult {
  /** Composições lidas do Sankhya. */
  total: number;
  created: number;
  /** Materiais da lista inicial ligados à composição de mesmo nome. */
  linked: number;
  updated: number;
  deactivated: number;
  /** Sem a lista do Sankhya (sem credencial ou erro): nada mudou. */
  skipped: string | null;
}

const numeric = (code: string) => Number(code) || 0;

/**
 * Copia a lista de composições do Sankhya para o catálogo. Com `refresh`,
 * lê as listas do Sankhya de novo (senão, a cópia de até 12 h). Sem a lista
 * (sem credencial, erro ou vazia), não mexe em nada.
 */
export async function syncMaterialsFromSankhya(
  user: User | null,
  options: { refresh?: boolean } = {},
): Promise<MaterialSyncResult> {
  if (user && !canRefreshMaterials(user))
    throw new MaterialError("material_refresh_forbidden");
  const { registrationLookups } = await import("./sankhya-lookups");
  const list = (await registrationLookups({ refresh: options.refresh })).lists
    .composition;
  const result: MaterialSyncResult = {
    total: list?.options.length ?? 0,
    created: 0,
    linked: 0,
    updated: 0,
    deactivated: 0,
    skipped: null,
  };
  if (!list?.options.length) {
    result.skipped = list?.error ?? "composition_not_loaded";
    return result;
  }
  const store = getStore();
  const rows = await allRows();
  const at = new Date().toISOString();
  const byCode = new Map(
    rows.filter((r) => r.sankhyaCode).map((r) => [r.sankhyaCode!, r]),
  );
  // Material da lista inicial ainda sem composição, pela chave do nome pt.
  const seeds = new Map(
    rows
      .filter((r) => !r.sankhyaCode)
      .map((r) => [materialKey(r.namePt), r] as const),
  );
  const seen = new Set<string>();
  const sorted = [...list.options].sort(
    (a, b) => numeric(a.code) - numeric(b.code) || a.code.localeCompare(b.code),
  );
  for (const o of sorted) {
    const code = o.code.trim().slice(0, 20);
    const name = o.name.trim().slice(0, 200) || code;
    if (!code || seen.has(code)) continue;
    seen.add(code);
    const existing = byCode.get(code);
    if (existing) {
      const own = existing.id.startsWith("snk-comp-");
      if (existing.name !== name || !existing.active) {
        await store.update("materials", existing.id, {
          name,
          active: true,
          syncedAt: at,
          ...(own
            ? {
                namePt: name.slice(0, 80),
                nameEn: name.slice(0, 80),
                nameZh: name.slice(0, 80),
              }
            : {}),
        });
        result.updated++;
      }
      continue;
    }
    // A composição que é exatamente um material da lista inicial fica com
    // a linha dele (o de menor código, quando o Sankhya repete o nome).
    const seedKey = seedKeyFor(name);
    const seed = seedKey ? seeds.get(seedKey) : undefined;
    if (seed) {
      seeds.delete(seedKey!);
      await store.update("materials", seed.id, {
        sankhyaCode: code,
        name,
        active: true,
        syncedAt: at,
      });
      result.linked++;
      continue;
    }
    try {
      await store.create("materials", {
        id: compositionMaterialId(code),
        namePt: name.slice(0, 80),
        nameEn: name.slice(0, 80),
        nameZh: name.slice(0, 80),
        // Único por código (a DESCRICAO se repete no Sankhya).
        nameKey: `snk-${code}`,
        active: true,
        createdByUserId: null,
        updatedByUserId: null,
        sankhyaCode: code,
        name,
        syncedAt: at,
      });
      result.created++;
    } catch {
      // Outra leitura ao mesmo tempo criou a linha.
    }
  }
  // Fora da lista do Sankhya: a composição que saiu e o material da lista
  // inicial que não é nenhuma composição.
  for (const r of rows) {
    if (!r.active) continue;
    if (
      r.sankhyaCode
        ? seen.has(r.sankhyaCode)
        : !seeds.has(materialKey(r.namePt))
    )
      continue;
    await store.update("materials", r.id, { active: false, syncedAt: at });
    result.deactivated++;
  }
  if (result.created || result.linked || result.updated || result.deactivated)
    await audit(
      user,
      "material.sankhya_sync",
      "material",
      "sankhya",
      `Materiais atualizados pela Composição do Sankhya: ${result.total} lidas, ${result.created} novas, ${result.linked} ligadas à lista inicial, ${result.updated} alteradas, ${result.deactivated} inativas`,
      null,
      result,
    );
  return result;
}
