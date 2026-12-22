import Link from "next/link";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { LaneValue, StepProductRow } from "@/lib/services/step-products";
import { LANE_TONE, type ProductNow } from "@/lib/step-products";
import { bulkFillKind } from "@/lib/step-bulk-fill";
import {
  BulkFillButton,
  BulkFillScope,
  BulkSelectAll,
  BulkSelectionBar,
  BulkSelectRow,
  type BulkFillLabels,
} from "./step-bulk-fill";
import { turnTone, turnWaitingKey } from "@/lib/turn";
import { pinnedColumns } from "./pinned-columns";
import { PhotoGallery } from "./photo-gallery";
import { galleryProps } from "./photo-gallery-props";
import { StepTouchHeads, StepTouchTds } from "./step-touch-cells";
import type { StepTouchCells } from "@/lib/services/step-touch";
import { ProductChatButton, type ProductChatLabels } from "./product-chat";
import { ChatOpenButton } from "./chat-open-button";
import { ActionsTd, ActionsTh } from "./table-parts";
import {
  Badge,
  Card,
  OpenLink,
  Table,
  Td,
  Th,
  cx,
  formatDate,
  rowClass,
} from "./ui";

/*
 * Produtos do pedido no passo (dono, 05/12/2026; docs/FLOW_MENU.md, "Pedido,
 * depois produto"): a tabela padrão com Foto, Nº e Produto fixos à esquerda
 * (como os produtos da Consulta), de quem é a vez, o prazo, cada item do
 * passo numa coluna e a situação; o produto abre a tela só dele.
 */

/** "Aprovar ou devolver a arte"; na espera, "Espera: Enviar o die cut". */
export function NowText({ t, now }: { t: Translate; now: ProductNow }) {
  if (now.state === "done" || !now.action)
    return <span className="text-zinc-500">{t("stepProducts.now.done")}</span>;
  const action = t(`stepProducts.action.${now.action}` as DictionaryKey);
  return (
    <span
      className={cx(
        now.state === "todo" ? "font-semibold text-zinc-900" : "text-zinc-700",
      )}
    >
      {now.state === "waiting"
        ? t("stepProducts.now.waitingFor", { action })
        : action}
      {now.returned ? (
        <span className="ml-1 font-medium text-red-700">
          · {t("stepProducts.now.returned")}
        </span>
      ) : null}
    </span>
  );
}

/**
 * O que foi preenchido na célula concluída (dono, 17/12/2026), embaixo do
 * "Concluído": a foto em miniatura (a galeria do portal, a principal
 * primeiro), o arquivo que não é foto (o link) ou o texto.
 */
function LaneValueView({
  t,
  label,
  value,
}: {
  t: Translate;
  label: string;
  value: LaneValue;
}) {
  return (
    <div
      className="mt-1 flex max-w-[10rem] flex-wrap items-center gap-1 whitespace-normal text-xs text-zinc-700"
      data-step-product-value={
        value.images.length ? "image" : value.file ? "file" : "text"
      }
    >
      {value.images.length ? (
        <PhotoGallery
          name={label}
          className="h-9 w-9"
          {...galleryProps(
            t,
            value.images.map((id) => ({ documentId: id, kind: null })),
          )}
        />
      ) : null}
      {value.file ? (
        <a
          href={`/api/files/${value.file.id}`}
          target="_blank"
          rel="noopener"
          className="truncate text-brand-700 underline"
          title={value.file.name}
        >
          {value.file.name}
        </a>
      ) : null}
      {value.text ? (
        <span className="font-medium tabular-nums text-zinc-900">
          {value.text}
        </span>
      ) : null}
    </div>
  );
}

/** Textos da caixa do preenchimento em massa, no idioma de quem vê. */
function bulkLabels(t: Translate): BulkFillLabels {
  return {
    button: t("bulkFill.button"),
    buttonHint: t("bulkFill.buttonHint"),
    title: t("bulkFill.title"),
    close: t("bulkFill.close"),
    applies: t("bulkFill.applies"),
    skipped: t("bulkFill.skipped"),
    none: t("bulkFill.none"),
    apply: t("bulkFill.apply"),
    sending: t("requirement.sending"),
    // Por coluna (pedido mínimo em peças, prazo em dias).
    number: "",
    photo: t("requirement.photo.add"),
    file: t("requirement.file.add"),
    uploading: t("photo.uploading"),
    failed: t("photo.failed"),
    fileUploading: t("requirement.file.uploading"),
    fileTooBig: t("requirement.file.tooBig"),
    fileServerOnly: t("requirement.file.serverOnly"),
    fileFailed: t("requirement.file.failed"),
  };
}

/** Textos da conversa do produto, no idioma de quem vê. */
function productChatLabels(t: Translate, name: string): ProductChatLabels {
  return {
    intl: t.intl,
    open: t("productChat.open"),
    title: t("productChat.title", { name }),
    hint: t("productChat.hint"),
    empty: t("productChat.empty"),
    placeholder: t("productChat.placeholder"),
    send: t("productChat.send"),
    sending: t("productChat.sending"),
    close: t("productChat.close"),
    loading: t("productChat.loading"),
    error: t("productChat.error"),
    noAgency: t("productChat.noAgency"),
    attach: t("productChat.attach"),
    uploading: t("productChat.uploading"),
    fileError: t("productChat.fileError"),
    side: {
      wellmix: t("productChat.side.wellmix"),
      supplier: t("productChat.side.supplier"),
      agency: t("productChat.side.agency"),
    },
  };
}

/** As peças de um produto (e variação) do pedido de amostras nas caixas. */
export interface BoxedUnit {
  variation: string | null;
  ordered: number;
  boxed: number;
  remaining: number;
}

const BOXED_COLUMNS = ["ordered", "boxed", "remaining"] as const;

/** Pedido, Nas caixas ou Falta: o total do produto e, abaixo, por variação. */
function BoxedCell({
  column,
  units,
}: {
  column: (typeof BOXED_COLUMNS)[number];
  units: readonly BoxedUnit[];
}) {
  const total = units.reduce((n, u) => n + u[column], 0);
  return (
    <Td
      className="whitespace-nowrap tabular-nums"
      data-step-product-box={`${column}:${total}`}
    >
      <span
        className={cx(
          "font-medium",
          column === "remaining"
            ? total > 0
              ? "text-amber-700"
              : "text-emerald-700"
            : "text-zinc-900",
        )}
      >
        {units.length ? total : "—"}
      </span>
      {units.length > 1
        ? units.map((u) => (
            <span
              key={u.variation ?? ""}
              className="block text-xs text-zinc-500"
            >
              {u.variation}: {u[column]}
            </span>
          ))
        : null}
    </Td>
  );
}

export function StepProductsTable({
  t,
  rows,
  lanes,
  current = null,
  bulk = null,
  touches = null,
  orderId,
  chat = null,
  firstFills = null,
  boxes = null,
  title = null,
}: {
  t: Translate;
  /**
   * O pedido dos produtos da tabela: sem a conversa do produto (`chat`), o
   * ícone abre a conversa do item do pedido na linha (dono, 21/12/2026, P7).
   */
  orderId: string;
  /**
   * Pedido de amostras (dono, 22/12/2026): as peças do pedido, as que já
   * estão nas caixas e as que faltam, pelo item do pedido.
   */
  boxes?: ReadonlyMap<string, readonly BoxedUnit[]> | null;
  /** Título do quadro, quando a tela numera os blocos. */
  title?: string | null;
  /**
   * Conversa do produto entre a Agência e o Supplier (dono, 17/12/2026,
   * passo Embalagem): o ícone de mensagem ao lado do "Abrir o produto".
   */
  chat?: { orderId: string; stepId: string } | null;
  /**
   * 1º envio ou preenchimento do fornecedor em cada linha (dono,
   * 17/12/2026, passo Embalagem), pelo item do pedido; nulo: sem a coluna.
   */
  firstFills?: ReadonlyMap<string, string> | null;
  rows: StepProductRow[];
  /**
   * 1º acesso e 1º download de cada produto no passo (dono, 17/12/2026;
   * docs/STEP_TOUCHES.md), pelo item do pedido.
   */
  touches?: ReadonlyMap<string, StepTouchCells> | null;
  /** Os itens do passo, na ordem das colunas. */
  lanes: readonly string[];
  /** O produto aberto agora (realçado). */
  current?: string | null;
  /**
   * Preenchimento em massa (dono, 17/12/2026, passo Embalagem): o passo, o
   * pedido e a tela para onde o envio volta (nulo: o quadro Die Cut). Só
   * aparece com alguma coluna a fazer por quem vê.
   */
  bulk?: { stepId: string; orderId: string; returnTo: string | null } | null;
}) {
  if (!rows.length) return null;
  const shownLanes = lanes.filter((lane) =>
    rows.some((r) => r.lanes[lane] && r.lanes[lane] !== "none"),
  );
  // Colunas com preenchimento em massa: as que quem vê tem a fazer.
  const fillable = new Map(
    bulk
      ? shownLanes.flatMap((lane) => {
          const kind = bulkFillKind(bulk.stepId, lane);
          // A fazer, ou concluída e que quem vê pode refazer (dono,
          // 17/12/2026: o massivo também altera o que já foi preenchido).
          const ids = rows
            .filter(
              (r) =>
                r.lanes[lane] === "todo" ||
                (r.lanes[lane] === "done" && r.redo[lane]),
            )
            .map((r) => r.itemId);
          return kind && ids.length ? [[lane, { kind, ids }] as const] : [];
        })
      : [],
  );
  const bulkOn = !!bulk && fillable.size > 0;
  const labels = bulkOn ? bulkLabels(t) : null;
  // Com a caixa de marcar, ela é a primeira coluna fixa.
  const o = bulkOn ? 1 : 0;
  const pin = pinnedColumns(
    bulkOn
      ? ["1.25rem", "3rem", "2.5rem", "14rem"]
      : ["3rem", "2.5rem", "14rem"],
  );
  const nowrap = "whitespace-nowrap";
  const table = (
    <div data-step-products data-step-bulk={bulkOn ? "1" : undefined}>
      {bulkOn ? (
        <BulkSelectionBar
          labels={{
            selected: t("bulkFill.selected"),
            clear: t("bulkFill.clear"),
            hint: t("bulkFill.hint"),
          }}
        />
      ) : null}
      <Table>
        <thead>
          <tr>
            {bulkOn ? (
              <Th className={pin.cell(0, true)} style={pin.style(0)}>
                <BulkSelectAll
                  ids={rows.map((r) => r.itemId)}
                  label={t("bulkFill.selectAll")}
                />
              </Th>
            ) : null}
            <Th className={pin.cell(o, true)} style={pin.style(o)}>
              {t("stepProducts.col.photo")}
            </Th>
            <Th className={pin.cell(o + 1, true)} style={pin.style(o + 1)}>
              {t("stepProducts.col.number")}
            </Th>
            <Th className={pin.cell(o + 2, true)} style={pin.style(o + 2)}>
              {t("stepProducts.col.product")}
            </Th>
            <Th className={nowrap}>{t("stepProducts.col.status")}</Th>
            <Th>{t("stepProducts.col.now")}</Th>
            <Th className={nowrap}>{t("stepProducts.col.due")}</Th>
            {shownLanes.map((lane) => {
              const label = t(`stepProducts.lane.${lane}` as DictionaryKey);
              const f = fillable.get(lane);
              return (
                <Th key={lane} className={nowrap} data-step-product-lane={lane}>
                  <span className="block">{label}</span>
                  {bulk && f && labels ? (
                    <BulkFillButton
                      stepId={bulk.stepId}
                      orderId={bulk.orderId}
                      returnTo={bulk.returnTo}
                      lane={lane}
                      laneLabel={label}
                      kind={f.kind}
                      fillable={f.ids}
                      labels={
                        f.kind === "number"
                          ? {
                              ...labels,
                              number: t(
                                `bulkFill.number.${lane}` as DictionaryKey,
                              ),
                            }
                          : labels
                      }
                    />
                  ) : null}
                </Th>
              );
            })}
            {boxes
              ? BOXED_COLUMNS.map((c) => (
                  <Th key={c} className={nowrap} data-step-product-box-head={c}>
                    {t(`orderShipping.col.${c}` as DictionaryKey)}
                  </Th>
                ))
              : null}
            <Th className={nowrap}>{t("stepProducts.col.progress")}</Th>
            {firstFills ? (
              <Th className={nowrap} data-step-product-first-fill-head>
                <span title={t("stepProducts.col.firstFill.hint")}>
                  {t("stepProducts.col.firstFill")}
                </span>
              </Th>
            ) : null}
            <StepTouchHeads t={t} />
            <ActionsTh label={t("tableParts.actions")} />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isCurrent = r.itemId === current;
            return (
              <tr
                key={r.itemId}
                className={cx(rowClass, pin.row, isCurrent && "bg-brand-50/60")}
                data-step-product={r.itemId}
                data-step-product-mine={r.mine ? "1" : "0"}
                data-current={isCurrent ? "1" : undefined}
              >
                {bulkOn ? (
                  <Td className={pin.cell(0)} style={pin.style(0)}>
                    <div style={pin.box(0)}>
                      <BulkSelectRow
                        id={r.itemId}
                        label={t("bulkFill.select", { name: r.name })}
                      />
                    </div>
                  </Td>
                ) : null}
                <Td className={pin.cell(o)} style={pin.style(o)}>
                  <div style={pin.box(o)}>
                    <PhotoGallery
                      name={r.name}
                      className="h-10 w-10"
                      {...galleryProps(
                        t,
                        r.photoId
                          ? [{ documentId: r.photoId, kind: null }]
                          : [],
                      )}
                    />
                  </div>
                </Td>
                <Td
                  className={cx(pin.cell(o + 1), "tabular-nums font-medium")}
                  style={pin.style(o + 1)}
                >
                  <div style={pin.box(o + 1)}>
                    {/* O nº também abre o produto (dono, 17/12/2026). */}
                    <Link
                      href={r.href}
                      className="text-zinc-900 hover:text-brand-700 hover:underline"
                      data-step-product-number
                    >
                      {r.seq}
                    </Link>
                  </div>
                </Td>
                <Td className={pin.cell(o + 2)} style={pin.style(o + 2)}>
                  <div style={pin.box(o + 2)} className="whitespace-normal">
                    <Link
                      href={r.href}
                      className="font-medium text-zinc-900 hover:text-brand-700 hover:underline"
                      data-step-product-name
                    >
                      {r.name}
                    </Link>
                    {r.code ? (
                      <span className="block font-mono text-xs text-zinc-500">
                        {r.code}
                      </span>
                    ) : null}
                    {isCurrent ? (
                      <span className="mt-1 block">
                        <Badge tone="info">{t("stepProducts.current")}</Badge>
                      </span>
                    ) : null}
                  </div>
                </Td>
                <Td className={nowrap} data-step-product-turn>
                  {r.now.state === "done" || !r.now.party ? (
                    <Badge tone="success">{t("stepProducts.done")}</Badge>
                  ) : (
                    <Badge tone={turnTone(r.now.party)}>
                      {r.now.state === "todo"
                        ? t("turn.waiting.you")
                        : t(turnWaitingKey(r.now.party))}
                    </Badge>
                  )}
                </Td>
                <Td
                  className="min-w-[12rem] text-xs"
                  data-step-product-now={r.now.state}
                >
                  <NowText t={t} now={r.now} />
                </Td>
                <Td
                  className={cx(
                    nowrap,
                    "tabular-nums",
                    r.overdue && "font-semibold text-red-700",
                  )}
                >
                  {r.overdue ? (
                    <Badge tone="danger">{t("common.overdue")}</Badge>
                  ) : r.dueAt ? (
                    formatDate(r.dueAt, t)
                  ) : (
                    "—"
                  )}
                </Td>
                {shownLanes.map((lane) => {
                  const state = r.lanes[lane] ?? "none";
                  return (
                    <Td
                      key={lane}
                      className={nowrap}
                      data-step-product-state={`${lane}:${state}`}
                    >
                      {state === "none" ? (
                        <span className="text-zinc-400">—</span>
                      ) : (
                        <Badge tone={LANE_TONE[state]}>
                          {t(`stepProducts.state.${state}` as DictionaryKey)}
                        </Badge>
                      )}
                      {state === "done" && r.values[lane] ? (
                        <LaneValueView
                          t={t}
                          label={`${r.name} · ${t(`stepProducts.lane.${lane}` as DictionaryKey)}`}
                          value={r.values[lane]!}
                        />
                      ) : null}
                    </Td>
                  );
                })}
                {boxes
                  ? BOXED_COLUMNS.map((c) => (
                      <BoxedCell
                        key={c}
                        column={c}
                        units={boxes.get(r.itemId) ?? []}
                      />
                    ))
                  : null}
                <Td className={cx(nowrap, "tabular-nums")}>
                  {t("stepProducts.progress", {
                    done: String(r.done),
                    total: String(r.total),
                  })}
                </Td>
                {firstFills ? (
                  <Td
                    className={cx(nowrap, "tabular-nums")}
                    data-step-product-first-fill
                  >
                    {firstFills.get(r.itemId)
                      ? formatDate(firstFills.get(r.itemId)!, t)
                      : "—"}
                  </Td>
                ) : null}
                <StepTouchTds t={t} cells={touches?.get(r.itemId)} />
                <ActionsTd>
                  {/* P7: a conversa de cada produto na linha. Nos passos da
                      arte, a conversa do produto entre a Agência e o
                      Supplier; nos outros, a do item do pedido. */}
                  {chat ? (
                    <ProductChatButton
                      orderId={chat.orderId}
                      orderItemId={r.itemId}
                      stepId={chat.stepId}
                      labels={productChatLabels(t, r.name)}
                    />
                  ) : (
                    <ChatOpenButton
                      target={{ orderId, orderItemId: r.itemId }}
                      label={`${t("chat.openItem")}: ${r.name}`}
                    />
                  )}
                  <OpenLink
                    href={r.href}
                    label={t("stepProducts.open")}
                    data-step-product-open
                  />
                </ActionsTd>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
  return (
    <Card title={title ?? t("stepProducts.title")}>
      <p className="mb-2 text-sm text-zinc-600">{t("stepProducts.hint")}</p>
      {bulkOn ? <BulkFillScope>{table}</BulkFillScope> : table}
    </Card>
  );
}
