import "server-only";

import {
  getStore,
  type Family,
  type ProductFamilyRow,
  type User,
} from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import {
  buildFamilyIndex,
  DEFAULT_FAMILIES,
  familyLabel,
  UNUSED_CATEGORY,
  type FamilyIndex,
} from "@/lib/families";
import { plain } from "@/lib/party-families";
import { audit } from "./audit";
import { listGroupCategories } from "./product-families";

/*
 * Famílias do portal (dono, 23/12/2026; docs/PARTNER_FAMILIES.md): o
 * cadastro e o mapeamento das Categorias do grupo do Sankhya, os dois
 * ajustados em /app/registry/family. Os cadastros são pequenos (algumas
 * dezenas de linhas) e são lidos inteiros.
 */

export class FamilyError extends Error {
  constructor(
    readonly code:
      | "forbidden"
      | "family_not_found"
      | "family_name_required"
      | "family_name_taken"
      | "category_not_found",
  ) {
    super(code);
  }
}

let pendingFill: Promise<Family[]> | null = null;

/** Cadastro vazio: nasce com as quatro Famílias de partida. */
async function fillFamilies(): Promise<Family[]> {
  const store = getStore();
  for (const f of DEFAULT_FAMILIES)
    // Outra instância pode ter criado a mesma (código único).
    await store.create("families", { ...f }).catch(() => undefined);
  return store.list("families");
}

/** As Famílias, por nome. */
export async function listFamilies(): Promise<Family[]> {
  let rows = await getStore().list("families");
  if (!rows.length) {
    pendingFill ??= fillFamilies().finally(() => {
      pendingFill = null;
    });
    rows = await pendingFill;
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name, "pt"));
}

/** As Famílias e o mapeamento das Categorias do grupo. */
export async function familyIndex(): Promise<FamilyIndex<ProductFamilyRow>> {
  const [families, categories] = await Promise.all([
    listFamilies(),
    listGroupCategories({ includeInactive: true }),
  ]);
  return buildFamilyIndex(families, categories);
}

/**
 * As linhas dos grupos cuja Categoria está com "-" no mapeamento: os produtos
 * delas saem das buscas para escolher.
 */
export async function unusedLineIds(): Promise<Set<string>> {
  const codes = (await listGroupCategories({ includeInactive: true }))
    .filter((c) => c.familyCode === UNUSED_CATEGORY)
    .map((c) => c.code);
  if (!codes.length) return new Set();
  const lines = await listColumns(getStore(), "product_lines", ["familyCode"], {
    filter: { familyCode: codes },
  });
  return new Set(lines.map((l) => l.id));
}

/** O nome de uma Família gravada, no idioma pedido; nulo sem Família. */
export async function familyNameOf(
  code: string | null | undefined,
  locale: string,
): Promise<string | null> {
  if (!code) return null;
  const family = (await listFamilies()).find((f) => f.code === code);
  return family ? familyLabel(family, locale) : code;
}

function assertRegistry(user: User) {
  if (!isWellmix(user)) throw new FamilyError("forbidden");
  assertScreen(user, "lines");
}

export interface FamilyNamesInput {
  name: string;
  nameEn: string | null;
  nameZh: string | null;
}

async function checkedNames(
  input: FamilyNamesInput,
  families: readonly Family[],
  ownId: string | null,
): Promise<FamilyNamesInput> {
  const name = input.name.trim();
  if (!name) throw new FamilyError("family_name_required");
  // Duas Famílias com o mesmo nome não se distinguem nas listas.
  if (families.some((f) => f.id !== ownId && plain(f.name) === plain(name)))
    throw new FamilyError("family_name_taken");
  return {
    name,
    nameEn: input.nameEn?.trim() || null,
    nameZh: input.nameZh?.trim() || null,
  };
}

/** Família nova, ainda sem categoria. */
export async function createFamily(
  user: User,
  input: FamilyNamesInput,
): Promise<Family> {
  assertRegistry(user);
  const families = await listFamilies();
  const names = await checkedNames(input, families, null);
  const taken = new Set(families.map((f) => f.code));
  let n = families.length + 1;
  while (taken.has(`f${n}`)) n++;
  const family = await getStore().create("families", {
    code: `f${n}`,
    ...names,
  });
  await audit(
    user,
    "family.create",
    "family",
    family.code,
    `Família criada: ${family.name}`,
    null,
    { ...names },
  );
  return family;
}

/** Troca os nomes da Família (o código fica). */
export async function renameFamily(
  user: User,
  family: Family,
  input: FamilyNamesInput,
): Promise<void> {
  assertRegistry(user);
  const names = await checkedNames(input, await listFamilies(), family.id);
  const before = {
    name: family.name,
    nameEn: family.nameEn ?? null,
    nameZh: family.nameZh ?? null,
  };
  if (JSON.stringify(before) === JSON.stringify(names)) return;
  await getStore().update("families", family.id, { ...names });
  await audit(
    user,
    "family.rename",
    "family",
    family.code,
    `${family.name} → ${names.name}`,
    before,
    { ...names },
  );
}

/**
 * Grava a Família de cada Categoria do grupo ("-" = não usamos). Vale na hora para o que ainda
 * vai ser agrupado; tudo é conferido antes de gravar a primeira. Devolve
 * quantas mudaram.
 */
export async function setCategoryFamilies(
  user: User,
  choices: ReadonlyMap<string, string>,
): Promise<number> {
  assertRegistry(user);
  const index = await familyIndex();
  const byCode = new Map(index.categories.map((c) => [c.code, c]));
  const changes: Array<{ row: ProductFamilyRow; from: string; to: string }> =
    [];
  for (const [code, to] of choices) {
    const row = byCode.get(code);
    if (!row) throw new FamilyError("category_not_found");
    if (to !== UNUSED_CATEGORY && !index.byCode.has(to))
      throw new FamilyError("family_not_found");
    const from = index.familyOf(code) ?? UNUSED_CATEGORY;
    // A escolha igual à de partida também é gravada: foi conferida.
    if (row.familyCode !== to) changes.push({ row, from, to });
  }
  const store = getStore();
  for (const { row, to } of changes)
    await store.update("product_families", row.id, { familyCode: to });
  const moved = changes.filter((c) => c.from !== c.to);
  if (moved.length)
    await audit(
      user,
      "family.mapping",
      "family",
      "mapping",
      moved
        .map(
          (c) =>
            `${c.row.name} (${c.row.code}): ${index.nameOf(c.from)} → ${index.nameOf(c.to)}`,
        )
        .join("; "),
      Object.fromEntries(moved.map((c) => [c.row.code, c.from])),
      Object.fromEntries(moved.map((c) => [c.row.code, c.to])),
    );
  return moved.length;
}
