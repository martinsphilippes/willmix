import Link from "next/link";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { StepProductRow } from "@/lib/services/step-products";
import { LANE_TONE, type ProductNow } from "@/lib/step-products";
import { turnTone, turnWaitingKey } from "@/lib/turn";
import { pinnedColumns } from "./pinned-columns";
import { PhotoGallery } from "./photo-gallery";
import { galleryProps } from "./photo-gallery-props";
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

export function StepProductsTable({
  t,
  rows,
  lanes,
  current = null,
}: {
  t: Translate;
  rows: StepProductRow[];
  /** Os itens do passo, na ordem das colunas. */
  lanes: readonly string[];
  /** O produto aberto agora (realçado). */
  current?: string | null;
}) {
  if (!rows.length) return null;
  const shownLanes = lanes.filter((lane) =>
    rows.some((r) => r.lanes[lane] && r.lanes[lane] !== "none"),
  );
  const pin = pinnedColumns(["3rem", "2.5rem", "14rem"]);
  const nowrap = "whitespace-nowrap";
  return (
    <Card title={t("stepProducts.title")}>
      <p className="mb-2 text-sm text-zinc-600">{t("stepProducts.hint")}</p>
      <div data-step-products>
        <Table>
          <thead>
            <tr>
              <Th className={pin.cell(0, true)} style={pin.style(0)}>
                {t("stepProducts.col.photo")}
              </Th>
              <Th className={pin.cell(1, true)} style={pin.style(1)}>
                {t("stepProducts.col.number")}
              </Th>
              <Th className={pin.cell(2, true)} style={pin.style(2)}>
                {t("stepProducts.col.product")}
              </Th>
              <Th className={nowrap}>{t("stepProducts.col.status")}</Th>
              <Th>{t("stepProducts.col.now")}</Th>
              <Th className={nowrap}>{t("stepProducts.col.due")}</Th>
              {shownLanes.map((lane) => (
                <Th key={lane} className={nowrap} data-step-product-lane={lane}>
                  {t(`stepProducts.lane.${lane}` as DictionaryKey)}
                </Th>
              ))}
              <Th className={nowrap}>{t("stepProducts.col.progress")}</Th>
              <Th>
                <span className="sr-only">{t("stepProducts.open")}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isCurrent = r.itemId === current;
              return (
                <tr
                  key={r.itemId}
                  className={cx(
                    rowClass,
                    pin.row,
                    isCurrent && "bg-brand-50/60",
                  )}
                  data-step-product={r.itemId}
                  data-step-product-mine={r.mine ? "1" : "0"}
                  data-current={isCurrent ? "1" : undefined}
                >
                  <Td className={pin.cell(0)} style={pin.style(0)}>
                    <div style={pin.box(0)}>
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
                    className={cx(pin.cell(1), "tabular-nums font-medium")}
                    style={pin.style(1)}
                  >
                    <div style={pin.box(1)}>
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
                  <Td className={pin.cell(2)} style={pin.style(2)}>
                    <div style={pin.box(2)} className="whitespace-normal">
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
                      </Td>
                    );
                  })}
                  <Td className={cx(nowrap, "tabular-nums")}>
                    {t("stepProducts.progress", {
                      done: String(r.done),
                      total: String(r.total),
                    })}
                  </Td>
                  <Td className="text-right">
                    <OpenLink
                      href={r.href}
                      label={t("stepProducts.open")}
                      data-step-product-open
                    />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </div>
    </Card>
  );
}
