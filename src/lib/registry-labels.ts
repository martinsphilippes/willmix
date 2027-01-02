import type { Translate } from "@/i18n";
import type { SearchPickerLabels } from "@/components/search-picker";
import type { RegistryErrorCode, RegistryKind } from "@/lib/sankhya-registry";

/*
 * Textos do "criar novo" de Grupo, Cód. da Linha e Layout (dono,
 * 01/12/2026), montados no servidor no idioma de quem vê e passados aos
 * componentes da tela (Cadastrar produto e Cadastros).
 */

export type RegistryLevel = "collection" | "subgroup";

export interface RegistryLabels {
  picker: SearchPickerLabels;
  /** "Criar novo grupo" (sem texto digitado). */
  create: Record<RegistryKind | RegistryLevel, string>;
  /** "Criar novo grupo «{name}»". */
  createNamed: Record<RegistryKind | RegistryLevel, string>;
  title: Record<RegistryKind, string>;
  hint: Record<RegistryKind, string>;
  name: Record<RegistryKind, string>;
  category: string;
  categoryHint: string;
  collection: string;
  subgroup: string;
  /** Marca "a criar" ao lado do nível novo. */
  newTag: string;
  /** Volta do nível novo para a lista. */
  pickExisting: string;
  manual: string;
  /** Coluna da lista: o endereço do arquivo. */
  link: string;
  file: string;
  fileHint: string;
  /** "Enviando o arquivo…". */
  uploading: string;
  /** "O PDF passa de {max} MB." */
  fileTooBig: string;
  filePdf: string;
  /** "Será criado no Sankhya: {path}". */
  summary: string;
  save: string;
  saving: string;
  cancel: string;
  /** No layout: grava no portal, com ou sem o Sankhya. */
  saveLayout: string;
  /** "{name} gravado no portal, ainda não sincronizado". */
  donePending: string;
  /** "{name} cadastrado no Sankhya com o código {code}." */
  done: string;
  errors: Record<RegistryErrorCode, string>;
  /** "Resposta do Sankhya: {detail}". */
  detail: string;
}

export function registryLabels(t: Translate): RegistryLabels {
  const kinds = <T extends string>(prefix: string, keys: readonly T[]) =>
    Object.fromEntries(
      keys.map((k) => [k, t(`registry.${prefix}.${k}` as never)]),
    ) as Record<T, string>;
  const all = ["group", "line", "layout", "collection", "subgroup"] as const;
  const main = ["group", "line", "layout"] as const;
  return {
    picker: {
      placeholder: t("productRegistration.picker.placeholder"),
      typeMore: t("productRegistration.picker.typeMore"),
      none: t("productRegistration.picker.none"),
      loading: t("productRegistration.picker.loading"),
      pick: t("productRegistration.picker.pick"),
      clear: t("productRegistration.picker.clear"),
    },
    create: kinds("create", all),
    createNamed: kinds("createNamed", all),
    title: kinds("title", main),
    hint: kinds("hint", main),
    name: kinds("name", main),
    category: t("registry.category"),
    categoryHint: t("registry.categoryHint"),
    collection: t("registry.collection"),
    subgroup: t("registry.subgroup"),
    newTag: t("registry.newTag"),
    pickExisting: t("registry.pickExisting"),
    manual: t("registry.manual"),
    link: t("registry.link"),
    file: t("registry.file"),
    fileHint: t("registry.fileHint"),
    uploading: t("registry.uploading"),
    fileTooBig: t("registry.fileTooBig"),
    filePdf: t("registry.filePdf"),
    summary: t("registry.summary"),
    save: t("registry.save"),
    saving: t("registry.saving"),
    cancel: t("registry.cancel"),
    done: t("registry.done"),
    saveLayout: t("registry.saveLayout"),
    donePending: t("registry.donePending"),
    errors: kinds("error", [
      "forbidden",
      "sankhya_off",
      "invalid",
      "exists",
      "parent",
      "level",
      "upload",
      "upload_off",
      "view",
      "failed",
    ] as const),
    detail: t("registry.detail"),
  };
}
