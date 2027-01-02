import {
  groupPath,
  labelKey,
  type GroupPath,
} from "@/lib/product-registration";

/*
 * Grupo, Cód. da Linha e Layout da embalagem cadastrados pelo portal no
 * Sankhya (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da
 * Linha e Layout: buscar e cadastrar"). Aqui o que não depende do servidor:
 * os tipos, a árvore para o modal e a conferência do que foi digitado.
 */

export const REGISTRY_KINDS = ["group", "line", "layout"] as const;
export type RegistryKind = (typeof REGISTRY_KINDS)[number];

/** Nome do grupo no Sankhya (TGFGRU.DESCRGRUPOPROD). */
export const GROUP_NAME_MAX = 30;
export const LINE_NAME_MAX = 60;
export const LAYOUT_NAME_MAX = 100;
/** Nome da cor na lista de cores do Sankhya (AD_CORES.DESCRICAO). */
export const COLOR_NAME_MAX = 60;
export const LAYOUT_LINK_MAX = 500;
/** Teto do PDF do layout (o do armazenamento). */
export const LAYOUT_FILE_MAX_BYTES = 50_000_000;

/** Como o Sankhya guarda: maiúsculas, um espaço só. */
export const registryName = (raw: string) =>
  raw.replace(/\s+/g, " ").trim().toUpperCase();

export const sameRegistryName = (a: string, b: string) =>
  labelKey(a) === labelKey(b);

/** Um nível de cima do grupo: o que já existe (código) ou o que se cria (nome). */
export type GroupLevelInput = { code: string } | { name: string };

export interface CreateGroupInput {
  name: string;
  /** Categoria (1º nível): só as que existem; nova, só no Sankhya. */
  categoryCode: string;
  collection: GroupLevelInput;
  subgroup: GroupLevelInput;
}

/** O documento do portal no link do layout (AD_LAYOUTS.LINK); nulo: outro. */
export const layoutDocumentId = (link: string | null | undefined) =>
  /\/api\/files\/([A-Za-z0-9_-]{1,64})$/.exec(link ?? "")?.[1] ?? null;

export interface CreateLayoutInput {
  name: string;
  /**
   * O PDF do layout já no armazenamento (a chave do envio): o link dele vai
   * ao Sankhya. Nulo: sem arquivo.
   */
  fileKey: string | null;
  /** Endereço do portal (https://…), para montar o link do arquivo. */
  origin?: string | null;
}

/**
 * Um Grupo com os níveis acima, na tupla da tela: [valor, código, nome, sub
 * grupo, nome, coleção, nome, categoria, nome].
 */
export type GroupTuple = [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];

export const groupTuple = (value: string, path: GroupPath): GroupTuple => [
  value,
  path.group.code,
  path.group.name,
  path.subgroup?.code ?? "",
  path.subgroup?.name ?? "",
  path.collection?.code ?? "",
  path.collection?.name ?? "",
  path.category?.code ?? "",
  path.category?.name ?? "",
];

/** Nó de cima da árvore para o modal: [código, nome, pai ("" = categoria)]. */
export type GroupParentTuple = [string, string, string];

type Tree = ReadonlyMap<string, { name: string; parent: string | null }>;

/**
 * Os níveis de cima para o modal do grupo: Categorias (sem pai), Coleções
 * (filhas da categoria) e Sub grupos (netos), sem os grupos que recebem
 * produto (`leaves`: os analíticos).
 */
export function groupParents(
  tree: Tree,
  leaves: ReadonlySet<string> | null,
): GroupParentTuple[] {
  const out: GroupParentTuple[] = [];
  for (const [code, node] of tree) {
    if (leaves?.has(code)) continue;
    if (!node.parent) {
      out.push([code, node.name, ""]);
      continue;
    }
    const parent = tree.get(node.parent);
    if (!parent) continue;
    // Coleção (pai = categoria) ou Sub grupo (avô = categoria).
    const grand = parent.parent ? tree.get(parent.parent) : null;
    if (!parent.parent || (grand && !grand.parent))
      out.push([code, node.name, node.parent]);
  }
  return out.sort((a, b) => a[1].localeCompare(b[1]));
}

/** O caminho do grupo recém-criado, para a tela escolher sem recarregar. */
export const pathOf = (code: string, tree: Tree) => groupPath(code, tree);

export type RegistryErrorCode =
  | "forbidden"
  | "sankhya_off"
  | "invalid"
  | "exists"
  | "parent"
  | "level"
  | "upload"
  | "upload_off"
  | "view"
  | "failed";

export type RegistryResult =
  | {
      ok: true;
      kind: RegistryKind;
      option: { code: string; name: string };
      /** Só no layout: gravado no portal, ainda fora do Sankhya. */
      pending?: { reason: string | null };
      /** Só no grupo: o caminho completo e os níveis criados junto. */
      group?: GroupTuple;
      parents?: GroupParentTuple[];
    }
  | { ok: false; error: RegistryErrorCode; detail?: string | null };
