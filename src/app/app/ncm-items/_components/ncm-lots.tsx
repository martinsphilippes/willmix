import type { Translate } from "@/i18n";
import { SubmitButton } from "@/components/submit-button";
import { ActionsTd, ActionsTh } from "@/components/table-parts";
import { Badge, Card, Table, Td, Th } from "@/components/ui";
import { formatDateTime } from "@/lib/dates";
import type { NcmLotRow } from "@/lib/services/booking-ncm";
import {
  releaseNcmLotAction,
  startNcmLotAction,
} from "../../actions/booking-ncm";

/*
 * Com mais de um despachante (dono, 23/12/2026; docs/BOOKING.md, "Trava do
 * NCM por book"): os books da fila, com quem está cada um, e o Iniciar
 * trabalho. Com um despachante só, esta tabela não aparece.
 */
export function NcmLots({ t, rows }: { t: Translate; rows: NcmLotRow[] }) {
  return (
    <div className="mb-4" data-ncm-lots>
      <Card title={t("bookingNcm.lots.title", { n: rows.length })}>
        <p className="mb-3 max-w-4xl text-sm text-zinc-600">
          {t("bookingNcm.lots.hint")}
        </p>
        <Table dense searchable={false}>
          <thead>
            <tr>
              <Th>{t("bookingNcm.desk.colBook")}</Th>
              <Th>{t("bookingNcm.desk.itemType")}</Th>
              <Th>{t("bookingNcm.lots.pending")}</Th>
              <Th>{t("bookingNcm.lots.who")}</Th>
              <Th>{t("bookingNcm.lots.since")}</Th>
              <ActionsTh label={t("tableParts.actions")} />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.lotId} data-ncm-lot={row.lotNumber}>
                <Td>{row.lotNumber}</Td>
                <Td>{row.itemType ?? "—"}</Td>
                <Td>{row.pending}</Td>
                <Td>
                  {row.holderName ? (
                    <Badge tone="info">{row.holderName}</Badge>
                  ) : (
                    <Badge tone="warning">{t("bookingNcm.lots.free")}</Badge>
                  )}
                </Td>
                <Td>
                  {row.lockedAt ? formatDateTime(row.lockedAt, t.intl) : "—"}
                </Td>
                <ActionsTd>
                  {row.canStart ? (
                    <form action={startNcmLotAction}>
                      <input type="hidden" name="lotId" value={row.lotId} />
                      <SubmitButton data-ncm-lot-start>
                        {t("bookingNcm.lots.start")}
                      </SubmitButton>
                    </form>
                  ) : null}
                  {row.canRelease ? (
                    <form action={releaseNcmLotAction}>
                      <input type="hidden" name="lotId" value={row.lotId} />
                      <SubmitButton variant="secondary" data-ncm-lot-release>
                        {t("bookingNcm.lots.release")}
                      </SubmitButton>
                    </form>
                  ) : null}
                </ActionsTd>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
