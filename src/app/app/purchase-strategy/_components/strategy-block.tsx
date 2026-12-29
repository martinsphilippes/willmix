"use client";

import { startTransition, useActionState, useMemo, useState } from "react";
import { CompositionSourceProvider } from "@/components/composition-source";
import {
  ContainerComposition,
  ContainerOccupancyGate,
  type ContainerCompositionLabels,
  type OccupancyGateLabels,
} from "@/components/container-composition";
import {
  SearchPicker,
  type SearchPickerLabels,
} from "@/components/search-picker";
import { ItemName } from "@/components/table-parts";
import {
  Alert,
  Button,
  Card,
  cx,
  Input,
  Table,
  linkClass,
  Td,
  Textarea,
  Th,
} from "@/components/ui";
import { cartonsForShare } from "@/lib/consulta-rounds";
import type { RecipientCheck } from "@/lib/purchase-recipients";
import {
  mergeDates,
  mergePieces,
  splitByDates,
  type BlockDemand,
} from "@/lib/strategy-blocks";
import { addDaysIso } from "@/lib/workflow/request-schedule";
import {
  sendStrategyBlockAction,
  type StrategySendState,
} from "../../actions/purchase-demand";
import {
  fetchRecipientCheck,
  RecipientRow,
  type PartnerLoginSetup,
  type RecipientTexts,
} from "./recipient-row";

/*
 * Bloco da Estratégia de compra (dono, 23/12/2026; docs/PURCHASE_DEMAND.md,
 * "Reposição em blocos por fornecedor e família"): cada linha é um produto,
 * cada coluna uma programação de compra (a data das reposições). O Comprador
 * marca as programações, acerta datas e quantidades até os containers
 * fecharem e abre a cotação com os parceiros marcados.
 */

export interface StrategyBlockRow {
  productId: string;
  name: string;
  sku: string | null;
  photoId: string | null;
  /** Preço da reposição (só para quem vê o preço de compra). */
  price: string | null;
  masterQty: number | null;
  cbmPerCarton: number | null;
  /** Peças em cada programação, como vieram das reposições. */
  pieces: number[];
}

export interface StrategyBlockTexts extends RecipientTexts {
  product: string;
  price: string;
  share: string;
  shareOf: string;
  varies: string;
  roundN: string;
  noDate: string;
  include: string;
  dateOf: string;
  past: string;
  /** "{n} reposição(ões)" */
  demandsN: string;
  cartons: string;
  pieces: string;
  noBox: string;
  total: string;
  cbm: string;
  containers: string;
  hint: string;
  firstDate: string;
  interval: string;
  applyDates: string;
  partial: string;
  outside: string;
  recipientsTitle: string;
  supplierBadge: string;
  /** Marcar e desmarcar todos (dono, 28/12/2026). */
  markAll: string;
  unmarkAll: string;
  noSupplier: string;
  others: string;
  added: string;
  search: string;
  missingRecipient: string;
  noOkRecipient: string;
  nothing: string;
  summary: string;
  note: string;
  submit: string;
  working: string;
  picker: SearchPickerLabels;
  intl: string;
}

const INITIAL: StrategySendState = {
  ok: false,
  error: null,
  message: null,
  at: null,
};
const FORM_ID = "strategy-block-form";

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (all, key: string) =>
    key in values ? String(values[key]) : all,
  );

export function StrategyBlockEditor({
  blockKey,
  demands,
  rows,
  dates,
  today,
  container,
  supplierId,
  otherIds,
  checks: initialChecks,
  canChoose,
  partnerLogin,
  texts,
  composition,
  gate,
}: {
  blockKey: string;
  demands: BlockDemand[];
  rows: StrategyBlockRow[];
  /** As datas das reposições, em ordem; vazia = sem data. */
  dates: string[];
  today: string;
  container: { code: string; capacityCbm: number } | null;
  supplierId: string | null;
  otherIds: string[];
  checks: Record<string, RecipientCheck>;
  canChoose: boolean;
  partnerLogin: PartnerLoginSetup | null;
  texts: StrategyBlockTexts;
  composition: ContainerCompositionLabels;
  gate: OccupancyGateLabels;
}) {
  const [state, formAction, pending] = useActionState(
    sendStrategyBlockAction,
    INITIAL,
  );
  // A programação cuja data já passou começa desmarcada: vale com data nova.
  const [columns, setColumns] = useState(() =>
    dates.map((date) => ({
      from: date,
      to: date,
      on: date ? date >= today : dates.length === 1,
    })),
  );
  const [qty, setQty] = useState<Record<string, number[]>>(() =>
    Object.fromEntries(rows.map((r) => [r.productId, r.pieces])),
  );
  const [shareEdit, setShareEdit] = useState<Record<string, string>>({});
  const [firstDate, setFirstDate] = useState("");
  const [interval, setIntervalDays] = useState("30");
  const [note, setNote] = useState("");
  const [checks, setChecks] = useState(initialChecks);
  const [checking, setChecking] = useState<string[]>([]);
  const [loginOpen, setLoginOpen] = useState<string[]>([]);
  const [extra, setExtra] = useState<string[]>([]);
  const [recipients, setRecipients] = useState<string[]>(() =>
    supplierId && initialChecks[supplierId]?.ok ? [supplierId] : [],
  );

  const num = (n: number, max = 0) =>
    n.toLocaleString(texts.intl, { maximumFractionDigits: max });
  const onIndexes = columns.flatMap((c, i) => (c.on ? [i] : []));
  const split = useMemo(
    () =>
      splitByDates(
        demands,
        new Set(columns.filter((c) => c.on).map((c) => c.from)),
      ),
    [demands, columns],
  );
  // Só entra o produto com reposição inteira nas programações marcadas.
  const available = useMemo(
    () => new Set(split.whole.map((d) => d.productId)),
    [split],
  );
  const piecesOn = (r: StrategyBlockRow) =>
    onIndexes.map((i) => qty[r.productId][i]);
  const planned = rows.filter(
    (r) => available.has(r.productId) && piecesOn(r).some((n) => n > 0),
  );
  const plannedIds = new Set(planned.map((r) => r.productId));
  const partial = split.partial.filter((d) => plannedIds.has(d.productId));
  const taken = split.whole.filter((d) => plannedIds.has(d.productId));
  const toDates = onIndexes.map((i) => columns[i].to);
  // Duas programações na mesma data são uma entrega: enchem juntas.
  const merged = mergeDates(toDates);
  const loads = planned.map((r) => ({
    key: r.productId,
    name: [r.sku, r.name].filter(Boolean).join(" · "),
    masterCartonQty: r.masterQty,
    cbmPerCarton: r.cbmPerCarton,
    pieces: mergePieces(toDates, merged, piecesOn(r)),
    containerCode: container?.code ?? null,
    capacityCbm: container?.capacityCbm ?? null,
  }));

  const cartonsOf = (r: StrategyBlockRow, n: number) =>
    r.masterQty ? Math.ceil(n / r.masterQty - 1e-9) : null;
  const cbmOf = (r: StrategyBlockRow, n: number) =>
    (cartonsOf(r, n) ?? 0) * (r.cbmPerCarton ?? 0);
  const cbmOfColumn = (i: number) =>
    planned.reduce((sum, r) => sum + cbmOf(r, qty[r.productId][i]), 0);

  const setColumn = (i: number, patch: Partial<(typeof columns)[number]>) =>
    setColumns((prev) =>
      prev.map((c, x) => (x === i ? { ...c, ...patch } : c)),
    );
  const setPieces = (r: StrategyBlockRow, i: number, n: number) =>
    setQty((prev) => ({
      ...prev,
      [r.productId]: prev[r.productId].map((q, x) => (x === i ? n : q)),
    }));
  /** O % do container vale para as programações em que o produto entra. */
  const setShare = (r: StrategyBlockRow, raw: string) => {
    setShareEdit((prev) => ({ ...prev, [r.productId]: raw }));
    if (!container || !r.masterQty) return;
    const cartons = cartonsForShare(
      Number(raw.replace(",", ".").replace(/[^\d.]/g, "")),
      container.capacityCbm,
      r.cbmPerCarton,
    );
    if (cartons === null) return;
    const target = onIndexes.filter((i) => r.pieces[i] > 0);
    setQty((prev) => ({
      ...prev,
      [r.productId]: prev[r.productId].map((q, i) =>
        target.includes(i) ? cartons * r.masterQty! : q,
      ),
    }));
  };
  /** Nulo: sem caixa ou CBM; vazio: varia entre as programações. */
  const shareOf = (r: StrategyBlockRow): string | null => {
    if (!container || !r.masterQty || !r.cbmPerCarton) return null;
    const shares = new Set(
      piecesOn(r)
        .filter((n) => n > 0)
        .map((n) => num((cbmOf(r, n) / container.capacityCbm) * 100, 1)),
    );
    return shares.size === 1 ? [...shares][0] : "";
  };
  const applyDates = () => {
    const days = Math.max(0, Number(interval) || 0);
    if (!firstDate) return;
    let n = 0;
    setColumns((prev) =>
      prev.map((c) =>
        c.on ? { ...c, to: addDaysIso(firstDate, days * n++) } : c,
      ),
    );
  };

  const mark = (id: string, on: boolean) =>
    setRecipients((prev) =>
      on ? [...new Set([...prev, id])] : prev.filter((x) => x !== id),
    );
  const verify = async (id: string) => {
    setChecking((c) => [...c, id]);
    try {
      const check = await fetchRecipientCheck(id);
      if (check) setChecks((prev) => ({ ...prev, [id]: check }));
      return check;
    } finally {
      setChecking((c) => c.filter((x) => x !== id));
    }
  };
  const recipient = (id: string) => (
    <RecipientRow
      key={id}
      id={id}
      check={checks[id]}
      checking={checking.includes(id)}
      marked={recipients.includes(id)}
      onMark={canChoose ? (on) => mark(id, on) : null}
      badge={id === supplierId ? texts.supplierBadge : null}
      texts={texts}
      partnerLogin={partnerLogin}
      loginOpen={loginOpen.includes(id)}
      onLoginOpen={() => setLoginOpen((prev) => [...new Set([...prev, id])])}
      onLoginCreated={() =>
        void verify(id).then((check) => check?.ok && mark(id, true))
      }
    />
  );

  /** Os que a lista mostra: o do bloco, os da busca e os da Família. */
  const everyone = [
    ...new Set([...(supplierId ? [supplierId] : []), ...extra, ...otherIds]),
  ];

  const problem = !planned.length
    ? texts.nothing
    : partial.length
      ? fill(texts.partial, {
          list: partial.map((d) => `nº ${d.number ?? "—"}`).join(", "),
        })
      : !recipients.length
        ? texts.missingRecipient
        : !recipients.some((id) => checks[id]?.ok)
          ? texts.noOkRecipient
          : null;

  const submit = () => {
    const data = new FormData();
    data.set(
      "payload",
      JSON.stringify({
        key: blockKey,
        demandIds: taken.map((d) => d.id),
        columns: onIndexes.map((i) => ({
          from: columns[i].from,
          to: columns[i].to,
        })),
        rows: planned.map((r) => ({
          productId: r.productId,
          pieces: piecesOn(r),
        })),
        recipientIds: recipients,
        note: note.trim() || null,
      }),
    );
    startTransition(() => formAction(data));
  };

  return (
    <CompositionSourceProvider value={{ loads, dates: merged }}>
      <div className="space-y-4" data-strategy-block={blockKey}>
        <p className="text-xs text-zinc-600">{texts.hint}</p>
        {canChoose ? (
          <div className="flex flex-wrap items-end gap-2 text-xs">
            <label>
              <span className="mb-1 block text-zinc-600">
                {texts.firstDate}
              </span>
              <Input
                type="date"
                dense
                min={today}
                value={firstDate}
                onChange={(e) => setFirstDate(e.target.value)}
                data-strategy-block-first-date
              />
            </label>
            <label>
              <span className="mb-1 block text-zinc-600">{texts.interval}</span>
              <Input
                dense
                inputMode="numeric"
                value={interval}
                onChange={(e) =>
                  setIntervalDays(e.target.value.replace(/\D/g, "").slice(0, 3))
                }
                className="w-20 text-right"
                data-strategy-block-interval
              />
            </label>
            <Button
              type="button"
              variant="secondary"
              onClick={applyDates}
              disabled={!firstDate || !onIndexes.length}
              data-strategy-block-apply-dates
            >
              {texts.applyDates}
            </Button>
          </div>
        ) : null}

        <Table dense tableClassName="min-w-max" data-strategy-block-table>
          <thead>
            <tr>
              <Th className="align-bottom">{texts.product}</Th>
              {rows.some((r) => r.price) ? (
                <Th className="align-bottom">{texts.price}</Th>
              ) : null}
              <Th className="text-right align-bottom">{texts.share}</Th>
              {columns.map((c, i) => {
                const numbers = demands
                  .filter((d) => d.rounds.some((r) => r.date === c.from))
                  .map((d) => `nº ${d.number ?? "—"}`);
                const label = fill(texts.roundN, { n: i + 1 });
                const past = !!c.to && c.to < today;
                return (
                  <Th
                    key={c.from || "none"}
                    className={cx("text-right", !c.on && "opacity-70")}
                    data-strategy-block-column={c.from || "none"}
                    data-strategy-block-column-on={c.on ? "1" : "0"}
                  >
                    <label className="flex items-center justify-end gap-1.5">
                      <input
                        type="checkbox"
                        checked={c.on}
                        disabled={!canChoose}
                        onChange={(e) => setColumn(i, { on: e.target.checked })}
                        className="h-3.5 w-3.5 accent-brand-600 pointer-coarse:h-5 pointer-coarse:w-5"
                        aria-label={fill(texts.include, { round: label })}
                      />
                      {label}
                    </label>
                    <Input
                      type="date"
                      dense
                      form={FORM_ID}
                      // Fora da cotação, a data antiga não trava o envio.
                      min={c.on ? today : undefined}
                      required={c.on && onIndexes.length > 1}
                      disabled={!canChoose}
                      value={c.to}
                      onChange={(e) =>
                        setColumn(i, {
                          to: e.target.value,
                          // Data nova que vale: a programação entra.
                          on: c.on || e.target.value >= today,
                        })
                      }
                      aria-label={fill(texts.dateOf, { round: label })}
                      className="mt-1 ml-auto w-36 font-normal"
                    />
                    <span
                      className="block font-normal normal-case text-zinc-500"
                      title={numbers.join(", ")}
                    >
                      {fill(texts.demandsN, { n: numbers.length })}
                    </span>
                    {past ? (
                      <span className="block font-normal normal-case text-amber-700">
                        {texts.past}
                      </span>
                    ) : !c.to ? (
                      <span className="block font-normal normal-case text-amber-700">
                        {texts.noDate}
                      </span>
                    ) : null}
                  </Th>
                );
              })}
              <Th className="text-right align-bottom">{texts.total}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const inside = available.has(r.productId);
              const share = shareOf(r);
              const values = piecesOn(r);
              const total = inside ? values.reduce((s, n) => s + n, 0) : 0;
              return (
                <tr
                  key={r.productId}
                  className={cx(!plannedIds.has(r.productId) && "bg-zinc-50")}
                  data-strategy-block-row={r.productId}
                >
                  <Td>
                    <span className="flex max-w-80 items-start gap-2">
                      {r.photoId ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/files/${r.photoId}?thumb=1`}
                          alt=""
                          loading="lazy"
                          className="h-8 w-8 shrink-0 rounded object-cover ring-1 ring-zinc-200"
                        />
                      ) : null}
                      <ItemName
                        name={r.name}
                        href={`/app/products/${r.productId}`}
                        code={r.sku}
                      >
                        {!r.masterQty || !r.cbmPerCarton ? (
                          <span className="block text-xs text-amber-700">
                            {texts.noBox}
                          </span>
                        ) : null}
                        {!inside && onIndexes.length ? (
                          <span className="block text-xs text-zinc-500">
                            {texts.outside}
                          </span>
                        ) : null}
                      </ItemName>
                    </span>
                  </Td>
                  {rows.some((x) => x.price) ? (
                    <Td className="whitespace-nowrap">{r.price ?? "—"}</Td>
                  ) : null}
                  <Td className="text-right whitespace-nowrap">
                    {share === null || !inside ? (
                      "—"
                    ) : canChoose ? (
                      <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={shareEdit[r.productId] ?? share}
                          placeholder={texts.varies}
                          onChange={(e) => setShare(r, e.target.value)}
                          onBlur={() =>
                            setShareEdit((prev) => {
                              const next = { ...prev };
                              delete next[r.productId];
                              return next;
                            })
                          }
                          aria-label={fill(texts.shareOf, { product: r.name })}
                          className="w-16 rounded-md border border-zinc-300 px-1.5 py-1 text-right text-sm tabular-nums"
                          data-strategy-block-share={r.productId}
                        />
                        %
                      </span>
                    ) : (
                      <span className="tabular-nums">
                        {share ? `${share}%` : texts.varies}
                      </span>
                    )}
                  </Td>
                  {columns.map((c, i) => {
                    const n = qty[r.productId][i];
                    const cartons = cartonsOf(r, n);
                    const editable = canChoose && c.on && inside;
                    const main = cartons ?? n;
                    return (
                      <Td
                        key={c.from || "none"}
                        className={cx("text-right", !c.on && "text-zinc-400")}
                      >
                        {editable ? (
                          <input
                            type="text"
                            inputMode="numeric"
                            value={String(main)}
                            onChange={(e) => {
                              const typed = Math.min(
                                Number(e.target.value.replace(/\D/g, "")) || 0,
                                1_000_000,
                              );
                              setPieces(r, i, typed * (r.masterQty ?? 1));
                            }}
                            aria-label={`${r.name} ${fill(texts.roundN, { n: i + 1 })}`}
                            className="w-20 rounded-md border border-zinc-300 px-2 py-1 text-right text-sm tabular-nums"
                            data-strategy-block-cell={`${r.productId}:${i}`}
                          />
                        ) : (
                          <span className="tabular-nums">
                            {n ? num(main) : "—"}
                          </span>
                        )}
                        {n ? (
                          <span className="block text-xs text-zinc-500 tabular-nums">
                            {cartons === null
                              ? texts.pieces
                              : `${num(n)} ${texts.pieces}`}
                          </span>
                        ) : null}
                      </Td>
                    );
                  })}
                  <Td className="text-right tabular-nums">
                    {num(total)}
                    {r.masterQty && total ? (
                      <span className="block text-xs text-zinc-500">
                        {num(
                          values.reduce(
                            (s, n) => s + (cartonsOf(r, n) ?? 0),
                            0,
                          ),
                        )}{" "}
                        {texts.cartons}
                      </span>
                    ) : null}
                  </Td>
                </tr>
              );
            })}
            <tr className="bg-zinc-50 font-medium">
              <Td>{texts.cbm}</Td>
              {rows.some((r) => r.price) ? <Td /> : null}
              <Td />
              {columns.map((c, i) => (
                <Td
                  key={c.from || "none"}
                  className="text-right tabular-nums"
                  data-strategy-block-cbm={i}
                >
                  {c.on ? num(cbmOfColumn(i), 2) : "—"}
                  {c.on && container ? (
                    <span className="block text-xs font-normal text-zinc-500">
                      {fill(texts.containers, {
                        n: num(cbmOfColumn(i) / container.capacityCbm, 2),
                        code: container.code,
                      })}
                    </span>
                  ) : null}
                </Td>
              ))}
              <Td />
            </tr>
          </tbody>
        </Table>

        <ContainerComposition labels={composition} />

        <Card title={texts.recipientsTitle}>
          <div data-strategy-recipients>
            {canChoose && everyone.length > 1 ? (
              <div className="mb-2 flex flex-wrap gap-3 text-xs">
                <button
                  type="button"
                  className={linkClass}
                  onClick={() => setRecipients(everyone)}
                  data-strategy-block-mark-all
                >
                  {fill(texts.markAll, { n: everyone.length })}
                </button>
                <button
                  type="button"
                  className={linkClass}
                  onClick={() => setRecipients([])}
                  data-strategy-block-unmark-all
                >
                  {texts.unmarkAll}
                </button>
              </div>
            ) : null}
            {supplierId ? (
              <ul>{recipient(supplierId)}</ul>
            ) : (
              <p className="text-xs text-amber-800">{texts.noSupplier}</p>
            )}
            {extra.length ? (
              <div className="mt-2">
                <p className="text-xs font-medium text-zinc-700">
                  {texts.added}
                </p>
                <ul className="divide-y divide-zinc-100">
                  {extra.map(recipient)}
                </ul>
              </div>
            ) : null}
            {otherIds.length ? (
              <details className="mt-2" data-strategy-block-others>
                <summary className="cursor-pointer text-xs font-medium text-zinc-700">
                  {fill(texts.others, { n: otherIds.length })}
                </summary>
                <ul className="divide-y divide-zinc-100">
                  {otherIds.map(recipient)}
                </ul>
              </details>
            ) : null}
            {canChoose ? (
              <div className="mt-2 max-w-md">
                <p className="mb-1 text-xs text-zinc-600">{texts.search}</p>
                <SearchPicker
                  endpoint="/api/parties/search?type=supplier&also=trading,supplier_partner,factory&active=1"
                  marker="strategy-recipient-picker"
                  kind="quote"
                  dense
                  labels={texts.picker}
                  ariaLabel={texts.search}
                  onChoose={(o) => {
                    if (!o) return;
                    mark(o.id, true);
                    if (o.id !== supplierId && !otherIds.includes(o.id))
                      setExtra((prev) => [...new Set([...prev, o.id])]);
                    if (!checks[o.id]) void verify(o.id);
                  }}
                />
              </div>
            ) : null}
          </div>
        </Card>

        {/* Só o envio é formulário: o login do parceiro, acima, tem o dele. */}
        {canChoose ? (
          <Card>
            <form
              id={FORM_ID}
              onSubmit={(e) => {
                e.preventDefault();
                if (!pending && !problem) submit();
              }}
              className="space-y-3"
            >
              <p className="text-sm text-zinc-800" data-strategy-block-summary>
                {fill(texts.summary, {
                  products: planned.length,
                  rounds: merged.length,
                  demands: taken.length,
                  left: demands.length - taken.length,
                })}
              </p>
              {problem ? (
                <p
                  className="text-sm font-medium text-amber-800"
                  data-strategy-block-problem
                >
                  {problem}
                </p>
              ) : null}
              {state.error && !pending ? (
                <Alert tone="danger">
                  <span data-strategy-send-error={state.error}>
                    {state.message}
                  </span>
                </Alert>
              ) : null}
              <label className="block text-xs">
                <span className="mb-1 block font-medium text-zinc-700">
                  {texts.note}
                </span>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  maxLength={2000}
                />
              </label>
              <Button
                type="submit"
                disabled={pending || !!problem}
                data-occupancy-gate
                data-strategy-block-send
              >
                {pending ? texts.working : texts.submit}
              </Button>
            </form>
          </Card>
        ) : null}
      </div>
      <ContainerOccupancyGate formId={FORM_ID} labels={gate} />
    </CompositionSourceProvider>
  );
}
