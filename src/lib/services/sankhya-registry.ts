import "server-only";

import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import type { User } from "@/lib/db";
import {
  COLOR_NAME_MAX,
  GROUP_NAME_MAX,
  LAYOUT_LINK_MAX,
  LAYOUT_NAME_MAX,
  LINE_NAME_MAX,
  groupParents,
  groupTuple,
  pathOf,
  registryName,
  sameRegistryName,
  type CreateGroupInput,
  type CreateLayoutInput,
  type GroupLevelInput,
  type GroupParentTuple,
  type GroupTuple,
  type RegistryErrorCode,
} from "@/lib/sankhya-registry";
import { audit } from "./audit";
import {
  appendLookupOption,
  registrationLookups,
  type LookupOption,
} from "./sankhya-lookups";
import {
  sankhyaProductGroups,
  type SankhyaGroup,
} from "./sankhya-product-families";

/*
 * Grupo, Cód. da Linha e Layout da embalagem cadastrados no Sankhya pelo
 * portal (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da
 * Linha e Layout: buscar e cadastrar"), pelas APIs que a consultoria do
 * Sankhya passou em 01/12/2026:
 * - Cód. da Linha: DatasetSP.save na AD_LINHA (o Sankhya numera);
 * - Grupo: o próximo código livre pela VW_AD_PROXIMO_GRUPO_WELL (pelo nível
 *   de cima) e DatasetSP.save na GrupoProduto; ANALITICO = S só no último
 *   nível; Categoria nova não entra pela API;
 * - Layout: DatasetSP.save na AD_LAYOUTS (o Sankhya numera).
 * Só com a credencial e a execução no Sankhya ligada: o código nasce lá.
 */

export class RegistryError extends Error {
  constructor(
    public readonly code: RegistryErrorCode,
    public readonly detail: string | null = null,
  ) {
    super(`registry_${code}`);
  }
}

/**
 * Layouts de embalagem: só o Marketing da Wellmix cadastra, na tela Manuais e
 * layouts (dono, 30/12/2026). O Cadastrar produto só escolhe um que existe.
 */
export const canCreateLayout = (user: User) =>
  isWellmix(user) && canOpen(user, "visualIdentity");

/** Grupo, linha e cor: o administrador e quem tem a tela Cadastrar produto. */
export const canCreateRegistry = (user: User) =>
  isWellmix(user) && (isAdmin(user) || canOpen(user, "productRegistration"));

async function settings() {
  return import("@/lib/integrations/sankhya-settings");
}

async function client() {
  return import("@/lib/integrations/sankhya-client");
}

/** O Sankhya aceita inclusões agora (credencial e execução ligada)? */
export async function registryWritable(): Promise<boolean> {
  const { getSankhyaConfigStatus, getSankhyaErpSettings } = await settings();
  const [erp, credentials] = await Promise.all([
    getSankhyaErpSettings(),
    getSankhyaConfigStatus(),
  ]);
  return !!credentials.config && !!erp.ordersEnabled;
}

/**
 * Linha de produto também pela capa do book (dono, 17/12/2026): quem
 * trabalha o book escolhe ou cria a linha ali.
 */
export const canCreateLine = (user: User) =>
  canCreateRegistry(user) || (isWellmix(user) && canOpen(user, "booking"));

async function assertCreate(user: User, can = canCreateRegistry) {
  if (!can(user)) throw new RegistryError("forbidden");
  if (!(await registryWritable())) throw new RegistryError("sankhya_off");
}

const text = (v: unknown) => (v == null ? "" : String(v).trim());
const sqlText = (v: string) => `'${v.replace(/'/g, "''")}'`;

/** Erro do Sankhya com o texto dele, para quem cadastra entender. */
async function erp<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof RegistryError) throw error;
    const e = error as { detail?: string; message?: string };
    throw new RegistryError(
      "failed",
      (e.detail ?? e.message ?? String(error)).slice(0, 300),
    );
  }
}

const numericCode = (v: unknown) => {
  const n = Number(text(v));
  return Number.isSafeInteger(n) && n > 0 ? String(n) : null;
};

/* ------------------------------------------------------------------------ */
/* Grupo                                                                     */
/* ------------------------------------------------------------------------ */

interface CreatedGroup {
  code: string;
  name: string;
  parent: string;
  leaf: boolean;
  at: string;
}

const CREATED_KEY = "sankhya.createdGroups";
const CREATED_MAX = 500;

async function readCreated(): Promise<CreatedGroup[]> {
  const { readSetting } = await settings();
  return (
    (await readSetting<CreatedGroup[]>(CREATED_KEY).catch(() => null)) ?? []
  );
}

/**
 * A árvore de grupos do Sankhya com os grupos criados pelo portal por cima:
 * a árvore fica 30 minutos guardada em cada instância, e o grupo novo
 * precisa aparecer na hora em todas. `created` são os grupos (último nível)
 * criados pelo portal: aceitam produto.
 */
export async function groupTree(): Promise<{
  tree: Map<string, SankhyaGroup>;
  created: Set<string>;
}> {
  const [base, extra] = await Promise.all([
    sankhyaProductGroups(),
    readCreated(),
  ]);
  const created = new Set(extra.filter((g) => g.leaf).map((g) => g.code));
  // Sem a árvore do Sankhya, nada: os criados sozinhos não formam a lista.
  if (!base.size || !extra.length) return { tree: base, created };
  const tree = new Map(base);
  for (const g of extra)
    if (!tree.has(g.code)) tree.set(g.code, { name: g.name, parent: g.parent });
  return { tree, created };
}

async function insertGroup(
  user: User,
  name: string,
  parent: string,
  leaf: boolean,
): Promise<string> {
  const { executeQuery, datasetSave } = await client();
  const { rows } = await erp(() =>
    executeQuery(
      `SELECT PROXIMO_CODIGO, ANALITICO FROM VW_AD_PROXIMO_GRUPO_WELL WHERE CODGRUPAI = ${Number(parent)}`,
    ),
  );
  const code = numericCode(rows[0]?.PROXIMO_CODIGO);
  if (!code)
    throw new RegistryError(
      "failed",
      `o Sankhya não devolveu o próximo código abaixo de ${parent}`,
    );
  // A view diz se o nível abaixo desse pai recebe produto (analítico).
  const expected = leaf ? "S" : "N";
  const analytic = text(rows[0]?.ANALITICO).toUpperCase();
  if ((analytic === "S" || analytic === "N") && analytic !== expected)
    throw new RegistryError("level", `${parent}: ANALITICO = ${analytic}`);
  const values = {
    CODGRUPOPROD: code,
    DESCRGRUPOPROD: name,
    CODGRUPAI: parent,
    ANALITICO: expected,
    ATIVO: "S",
  };
  await erp(() => datasetSave({ entity: "GrupoProduto", values }));
  // Guardado logo: se um passo de depois falhar, o nível criado já vale.
  const { writeSetting } = await settings();
  const before = await readCreated();
  await writeSetting(
    CREATED_KEY,
    [
      ...before.filter((g) => g.code !== code),
      { code, name, parent, leaf, at: new Date().toISOString() },
    ].slice(-CREATED_MAX),
  );
  await audit(
    user,
    "sankhya_registry.group",
    "sankhya",
    `GrupoProduto:${code}`,
    `Grupo de produto criado no Sankhya: ${code} ${name} (abaixo de ${parent})`,
    null,
    values,
  );
  return code;
}

const validName = (raw: string, max: number) => {
  const name = registryName(raw);
  if (!name || name.length > max) throw new RegistryError("invalid");
  return name;
};

/**
 * Cria o Grupo (último nível) e, antes dele, a Coleção e o Sub grupo que
 * ainda não existem. A Categoria tem de existir. Nível "novo" com o nome de
 * um que já existe ali usa o que existe; Grupo repetido no mesmo Sub grupo
 * não é criado.
 */
export async function createGroup(
  user: User,
  input: CreateGroupInput,
): Promise<{
  option: LookupOption;
  group: GroupTuple;
  parents: GroupParentTuple[];
}> {
  await assertCreate(user);
  const name = validName(input.name, GROUP_NAME_MAX);
  const { tree } = await groupTree();
  const category = tree.get(input.categoryCode);
  if (!category || category.parent) throw new RegistryError("parent");
  const childrenOf = (parent: string) =>
    [...tree].filter(([, n]) => n.parent === parent);
  const made: GroupParentTuple[] = [];
  const level = async (
    parent: string,
    wanted: GroupLevelInput,
  ): Promise<string> => {
    if ("code" in wanted) {
      if (tree.get(wanted.code)?.parent !== parent)
        throw new RegistryError("parent");
      return wanted.code;
    }
    const levelName = validName(wanted.name, GROUP_NAME_MAX);
    const same = childrenOf(parent).find(([, n]) =>
      sameRegistryName(n.name, levelName),
    );
    if (same) return same[0];
    const code = await insertGroup(user, levelName, parent, false);
    tree.set(code, { name: levelName, parent });
    made.push([code, levelName, parent]);
    return code;
  };
  const collection = await level(input.categoryCode, input.collection);
  const subgroup = await level(collection, input.subgroup);
  if (childrenOf(subgroup).some(([, n]) => sameRegistryName(n.name, name)))
    throw new RegistryError("exists");
  const code = await insertGroup(user, name, subgroup, true);
  tree.set(code, { name, parent: subgroup });
  // A linha do portal do grupo (como na carga do Sankhya): o cadastro do
  // produto acha o grupo por ela, mesmo com a árvore antiga na instância.
  await import("./product-registration")
    .then((m) => m.lineForGroup(code))
    .catch((error) =>
      console.error("[sankhya-registry] linha do grupo novo", error),
    );
  const path = pathOf(code, tree);
  if (!path) throw new RegistryError("failed");
  return {
    option: { code, name },
    group: groupTuple(code, path),
    parents: made,
  };
}

/** Os grupos para a lista de Cadastros e os níveis de cima para o modal. */
export async function groupRegistry(): Promise<{
  groups: GroupTuple[];
  parents: GroupParentTuple[];
  fromSankhya: boolean;
}> {
  const { tree, created } = await groupTree();
  const [{ leafGroups }, usable] = await Promise.all([
    import("@/lib/product-registration"),
    // Os que recebem produto (analíticos); sem a consulta, os sem filhos.
    tree.size
      ? import("./product-registration")
          .then((m) => m.usableGroups())
          .catch(() => null)
      : null,
  ]);
  const last = leafGroups(tree);
  const leaves = usable ? [...new Set([...usable, ...created])] : last;
  const groups = last
    .filter((code) => !usable || usable.has(code) || created.has(code))
    .map((code) => pathOf(code, tree))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .map((path) => groupTuple(path.group.code, path))
    .sort((a, b) => a[2].localeCompare(b[2]));
  return {
    groups,
    parents: groupParents(tree, new Set(leaves)),
    fromSankhya: tree.size > 0,
  };
}

/** Esquece a árvore guardada nesta instância ("Atualizar do Sankhya"). */
export async function refreshGroups(): Promise<void> {
  const { resetSankhyaProductFamilies } =
    await import("./sankhya-product-families");
  resetSankhyaProductFamilies();
}

/* ------------------------------------------------------------------------ */
/* Cód. da Linha e Layout da embalagem                                       */
/* ------------------------------------------------------------------------ */

/** O código que o Sankhya numerou: o da resposta ou, sem ele, o do nome. */
async function numbered(
  saved: { rows: Array<Record<string, unknown>> },
  source: { table: string; code: string; name: string },
  name: string,
): Promise<string> {
  const direct = numericCode(saved.rows[0]?.[source.code]);
  if (direct) return direct;
  const { executeQuery } = await client();
  const { rows } = await erp(() =>
    executeQuery(
      `SELECT MAX(${source.code}) AS CODIGO FROM ${source.table} WHERE ${source.name} = ${sqlText(name)}`,
    ),
  );
  const found = numericCode(rows[0]?.CODIGO);
  if (!found)
    throw new RegistryError(
      "failed",
      "incluído, mas o Sankhya não devolveu o código; atualize a lista",
    );
  return found;
}

export async function createLine(
  user: User,
  rawName: string,
): Promise<LookupOption> {
  await assertCreate(user, canCreateLine);
  const name = validName(rawName, LINE_NAME_MAX);
  const lookups = await registrationLookups();
  if (lookups.lists.line?.options.some((o) => sameRegistryName(o.name, name)))
    throw new RegistryError("exists");
  const { datasetSave } = await client();
  const saved = await erp(() =>
    datasetSave({
      entity: "AD_LINHA",
      values: { LINHA: name },
      returnFields: ["CODLINHA"],
    }),
  );
  const code = await numbered(
    saved,
    { table: "AD_LINHA", code: "CODLINHA", name: "LINHA" },
    name,
  );
  const option = { code, name };
  await appendLookupOption("line", option);
  await audit(
    user,
    "sankhya_registry.line",
    "sankhya",
    `AD_LINHA:${code}`,
    `Cód. da Linha criado no Sankhya: ${code} ${name}`,
    null,
    option,
  );
  return option;
}

async function layoutLink(
  user: User,
  key: string,
  origin: string,
): Promise<string> {
  const files = await import("./layout-files");
  try {
    return await files.layoutFileLink(user, key, origin);
  } catch (error) {
    throw new RegistryError(
      error instanceof files.LayoutFileError && error.message === "upload_off"
        ? "upload_off"
        : "upload",
    );
  }
}

/** Link assinado para subir o PDF do layout (quem cadastra). */
export async function signLayoutFile(
  user: User,
  name: string,
): Promise<{ key: string; url: string }> {
  await assertCreate(user, canCreateLayout);
  const files = await import("./layout-files");
  try {
    return await files.signLayoutUpload(name);
  } catch (error) {
    throw new RegistryError(
      error instanceof files.LayoutFileError && error.message === "upload_off"
        ? "upload_off"
        : "upload",
    );
  }
}

export async function createLayout(
  user: User,
  input: CreateLayoutInput,
): Promise<LookupOption> {
  await assertCreate(user, canCreateLayout);
  const name = validName(input.name, LAYOUT_NAME_MAX);
  if (!/^\d{1,12}$/.test(input.brandCode)) throw new RegistryError("invalid");
  const lookups = await registrationLookups();
  const brands = lookups.lists.brandWellmix?.options ?? [];
  if (brands.length && !brands.some((b) => b.code === input.brandCode))
    throw new RegistryError("invalid");
  if (lookups.lists.layout?.options.some((o) => sameRegistryName(o.name, name)))
    throw new RegistryError("exists");
  // O link é o endereço do portal que abre o PDF com o login (dono,
  // 02/12/2026); o arquivo fica no armazenamento privado.
  const link = input.fileKey
    ? await layoutLink(user, input.fileKey, input.origin ?? "")
    : "";
  if (link.length > LAYOUT_LINK_MAX) throw new RegistryError("upload");
  const values: Record<string, string> = {
    DESCRICAO: name,
    CODMARCAWELL: input.brandCode,
    ...(link ? { LINK: link } : {}),
    ATIVO: "S",
  };
  const { datasetSave } = await client();
  const saved = await erp(() =>
    datasetSave({ entity: "AD_LAYOUTS", values, returnFields: ["CODIGO"] }),
  );
  const code = await numbered(
    saved,
    { table: "AD_LAYOUTS", code: "CODIGO", name: "DESCRICAO" },
    name,
  );
  const option = { code, name };
  await appendLookupOption("layout", option);
  // O layout já existe no Sankhya: o agrupamento que falhar se refaz na tela.
  if (input.manualId)
    await import("./identity-manuals")
      .then((m) => m.moveLayout(user, code, input.manualId!))
      .catch((error) =>
        console.error("[sankhya-registry] manual do layout", error),
      );
  await audit(
    user,
    "sankhya_registry.layout",
    "sankhya",
    `AD_LAYOUTS:${code}`,
    `Layout de embalagem criado no Sankhya: ${code} ${name}`,
    null,
    { code, ...values },
  );
  return option;
}

export interface LayoutRow {
  code: string;
  name: string;
  brandCode: string;
  brandName: string | null;
  link: string | null;
  active: boolean;
}

/** Os layouts do Sankhya, com a marca e a arte (lidos na hora). */
export async function listLayouts(): Promise<{
  rows: LayoutRow[];
  error: string | null;
}> {
  const { getSankhyaConfigStatus } = await settings();
  if (!(await getSankhyaConfigStatus()).config)
    return { rows: [], error: "not_configured" };
  try {
    const [{ executeQuery }, lookups] = await Promise.all([
      client(),
      registrationLookups(),
    ]);
    const { rows } = await executeQuery(
      "SELECT CODIGO, DESCRICAO, CODMARCAWELL, LINK, ATIVO FROM AD_LAYOUTS ORDER BY DESCRICAO",
    );
    const brands = lookups.lists.brandWellmix?.options ?? [];
    return {
      rows: rows
        .map((r) => {
          const brandCode = numericCode(r.CODMARCAWELL) ?? "";
          return {
            code: numericCode(r.CODIGO) ?? text(r.CODIGO),
            name: text(r.DESCRICAO),
            brandCode,
            brandName: brands.find((b) => b.code === brandCode)?.name ?? null,
            link: text(r.LINK) || null,
            active: text(r.ATIVO).toUpperCase() !== "N",
          };
        })
        .filter((r) => r.code),
      error: null,
    };
  } catch (error) {
    const e = error as { detail?: string; message?: string };
    return {
      rows: [],
      error: (e.detail ?? e.message ?? String(error)).slice(0, 300),
    };
  }
}

/* ------------------------------------------------------------------------ */
/* Pantone (texto aberto; dono, 11/12/2026)                                  */
/* ------------------------------------------------------------------------ */

/**
 * O código do Pantone na lista do Sankhya (AD_PANTONES), pelo texto
 * digitado: acha pela chave (sem espaço, maiúsculas e sem o prefixo
 * "PANTONE"), primeiro na cópia do portal e depois no próprio Sankhya (a
 * cópia pode ter até 12 h), e inclui o que não existir. Chamado no envio do
 * produto, com a execução no Sankhya já conferida.
 */
export async function ensurePantone(
  user: User | null,
  name: string,
): Promise<LookupOption & { created?: boolean }> {
  const { pantoneKey } = await import("@/lib/product-registration");
  const key = pantoneKey(name);
  if (!key) throw new RegistryError("invalid");
  const lookups = await registrationLookups();
  const list = lookups.lists.pantone;
  const source = list?.source ?? {
    table: "AD_PANTONES",
    code: "CODIGO",
    name: "DESCRICAO",
  };
  const cached = list?.options.find((o) => pantoneKey(o.name) === key);
  if (cached) return cached;
  const { executeQuery, datasetSave } = await client();
  // O Sankhya pode já ter (incluído por outro produto depois da cópia).
  const like = key.replace(/[^A-Z0-9]/g, "");
  const { rows } = await erp(() =>
    executeQuery(
      `SELECT ${source.code} AS CODIGO, ${source.name} AS NOME FROM ${source.table} WHERE UPPER(REPLACE(${source.name}, ' ', '')) LIKE ${sqlText(`%${like}%`)}`,
    ),
  );
  for (const row of rows) {
    const code = numericCode(row.CODIGO);
    const found = text(row.NOME);
    if (code && found && pantoneKey(found) === key) {
      const option = { code, name: found };
      await appendLookupOption("pantone", option);
      return option;
    }
  }
  const saved = await erp(() =>
    datasetSave({
      entity: source.table,
      values: { [source.name]: name },
      returnFields: [source.code],
    }),
  );
  const code = await numbered(saved, source, name);
  const option = { code, name };
  await appendLookupOption("pantone", option);
  await audit(
    user,
    "sankhya_registry.pantone",
    "sankhya",
    `${source.table}:${code}`,
    `Pantone criado no Sankhya: ${code} ${name}`,
    null,
    option,
  );
  return { ...option, created: true };
}

/* ------------------------------------------------------------------------ */
/* Cor                                                                       */
/* ------------------------------------------------------------------------ */

/**
 * Cor nova na lista de cores do Sankhya (AD_CORES; dono, 15/12/2026): a cor
 * da variação que veio da Seleção e não está na lista ("CEREJA"). Antes de
 * incluir, procura na cópia do portal e no Sankhya ao vivo o mesmo nome; se
 * achar, devolve a que existe (sem repetir).
 */
export async function createColor(
  user: User,
  rawName: string,
): Promise<LookupOption & { created?: boolean }> {
  await assertCreate(user);
  const name = validName(rawName, COLOR_NAME_MAX);
  const lookups = await registrationLookups();
  const list = lookups.lists.color;
  const source = list?.source ?? {
    table: "AD_CORES",
    code: "CODIGO",
    name: "DESCRICAO",
  };
  const cached = list?.options.find((o) => sameRegistryName(o.name, name));
  if (cached) return cached;
  const { executeQuery, datasetSave } = await client();
  // Incluída por outro caminho depois da cópia do portal.
  const { rows } = await erp(() =>
    executeQuery(
      `SELECT ${source.code} AS CODIGO, ${source.name} AS NOME FROM ${source.table} WHERE UPPER(TRIM(${source.name})) = ${sqlText(name)}`,
    ),
  );
  for (const row of rows) {
    const code = numericCode(row.CODIGO);
    const found = text(row.NOME);
    if (code && found) {
      const option = { code, name: found };
      await appendLookupOption("color", option);
      return option;
    }
  }
  const saved = await erp(() =>
    datasetSave({
      entity: source.table,
      values: { [source.name]: name },
      returnFields: [source.code],
    }),
  );
  const code = await numbered(saved, source, name);
  const option = { code, name };
  await appendLookupOption("color", option);
  await audit(
    user,
    "sankhya_registry.color",
    "sankhya",
    `${source.table}:${code}`,
    `Cor criada no Sankhya: ${code} ${name}`,
    null,
    option,
  );
  return { ...option, created: true };
}
