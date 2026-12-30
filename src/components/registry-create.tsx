"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createRegistryItemAction,
  signLayoutFileAction,
} from "@/app/app/actions/sankhya-registry";
import type { RegistryLabels, RegistryLevel } from "@/lib/registry-labels";
import {
  GROUP_NAME_MAX,
  LAYOUT_FILE_MAX_BYTES,
  LAYOUT_NAME_MAX,
  LINE_NAME_MAX,
  registryName,
  type GroupLevelInput,
  type GroupParentTuple,
  type RegistryKind,
  type RegistryResult,
} from "@/lib/sankhya-registry";
import { SearchPicker, type SearchOption } from "./search-picker";
import { Button, cx, inputClass } from "./ui";
import { DialogBox } from "./dialog-box";

/*
 * "Criar novo" Grupo, Cód. da Linha ou Layout da embalagem no Sankhya, num
 * modal da própria tela (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Grupo, Cód. da Linha e Layout: buscar e cadastrar"). Abre com o texto
 * digitado na busca. No Grupo, quem cadastra escolhe ou cria os níveis de
 * cima (Categoria só escolhe; Coleção e Sub grupo escolhe ou cria) até
 * fechar o grupo.
 *
 * Os campos não têm `name`: o modal pode estar dentro do formulário do
 * produto e nada daqui vai no envio dele.
 */

export interface RegistryCreateData {
  /** Categorias, Coleções e Sub grupos (Grupo). */
  parents?: readonly GroupParentTuple[];
  /** Marcas Wellmix (Layout). */
  brands?: readonly { code: string; name: string }[];
  /** Manuais de identidade visual que podem agregar o layout. */
  manuals?: readonly { id: string; name: string }[];
  /** As Categorias do grupo que valem (as da família do book); nulo = todas. */
  categoryCodes?: readonly string[] | null;
}

export type RegistryCreated = Extract<RegistryResult, { ok: true }>;

/** Nível de cima: um que existe ou um nome a criar. */
type Level = { code: string; name: string } | { name: string; fresh: true };
const isFresh = (l: Level | null): l is { name: string; fresh: true } =>
  !!l && "fresh" in l;

const named = (template: string, name: string) =>
  template.replace("{name}", name);

function LevelPicker({
  level,
  label,
  options,
  value,
  onChange,
  labels,
  disabled,
  onlyNew,
}: {
  level: RegistryLevel;
  label: string;
  options: SearchOption[];
  value: Level | null;
  onChange: (value: Level | null) => void;
  labels: RegistryLabels;
  disabled: boolean;
  /** O nível de cima é novo: aqui também só dá para criar. */
  onlyNew: boolean;
}) {
  const fresh = isFresh(value) || onlyNew;
  return (
    <label className="block min-w-0" data-registry-level={level}>
      <span className="mb-1 flex items-center gap-2 text-xs font-medium text-zinc-700">
        {label}
        {fresh ? (
          <span className="rounded bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-800">
            {labels.newTag}
          </span>
        ) : null}
      </span>
      {fresh ? (
        <span className="flex items-center gap-1">
          <input
            className={cx(inputClass, "min-w-0 flex-1")}
            value={value?.name ?? ""}
            maxLength={GROUP_NAME_MAX}
            disabled={disabled}
            aria-label={label}
            autoComplete="off"
            data-registry-level-name={level}
            onChange={(e) =>
              onChange({ name: e.target.value.toUpperCase(), fresh: true })
            }
          />
          {onlyNew ? null : (
            <button
              type="button"
              className="shrink-0 rounded px-1.5 text-sm text-zinc-500 hover:text-zinc-800"
              aria-label={labels.pickExisting}
              title={labels.pickExisting}
              onClick={() => onChange(null)}
            >
              ×
            </button>
          )}
        </span>
      ) : (
        <SearchPicker
          options={options}
          marker="registry-picker"
          kind={level}
          disabled={disabled}
          initial={
            value && !isFresh(value)
              ? { id: value.code, name: value.name, code: value.code }
              : null
          }
          ariaLabel={label}
          labels={labels.picker}
          onChoose={(o) => onChange(o ? { code: o.id, name: o.name } : null)}
          onDeselect={() => onChange(null)}
          create={{
            label: (text) =>
              text
                ? named(labels.createNamed[level], text.toUpperCase())
                : labels.create[level],
            onCreate: (text) =>
              onChange({ name: text.toUpperCase(), fresh: true }),
          }}
        />
      )}
    </label>
  );
}

export function RegistryCreateDialog({
  kind,
  text,
  labels,
  data,
  onCreated,
  onClose,
}: {
  kind: RegistryKind;
  /** O que estava digitado na busca: vira o nome de partida. */
  text: string;
  labels: RegistryLabels;
  data: RegistryCreateData;
  onCreated: (result: RegistryCreated) => void;
  onClose: () => void;
}) {
  const parents = data.parents ?? [];
  const roots = parents.filter((p) => !p[2]);
  const valid = roots.filter((p) => data.categoryCodes?.includes(p[0]));
  // Família sem categoria na árvore: todas, para não travar o cadastro.
  const categories = valid.length ? valid : roots;
  const startCategory = categories.length === 1 ? categories[0] : null;
  const [name, setName] = useState(text.toUpperCase());
  const [category, setCategory] = useState<{
    code: string;
    name: string;
  } | null>(
    startCategory ? { code: startCategory[0], name: startCategory[1] } : null,
  );
  const [collection, setCollection] = useState<Level | null>(null);
  const [subgroup, setSubgroup] = useState<Level | null>(null);
  const [brand, setBrand] = useState<SearchOption | null>(null);
  const [manual, setManual] = useState<SearchOption | null>(null);
  // PDF do layout: sobe direto ao armazenamento ao cadastrar.
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const childrenOf = (code: string): SearchOption[] =>
    parents
      .filter((p) => p[2] === code)
      .map((p) => ({ id: p[0], name: p[1], code: p[0] }));
  const max =
    kind === "group"
      ? GROUP_NAME_MAX
      : kind === "line"
        ? LINE_NAME_MAX
        : LAYOUT_NAME_MAX;
  const levelReady = (l: Level | null) =>
    !!l && (isFresh(l) ? !!registryName(l.name) : true);
  const ready =
    !!registryName(name) &&
    (kind === "line" ||
      (kind === "layout" && !!brand) ||
      (kind === "group" &&
        !!category &&
        levelReady(collection) &&
        levelReady(subgroup)));
  const levelInput = (l: Level): GroupLevelInput =>
    isFresh(l) ? { name: registryName(l.name) } : { code: l.code };

  const fail = (code: keyof RegistryLabels["errors"], detail?: string | null) =>
    setError(
      [
        labels.errors[code] ?? labels.errors.failed,
        detail ? labels.detail.replace("{detail}", detail) : null,
      ]
        .filter(Boolean)
        .join(" "),
    );

  /** Sobe o PDF por um link assinado; devolve a chave ou nulo (com o erro). */
  const upload = async (pdf: File): Promise<string | null> => {
    const signed = await signLayoutFileAction(pdf.name).catch(
      () => ({ ok: false, error: "upload" }) as const,
    );
    if (!signed.ok) {
      fail(signed.error);
      return null;
    }
    const put = await fetch(signed.url, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf", "x-upsert": "false" },
      body: pdf,
    }).catch(() => null);
    if (!put?.ok) {
      fail("upload");
      return null;
    }
    return signed.key;
  };

  const save = () => {
    if (!ready || pending) return;
    setError(null);
    const clean = registryName(name);
    start(async () => {
      let fileKey: string | null = null;
      if (kind === "layout" && file) {
        setUploading(true);
        fileKey = await upload(file);
        setUploading(false);
        if (!fileKey) return;
      }
      const input =
        kind === "group"
          ? {
              kind,
              name: clean,
              categoryCode: category!.code,
              collection: levelInput(collection!),
              subgroup: levelInput(subgroup!),
            }
          : kind === "line"
            ? { kind, name: clean }
            : {
                kind,
                name: clean,
                brandCode: brand!.id,
                fileKey,
                manualId: manual?.id ?? null,
              };
      const result = await createRegistryItemAction(input).catch(
        (): RegistryResult => ({ ok: false, error: "failed" }),
      );
      if (result.ok) {
        onCreated(result);
        onClose();
        return;
      }
      fail(result.error, result.detail);
    });
  };

  const tag = (l: Level | null) =>
    l
      ? isFresh(l)
        ? `${registryName(l.name)} (${labels.newTag})`
        : l.name
      : "…";
  const path =
    kind === "group"
      ? [
          category?.name ?? "…",
          tag(collection),
          tag(subgroup),
          `${registryName(name) || "…"} (${labels.newTag})`,
        ].join(" > ")
      : null;
  const field = "mb-1 block text-xs font-medium text-zinc-700";

  return (
    <DialogBox
      open
      onClose={onClose}
      title={labels.title[kind]}
      hint={labels.hint[kind]}
      size="md"
      overflowing
      onKeyDown={(e) => {
        // Enter não envia o formulário de fora (o do produto).
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      data-registry-create={kind}
    >
      <div className="space-y-3">
        <label className="block">
          <span className={field}>{labels.name[kind]}</span>
          <input
            className={inputClass}
            value={name}
            maxLength={max}
            disabled={pending}
            autoFocus
            autoComplete="off"
            data-registry-name
            onChange={(e) => setName(e.target.value.toUpperCase())}
          />
        </label>
        {kind === "group" ? (
          <>
            <div className="block" data-registry-level="category">
              <span className={field}>{labels.category}</span>
              <SearchPicker
                options={categories.map((c) => ({
                  id: c[0],
                  name: c[1],
                  code: c[0],
                }))}
                marker="registry-picker"
                kind="category"
                disabled={pending}
                initial={
                  category
                    ? {
                        id: category.code,
                        name: category.name,
                        code: category.code,
                      }
                    : null
                }
                ariaLabel={labels.category}
                labels={labels.picker}
                onChoose={(o) => {
                  setCategory(o ? { code: o.id, name: o.name } : null);
                  setCollection(null);
                  setSubgroup(null);
                }}
                onDeselect={() => {
                  setCategory(null);
                  setCollection(null);
                  setSubgroup(null);
                }}
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                {labels.categoryHint}
              </p>
            </div>
            {category ? (
              <LevelPicker
                key={`c:${category.code}`}
                level="collection"
                label={labels.collection}
                options={childrenOf(category.code)}
                value={collection}
                onChange={(v) => {
                  setCollection(v);
                  setSubgroup(null);
                }}
                labels={labels}
                disabled={pending}
                onlyNew={false}
              />
            ) : null}
            {category && collection ? (
              <LevelPicker
                key={`s:${isFresh(collection) ? "new" : collection.code}`}
                level="subgroup"
                label={labels.subgroup}
                options={isFresh(collection) ? [] : childrenOf(collection.code)}
                value={subgroup}
                onChange={setSubgroup}
                labels={labels}
                disabled={pending}
                onlyNew={isFresh(collection)}
              />
            ) : null}
            <p
              className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
              data-registry-summary
            >
              {labels.summary.replace("{path}", path ?? "")}
            </p>
          </>
        ) : null}
        {kind === "layout" ? (
          <>
            <div className="block" data-registry-brand>
              <span className={field}>{labels.brand}</span>
              <SearchPicker
                options={(data.brands ?? []).map((b) => ({
                  id: b.code,
                  name: b.name,
                  code: b.code,
                }))}
                marker="registry-picker"
                kind="brand"
                disabled={pending}
                ariaLabel={labels.brand}
                labels={labels.picker}
                onChoose={setBrand}
                onDeselect={() => setBrand(null)}
              />
            </div>
            {data.manuals?.length ? (
              <div className="block" data-registry-manual>
                <span className={field}>{labels.manual}</span>
                <SearchPicker
                  options={data.manuals.map((m) => ({
                    id: m.id,
                    name: m.name,
                  }))}
                  marker="registry-picker"
                  kind="manual"
                  disabled={pending}
                  ariaLabel={labels.manual}
                  labels={labels.picker}
                  onChoose={setManual}
                  onDeselect={() => setManual(null)}
                />
              </div>
            ) : null}
            <label className="block">
              <span className={field}>{labels.file}</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={pending}
                className="block w-full text-sm text-zinc-700 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-zinc-800 hover:file:bg-zinc-50"
                data-registry-file
                onChange={(e) => {
                  const pdf = e.target.files?.[0] ?? null;
                  setError(null);
                  if (
                    pdf &&
                    pdf.type !== "application/pdf" &&
                    !/\.pdf$/i.test(pdf.name)
                  ) {
                    e.target.value = "";
                    setFile(null);
                    setError(labels.filePdf);
                  } else if (pdf && pdf.size > LAYOUT_FILE_MAX_BYTES) {
                    e.target.value = "";
                    setFile(null);
                    setError(
                      labels.fileTooBig.replace(
                        "{max}",
                        String(LAYOUT_FILE_MAX_BYTES / 1_000_000),
                      ),
                    );
                  } else setFile(pdf);
                }}
              />
              <span className="mt-1 block text-[11px] text-zinc-500">
                {labels.fileHint}
              </span>
            </label>
          </>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800"
            data-registry-error
          >
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={onClose}
          >
            {labels.cancel}
          </Button>
          <Button
            type="button"
            disabled={!ready || pending}
            onClick={save}
            data-registry-save
          >
            {uploading
              ? labels.uploading
              : pending
                ? labels.saving
                : labels.save}
          </Button>
        </div>
      </div>
    </DialogBox>
  );
}

/** Botão "Novo…" das telas de Cadastros: cria e recarrega a lista. */
export function RegistryCreateButton({
  kind,
  labels,
  data,
}: {
  kind: RegistryKind;
  labels: RegistryLabels;
  data: RegistryCreateData;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        onClick={() => {
          setDone(null);
          setOpen(true);
        }}
        data-registry-open={kind}
      >
        {labels.create[kind]}
      </Button>
      {done ? (
        <p
          role="status"
          className="text-sm text-emerald-700"
          data-registry-done
        >
          {done}
        </p>
      ) : null}
      {open ? (
        <RegistryCreateDialog
          kind={kind}
          text=""
          labels={labels}
          data={data}
          onClose={() => setOpen(false)}
          onCreated={(result) => {
            setDone(
              labels.done
                .replace("{name}", result.option.name)
                .replace("{code}", result.option.code),
            );
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
