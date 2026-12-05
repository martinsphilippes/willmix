import { productNameText } from "@/i18n";
import type { Order } from "@/lib/db";
import type { ArtworkView } from "@/lib/services/artwork";
import {
  assignDesignerAction,
  fixArtIssueAction,
  reportArtIssueAction,
  reviewArtFixAction,
} from "@/app/app/actions/artwork";
import {
  Alert,
  Badge,
  Card,
  Input,
  Select,
  Table,
  Td,
  Th,
  formatDate,
  rowClass,
} from "./ui";
import { SubmitButton } from "./submit-button";
import type { getT } from "@/i18n/server";
import { DistributeLink } from "@/components/distribute-link";

/*
 * Artes do pedido (Fase F): designer, não conformidade por SKU com a volta ao
 * designer e "baixar todas as artes" (zip só com o que o usuário pode abrir).
 *
 * No passo Arte (dono, 05/12/2026: sem repetir os produtos): `designer`, só
 * o designer do pedido e o zip, na coluna da direita; `item`, só as não
 * conformidades do produto aberto, na tela dele.
 */

type Translate = Awaited<ReturnType<typeof getT>>;

const fileClass =
  "block w-full text-sm text-zinc-700 file:mr-2 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-3 file:py-1.5 file:text-sm";

export function ArtworkCard({
  t,
  order,
  view,
  wellmix,
  notice,
  returnTo,
  part = "all",
  itemId = null,
  approved = true,
}: {
  /**
   * Na tela do produto: a arte dele já foi aprovada? A não conformidade é o
   * problema achado depois da aprovação (antes dela, quem devolve a arte é o
   * Reprovar; dono, 05/12/2026).
   */
  approved?: boolean;
  /** Tela do passo do menu (docs/FLOW_MENU.md): a ação volta para ela. */
  returnTo?: string;
  part?: "all" | "designer" | "item";
  itemId?: string | null;
  t: Translate;
  order: Order;
  view: ArtworkView;
  wellmix: boolean;
  notice: string | null;
}) {
  const hidden = (
    <>
      <input type="hidden" name="orderId" value={order.id} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
    </>
  );
  const tone = (s: string) =>
    s === "accepted" ? "success" : s === "fixed" ? "warning" : "danger";
  const showDesigner = part !== "item";
  const showIssues = part !== "designer";
  const items =
    part === "item"
      ? view.items.filter(({ item }) => item.id === itemId)
      : view.items;

  return (
    <Card
      title={t(part === "item" ? "artwork.itemTitle" : "artwork.title")}
      actions={
        part === "item" ? null : (
          <a
            href={`/api/orders/${order.id}/artwork`}
            className="text-sm font-medium text-brand-700 underline"
            data-artwork-zip
          >
            {t("artwork.downloadAll")}
          </a>
        )
      }
    >
      <span id="artwork" className="block scroll-mt-24" />
      <div className="space-y-3" data-artwork-card>
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {part === "item" ? (
          <p className="text-xs text-zinc-500" data-artwork-item-hint>
            {t("artwork.itemHint")}
          </p>
        ) : null}
        {/* Designer do pedido numa linha. */}
        {showDesigner ? (
          // Formulário empilhado, sem tabela: cabe na coluna da direita sem
          // rolagem lateral (dono, 05/12/2026).
          <div className="space-y-2" data-artwork-designer-box>
            <div className="text-xs font-medium text-zinc-600">
              {t("artwork.col.designer")}
            </div>
            {wellmix ? (
              <form action={assignDesignerAction} className="space-y-2">
                {hidden}
                <Select
                  search
                  name="designerUserId"
                  defaultValue={order.designerUserId ?? ""}
                  aria-label={t("artwork.designer")}
                  className="w-full min-w-0 max-w-full"
                >
                  <option value="">—</option>
                  {view.candidates.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                      {u.role === "agency" ? ` (${t("role.agency")})` : ""}
                    </option>
                  ))}
                </Select>
                <SubmitButton
                  variant="secondary"
                  className="px-2.5 py-1 text-xs"
                  data-artwork-designer
                >
                  {t("artwork.saveDesigner")}
                </SubmitButton>
                {!view.candidates.length ? (
                  <p className="text-xs text-zinc-500">
                    {t("artwork.noCandidates")}
                  </p>
                ) : null}
                {/* Visão interna: quem recebe as correções e a aplicação
                    do selo agora, e o aviso quando falta o designer. */}
                {view.maker ? (
                  <p
                    className="break-words text-xs text-zinc-600"
                    data-artwork-maker={view.maker.via}
                  >
                    {t("artwork.maker", {
                      name: view.maker.label ?? t("artwork.maker.team"),
                    })}
                  </p>
                ) : null}
                {view.maker?.missing === "designer" ? (
                  <p
                    className="break-words text-xs font-medium text-amber-700"
                    data-artwork-missing="designer"
                  >
                    {t("artwork.missingDesigner", {
                      who: view.maker.label ?? t("artwork.maker.team"),
                    })}
                  </p>
                ) : null}
                {view.maker?.missing === "analyst" ? (
                  <p
                    className="text-xs font-medium text-amber-700"
                    data-artwork-missing="analyst"
                  >
                    {t("certFlow.missing.analyst")} <DistributeLink t={t} />
                  </p>
                ) : null}
              </form>
            ) : (
              <p className="text-sm text-zinc-900">
                {view.designer?.name ?? "—"}
              </p>
            )}
          </div>
        ) : null}

        {/* Não conformidade por SKU: uma por linha (SKU sem nenhuma, uma
            linha "sem não conformidade"). */}
        {showIssues ? (
          <Table>
            <thead>
              <tr>
                <Th>{t("artwork.col.sku")}</Th>
                <Th>{t("artwork.col.status")}</Th>
                <Th>{t("artwork.col.issue")}</Th>
                <Th>{t("artwork.col.fix")}</Th>
                <Th>{t("artwork.col.action")}</Th>
              </tr>
            </thead>
            <tbody>
              {items.flatMap(({ item, issues }) =>
                issues.length === 0
                  ? [
                      <tr
                        key={item.id}
                        className={rowClass}
                        data-artwork-item={item.id}
                      >
                        <Td className="min-w-40 font-medium">
                          {productNameText(t, item.name)}
                        </Td>
                        <Td className="whitespace-nowrap">
                          <Badge tone="neutral">{t("artwork.noIssues")}</Badge>
                        </Td>
                        <Td>—</Td>
                        <Td>—</Td>
                        <Td>—</Td>
                      </tr>,
                    ]
                  : issues.map((issue, n) => (
                      <tr
                        key={issue.id}
                        id={`artwork-issue-${issue.id}`}
                        className={`${rowClass} scroll-mt-24`}
                        data-artwork-item={n === 0 ? item.id : undefined}
                        data-artwork-issue={issue.status}
                      >
                        <Td className="min-w-40 font-medium">
                          {productNameText(t, item.name)}
                        </Td>
                        <Td className="whitespace-nowrap">
                          <Badge tone={tone(issue.status)}>
                            {t(`artwork.status.${issue.status}`)}
                          </Badge>
                        </Td>
                        <Td className="min-w-48">
                          <span className="whitespace-pre-line">
                            {issue.note}
                          </span>
                          {issue.documentId ? (
                            <a
                              href={`/api/files/${issue.documentId}`}
                              className="ml-1 text-brand-700 underline"
                            >
                              {t("artwork.file")}
                            </a>
                          ) : null}
                        </Td>
                        <Td className="min-w-48 text-zinc-600">
                          {issue.fixNote ? (
                            <>
                              {t("artwork.fix", {
                                note: issue.fixNote,
                                date: formatDate(issue.fixedAt, t),
                              })}
                              {issue.fixDocumentId ? (
                                <a
                                  href={`/api/files/${issue.fixDocumentId}`}
                                  className="ml-1 text-brand-700 underline"
                                >
                                  {t("artwork.file")}
                                </a>
                              ) : null}
                            </>
                          ) : (
                            "—"
                          )}
                        </Td>
                        <Td className="min-w-64">
                          {issue.status === "open" && view.canFix ? (
                            <form
                              action={fixArtIssueAction}
                              className="flex flex-wrap items-end gap-2"
                            >
                              {hidden}
                              <input
                                type="hidden"
                                name="issueId"
                                value={issue.id}
                              />
                              <Input
                                name="fixNote"
                                required
                                maxLength={2000}
                                placeholder={t("artwork.fixPh")}
                              />
                              <input
                                type="file"
                                name="file"
                                className={fileClass}
                                aria-label={t("artwork.file")}
                              />
                              <SubmitButton
                                className="px-2.5 py-1 text-xs"
                                data-artwork-fix
                              >
                                {t("artwork.sendFix")}
                              </SubmitButton>
                            </form>
                          ) : issue.status === "fixed" && view.canReview ? (
                            <form
                              action={reviewArtFixAction}
                              className="flex flex-wrap items-end gap-2"
                            >
                              {hidden}
                              <input
                                type="hidden"
                                name="issueId"
                                value={issue.id}
                              />
                              <Input
                                name="note"
                                maxLength={2000}
                                placeholder={t("artwork.reopenPh")}
                              />
                              <SubmitButton
                                name="decision"
                                value="accept"
                                className="px-2.5 py-1 text-xs"
                                data-artwork-accept
                              >
                                {t("artwork.accept")}
                              </SubmitButton>
                              <SubmitButton
                                name="decision"
                                value="reopen"
                                variant="danger"
                                className="px-2.5 py-1 text-xs"
                                data-artwork-reopen
                              >
                                {t("artwork.reopen")}
                              </SubmitButton>
                            </form>
                          ) : (
                            "—"
                          )}
                        </Td>
                      </tr>
                    )),
              )}
            </tbody>
          </Table>
        ) : null}

        {/* Nova não conformidade (Wellmix): escolhe o SKU numa linha só. */}
        {showIssues && wellmix && items.length && !approved ? (
          <p className="text-xs text-zinc-500" data-artwork-report-wait>
            {t("artwork.itemWait")}
          </p>
        ) : null}
        {showIssues && wellmix && items.length && approved ? (
          <details className="rounded-xl border border-zinc-200 bg-white">
            <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-brand-700 [&::-webkit-details-marker]:hidden">
              {t("artwork.reportTitle")}
            </summary>
            <form
              action={reportArtIssueAction}
              className="flex flex-wrap items-end gap-2 border-t border-zinc-200 p-3"
            >
              {hidden}
              {part === "item" ? (
                <input
                  type="hidden"
                  name="orderItemId"
                  value={items[0].item.id}
                />
              ) : (
                <Select
                  search
                  name="orderItemId"
                  required
                  defaultValue={items[0].item.id}
                  aria-label={t("artwork.col.sku")}
                >
                  {items.map(({ item }) => (
                    <option key={item.id} value={item.id}>
                      {productNameText(t, item.name)}
                    </option>
                  ))}
                </Select>
              )}
              <Input
                name="note"
                required
                maxLength={2000}
                placeholder={t("artwork.issuePh")}
                className="min-w-0 flex-1"
              />
              <input
                type="file"
                name="file"
                className={fileClass}
                aria-label={t("artwork.file")}
              />
              <SubmitButton
                variant="secondary"
                className="px-2.5 py-1 text-xs"
                data-artwork-report
              >
                {t("artwork.report")}
              </SubmitButton>
            </form>
          </details>
        ) : null}
      </div>
    </Card>
  );
}
