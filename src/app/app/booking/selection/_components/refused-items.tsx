import Link from "next/link";
import type { Translate } from "@/i18n";
import type { SelectionRow } from "@/lib/services/supplier-requests";
import { RestoreBookingItemButton } from "@/components/booking-restore-item";
import { TableTools } from "@/components/table-tools";
import { Empty, formatDate, linkClass, Td, Th } from "@/components/ui";
import { CellText } from "@/components/cell-text";
import type { StepTouchCells } from "@/lib/services/step-touch";
import { StepTouchHeads, StepTouchTds } from "@/components/step-touch-cells";

/*
 * Aba Recusados da Seleção de itens (dono, 08/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Recusar na Seleção e aba Recusados"): os itens
 * recusados (na aba Itens ou na tela do book) e os que não foram o escolhido
 * numa comparação (dono, 08/12/2026), com o motivo, quando e quem, e
 * o "Devolver à seleção" de cada um, que o devolve para a aba Itens.
 */
export function RefusedItems({
  t,
  rows,
  total,
  userNames,
  filtered,
  touches,
}: {
  t: Translate;
  rows: SelectionRow[];
  total: number;
  /** Nome de quem recusou, pelo id do login. */
  userNames: Map<string, string>;
  filtered: boolean;
  /**
   * 1º acesso e 1º download de cada item no passo Seleção (dono,
   * 17/12/2026; docs/STEP_TOUCHES.md), pelo id do item.
   */
  touches?: Map<string, StepTouchCells> | null;
}) {
  if (!rows.length)
    return (
      <Empty>
        {filtered
          ? t("supplierRequests.selection.empty")
          : t("selectionRefuse.empty")}
      </Empty>
    );
  const labels = {
    action: t("bookWork.restore"),
    pending: t("bookWork.restore.pending"),
    ask: t("bookWork.restore.ask"),
    offline: t("bookingLots.bulk.offline"),
  };
  const col = (k: string) =>
    t(`supplierRequests.selection.col.${k}` as Parameters<Translate>[0]);
  return (
    <div className="space-y-2" data-selection-refused={total}>
      <p className="text-sm text-zinc-600">{t("selectionRefuse.hint")}</p>
      {/* A busca da tela vale para os recusados: a tabela não tem a dela
          (dono, 21/12/2026, P3: uma busca só por tela). */}
      <TableTools dense tableClassName="min-w-0" searchable={false}>
        <thead>
          <tr>
            <Th>
              <CellText max="">{col("photo")}</CellText>
            </Th>
            <Th>
              <CellText max="">{col("item")}</CellText>
            </Th>
            <Th>
              <CellText max="">{col("factoryCode")}</CellText>
            </Th>
            <Th>
              <CellText max="">{col("supplier")}</CellText>
            </Th>
            <Th>
              <CellText max="">{col("booking")}</CellText>
            </Th>
            <Th>
              <CellText max="">{t("selectionRefuse.col.reason")}</CellText>
            </Th>
            <Th>
              <CellText max="">{t("selectionRefuse.col.at")}</CellText>
            </Th>
            <Th>
              <CellText max="">{t("selectionRefuse.col.by")}</CellText>
            </Th>
            <StepTouchHeads t={t} />
            <Th>
              <span className="sr-only">{labels.action}</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ item, lot, supplierLabel }) => (
            <tr key={item.id} data-selection-refused-item={item.id}>
              <Td>
                {item.photoDocumentId ? (
                  <a
                    href={`/api/files/${item.photoDocumentId}`}
                    target="_blank"
                    rel="noopener"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- arquivo privado servido por /api/files com sessão */}
                    <img
                      src={`/api/files/${item.photoDocumentId}`}
                      alt=""
                      loading="lazy"
                      className="h-12 w-12 rounded border border-zinc-200 object-cover"
                    />
                  </a>
                ) : (
                  <span className="text-zinc-400">—</span>
                )}
              </Td>
              <Td>
                <span className="block max-w-64 min-w-44 whitespace-normal font-medium">
                  {item.description ?? item.productName ?? "—"}
                </span>
              </Td>
              <Td>
                <CellText>{item.factoryItemCode ?? "—"}</CellText>
              </Td>
              <Td>
                <CellText>{supplierLabel || "—"}</CellText>
              </Td>
              <Td>
                <Link
                  href={`/app/booking/lots/${lot.id}`}
                  className={linkClass}
                >
                  {t("selectionRefuse.book", { n: lot.number })}
                </Link>
              </Td>
              <Td data-selection-refused-reason>
                <CellText>
                  {item.refusedAt
                    ? t("selectionRefuse.reason.refused")
                    : t("selectionRefuse.reason.notChosen")}
                </CellText>
              </Td>
              <Td className="whitespace-nowrap">
                <CellText>
                  {formatDate(item.refusedAt ?? item.workedAt, t)}
                </CellText>
              </Td>
              <Td>
                <CellText>
                  {(() => {
                    const by = item.refusedAt
                      ? item.refusedByUserId
                      : item.workedByUserId;
                    return (by && userNames.get(by)) || "—";
                  })()}
                </CellText>
              </Td>
              <StepTouchTds t={t} cells={touches?.get(item.id)} />
              <Td className="text-right">
                <RestoreBookingItemButton
                  itemId={item.id}
                  lotId={item.lotId}
                  labels={labels}
                />
              </Td>
            </tr>
          ))}
        </tbody>
      </TableTools>
      {total > rows.length ? (
        <p className="text-xs text-zinc-500">
          {t("supplierRequests.selection.truncated", {
            shown: rows.length,
            n: total,
          })}
        </p>
      ) : null}
    </div>
  );
}
