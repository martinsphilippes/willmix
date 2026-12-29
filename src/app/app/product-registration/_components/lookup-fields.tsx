"use client";

import { useState } from "react";
import {
  SearchPicker,
  type SearchOption,
  type SearchPickerLabels,
} from "@/components/search-picker";
import { Alert } from "@/components/ui";
import {
  RegistryCreateDialog,
  type RegistryCreateData,
} from "@/components/registry-create";
import type { RegistryLabels } from "@/lib/registry-labels";
import type {
  GroupParentTuple,
  GroupTuple,
  RegistryErrorCode,
} from "@/lib/sankhya-registry";
import { createColorAction } from "../../actions/sankhya-registry";

export type { GroupTuple };

/**
 * "Criar novo" no fim da lista (dono, 01/12/2026): Cód. da Linha e Layout
 * da embalagem; no Grupo, com os níveis de cima.
 */
export interface LookupCreate {
  kind: "line" | "layout";
  labels: RegistryLabels;
  data: RegistryCreateData;
}

const createLabel = (
  labels: RegistryLabels,
  kind: "group" | "line" | "layout",
  text: string,
) =>
  text
    ? labels.createNamed[kind].replace("{name}", text.toUpperCase())
    : labels.create[kind];

/*
 * Campos com as listas do Sankhya no Cadastrar produto (dono, 27/11/2026;
 * docs/PRODUCT_REGISTRATION.md, "Listas do Sankhya"): quem cadastra digita e
 * a lista vai filtrando até escolher o código. O código vai no campo
 * `f.<campo>` e o nome em `f.<campo>:name` (só o código vai ao Sankhya; a
 * marca leva também o nome).
 */

export interface LookupChoice {
  code: string;
  name: string;
}

export function LookupField({
  fieldId,
  options,
  initial,
  labels,
  ariaLabel,
  create,
}: {
  fieldId: string;
  options: readonly LookupChoice[];
  initial: LookupChoice | null;
  labels: SearchPickerLabels;
  ariaLabel: string;
  create?: LookupCreate | null;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  // Os criados aqui entram na lista e ficam escolhidos, sem recarregar.
  const [added, setAdded] = useState<LookupChoice[]>([]);
  const [start, setStart] = useState<LookupChoice | null>(initial);
  const [round, setRound] = useState(0);
  const [creating, setCreating] = useState<string | null>(null);
  const searchOptions: SearchOption[] = [...options, ...added].map((o) => ({
    id: o.code,
    name: o.name,
    code: o.code,
  }));
  return (
    <div data-registration-lookup={fieldId}>
      <SearchPicker
        key={round}
        options={searchOptions}
        summary
        marker="registration-lookup"
        kind={fieldId}
        name={`f.${fieldId}`}
        initial={
          start ? { id: start.code, name: start.name, code: start.code } : null
        }
        ariaLabel={ariaLabel}
        labels={labels}
        onChoose={(o) => setName(o?.name ?? "")}
        create={
          create
            ? {
                label: (text) => createLabel(create.labels, create.kind, text),
                onCreate: setCreating,
              }
            : undefined
        }
      />
      <input type="hidden" name={`f.${fieldId}:name`} value={name} />
      {create && creating !== null ? (
        <RegistryCreateDialog
          kind={create.kind}
          text={creating}
          labels={create.labels}
          data={create.data}
          onClose={() => setCreating(null)}
          onCreated={(result) => {
            setAdded((list) => [...list, result.option]);
            setStart(result.option);
            setName(result.option.name);
            setRound((n) => n + 1);
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Parceiro do Sankhya (Supplier e fábrica; técnico, 28/11/2026): busca no
 * servidor entre os parceiros com código no Sankhya; o valor é o CODPARC.
 */
export function PartnerField({
  fieldId,
  initial,
  labels,
  ariaLabel,
}: {
  fieldId: string;
  initial: LookupChoice | null;
  labels: SearchPickerLabels;
  ariaLabel: string;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  return (
    <div data-registration-partner={fieldId}>
      <SearchPicker
        endpoint="/api/product-registration/partners"
        summary
        marker="registration-lookup"
        kind={fieldId}
        name={`f.${fieldId}`}
        initial={
          initial
            ? { id: initial.code, name: initial.name, code: initial.code }
            : null
        }
        ariaLabel={ariaLabel}
        labels={labels}
        onChoose={(o) => setName(o?.name ?? "")}
      />
      <input type="hidden" name={`f.${fieldId}:name`} value={name} />
    </div>
  );
}

export interface MultiLabels {
  picker: SearchPickerLabels;
  /** "Tirar {name}". */
  remove: string;
  /** "Fora da lista do Sankhya: {name}. Escolha na lista." */
  unmatched: string;
}

/**
 * "Incluir {name} na lista de cores do Sankhya" (dono, 15/12/2026): só nas
 * cores e para quem cria nas listas do Sankhya.
 */
export interface MultiCreate {
  /** "Incluir "{name}" na lista de cores do Sankhya". */
  label: string;
  /** "Incluindo…". */
  busy: string;
  /** Texto do erro por código (`registry.error.*`). */
  errors: Partial<Record<RegistryErrorCode, string>>;
}

/**
 * Vários itens de uma lista do Sankhya (composição, cores, Pantone e
 * sazonalidade; técnico, 28/11/2026): cada escolhido vira uma etiqueta e
 * vai para a sub-aba do produto. Os códigos vão em `f.<campo>` separados por
 * vírgula e os nomes em `f.<campo>:name`.
 */
export function MultiField({
  fieldId,
  options,
  initial,
  pending,
  labels,
  ariaLabel,
  create,
}: {
  fieldId: string;
  options: readonly LookupChoice[];
  initial: readonly LookupChoice[];
  /** Nome que veio do processo e não está na lista (só aviso). */
  pending: string | null;
  labels: MultiLabels;
  ariaLabel: string;
  create?: MultiCreate | null;
}) {
  const [chosen, setChosen] = useState<LookupChoice[]>([...initial]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Inclui a cor no Sankhya e já a escolhe: o nome digitado na busca ou o
  // que veio do processo (dono, 15/12/2026).
  const include = async (raw: string) => {
    const name = raw.trim() || pending || "";
    if (!name || !create || busy) return;
    setBusy(true);
    setError(null);
    const result = await createColorAction(name).catch(() => null);
    setBusy(false);
    if (result?.ok) {
      const { code, name: saved } = result.option;
      setChosen((list) =>
        list.some((x) => x.code === code)
          ? list
          : [...list, { code, name: saved }],
      );
      setRound((n) => n + 1);
      return;
    }
    const code = result?.error ?? "failed";
    setError(
      [create.errors[code] ?? create.errors.failed, result?.detail]
        .filter(Boolean)
        .join(" "),
    );
  };

  const [round, setRound] = useState(0);
  const taken = new Set(chosen.map((c) => c.code));
  const searchOptions: SearchOption[] = options
    .filter((o) => !taken.has(o.code))
    .map((o) => ({ id: o.code, name: o.name, code: o.code }));
  const names = chosen.map((c) => c.name).join(" | ");
  return (
    <div className="space-y-1" data-registration-multi={fieldId}>
      {/* Os escolhidos ficam dentro do campo, antes da busca; numa linha, o
          campo tem a mesma altura dos outros (dono, 29/11/2026). */}
      <div className="relative flex min-h-8 flex-wrap items-center gap-x-1 gap-y-0.5 rounded-md border border-zinc-300 bg-white px-1.5 py-[3px] shadow-sm focus-within:border-zinc-500 focus-within:ring-1 focus-within:ring-zinc-400">
        {chosen.map((c) => (
          <span
            key={c.code}
            className="inline-flex max-w-full items-center gap-0.5 rounded bg-zinc-100 pl-1.5 pr-0.5 text-xs leading-5 text-zinc-800"
            data-registration-multi-item={c.code}
            title={`${c.code} - ${c.name}`}
          >
            <span className="truncate">{c.name}</span>
            <button
              type="button"
              className="rounded px-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
              aria-label={labels.remove.replace("{name}", c.name)}
              onClick={() =>
                setChosen((list) => list.filter((x) => x.code !== c.code))
              }
            >
              ×
            </button>
          </span>
        ))}
        {/* A chave nova limpa a busca depois de cada escolha. */}
        <SearchPicker
          key={round}
          options={searchOptions}
          marker="registration-lookup"
          kind={fieldId}
          ariaLabel={ariaLabel}
          labels={labels.picker}
          className="!static min-w-24 flex-1"
          inputClassName="!h-6 !min-h-0 !border-0 !bg-transparent !px-1 !py-0 !shadow-none !outline-none !ring-0 focus:!ring-0"
          create={
            create
              ? {
                  label: (text) =>
                    create.label.replace(
                      "{name}",
                      (text.trim() || pending || "").toUpperCase(),
                    ),
                  onCreate: (text) => void include(text),
                }
              : undefined
          }
          onChoose={(o) => {
            if (!o) return;
            setChosen((list) =>
              list.some((x) => x.code === o.id)
                ? list
                : [...list, { code: o.id, name: o.name }],
            );
            setRound((n) => n + 1);
          }}
        />
      </div>
      {pending && !chosen.length ? (
        <p className="text-xs text-amber-700" data-registration-multi-pending>
          {labels.unmatched.replace("{name}", pending)}
        </p>
      ) : null}
      {pending && !chosen.length && create ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => include("")}
          className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs font-medium text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:opacity-60"
          data-registration-multi-create={fieldId}
        >
          {busy ? create.busy : create.label.replace("{name}", pending)}
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
      <input
        type="hidden"
        name={`f.${fieldId}`}
        value={chosen.map((c) => c.code).join(",")}
      />
      <input
        type="hidden"
        name={`f.${fieldId}:name`}
        value={chosen.length ? names : (pending ?? "")}
      />
    </div>
  );
}

export interface GroupLabels {
  picker: SearchPickerLabels;
  group: string;
  subgroup: string;
  collection: string;
  category: string;
  fromFamily: string;
  otherFamilies: string;
  /** "A Categoria do grupo escolhido ({chosen}) é diferente da família do book ({family})…" */
  mismatch: string;
  /** "Família do book: {family}". */
  family: string;
}

const join = (code: string, name: string) =>
  code ? (name && name !== code ? `${code} - ${name}` : code) : name || "—";

export function GroupField({
  groups,
  initial,
  family,
  labels,
  ariaLabel,
  create,
}: {
  groups: readonly GroupTuple[];
  initial: string | null;
  family: { name: string; categories: readonly string[] } | null;
  labels: GroupLabels;
  ariaLabel: string;
  /** "Criar novo grupo" (dono, 01/12/2026): os níveis de cima da árvore. */
  create?: {
    labels: RegistryLabels;
    parents: readonly GroupParentTuple[];
  } | null;
}) {
  // Os grupos e os níveis criados aqui entram nas listas, sem recarregar.
  const [added, setAdded] = useState<GroupTuple[]>([]);
  const [addedParents, setAddedParents] = useState<GroupParentTuple[]>([]);
  const [round, setRound] = useState(0);
  const [creating, setCreating] = useState<string | null>(null);
  const all = [...groups, ...added];
  const byValue = new Map(all.map((g) => [g[0], g]));
  const [chosen, setChosen] = useState<GroupTuple | null>(
    initial ? (byValue.get(initial) ?? null) : null,
  );
  // Os da família do book primeiro, sob o título; depois os outros.
  const options: SearchOption[] = all
    .map((g) => ({
      id: g[0],
      name: g[2],
      code: g[1] || null,
      hint: g[8] || null,
      keywords: [g[4], g[6], g[8]].filter(Boolean).join(" "),
      group: family
        ? family.categories.includes(g[7])
          ? labels.fromFamily
          : labels.otherFamilies
        : null,
    }))
    .sort((a, b) =>
      family
        ? Number(a.group !== labels.fromFamily) -
          Number(b.group !== labels.fromFamily)
        : 0,
    );
  const start = chosen;
  const mismatch =
    !!chosen &&
    !!family &&
    !!chosen[7] &&
    !family.categories.includes(chosen[7]);
  return (
    <div className="space-y-2" data-registration-group>
      <SearchPicker
        key={round}
        options={options}
        summary
        marker="registration-group"
        kind="group"
        name="f.group"
        initial={
          start
            ? { id: start[0], name: start[2], code: start[1] || null }
            : initial
              ? { id: initial, name: initial, code: initial }
              : null
        }
        ariaLabel={ariaLabel}
        labels={labels.picker}
        onChoose={(o) => setChosen(o ? (byValue.get(o.id) ?? null) : null)}
        create={
          create
            ? {
                label: (text) => createLabel(create.labels, "group", text),
                onCreate: setCreating,
              }
            : undefined
        }
      />
      {create && creating !== null ? (
        <RegistryCreateDialog
          kind="group"
          text={creating}
          labels={create.labels}
          data={{
            parents: [...create.parents, ...addedParents],
            categoryCodes: family?.categories ?? null,
          }}
          onClose={() => setCreating(null)}
          onCreated={(result) => {
            if (!result.group) return;
            const tuple = result.group;
            setAdded((list) => [...list, tuple]);
            setAddedParents((list) => [...list, ...(result.parents ?? [])]);
            setChosen(tuple);
            setRound((n) => n + 1);
          }}
        />
      ) : null}
      {chosen ? (
        <dl
          className="grid gap-x-4 gap-y-1 rounded-lg bg-zinc-50 px-3 py-2 text-xs sm:grid-cols-2"
          data-registration-group-path
        >
          <div>
            <dt className="text-zinc-500">{labels.group}</dt>
            <dd className="font-medium text-zinc-800">
              {join(chosen[1], chosen[2])}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">{labels.subgroup}</dt>
            <dd className="text-zinc-800">{join(chosen[3], chosen[4])}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">{labels.collection}</dt>
            <dd className="text-zinc-800">{join(chosen[5], chosen[6])}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">{labels.category}</dt>
            <dd
              className="text-zinc-800"
              data-registration-category={chosen[7]}
            >
              {join(chosen[7], chosen[8])}
            </dd>
          </div>
        </dl>
      ) : null}
      {family ? (
        <p className="text-xs text-zinc-500">
          {labels.family.replace("{family}", family.name)}
        </p>
      ) : null}
      {mismatch ? (
        <div data-registration-family-mismatch>
          <Alert tone="warning">
            {labels.mismatch
              .replace("{chosen}", join(chosen[7], chosen[8]))
              .replace("{family}", family.name)}
          </Alert>
        </div>
      ) : null}
    </div>
  );
}
