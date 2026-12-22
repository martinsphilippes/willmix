import type { ReactNode } from "react";
import type { Order } from "@/lib/db";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { productNameText } from "@/i18n";
import { RECEIVING_CHECKS } from "@/lib/db/schema";
import type { ReceivingView } from "@/lib/services/receiving";
import {
  closeReceivingAction,
  concludeQualityAction,
  saveCountsAction,
  saveReturnAction,
  saveRicAction,
  saveUnloadingAction,
} from "@/app/app/actions/receiving";
import {
  Alert,
  Badge,
  Card,
  Field,
  Input,
  Select,
  Table,
  Td,
  TextLink,
  Th,
  formatDate,
  formatMoney,
  rowClass,
} from "./ui";
import { SubmitButton } from "./submit-button";
import { PhotoGallery } from "./photo-gallery";
import { galleryProps } from "./photo-gallery-props";
import { ChatOpenButton } from "./chat-open-button";
import { ActionsTd, ActionsTh } from "./table-parts";
import {
  StepActionBlock,
  StepActions,
  StepDoneTable,
  type StepDoneRow,
} from "./step-actions";
import type { getT } from "@/i18n/server";

/*
 * Recebimento no armazém (Fase E, só a Wellmix), no padrão das telas de
 * passo (dono, 05/12/2026; docs/FLOW_MENU.md, "Tabelas dos passos"): cada
 * ação é um bloco (o que fazer, quem faz e o formulário), na ordem do Mapa
 * (E9 descarga no CD → E19 conferência por SKU → E19/E19? qualidade → E22
 * armazenamento; E20 RIC e a devolução do container → encerramento), e só
 * aparece quando a anterior foi feita; o que já foi feito vai para o
 * "Já feito", uma informação por coluna. Até o encerramento, o que já foi
 * informado continua corrigível ("Corrigir: …", recolhido).
 */

type Translate = Awaited<ReturnType<typeof getT>>;

const fileClass =
  "block w-full text-sm text-zinc-700 file:mr-2 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-3 file:py-1.5 file:text-sm";

export function ReceivingCard({
  t,
  order,
  view,
  notice,
  sections = ["storage", "return"],
  returnTo,
  canQuality = false,
  showCustomerValues = true,
  showSupplierValues = true,
}: {
  t: Translate;
  order: Order;
  view: ReceivingView;
  notice: string | null;
  /**
   * Partes do cartão (tela do passo do menu, docs/FLOW_MENU.md): Armazenagem
   * (descarga e contagem) e Retorno (RIC, devolução e fechamento). Padrão:
   * as duas.
   */
  sections?: ReadonlyArray<"storage" | "return">;
  /** Tela do passo do menu: a ação volta para ela em vez do pedido. */
  returnTo?: string;
  /** Quem vê pode concluir a conferência da qualidade (mapa E19). */
  canQuality?: boolean;
  /** Fechamento, lado do cliente (venda): só com "Ver valores e margem". */
  showCustomerValues?: boolean;
  /** Fechamento, lado do fornecedor (FOB): só com "Ver preço de compra" (docs/LINHA_DE_VISAO.md). */
  showSupplierValues?: boolean;
}) {
  const row = view.row;
  const closed = !!row?.closedAt;
  const storage = sections.includes("storage");
  const returning = sections.includes("return");
  const hidden = (
    <>
      <input type="hidden" name="orderId" value={order.id} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
    </>
  );
  // P7: a conversa de cada produto na linha (o item do pedido), na última
  // coluna, presa à direita (P15).
  const chatCell = (item: ReceivingView["items"][number]) => (
    <ActionsTd>
      <ChatOpenButton
        target={{ orderId: order.id, orderItemId: item.id }}
        label={`${t("chat.openItem")}: ${productNameText(t, item.name)}`}
      />
    </ActionsTd>
  );
  const money = (n: number | null, c: string | null) =>
    n === null ? "—" : formatMoney(n, c ?? "BRL", t);
  const name = (id: string | null | undefined) =>
    (id && view.names?.[id]) || "—";
  const date = (iso: string | null | undefined) =>
    iso ? formatDate(iso, t) : "—";
  const fileLink = (id: string | null | undefined) =>
    id ? (
      <TextLink href={`/api/files/${id}`} target="_blank">
        {t("receiving.file")}
      </TextLink>
    ) : (
      "—"
    );
  const photo = (itemId: string, itemName: string) => {
    const id = view.photos?.[itemId] ?? null;
    return (
      <PhotoGallery
        name={productNameText(t, itemName)}
        className="h-10 w-10"
        {...galleryProps(t, id ? [{ documentId: id, kind: null }] : [])}
      />
    );
  };
  const countOf = (itemId: string) =>
    row?.items?.find((x) => x.orderItemId === itemId);
  const divergesOf = (itemId: string) => {
    const c = countOf(itemId);
    return !!c && (c.received !== c.expected || c.damaged > 0);
  };

  // Quem faz (o papel, já traduzido; o recebimento é todo da Wellmix).
  const operator = t("role.operator");
  const quality = t("quality.title");

  // Onde cada ação está (pelo que já foi gravado).
  const unloadingStarted =
    !!row &&
    (!!row.sealNumber ||
      !!row.sealIntact ||
      !!row.sealPhotoDocumentId ||
      (row.containerPhotoDocumentIds?.length ?? 0) > 0 ||
      (row.checklist?.length ?? 0) > 0);
  const unloadingDone =
    !!row &&
    !view.missing.some(
      (m) => m === "seal" || m === "photos" || m === "checklist",
    );
  const countsDone = !!row?.items?.length && !view.missing.includes("counts");
  const qualityDone = !!row?.qualityAt;
  const ricDone = !!row?.ricNumber;
  const returnDone = !!row?.containerReturnedAt;

  const open: ReactNode[] = [];
  const done: StepDoneRow[] = [];
  const fixes: { key: string; title: string; form: ReactNode }[] = [];
  let later = 0;

  /* ---------------- Formulários de cada ação ---------------- */

  const unloadingForm = (
    <form action={saveUnloadingAction} className="space-y-3">
      {hidden}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("receiving.sealNumber")}>
          <Input
            name="sealNumber"
            maxLength={60}
            defaultValue={row?.sealNumber ?? ""}
          />
        </Field>
        <Field label={t("receiving.sealIntact")}>
          <Select name="sealIntact" defaultValue={row?.sealIntact ?? ""}>
            <option value="">{t("common.select")}</option>
            <option value="yes">{t("receiving.seal.yes")}</option>
            <option value="no">{t("receiving.seal.no")}</option>
          </Select>
        </Field>
        <Field label={t("receiving.sealPhoto")}>
          <input
            type="file"
            name="sealPhoto"
            accept="image/*"
            className={fileClass}
          />
        </Field>
        <Field label={t("receiving.containerPhotos")}>
          <input
            type="file"
            name="containerPhotos"
            accept="image/*"
            multiple
            className={fileClass}
          />
        </Field>
      </div>
      <fieldset className="grid gap-1 sm:grid-cols-2">
        <legend className="mb-1 text-xs font-medium text-zinc-700">
          {t("receiving.col.checklist")}
        </legend>
        {RECEIVING_CHECKS.map((c) => (
          <label key={c} className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              name="checklist"
              value={c}
              defaultChecked={row?.checklist?.includes(c)}
            />
            {t(`receiving.check.${c}`)}
          </label>
        ))}
      </fieldset>
      <SubmitButton variant="secondary" data-receiving-unloading>
        {t("receiving.saveUnloading")}
      </SubmitButton>
    </form>
  );

  // Contagem por SKU: o formulário da ação é a tabela dos produtos, um
  // campo por coluna (foto primeiro). `primary`: a ação aberta (os
  // atributos de teste ficam nela, não na cópia do "Corrigir").
  const countsForm = (primary: boolean) => (
    <form action={saveCountsAction} className="space-y-2">
      {hidden}
      <Table tools={false}>
        <thead>
          <tr>
            <Th className="w-14">{t("receiving.col.photo")}</Th>
            <Th>{t("receiving.col.product")}</Th>
            <Th className="text-right">{t("receiving.col.expected")}</Th>
            <Th>{t("receiving.col.received")}</Th>
            <Th>{t("receiving.col.damaged")}</Th>
            <Th>{t("receiving.col.note")}</Th>
            <ActionsTh label={t("tableParts.actions")} />
          </tr>
        </thead>
        <tbody>
          {view.items.map((item) => {
            const c = countOf(item.id);
            const diverges = divergesOf(item.id);
            return (
              <tr
                key={item.id}
                className={diverges ? "bg-red-50/60" : rowClass}
                {...(primary
                  ? {
                      "data-receiving-item": item.id,
                      "data-receiving-divergent": diverges ? "1" : "0",
                    }
                  : {})}
              >
                <Td className="w-14">{photo(item.id, item.name)}</Td>
                <Td className="min-w-40 font-medium">
                  <input type="hidden" name="itemId" value={item.id} />
                  {productNameText(t, item.name)}
                </Td>
                <Td className="whitespace-nowrap text-right tabular-nums">
                  {item.quantity.toLocaleString(t.intl)} {item.unit}
                </Td>
                <Td className="min-w-40">
                  {/* Por unidade ou por caixas (caixas × caixa master). */}
                  <div className="flex items-center gap-1">
                    <Input
                      name={`received_${item.id}`}
                      inputMode="numeric"
                      defaultValue={c?.cartons ?? c?.received ?? ""}
                      aria-label={`${t("receiving.received")}: ${item.name}`}
                    />
                    {view.perBox[item.id] ? (
                      <Select
                        name={`unit_${item.id}`}
                        defaultValue={c?.cartons != null ? "cartons" : "units"}
                        aria-label={t("receiving.unit")}
                        {...(primary ? { "data-receiving-unit": item.id } : {})}
                      >
                        <option value="units">
                          {t("receiving.unit.units")}
                        </option>
                        <option value="cartons">
                          {t("receiving.unit.cartons", {
                            n: String(view.perBox[item.id]),
                          })}
                        </option>
                      </Select>
                    ) : null}
                  </div>
                </Td>
                <Td className="min-w-28">
                  <Input
                    name={`damaged_${item.id}`}
                    inputMode="numeric"
                    defaultValue={c?.damaged ?? ""}
                    aria-label={`${t("receiving.damaged")}: ${item.name}`}
                  />
                </Td>
                <Td className="min-w-48">
                  <Input
                    name={`note_${item.id}`}
                    maxLength={500}
                    defaultValue={c?.note ?? ""}
                    aria-label={`${t("receiving.note")}: ${item.name}`}
                  />
                </Td>
                {chatCell(item)}
              </tr>
            );
          })}
        </tbody>
      </Table>
      <SubmitButton
        variant="secondary"
        {...(primary ? { "data-receiving-counts": "" } : {})}
      >
        {t("receiving.saveCounts")}
      </SubmitButton>
    </form>
  );

  const ricForm = (
    <form
      action={saveRicAction}
      className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
    >
      {hidden}
      <Field label={t("receiving.ricNumber")}>
        <Input
          name="ricNumber"
          required
          maxLength={60}
          defaultValue={row?.ricNumber ?? ""}
        />
      </Field>
      <Field label={t("receiving.step.ricFile")}>
        <input type="file" name="ricFile" className={fileClass} />
      </Field>
      <SubmitButton variant="secondary">{t("receiving.saveRic")}</SubmitButton>
    </form>
  );

  const returnForm = (
    <form
      action={saveReturnAction}
      className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
    >
      {hidden}
      <Field label={t("receiving.step.returnDate")}>
        <Input
          type="date"
          name="returnedAt"
          required
          defaultValue={row?.containerReturnedAt?.slice(0, 10) ?? ""}
        />
      </Field>
      <Field label={t("receiving.step.returnFile")}>
        <input type="file" name="returnFile" className={fileClass} />
      </Field>
      <SubmitButton variant="secondary">
        {t("receiving.saveReturn")}
      </SubmitButton>
    </form>
  );

  /* ---------------- Armazenagem: E9 → E19 → E19? → E22 ---------------- */

  let countsTable: ReactNode = null;
  if (storage) {
    // E9: descarga no CD (lacre, fotos e checklist).
    if (!unloadingDone && !closed) {
      open.push(
        <StepActionBlock
          key="unloading"
          t={t}
          title={t("receiving.step.unloading")}
          by={operator}
          facts={
            row?.sealPhotoDocumentId ||
            row?.containerPhotoDocumentIds?.length ? (
              <>
                {row?.sealPhotoDocumentId ? (
                  <span className="mr-3 inline-block">
                    {t("receiving.step.sealPhotoSent")}
                  </span>
                ) : null}
                {row?.containerPhotoDocumentIds?.length ? (
                  <span className="inline-block">
                    {t("receiving.photosSent", {
                      n: String(row.containerPhotoDocumentIds.length),
                    })}
                  </span>
                ) : null}
              </>
            ) : null
          }
          data={{ "data-receiving-unloading-row": "" }}
        >
          {unloadingForm}
        </StepActionBlock>,
      );
    } else if (unloadingStarted) {
      done.push(
        {
          key: "seal-number",
          action: t("receiving.sealNumber"),
          info: row?.sealNumber || "—",
          by: name(row?.updatedByUserId),
          at: "—",
          data: { "data-receiving-unloading-row": "" },
        },
        {
          key: "seal-intact",
          action: t("receiving.sealIntact"),
          info: row?.sealIntact ? t(`receiving.seal.${row.sealIntact}`) : "—",
          by: name(row?.updatedByUserId),
          at: "—",
        },
        {
          key: "seal-photo",
          action: t("receiving.sealPhoto"),
          info: fileLink(row?.sealPhotoDocumentId),
          by: name(row?.updatedByUserId),
          at: "—",
        },
        {
          key: "container-photos",
          action: t("receiving.containerPhotos"),
          info: row?.containerPhotoDocumentIds?.length
            ? t("receiving.photosSent", {
                n: String(row.containerPhotoDocumentIds.length),
              })
            : "—",
          by: name(row?.updatedByUserId),
          at: "—",
        },
        {
          key: "checklist",
          action: t("receiving.col.checklist"),
          info: t("receiving.step.checklistInfo", {
            n: String(row?.checklist?.length ?? 0),
            total: String(RECEIVING_CHECKS.length),
          }),
          by: name(row?.updatedByUserId),
          at: "—",
        },
      );
      if (!closed)
        fixes.push({
          key: "unloading",
          title: t("receiving.step.unloading"),
          form: unloadingForm,
        });
    }

    // E19: conferência por SKU (depois da descarga registrada).
    if (!countsDone && !closed) {
      if (unloadingStarted)
        open.push(
          <StepActionBlock
            key="counts"
            t={t}
            title={t("receiving.step.counts")}
            by={quality}
            data={{ "data-receiving-counts-block": "" }}
          >
            {countsForm(true)}
          </StepActionBlock>,
        );
      else later += 1;
    }
    if (row?.items?.length) {
      // O que já foi contado: uma informação por coluna, foto primeiro.
      countsTable = (
        <div data-receiving-count-table>
          <h3 className="mb-1 text-sm font-semibold text-zinc-700">
            {t("receiving.step.countsDone")}
          </h3>
          <Table tools={false}>
            <thead>
              <tr>
                <Th className="w-14">{t("receiving.col.photo")}</Th>
                <Th>{t("receiving.col.product")}</Th>
                <Th className="text-right">{t("receiving.col.expected")}</Th>
                <Th className="text-right">{t("receiving.col.received")}</Th>
                <Th className="text-right">{t("receiving.col.cartons")}</Th>
                <Th className="text-right">{t("receiving.col.damaged")}</Th>
                <Th>{t("receiving.col.divergence")}</Th>
                <Th>{t("receiving.col.note")}</Th>
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {view.items.map((item) => {
                const c = countOf(item.id);
                const diverges = divergesOf(item.id);
                return (
                  <tr
                    key={item.id}
                    className={diverges ? "bg-red-50/60" : rowClass}
                    data-receiving-count-row={item.id}
                    {...(countsDone
                      ? {
                          "data-receiving-item": item.id,
                          "data-receiving-divergent": diverges ? "1" : "0",
                        }
                      : {})}
                  >
                    <Td className="w-14">{photo(item.id, item.name)}</Td>
                    <Td className="min-w-40 font-medium">
                      {productNameText(t, item.name)}
                    </Td>
                    <Td className="whitespace-nowrap text-right tabular-nums">
                      {item.quantity.toLocaleString(t.intl)} {item.unit}
                    </Td>
                    <Td className="whitespace-nowrap text-right tabular-nums">
                      {c ? c.received.toLocaleString(t.intl) : "—"}
                    </Td>
                    <Td className="whitespace-nowrap text-right tabular-nums">
                      {c?.cartons != null
                        ? c.cartons.toLocaleString(t.intl)
                        : "—"}
                    </Td>
                    <Td className="whitespace-nowrap text-right tabular-nums">
                      {c ? c.damaged.toLocaleString(t.intl) : "—"}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {!c ? (
                        "—"
                      ) : diverges ? (
                        <Badge tone="danger">{t("common.yes")}</Badge>
                      ) : (
                        t("common.no")
                      )}
                    </Td>
                    <Td className="min-w-40">{c?.note || "—"}</Td>
                    {chatCell(item)}
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      );
      if (countsDone && !closed)
        fixes.push({
          key: "counts",
          title: t("receiving.step.counts"),
          form: countsForm(false),
        });
    }

    // E19 / E19?: a qualidade conclui (com ou sem divergência); E22
    // armazenamento quando sem divergência. A trilha do lote (E21, E24 a
    // E27) segue no quadro dos lotes.
    if (qualityDone) {
      done.push({
        key: "quality",
        action: t("receiving.step.quality"),
        info: (
          <span
            className={
              row?.qualityResult === "divergent"
                ? "text-red-700"
                : "text-emerald-700"
            }
            data-quality-result={row?.qualityResult ?? ""}
          >
            {t(
              row?.qualityResult === "divergent"
                ? "receiving.step.result.divergent"
                : "receiving.step.result.ok",
            )}
          </span>
        ),
        by: name(row?.qualityByUserId),
        at: date(row?.qualityAt),
        data: { "data-receiving-quality": "" },
      });
      if (row?.qualityNote)
        done.push({
          key: "quality-note",
          action: t("receiving.step.qualityNote"),
          info: row.qualityNote,
          by: name(row.qualityByUserId),
          at: date(row.qualityAt),
        });
      if (row?.storedAt)
        done.push({
          key: "stored",
          action: t("receiving.step.stored"),
          info: t("receiving.step.storedInfo"),
          by: name(row.qualityByUserId),
          at: date(row.storedAt),
        });
    } else if (!closed) {
      if (countsDone)
        open.push(
          <StepActionBlock
            key="quality"
            t={t}
            title={t("quality.conclude")}
            by={quality}
            facts={
              <>
                <span className="block">{t("quality.hint")}</span>
                {view.divergences ? (
                  <span className="block text-red-700">
                    {t("receiving.step.divergent", {
                      n: String(view.divergences),
                    })}
                  </span>
                ) : null}
              </>
            }
            data={{ "data-receiving-quality": "" }}
          >
            {canQuality ? (
              <form
                action={concludeQualityAction}
                className="flex flex-wrap items-end gap-2"
                data-quality-form
              >
                {hidden}
                <Input
                  name="qualityNote"
                  maxLength={1000}
                  required={view.divergences > 0}
                  placeholder={t("quality.note")}
                  aria-label={t("quality.note")}
                  className="min-w-0 flex-1"
                />
                <SubmitButton data-quality-conclude>
                  {t("quality.conclude")}
                </SubmitButton>
              </form>
            ) : null}
          </StepActionBlock>,
        );
      else later += 1;
    }
  }

  /* ---------------- Retorno: E20 RIC, devolução, encerramento ---------------- */

  let finance: ReactNode = null;
  if (returning) {
    // E20: RIC (a transportadora emite; a Wellmix registra no lugar dela).
    if (!ricDone && !closed) {
      open.push(
        <StepActionBlock
          key="ric"
          t={t}
          title={t("receiving.step.ric")}
          by={t("role.carrier")}
          onBehalf
          data={{ "data-receiving-ric": "" }}
        >
          {ricForm}
        </StepActionBlock>,
      );
    } else if (ricDone) {
      done.push(
        {
          key: "ric",
          action: t("receiving.ricNumber"),
          info: row?.ricNumber ?? "—",
          by: name(row?.updatedByUserId),
          at: "—",
          data: { "data-receiving-ric": "" },
        },
        {
          key: "ric-file",
          action: t("receiving.step.ricFile"),
          info: fileLink(row?.ricDocumentId),
          by: name(row?.updatedByUserId),
          at: "—",
        },
      );
      if (!closed)
        fixes.push({
          key: "ric",
          title: t("receiving.step.ric"),
          form: ricForm,
        });
    }

    // Devolução do container vazio.
    if (!returnDone && !closed) {
      open.push(
        <StepActionBlock
          key="return"
          t={t}
          title={t("receiving.step.return")}
          by={operator}
          data={{ "data-receiving-return": "" }}
        >
          {returnForm}
        </StepActionBlock>,
      );
    } else if (returnDone) {
      done.push(
        {
          key: "return",
          action: t("receiving.step.returnDate"),
          info: date(row?.containerReturnedAt),
          by: name(row?.updatedByUserId),
          at: date(row?.containerReturnedAt),
          data: { "data-receiving-return": "" },
        },
        {
          key: "return-file",
          action: t("receiving.step.returnFile"),
          info: fileLink(row?.containerReturnDocumentId),
          by: name(row?.updatedByUserId),
          at: date(row?.containerReturnedAt),
        },
      );
      if (!closed)
        fixes.push({
          key: "return",
          title: t("receiving.step.return"),
          form: returnForm,
        });
    }

    // Encerramento: depois do RIC e da devolução. O que falta da
    // Armazenagem (outro passo) fica dito no bloco, com o botão travado.
    if (closed) {
      done.push({
        key: "closed",
        action: t("receiving.step.closed"),
        info: t("receiving.closedBadge"),
        by: name(row?.closedByUserId),
        at: date(row?.closedAt),
        data: { "data-receiving-closed": "" },
      });
      if (row?.closingNote)
        done.push({
          key: "closing-note",
          action: t("receiving.step.closingNote"),
          info: row.closingNote,
          by: name(row.closedByUserId),
          at: date(row.closedAt),
        });
    } else if (ricDone && returnDone) {
      const missing = view.missing.map((m) =>
        t(`receiving.missing.${m}` as DictionaryKey),
      );
      open.push(
        <StepActionBlock
          key="close"
          t={t}
          title={t("receiving.step.close")}
          by={operator}
          facts={
            missing.length ? (
              <span className="text-amber-700" data-receiving-missing>
                {t(
                  storage
                    ? "receiving.missing"
                    : "receiving.step.missingStorage",
                  { list: missing.join(", ") },
                )}
              </span>
            ) : null
          }
          data={{ "data-receiving-close-block": "" }}
        >
          <form
            action={closeReceivingAction}
            className="flex flex-wrap items-end gap-2"
          >
            {hidden}
            <Input
              name="closingNote"
              maxLength={1000}
              placeholder={t("receiving.closingNote")}
              aria-label={t("receiving.closingNote")}
              className="min-w-0 flex-1"
            />
            <SubmitButton
              disabled={view.missing.length > 0}
              data-receiving-close
            >
              {t("receiving.close")}
            </SubmitButton>
          </form>
        </StepActionBlock>,
      );
    } else later += 1;

    // Fechamento financeiro (adiantado × devido): uma informação por
    // coluna; cada lado só com a permissão dele.
    if (showCustomerValues || showSupplierValues)
      finance = (
        <div data-receiving-closing>
          <h3 className="mb-1 text-sm font-semibold text-zinc-700">
            {t("receiving.closing")}
          </h3>
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("receiving.col.side")}</Th>
                <Th className="text-right">{t("receiving.col.total")}</Th>
                <Th className="text-right">{t("receiving.col.paidAmount")}</Th>
                <Th className="text-right">{t("receiving.col.dueAmount")}</Th>
              </tr>
            </thead>
            <tbody>
              {showCustomerValues ? (
                <tr className={rowClass} data-receiving-finance="customer">
                  <Td className="whitespace-nowrap font-medium">
                    {t("receiving.customerSide")}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {money(
                      view.finance.customerTotal,
                      view.finance.customerCurrency,
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {money(
                      view.finance.customerPaid,
                      view.finance.customerCurrency,
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {view.finance.customerDue !== null ? (
                      <strong
                        className={
                          view.finance.customerDue > 0
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }
                      >
                        {money(
                          view.finance.customerDue,
                          view.finance.customerCurrency,
                        )}
                      </strong>
                    ) : (
                      "—"
                    )}
                  </Td>
                </tr>
              ) : null}
              {showSupplierValues ? (
                <tr className={rowClass} data-receiving-finance="supplier">
                  <Td className="whitespace-nowrap font-medium">
                    {t("receiving.supplierSide")}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {money(
                      view.finance.supplierTotal,
                      view.finance.supplierCurrency,
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {money(
                      view.finance.supplierPaid,
                      view.finance.supplierCurrency,
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {view.finance.supplierDue !== null ? (
                      <strong>
                        {money(
                          view.finance.supplierDue,
                          view.finance.supplierCurrency,
                        )}
                      </strong>
                    ) : (
                      "—"
                    )}
                  </Td>
                </tr>
              ) : null}
            </tbody>
          </Table>
        </div>
      );
  }

  const doneBlock =
    done.length || countsTable || fixes.length || finance ? (
      <div className="space-y-3">
        <StepDoneTable t={t} rows={done} />
        {countsTable}
        {fixes.length ? (
          <div className="space-y-2" data-receiving-fixes>
            <p className="text-xs text-zinc-500">
              {t("receiving.step.fixHint")}
            </p>
            {fixes.map((f) => (
              <details
                key={f.key}
                className="rounded-lg border border-zinc-200 p-3"
                data-receiving-fix={f.key}
              >
                <summary className="cursor-pointer text-sm font-medium text-zinc-800">
                  {t("receiving.step.fix", { action: f.title })}
                </summary>
                <div className="mt-2">{f.form}</div>
              </details>
            ))}
          </div>
        ) : null}
        {finance}
      </div>
    ) : null;

  return (
    <Card
      title={t("receiving.title")}
      actions={
        closed ? (
          <Badge tone="success">{t("receiving.closedBadge")}</Badge>
        ) : view.divergences ? (
          <Badge tone="danger">
            {t("receiving.divergences", { n: String(view.divergences) })}
          </Badge>
        ) : null
      }
    >
      <span id="receiving" className="block scroll-mt-24" />
      <div className="space-y-3" data-receiving-card>
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        <StepActions t={t} open={open} later={later} done={doneBlock} />
      </div>
    </Card>
  );
}
