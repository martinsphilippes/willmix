import "server-only";

import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { getStore, type PackagingLayout, type User } from "@/lib/db";
import { listByIds } from "@/lib/db/lookup";
import { assertNotInView } from "@/lib/db/test-scope";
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
  replaceLookupOption,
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
 * Grupo e linha, só com a credencial e a execução no Sankhya ligada: o código
 * nasce lá. O layout é gravado antes no portal e fica lá mesmo que o Sankhya
 * recuse (dono, 02/01/2027).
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
 * Layouts de embalagem: só o Marketing da Wellmix cadastra, na tela Layouts
 * de embalagem (dono, 30/12/2026). O Cadastrar produto só escolhe um que existe.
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
  // Na visão por perfil nada se grava: avisa antes de falar com o Sankhya.
  await assertNotInView();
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
  if (!canCreateLayout(user)) throw new RegistryError("forbidden");
  await assertNotInView();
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

export type CreatedLayout = LookupOption & {
  /** Gravado só no portal: o motivo de ainda não estar no Sankhya. */
  pending?: { reason: string | null };
};

/** Intervalo entre duas tentativas do mesmo layout (uma pode estar no ar). */
const LAYOUT_RETRY_MS = 2 * 60 * 1000;

/** Layouts criados no portal que o Sankhya ainda não tem. */
async function pendingLayouts(): Promise<PackagingLayout[]> {
  const rows = await getStore().list("packaging_layouts");
  return rows.filter((r) => !r.sankhyaCode);
}

/**
 * Cria o layout (dono, 02/01/2027): grava no portal e só depois envia ao
 * Sankhya. Recusado, desligado ou fora do ar, o layout fica no portal com o
 * aviso de não sincronizado, e o envio se repete (`pushPendingLayouts`).
 */
export async function createLayout(
  user: User,
  input: CreateLayoutInput,
): Promise<CreatedLayout> {
  if (!canCreateLayout(user)) throw new RegistryError("forbidden");
  await assertNotInView();
  const name = validName(input.name, LAYOUT_NAME_MAX);
  const [lookups, waiting] = await Promise.all([
    registrationLookups(),
    pendingLayouts(),
  ]);
  if (
    [...(lookups.lists.layout?.options ?? []), ...waiting].some((o) =>
      sameRegistryName(o.name, name),
    )
  )
    throw new RegistryError("exists");
  // O link é o endereço do portal que abre o PDF com o login (dono,
  // 02/12/2026); o arquivo fica no armazenamento privado.
  const link = input.fileKey
    ? await layoutLink(user, input.fileKey, input.origin ?? "")
    : "";
  if (link.length > LAYOUT_LINK_MAX) throw new RegistryError("upload");
  const row = await getStore().create("packaging_layouts", {
    name,
    link: link || null,
    sankhyaCode: null,
    triedAt: new Date().toISOString(),
    syncError: null,
    createdByUserId: user.id,
  });
  await audit(
    user,
    "packaging_layout.create",
    "packaging_layout",
    row.id,
    `Layout de embalagem criado no portal: ${name}`,
    null,
    { name, link: row.link },
  );
  const sent = await sendLayout(user, row, false);
  return sent.code
    ? { code: sent.code, name }
    : { code: "", name, pending: { reason: sent.error } };
}

/**
 * Envia ao Sankhya um layout do portal.
 * Falhou: o motivo fica na linha. Em nova tentativa (`again`), procura antes
 * o mesmo nome lá: a anterior pode ter incluído e perdido a resposta.
 */
async function sendLayout(
  user: User | null,
  row: PackagingLayout,
  again: boolean,
): Promise<{ code: string | null; error: string | null }> {
  const store = getStore();
  let code: string | null = null;
  let values: Record<string, string> = {};
  try {
    if (!(await registryWritable())) throw new RegistryError("sankhya_off");
    const { datasetSave, executeQuery } = await client();
    if (again) {
      const { rows } = await erp(() =>
        executeQuery(
          `SELECT MAX(CODIGO) AS CODIGO FROM AD_LAYOUTS WHERE DESCRICAO = ${sqlText(row.name)} AND ATIVO = 'S'`,
        ),
      );
      code = numericCode(rows[0]?.CODIGO);
    }
    if (!code) {
      values = {
        DESCRICAO: row.name,
        ...(row.link ? { LINK: row.link } : {}),
        ATIVO: "S",
      };
      const saved = await erp(() =>
        datasetSave({ entity: "AD_LAYOUTS", values, returnFields: ["CODIGO"] }),
      );
      code = await numbered(
        saved,
        { table: "AD_LAYOUTS", code: "CODIGO", name: "DESCRICAO" },
        row.name,
      );
    }
  } catch (error) {
    const known = error instanceof RegistryError;
    if (!known) console.error("[sankhya-registry] enviar layout", error);
    // "sankhya_off" a tela traduz; o resto é o texto do próprio Sankhya.
    const reason =
      known && error.code === "sankhya_off"
        ? "sankhya_off"
        : known
          ? error.detail
          : null;
    await store.update("packaging_layouts", row.id, { syncError: reason });
    return { code: null, error: reason };
  }
  await store.update("packaging_layouts", row.id, {
    sankhyaCode: code,
    syncError: null,
  });
  // Já está no Sankhya: o que falhar daqui em diante não o desfaz.
  try {
    await appendLookupOption("layout", { code, name: row.name });
  } catch (error) {
    console.error("[sankhya-registry] código do layout", row.id, error);
  }
  await audit(
    user,
    "sankhya_registry.layout",
    "sankhya",
    `AD_LAYOUTS:${code}`,
    `Layout de embalagem no Sankhya: ${code} ${row.name}`,
    null,
    { code, ...values },
  );
  return { code, error: null };
}

/** Reserva a tentativa e envia; nulo quando outra acabou de começar. */
async function retryLayout(user: User | null, row: PackagingLayout) {
  if (row.triedAt && Date.now() - Date.parse(row.triedAt) < LAYOUT_RETRY_MS)
    return null;
  await getStore().update("packaging_layouts", row.id, {
    triedAt: new Date().toISOString(),
  });
  return sendLayout(user, row, true);
}

/** "Enviar ao Sankhya" na linha do layout. */
export async function retryLayoutSync(
  user: User,
  id: string,
): Promise<"synced" | "pending" | "wait"> {
  if (!canCreateLayout(user)) throw new RegistryError("forbidden");
  await assertNotInView();
  const row = await getStore().get("packaging_layouts", id);
  if (!row) throw new Error("layout_not_found");
  if (row.sankhyaCode) return "synced";
  const sent = await retryLayout(user, row);
  return !sent ? "wait" : sent.code ? "synced" : "pending";
}

/** De hora em hora: os layouts que o Sankhya ainda não tem. */
export async function pushPendingLayouts(): Promise<{
  sent: number;
  failed: number;
}> {
  const out = { sent: 0, failed: 0 };
  if (!(await registryWritable())) return out;
  for (const row of (await pendingLayouts()).slice(0, 20)) {
    const sent = await retryLayout(null, row);
    if (sent) out[sent.code ? "sent" : "failed"]++;
  }
  return out;
}

export interface LayoutRow {
  /** Código do Sankhya; no que ainda não está lá, o id da linha do portal. */
  code: string;
  name: string;
  link: string | null;
  active: boolean;
  /** Só no portal: o motivo de não estar no Sankhya ("" = não informado). */
  unsynced?: string;
}

/** Os layouts do portal que o Sankhya ainda não tem. */
export async function listUnsyncedLayouts(): Promise<LayoutRow[]> {
  return (await pendingLayouts()).map((r) => ({
    code: r.id,
    name: r.name,
    link: r.link ?? null,
    active: true,
    unsynced: r.syncError ?? "",
  }));
}

const layoutRow = (r: Record<string, unknown>): LayoutRow => ({
  code: numericCode(r.CODIGO) ?? text(r.CODIGO),
  name: text(r.DESCRICAO),
  link: text(r.LINK) || null,
  active: text(r.ATIVO).toUpperCase() !== "N",
});

/** Os layouts do Sankhya, com o link do arquivo (lidos na hora). */
export async function listLayouts(): Promise<{
  rows: LayoutRow[];
  error: string | null;
}> {
  const { getSankhyaConfigStatus } = await settings();
  if (!(await getSankhyaConfigStatus()).config)
    return { rows: [], error: "not_configured" };
  try {
    const { executeQuery } = await client();
    const { rows } = await executeQuery(
      "SELECT CODIGO, DESCRICAO, LINK, ATIVO FROM AD_LAYOUTS ORDER BY DESCRICAO",
    );
    return {
      rows: rows.map(layoutRow).filter((r) => r.code),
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

/**
 * Sankhya fora do ar: os layouts da última leitura guardada, com o arquivo
 * dos que o portal criou.
 */
export async function knownLayouts(
  options: readonly { code: string; name: string }[],
): Promise<LayoutRow[]> {
  const links = new Map(
    (await getStore().list("packaging_layouts")).map((r) => [
      r.sankhyaCode,
      r.link,
    ]),
  );
  return options.map((o) => ({
    ...o,
    link: links.get(o.code) ?? null,
    active: true,
  }));
}

/** O layout da linha da tela: no portal, no Sankhya ou nos dois. */
async function findLayout(
  key: string,
): Promise<{ row: PackagingLayout | null; current: LayoutRow }> {
  const store = getStore();
  const own = await store.get("packaging_layouts", key).catch(() => null);
  const row =
    own ??
    (
      await store.list("packaging_layouts", {
        filter: { sankhyaCode: key },
        limit: 1,
      })
    )[0] ??
    null;
  if (row && !row.sankhyaCode)
    return {
      row,
      current: {
        code: row.id,
        name: row.name,
        link: row.link ?? null,
        active: true,
        unsynced: row.syncError ?? "",
      },
    };
  const code = numericCode(row?.sankhyaCode ?? key);
  if (!code) throw new Error("layout_not_found");
  if (!(await registryWritable())) throw new RegistryError("sankhya_off");
  const { executeQuery } = await client();
  const { rows } = await erp(() =>
    executeQuery(
      `SELECT CODIGO, DESCRICAO, LINK, ATIVO FROM AD_LAYOUTS WHERE CODIGO = ${Number(code)}`,
    ),
  );
  const current = rows.map(layoutRow).find((r) => r.code === code);
  if (!current) throw new Error("layout_not_found");
  return { row, current };
}

/** O nome já é de outro layout em uso (ativo no Sankhya ou só no portal). */
async function assertLayoutName(name: string, self: string) {
  const [lookups, waiting] = await Promise.all([
    registrationLookups(),
    pendingLayouts(),
  ]);
  const others = [
    ...(lookups.lists.layout?.options ?? []),
    ...waiting.map((r) => ({ code: r.id, name: r.name })),
  ].filter((o) => o.code !== self);
  if (others.some((o) => sameRegistryName(o.name, name)))
    throw new RegistryError("exists");
}

/** Chave do layout na Auditoria: a linha do portal ou o código do Sankhya. */
const layoutAuditId = (row: PackagingLayout | null, code: string) =>
  row?.id ?? `AD_LAYOUTS:${code}`;

/** Altera o layout no Sankhya (o que já está lá) e a linha do portal. */
async function writeLayout(
  user: User,
  found: { row: PackagingLayout | null; current: LayoutRow },
  next: { name: string; link: string | null; active: boolean },
  entry: { action: LayoutChangeAction; summary: string },
): Promise<void> {
  const { row, current } = found;
  if (current.unsynced == null) {
    const { datasetSave } = await client();
    const values: Record<string, string> = {
      ...(next.name !== current.name ? { DESCRICAO: next.name } : {}),
      ...(next.link !== current.link ? { LINK: next.link ?? "" } : {}),
      ...(next.active !== current.active
        ? { ATIVO: next.active ? "S" : "N" }
        : {}),
    };
    await erp(() =>
      datasetSave({
        entity: "AD_LAYOUTS",
        pk: { CODIGO: current.code },
        values,
      }),
    );
  }
  if (row)
    await getStore().update("packaging_layouts", row.id, {
      name: next.name,
      link: next.link,
    });
  // O Cadastrar produto e a ficha oferecem só os ativos, pelo nome novo.
  if (current.unsynced == null)
    await replaceLookupOption(
      "layout",
      current.code,
      next.active ? { code: current.code, name: next.name } : null,
    );
  await audit(
    user,
    entry.action,
    "packaging_layout",
    layoutAuditId(row, current.code),
    entry.summary,
    { name: current.name, link: current.link, active: current.active },
    next,
  );
}

/**
 * Troca o nome do layout ou o Manual de identidade visual dele (o PDF), pelo
 * lápis da linha (dono, 02/01/2027). O arquivo anterior fica guardado e
 * aparece no histórico.
 */
export async function updateLayout(
  user: User,
  key: string,
  input: { name: string; file: File | null; origin: string },
): Promise<void> {
  if (!canCreateLayout(user)) throw new RegistryError("forbidden");
  await assertNotInView();
  const name = validName(input.name, LAYOUT_NAME_MAX);
  const found = await findLayout(key);
  const { current } = found;
  if (name !== current.name) await assertLayoutName(name, current.code);
  let link = current.link;
  if (input.file) {
    const files = await import("./layout-files");
    link = await files
      .saveLayoutFile(user, input.file, input.origin)
      .catch((error) => {
        if (error instanceof files.LayoutFileError)
          throw error.message === "pdf"
            ? new Error("layout_file_pdf")
            : new RegistryError("upload");
        throw error;
      });
  }
  if (name === current.name && link === current.link) return;
  await writeLayout(
    user,
    found,
    { name, link, active: current.active },
    {
      action: "packaging_layout.update",
      summary: `Layout de embalagem alterado: ${current.name}${name === current.name ? "" : ` → ${name}`}${link === current.link ? "" : " (Manual de identidade visual trocado)"}`,
    },
  );
}

/** O toggle da Situação: o inativo deixa de ser oferecido no produto. */
export async function setLayoutActive(
  user: User,
  key: string,
  active: boolean,
): Promise<void> {
  if (!canCreateLayout(user)) throw new RegistryError("forbidden");
  await assertNotInView();
  const found = await findLayout(key);
  const { current } = found;
  // Só no portal: ainda não há o que desativar no Sankhya.
  if (current.unsynced != null) throw new Error("layout_unsynced");
  if (current.active === active) return;
  if (active) await assertLayoutName(current.name, current.code);
  await writeLayout(
    user,
    found,
    { name: current.name, link: current.link, active },
    {
      action: "packaging_layout.active",
      summary: `Layout de embalagem ${active ? "ativado" : "desativado"}: ${current.name}`,
    },
  );
}

export type LayoutChangeAction =
  | "packaging_layout.create"
  | "packaging_layout.update"
  | "packaging_layout.active";

export interface LayoutHistoryEntry {
  id: string;
  at: string;
  actor: string | null;
  action: LayoutChangeAction;
  /** O que mudou, com o valor de antes e o de agora. */
  name?: [string, string];
  link?: [string | null, string | null];
  active?: boolean;
}

/** O histórico de cada layout da tela, do mais novo ao mais antigo. */
export async function layoutHistory(
  layouts: readonly LayoutRow[],
): Promise<Map<string, LayoutHistoryEntry[]>> {
  const out = new Map<string, LayoutHistoryEntry[]>();
  if (!layouts.length) return out;
  const store = getStore();
  const keyOf = new Map<string, string>();
  for (const l of layouts) {
    keyOf.set(l.code, l.code);
    keyOf.set(`AD_LAYOUTS:${l.code}`, l.code);
  }
  for (const r of await store.list("packaging_layouts"))
    if (r.sankhyaCode) keyOf.set(r.id, r.sankhyaCode);
  const rows = await store.list("audit_log", {
    filter: { entity: "packaging_layout", entityId: [...keyOf.keys()] },
    orderBy: "createdAt",
    direction: "desc",
    limit: 500,
  });
  const names = new Map(
    (
      await listByIds(store, "users", [
        ...new Set(rows.map((r) => r.userId).filter((x): x is string => !!x)),
      ])
    ).map((u) => [u.id, u.name]),
  );
  type State = { name?: string; link?: string | null; active?: boolean };
  for (const r of rows) {
    const before = (r.before ?? {}) as State;
    const after = (r.after ?? {}) as State;
    const created = r.action === "packaging_layout.create";
    const key = keyOf.get(r.entityId ?? "")!;
    out.set(key, [
      ...(out.get(key) ?? []),
      {
        id: r.id,
        at: r.createdAt,
        actor: names.get(r.userId ?? "") ?? null,
        action: r.action as LayoutChangeAction,
        ...(!created && before.name !== after.name
          ? { name: [before.name ?? "", after.name ?? ""] }
          : {}),
        ...(!created && (before.link ?? null) !== (after.link ?? null)
          ? { link: [before.link ?? null, after.link ?? null] }
          : {}),
        ...(r.action === "packaging_layout.active"
          ? { active: !!after.active }
          : {}),
      },
    ]);
  }
  return out;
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
