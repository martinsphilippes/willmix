import type { ReactNode } from "react";
import { productNameText } from "@/i18n";
import type { Order, User } from "@/lib/db";
import { FOLLOWUP_DAYS } from "@/lib/db/schema";
import type { ProductionView } from "@/lib/services/production";
import {
  inspectSkuAction,
  recordFollowupAction,
  respondSkuAction,
  saveProductionPlanAction,
  scheduleInspectionAction,
} from "@/app/app/actions/production";
import {
  Alert,
  Badge,
  Card,
  Field,
  Input,
  Select,
  Table,
  Td,
  Textarea,
  TextLink,
  Th,
  formatDate,
  rowClass,
} from "./ui";
import { SubmitButton } from "./submit-button";
import { PhotoGallery } from "./photo-gallery";
import { galleryProps } from "./photo-gallery-props";
import { ChatOpenButton } from "./chat-open-button";
import { ActionsTd, ActionsTh } from "./table-parts";
import { StepActionBlock, StepActions, StepDoneTable } from "./step-actions";
import type { getT } from "@/i18n/server";

/*
 * Produção do pedido (Wellmix e o fornecedor do pedido) no padrão das telas
 * de passo (dono, 05/12/2026; docs/FLOW_MENU.md, "Tabelas dos passos"): as
 * ações em blocos, na ordem do Mapa (dados da produção e ETD → follow 5, 15
 * e 25 dias → agenda da inspeção → resultado por SKU → correção do
 * fornecedor), cada uma só quando o pré-requisito foi feito; o que já foi
 * feito em tabelas com uma informação por coluna.
 */

type Translate = Awaited<ReturnType<typeof getT>>;

const dateValue = (iso: string | null | undefined) =>
  iso ? iso.slice(0, 10) : "";

export function ProductionCard({
  t,
  user,
  order,
  view,
  wellmix,
  notice,
  names,
  sections = ["plan", "followup", "inspection"],
  returnTo,
}: {
  /**
   * Partes do cartão (tela do passo do menu, docs/FLOW_MENU.md): dados e
   * ETD, follow 5/15/25, inspeção (agenda e SKUs). Padrão: todas.
   */
  sections?: ReadonlyArray<"plan" | "followup" | "inspection">;
  /** Tela do passo do menu: a ação volta para ela em vez do pedido. */
  returnTo?: string;
  t: Translate;
  user: User;
  order: Order;
  view: ProductionView;
  wellmix: boolean;
  notice: string | null;
  names: Map<string, string>;
}) {
  const track = view.track;
  const hidden = (
    <>
      <input type="hidden" name="orderId" value={order.id} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
    </>
  );
  const show = (part: "plan" | "followup" | "inspection") =>
    sections.includes(part);
  const name = (id: string | null | undefined) =>
    id ? (names.get(id) ?? "—") : "—";
  const day = (iso: string | null | undefined) =>
    iso ? formatDate(iso, t) : "—";
  const delayDays =
    track?.etd && track.etdOriginal
      ? Math.round(
          (Date.parse(track.etd) - Date.parse(track.etdOriginal)) / 86_400_000,
        )
      : 0;
  // Quem mexe nos dados da produção: a Wellmix ou o fornecedor do pedido
  // (o cartão só aparece para os dois).
  const supplier = !wellmix && user.role === "supplier";
  const canPlan = wellmix || supplier;
  const whoSupplier = t("role.supplier");
  const whoAnalyst = t("production.who.analyst");

  // Fornecedor que fabrica: nome e endereço vêm do cadastro (trade: a
  // fábrica é outra empresa, digitada).
  const own = track?.mode === "trade" ? null : view.supplierFactory;

  const open: ReactNode[] = [];
  const done: ReactNode[] = [];
  let later = 0;

  const photoCell = (entry: ProductionView["items"][number]): ReactNode => {
    const photoId = wellmix ? entry.photoId : entry.partnerPhotoId;
    return (
      <Td className="w-14">
        <PhotoGallery
          name={productNameText(t, entry.item.name)}
          className="h-10 w-10"
          {...galleryProps(
            t,
            photoId ? [{ documentId: photoId, kind: null }] : [],
          )}
        />
      </Td>
    );
  };
  const skuCell = (entry: ProductionView["items"][number]) => (
    <Td className="min-w-40 font-medium text-zinc-900">
      {productNameText(t, entry.item.name)}
    </Td>
  );
  // P7: a conversa de cada produto na linha (o item do pedido), na última
  // coluna, presa à direita (P15).
  const chatCell = (entry: ProductionView["items"][number]) => (
    <ActionsTd>
      <ChatOpenButton
        target={{ orderId: order.id, orderItemId: entry.item.id }}
        label={`${t("chat.openItem")}: ${productNameText(t, entry.item.name)}`}
      />
    </ActionsTd>
  );
  const resultBadge = (result: string | null | undefined) => (
    <Badge
      tone={
        result === "approved"
          ? "success"
          : result === "rejected"
            ? "danger"
            : "neutral"
      }
    >
      {t(
        result === "approved"
          ? "production.sku.approved"
          : result === "rejected"
            ? "production.sku.rejected"
            : "production.sku.pending",
      )}
    </Badge>
  );

  /* 1. Dados da produção e ETD (Mapa R1 e R11: o fornecedor informa; a
     Wellmix também pode). Fica aberto: o ETD muda com motivo. */
  if (show("plan")) {
    const planFacts = view.startAuto
      ? t(
          view.startAuto.signed
            ? "sheet.productionStart.auto"
            : "sheet.productionStart.waiting",
          { days: String(view.startAuto.days) },
        )
      : null;
    open.push(
      <StepActionBlock
        key="plan"
        t={t}
        title={t(
          track?.etd ? "production.act.planUpdate" : "production.act.plan",
        )}
        by={whoSupplier}
        onBehalf={wellmix}
        facts={planFacts}
        data={{ "data-production-plan": true }}
      >
        {canPlan ? (
          <form action={saveProductionPlanAction} className="space-y-2">
            {hidden}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <Field label={t("production.mode")}>
                <Select name="mode" defaultValue={track?.mode ?? ""}>
                  <option value="">{t("common.select")}</option>
                  <option value="factory">
                    {t("production.mode.factory")}
                  </option>
                  <option value="trade">{t("production.mode.trade")}</option>
                </Select>
              </Field>
              <Field label={t("production.start")}>
                <Input
                  type="date"
                  name="productionStartAt"
                  defaultValue={dateValue(track?.productionStartAt)}
                  disabled={!!view.startAuto}
                  data-production-start={view.startAuto ? "auto" : "manual"}
                />
              </Field>
              <Field
                label={t("production.etd")}
                hint={
                  track?.etdOriginal && delayDays !== 0
                    ? t("production.etdShift", {
                        original: formatDate(track.etdOriginal, t),
                        days: String(delayDays),
                      })
                    : undefined
                }
              >
                <Input
                  type="date"
                  name="etd"
                  defaultValue={dateValue(track?.etd)}
                  data-production-etd
                />
              </Field>
              <Field
                label={t("production.factoryName")}
                hint={
                  own?.name && !track?.factoryName
                    ? t("production.factoryAuto")
                    : t("production.factoryHint")
                }
              >
                <Input
                  name="factoryName"
                  maxLength={160}
                  defaultValue={track?.factoryName ?? own?.name ?? ""}
                  title={t("production.factoryHint")}
                  data-production-factory
                />
              </Field>
              <Field label={t("production.factoryAddress")}>
                <Input
                  name="factoryAddress"
                  maxLength={1000}
                  defaultValue={track?.factoryAddress ?? own?.address ?? ""}
                />
              </Field>
              {track?.etd ? (
                <Field label={t("production.etdReason")}>
                  <Input name="etdReason" maxLength={1000} />
                </Field>
              ) : null}
            </div>
            <SubmitButton variant="secondary" data-production-save>
              {t("production.save")}
            </SubmitButton>
          </form>
        ) : null}
      </StepActionBlock>,
    );

    if (track) {
      done.push(
        <div key="plan-data" data-production-data>
          <h3 className="mb-1 text-sm font-semibold text-zinc-700">
            {t("production.plan.title")}
          </h3>
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("production.mode")}</Th>
                <Th>{t("production.start")}</Th>
                <Th>{t("production.etd")}</Th>
                <Th>{t("production.col.etdOriginal")}</Th>
                <Th>{t("production.factoryName")}</Th>
                <Th>{t("production.factoryAddress")}</Th>
                <Th>{t("production.col.updatedBy")}</Th>
                <Th>{t("production.col.when")}</Th>
              </tr>
            </thead>
            <tbody>
              <tr className={rowClass}>
                <Td className="whitespace-nowrap">
                  {track.mode === "trade"
                    ? t("production.mode.trade")
                    : track.mode === "factory"
                      ? t("production.mode.factory")
                      : "—"}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {day(track.productionStartAt)}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {day(track.etd)}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {day(track.etdOriginal)}
                </Td>
                <Td>{track.factoryName ?? "—"}</Td>
                <Td>{track.factoryAddress ?? "—"}</Td>
                <Td className="whitespace-nowrap">
                  {name(track.updatedByUserId)}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {day(track.updatedAt)}
                </Td>
              </tr>
            </tbody>
          </Table>
        </div>,
      );
    }

    if (track?.etdHistory?.length) {
      done.push(
        <details key="etd-history">
          <summary className="cursor-pointer text-sm font-medium text-zinc-700">
            {t("production.etdHistory")} ({track.etdHistory.length})
          </summary>
          <div className="mt-2">
            <Table tools={false}>
              <thead>
                <tr>
                  <Th>{t("production.col.from")}</Th>
                  <Th>{t("production.col.to")}</Th>
                  <Th>{t("production.col.who")}</Th>
                  <Th>{t("production.col.when")}</Th>
                  <Th>{t("production.col.reason")}</Th>
                </tr>
              </thead>
              <tbody>
                {track.etdHistory.map((h, i) => (
                  <tr key={i} className={rowClass}>
                    <Td className="whitespace-nowrap tabular-nums">
                      {day(h.from)}
                    </Td>
                    <Td className="whitespace-nowrap tabular-nums">
                      {day(h.to)}
                    </Td>
                    <Td className="whitespace-nowrap">{name(h.byUserId)}</Td>
                    <Td className="whitespace-nowrap tabular-nums">
                      {day(h.at)}
                    </Td>
                    <Td>{h.reason ?? "—"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </details>,
      );
    }
  }

  /* 2. Follow 5, 15 e 25 dias (a Wellmix registra): um de cada vez, o do
     dia 15 só depois do 5, e só quando o dia chegou. */
  let followupNext: ReactNode = null;
  let followupNoStart: ReactNode = null;
  if (show("followup")) {
    const recorded = track?.followups ?? [];
    const pending = FOLLOWUP_DAYS.filter(
      (d) => !recorded.some((f) => f.day === d),
    );
    if (!track?.productionStartAt) {
      later += pending.length;
      followupNoStart = (
        <p className="text-sm text-zinc-500" data-followup-no-start>
          {t(
            view.startAuto
              ? "production.followups.noStart.auto"
              : "production.followups.noStart",
          )}
        </p>
      );
    } else if (pending.length) {
      const [next, ...rest] = pending;
      const dueAt = new Date(
        Date.parse(track.productionStartAt) + next * 86_400_000,
      ).toISOString();
      const due = view.due.some((x) => x.day === next);
      later += rest.length;
      if (!due) {
        later += 1;
        followupNext = (
          <p className="text-xs text-zinc-500" data-followup-next={next}>
            {t("production.followups.next", {
              day: String(next),
              date: formatDate(dueAt, t),
            })}
          </p>
        );
      } else {
        open.push(
          <StepActionBlock
            key={`followup-${next}`}
            t={t}
            title={t("production.act.followup", { day: String(next) })}
            by={whoAnalyst}
            facts={t("production.followups.dueAt", {
              date: formatDate(dueAt, t),
            })}
            data={{ "data-followup-day": next }}
          >
            {wellmix ? (
              <form
                action={recordFollowupAction}
                className="flex flex-wrap items-end gap-2"
              >
                {hidden}
                <input type="hidden" name="day" value={next} />
                <Field label={t("production.col.status")}>
                  <Select name="status" defaultValue="on_track">
                    <option value="on_track">
                      {t("production.followups.onTrack")}
                    </option>
                    <option value="delayed">
                      {t("production.followups.delayed")}
                    </option>
                  </Select>
                </Field>
                <Field label={t("production.followups.note")}>
                  <Input name="note" maxLength={1000} />
                </Field>
                <SubmitButton variant="secondary" data-followup-save>
                  {t("production.followups.save")}
                </SubmitButton>
              </form>
            ) : null}
          </StepActionBlock>,
        );
      }
    }
    if (recorded.length) {
      done.push(
        <div key="followups" data-followups-done>
          <h3 className="mb-1 text-sm font-semibold text-zinc-700">
            {t("production.followups")}
          </h3>
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("production.col.followup")}</Th>
                <Th>{t("production.col.status")}</Th>
                <Th>{t("production.col.note")}</Th>
                <Th>{t("production.col.who")}</Th>
                <Th>{t("production.col.when")}</Th>
              </tr>
            </thead>
            <tbody>
              {[...recorded]
                .sort((a, b) => a.day - b.day)
                .map((f) => (
                  <tr
                    key={f.day}
                    className={rowClass}
                    data-followup-day={f.day}
                    data-followup-status={f.status}
                  >
                    <Td className="whitespace-nowrap font-medium">
                      {t("production.followups.day", { day: String(f.day) })}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <Badge
                        tone={f.status === "delayed" ? "danger" : "success"}
                      >
                        {t(
                          f.status === "delayed"
                            ? "production.followups.delayed"
                            : "production.followups.onTrack",
                        )}
                      </Badge>
                    </Td>
                    <Td className="text-zinc-600">{f.note ?? "—"}</Td>
                    <Td className="whitespace-nowrap">{name(f.byUserId)}</Td>
                    <Td className="whitespace-nowrap tabular-nums">
                      {day(f.at)}
                    </Td>
                  </tr>
                ))}
            </tbody>
          </Table>
        </div>,
      );
    }
  }

  /* 3. Inspeção (Mapa R3): a Wellmix agenda; depois, o resultado por SKU;
     reprovado, o fornecedor diz o que corrigiu e a Wellmix inspeciona de
     novo. Com o relatório de inspeção por produto (dono, 30/11/2026), as
     decisões e a correção ficam na tabela dele. */
  let skuInSheet: ReactNode = null;
  if (show("inspection")) {
    const scheduled = !!track?.inspectionScheduledAt;
    if (wellmix && !view.allApproved) {
      open.push(
        <StepActionBlock
          key="schedule"
          t={t}
          title={t(
            scheduled ? "production.act.reschedule" : "production.act.schedule",
          )}
          by={whoAnalyst}
          facts={
            scheduled
              ? t("production.inspection.scheduled", {
                  date: formatDate(track!.inspectionScheduledAt, t),
                })
              : null
          }
          data={{ "data-inspection-scheduled": scheduled ? "1" : "0" }}
        >
          <form
            action={scheduleInspectionAction}
            className="flex flex-wrap items-end gap-2"
          >
            {hidden}
            <Field label={t("production.col.scheduled")}>
              <Input
                type="date"
                name="inspectionAt"
                required
                defaultValue={dateValue(track?.inspectionScheduledAt)}
              />
            </Field>
            <Field label={t("production.inspection.note")}>
              <Input
                name="inspectionNote"
                maxLength={1000}
                defaultValue={track?.inspectionNote ?? ""}
              />
            </Field>
            <SubmitButton variant="secondary" data-inspection-schedule>
              {t("production.inspection.schedule")}
            </SubmitButton>
          </form>
        </StepActionBlock>,
      );
    } else if (!scheduled && !view.allApproved) {
      open.push(
        <StepActionBlock
          key="schedule"
          t={t}
          title={t("production.act.schedule")}
          by={whoAnalyst}
          data={{ "data-inspection-scheduled": "0" }}
        />,
      );
    }
    if (scheduled) {
      done.push(
        <StepDoneTable
          key="inspection-done"
          t={t}
          title={t("production.inspection")}
          rows={[
            {
              key: "scheduled",
              action: t("production.done.scheduledRow"),
              info: day(track!.inspectionScheduledAt),
              by: "—",
              at: "—",
              data: { "data-inspection-scheduled": "1" },
            },
            ...(track!.inspectionNote
              ? [
                  {
                    key: "note",
                    action: t("production.done.noteRow"),
                    info: track!.inspectionNote,
                    by: "—",
                    at: "—",
                  },
                ]
              : []),
          ]}
        />,
      );
    }

    if (view.sheetGated) {
      // Na tela do passo a tabela do relatório está logo acima: sem o atalho.
      skuInSheet = !show("plan") ? null : (
        <p className="text-sm text-zinc-600" data-sku-in-sheet>
          {t("inspectionSheet.sku.inSheet")}{" "}
          <TextLink
            href={`/app/flow/production/inspection/${order.id}#inspection-sheet`}
            data-sku-approve-sheet
          >
            {t("inspectionSheet.open")}
          </TextLink>
        </p>
      );
    } else if (view.items.length) {
      const anyResult = view.items.some((e) => e.latest);
      // Resultado: SKU sem inspeção ou reprovado já corrigido pelo fornecedor.
      const toInspect = view.items.filter(
        (e) =>
          e.latest?.result !== "approved" &&
          (!e.latest || e.latest.supplierRespondedAt),
      );
      // Correção: reprovado que o fornecedor ainda não respondeu.
      const toFix = view.items.filter(
        (e) => e.latest?.result === "rejected" && !e.latest.supplierRespondedAt,
      );
      if (!scheduled && !anyResult) {
        later += 1;
      } else if (toInspect.length) {
        open.push(
          <StepActionBlock
            key="sku-result"
            t={t}
            title={t("production.act.skuResult")}
            by={whoAnalyst}
            data={{ "data-sku-result": toInspect.length }}
          >
            {wellmix ? (
              <Table tools={false}>
                <thead>
                  <tr>
                    <Th>{t("production.col.photo")}</Th>
                    <Th>{t("production.col.sku")}</Th>
                    <Th>{t("production.col.result")}</Th>
                    <Th>{t("production.col.action")}</Th>
                    <ActionsTh label={t("tableParts.actions")} />
                  </tr>
                </thead>
                <tbody>
                  {toInspect.map((entry) => (
                    <tr
                      key={entry.item.id}
                      className={rowClass}
                      data-sku-pending={entry.item.id}
                    >
                      {photoCell(entry)}
                      {skuCell(entry)}
                      <Td className="whitespace-nowrap">
                        {resultBadge(entry.latest?.result)}
                      </Td>
                      <Td className="min-w-72">
                        <form
                          action={inspectSkuAction}
                          className="flex flex-wrap items-end gap-2"
                        >
                          {hidden}
                          <input
                            type="hidden"
                            name="orderItemId"
                            value={entry.item.id}
                          />
                          <Input
                            name="note"
                            maxLength={1000}
                            placeholder={t("production.sku.note")}
                            aria-label={t("production.sku.note")}
                          />
                          <SubmitButton
                            name="result"
                            value="approved"
                            className="px-2.5 py-1 text-xs"
                            data-sku-approve
                          >
                            {t("production.sku.approve")}
                          </SubmitButton>
                          <SubmitButton
                            name="result"
                            value="rejected"
                            variant="danger"
                            className="px-2.5 py-1 text-xs"
                            data-sku-reject
                          >
                            {t("production.sku.reject")}
                          </SubmitButton>
                        </form>
                      </Td>
                      {chatCell(entry)}
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : null}
          </StepActionBlock>,
        );
      }
      if (toFix.length) {
        open.push(
          <StepActionBlock
            key="sku-fix"
            t={t}
            title={t("production.act.skuFix")}
            by={whoSupplier}
            data={{ "data-sku-fix-count": toFix.length }}
          >
            {supplier ? (
              <Table tools={false}>
                <thead>
                  <tr>
                    <Th>{t("production.col.photo")}</Th>
                    <Th>{t("production.col.sku")}</Th>
                    <Th>{t("production.col.rejectReason")}</Th>
                    <Th>{t("production.col.action")}</Th>
                    <ActionsTh label={t("tableParts.actions")} />
                  </tr>
                </thead>
                <tbody>
                  {toFix.map((entry) => (
                    <tr
                      key={entry.item.id}
                      className={rowClass}
                      data-sku-fix={entry.item.id}
                    >
                      {photoCell(entry)}
                      {skuCell(entry)}
                      <Td className="min-w-40 text-zinc-700">
                        {entry.latest?.note ?? "—"}
                      </Td>
                      <Td className="min-w-64">
                        <form
                          action={respondSkuAction}
                          className="flex flex-wrap items-end gap-2"
                        >
                          {hidden}
                          <input
                            type="hidden"
                            name="inspectionId"
                            value={entry.latest!.id}
                          />
                          <Field label={t("production.sku.action")}>
                            <Textarea
                              name="action"
                              rows={2}
                              required
                              maxLength={1000}
                            />
                          </Field>
                          <SubmitButton
                            className="px-2.5 py-1 text-xs"
                            data-sku-respond
                          >
                            {t("production.sku.respond")}
                          </SubmitButton>
                        </form>
                      </Td>
                      {chatCell(entry)}
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : null}
          </StepActionBlock>,
        );
      }

      // Situação de cada SKU: uma informação por coluna, foto primeiro.
      done.push(
        <div key="sku" data-sku-table>
          <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-zinc-700">
            {t("production.sku")}
            {view.allApproved ? (
              <Badge tone="success">{t("production.sku.allApproved")}</Badge>
            ) : null}
          </h3>
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("production.col.photo")}</Th>
                <Th>{t("production.col.sku")}</Th>
                <Th>{t("production.col.variant")}</Th>
                <Th>{t("production.col.result")}</Th>
                <Th>{t("production.col.rounds")}</Th>
                <Th>{t("production.col.note")}</Th>
                <Th>{t("production.col.inspectedBy")}</Th>
                <Th>{t("production.col.inspectedAt")}</Th>
                <Th>{t("production.col.fix")}</Th>
                <Th>{t("production.col.fixedAt")}</Th>
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {view.items.map((entry) => {
                const latest = entry.latest;
                return (
                  <tr
                    key={entry.item.id}
                    className={rowClass}
                    data-sku-item={entry.item.id}
                    data-sku-status={latest?.result ?? "pending"}
                  >
                    {photoCell(entry)}
                    {skuCell(entry)}
                    <Td className="text-zinc-600">
                      {entry.item.variant?.name ?? "—"}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {resultBadge(latest?.result)}
                    </Td>
                    <Td className="tabular-nums">{entry.rounds || "—"}</Td>
                    <Td className="min-w-40 text-zinc-700">
                      {latest?.note ?? "—"}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {name(latest?.inspectedByUserId)}
                    </Td>
                    <Td className="whitespace-nowrap tabular-nums">
                      {day(latest?.inspectedAt)}
                    </Td>
                    <Td className="min-w-40 text-zinc-600">
                      {latest?.supplierAction ?? "—"}
                    </Td>
                    <Td className="whitespace-nowrap tabular-nums">
                      {day(latest?.supplierRespondedAt)}
                    </Td>
                    {chatCell(entry)}
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>,
      );
    }
  }

  return (
    <Card title={t("production.title")}>
      <span id="production" className="block scroll-mt-24" />
      <div className="space-y-4" data-production-card>
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {followupNoStart}
        <StepActions
          t={t}
          open={open}
          later={later}
          done={
            done.length || followupNext || skuInSheet ? (
              <div className="space-y-4">
                {followupNext}
                {skuInSheet}
                {done}
              </div>
            ) : null
          }
        />
        {supplier ? (
          <p className="text-xs text-zinc-500">
            {t("production.supplierHint")}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
