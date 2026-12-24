import { ActionError } from "@/components/action-error";
import { demandBookFinal } from "@/lib/demand-book";
import Link from "next/link";
import {
  getStore,
  SHEET_CURRENCIES,
  SHEET_INCOTERMS,
  type BookingLot,
  type GpIndication,
  type GpOfferStatus,
  type User,
} from "@/lib/db";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { GpBookStage } from "@/lib/gp-book";
import {
  gpBookPanel,
  listGpOffersFor,
  type GpBookItemView,
  type GpBookView,
  type GpChatEntry,
} from "@/lib/services/gp-book";
import { demandBookGaps, demandBookSource } from "@/lib/services/demand-book";
import { pickableFamilies } from "@/lib/families";
import { familyIndex } from "@/lib/services/families";
import {
  Alert,
  Badge,
  Card,
  Empty,
  Field,
  Input,
  Select,
  Table,
  Td,
  Textarea,
  Th,
  formatDate,
  linkClass,
  type Tone,
} from "@/components/ui";
import { SituationHeads } from "@/components/order-standard-cells";
import { CompletionTd, SlaTd, TurnTd } from "@/components/situation-cells";
import { completion } from "@/lib/completion";
import { SubmitButton } from "@/components/submit-button";
import { PhaseLink } from "@/components/phase-link";
import {
  answerGpOfferAction,
  postGpChatAction,
  reopenGpOffersAction,
  reviewGpSamplingAction,
  reviewGpSampleAction,
  sendDemandBookAction,
  setGpIndicationAction,
  setGpItemArtAction,
} from "../../actions/gp-book";
import { formatDateTime } from "@/lib/dates";

/*
 * Book do GP (dono, 18/12/2026; docs/GP_BOOK.md): as peças de tela.
 * O GP nunca vê o nome do Supplier ("Fornecedor") e o Supplier nunca vê o
 * do GP ("GP"); só o quadro da Wellmix mostra os nomes.
 */

const fileHref = (id: string) => `/api/files/${id}`;

const STATUS_TONE: Record<GpOfferStatus, Tone> = {
  invited: "warning",
  accepted: "info",
  declined: "neutral",
  won: "success",
  lost: "neutral",
};

const STAGE_TONE: Record<GpBookStage, Tone> = {
  preparing: "warning",
  wellmix: "warning",
  family: "warning",
  offers: "info",
  no_offer: "danger",
  chosen: "success",
};

const statusLabel = (t: Translate, status: GpOfferStatus) =>
  t(`gpBook.offer.status.${status}` as DictionaryKey);

const stageLabel = (t: Translate, stage: GpBookStage) =>
  t(`gpBook.stage.${stage}` as DictionaryKey);

function Thumb({ id, label }: { id: string; label: string }) {
  return (
    <a href={fileHref(id)} target="_blank" rel="noopener" title={label}>
      {/* eslint-disable-next-line @next/next/no-img-element -- arquivo privado servido por /api/files com sessão */}
      <img
        src={`${fileHref(id)}?thumb=1`}
        alt={label}
        className="h-12 w-12 rounded border border-zinc-200 object-cover"
      />
    </a>
  );
}

/** No lançamento do GP: só a família (linha de produtos), sem obrigação. */
export async function GpLaunchFields({ t }: { t: Translate }) {
  const families = await familyIndex()
    .then((index) => pickableFamilies(index))
    .catch(() => []);
  return (
    <>
      <Alert tone="info">{t("gpBook.launch.hint")}</Alert>
      <Field
        label={t("gpBook.launch.family")}
        hint={t("gpBook.launch.familyHint")}
      >
        <Select search name="familyCode" defaultValue="" data-gp-family>
          <option value="">{t("gpBook.launch.familyNone")}</option>
          {families.map((f) => (
            <option key={f.code} value={f.code}>
              {f.name}
            </option>
          ))}
        </Select>
      </Field>
      <input type="hidden" name="currency" value="USD" />
    </>
  );
}

/** Na lista de Books do Supplier: os books de GP que esperam o aceite dele. */
export async function GpOffersCard({ user, t }: { user: User; t: Translate }) {
  const offers = await listGpOffersFor(user);
  if (!offers.length) return null;
  // Só books da Wellmix (produtos novos): os textos não falam em GP.
  const ts = offers.every((o) => o.from === "wellmix");
  return (
    <div className="mb-3" data-gp-offers>
      <Card title={t(ts ? "demandBook.offers.title" : "gpBook.offers.title")}>
        <p className="mb-2 text-sm text-zinc-600">
          {t(ts ? "demandBook.offers.hint" : "gpBook.offers.hint")}
        </p>
        <Table tools={false}>
          <thead>
            <tr>
              <Th>{t("gpBook.col.book")}</Th>
              <Th>{t("gpBook.col.items")}</Th>
              <SituationHeads t={t} omit={["step"]} />
              <Th>{t("gpBook.col.status")}</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {offers.map((o) => (
              <tr key={o.lotId} data-gp-offer-row={o.lotId}>
                <Td>
                  {t(
                    o.from === "wellmix" ? "demandBook.of" : "gpBook.bookOfGp",
                    { n: o.number },
                  )}
                </Td>
                <Td>{o.itemCount}</Td>
                {/* Aberta, ele responde até o prazo; respondida ou vencida,
                    não há o que fazer. */}
                <TurnTd
                  t={t}
                  party={o.open ? "supplier" : null}
                  viewer="supplier"
                  href={`/app/booking/gp/${o.lotId}`}
                />
                <SlaTd t={t} dueAt={o.dueAt} pending={o.open} exact />
                <CompletionTd
                  t={t}
                  c={completion(o.status === "invited" ? 0 : 1, 1)}
                />
                <Td>
                  <Badge tone={STATUS_TONE[o.status]}>
                    {statusLabel(t, o.status)}
                  </Badge>
                </Td>
                <Td>
                  <Link
                    href={`/app/booking/gp/${o.lotId}`}
                    className={linkClass}
                  >
                    {t(o.open ? "gpBook.offers.answer" : "gpBook.offers.open")}
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}

/** O GP, enquanto preenche: a arte de cada item. */
export function GpArtCard({
  t,
  lotId,
  items,
}: {
  t: Translate;
  lotId: string;
  items: {
    id: string;
    position: number;
    productName?: string | null;
    description?: string | null;
    artDocumentId?: string | null;
  }[];
}) {
  return (
    <div className="mb-3 scroll-mt-24" id="arte" data-gp-art>
      <Card title={t("gpBook.art.title")}>
        <p className="mb-2 text-sm text-zinc-600">{t("gpBook.art.hint")}</p>
        <Table tools={false}>
          <thead>
            <tr>
              <Th>{t("gpBook.col.line")}</Th>
              <Th>{t("gpBook.col.item")}</Th>
              <Th>{t("gpBook.col.art")}</Th>
              <Th>{t("gpBook.art.upload")}</Th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <Td>{item.position + 1}</Td>
                <Td wrap>
                  {item.productName?.trim() || item.description?.trim() || "—"}
                </Td>
                <Td>
                  {item.artDocumentId ? (
                    <a
                      href={fileHref(item.artDocumentId)}
                      target="_blank"
                      rel="noopener"
                      className={linkClass}
                      data-gp-art-file={item.id}
                    >
                      {t("gpBook.art.view")}
                    </a>
                  ) : (
                    "—"
                  )}
                </Td>
                <Td>
                  <form
                    action={setGpItemArtAction}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="lotId" value={lotId} />
                    <input type="hidden" name="itemId" value={item.id} />
                    <Input
                      type="file"
                      dense
                      name="art"
                      required
                      accept="image/*,application/pdf"
                      className="max-w-56"
                      aria-label={t("gpBook.art.upload")}
                    />
                    <SubmitButton variant="secondary">
                      {t("gpBook.art.send")}
                    </SubmitButton>
                  </form>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}

/**
 * O GP indica, se quiser, o Supplier e a fábrica dele (dono, 19/12/2026;
 * docs/GP_BOOK.md, seção 6), enquanto preenche o book.
 */
export function GpIndicationCard({
  t,
  lotId,
  indication,
  saved,
}: {
  t: Translate;
  lotId: string;
  indication: GpIndication | null;
  saved?: boolean;
}) {
  const supplier = indication?.supplier ?? null;
  const factory = indication?.factory ?? null;
  return (
    <div className="mb-3 scroll-mt-24" id="indicacao" data-gp-indication>
      <Card title={t("gpBook.indication.title")}>
        <p className="mb-2 text-sm text-zinc-600">
          {t("gpBook.indication.hint")}
        </p>
        {saved ? (
          <div className="mb-2">
            <Alert tone="success">{t("gpBook.indication.saved")}</Alert>
          </div>
        ) : null}
        <form action={setGpIndicationAction} className="space-y-3">
          <input type="hidden" name="lotId" value={lotId} />
          <div className="grid gap-3 md:grid-cols-4">
            <Field label={t("gpBook.indication.supplierName")}>
              <Input
                name="supplierName"
                maxLength={160}
                defaultValue={supplier?.name ?? ""}
                data-no-translate
              />
            </Field>
            <Field
              label={t("gpBook.indication.supplierEmail")}
              hint={t("gpBook.indication.supplierEmailHint")}
            >
              <Input
                name="supplierEmail"
                type="email"
                maxLength={160}
                defaultValue={supplier?.email ?? ""}
                data-no-translate
              />
            </Field>
            <Field label={t("gpBook.indication.supplierContact")}>
              <Input
                name="supplierContact"
                maxLength={160}
                defaultValue={supplier?.contactName ?? ""}
                data-no-translate
              />
            </Field>
            <Field
              label={t("gpBook.indication.country")}
              hint={t("gpBook.indication.countryHint")}
            >
              <Input
                name="supplierCountry"
                maxLength={60}
                defaultValue={supplier?.country ?? ""}
              />
            </Field>
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <Field
              label={t("gpBook.indication.factoryName")}
              hint={t("gpBook.indication.factoryHint")}
            >
              <Input
                name="factoryName"
                maxLength={160}
                defaultValue={factory?.name ?? ""}
                data-no-translate
              />
            </Field>
            <Field label={t("gpBook.indication.factoryCountry")}>
              <Input
                name="factoryCountry"
                maxLength={60}
                defaultValue={factory?.country ?? ""}
              />
            </Field>
          </div>
          <SubmitButton variant="secondary" data-gp-indication-save>
            {t("gpBook.indication.save")}
          </SubmitButton>
        </form>
      </Card>
    </div>
  );
}

/** Os itens do book (arte, foto e especificação), sem preço. */
function ItemsTable({
  t,
  items,
  priceFor,
}: {
  t: Translate;
  items: GpBookItemView[];
  /** Supplier que responde: o campo do preço de cada item. */
  priceFor?: (item: GpBookItemView) => React.ReactNode;
}) {
  return (
    <Table tools={false}>
      <thead>
        <tr>
          <Th>{t("gpBook.col.line")}</Th>
          <Th>{t("gpBook.col.photo")}</Th>
          <Th>{t("gpBook.col.art")}</Th>
          <Th>{t("gpBook.col.item")}</Th>
          <Th>{t("gpBook.col.spec")}</Th>
          <Th>{t("gpBook.col.qty")}</Th>
          {priceFor ? <Th>{t("gpBook.col.price")}</Th> : null}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} data-gp-item={item.id}>
            <Td>{item.position}</Td>
            <Td>
              <span className="flex gap-1">
                {item.photoIds.slice(0, 3).map((id) => (
                  <Thumb key={id} id={id} label={t("gpBook.col.photo")} />
                ))}
                {item.photoIds.length ? null : "—"}
              </span>
            </Td>
            <Td>
              {item.artDocumentId ? (
                <a
                  href={fileHref(item.artDocumentId)}
                  target="_blank"
                  rel="noopener"
                  className={linkClass}
                >
                  {t("gpBook.art.view")}
                </a>
              ) : (
                "—"
              )}
            </Td>
            <Td wrap>
              <span className="block font-medium">{item.name}</span>
              {item.description && item.description !== item.name ? (
                <span className="block text-zinc-600">{item.description}</span>
              ) : null}
            </Td>
            <Td wrap>
              {[
                item.material,
                item.size,
                item.capacityMl ? `${item.capacityMl} ml` : null,
                item.packageType,
                item.colors,
                item.masterCartonQty
                  ? t("gpBook.spec.carton", { n: item.masterCartonQty })
                  : null,
              ]
                .filter(Boolean)
                .join(" · ") || "—"}
            </Td>
            <Td>{item.quantity ?? "—"}</Td>
            {priceFor ? <Td>{priceFor(item)}</Td> : null}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/** A conversa do book: "GP" e "Fornecedor", nunca um nome. */
function ChatThread({
  t,
  lotId,
  offerId,
  title,
  canWrite,
  messages,
}: {
  t: Translate;
  lotId: string;
  offerId: string;
  title: string;
  canWrite: boolean;
  messages: GpChatEntry[];
}) {
  return (
    <div className="rounded border border-zinc-200 p-3" data-gp-chat={offerId}>
      <p className="mb-2 text-sm font-medium text-zinc-800">{title}</p>
      {messages.length ? (
        <ul className="mb-2 space-y-2" data-no-translate>
          {messages.map((m) => (
            <li key={m.id} className="text-sm">
              <span className="font-medium text-zinc-700">
                {m.mine
                  ? t("gpBook.chat.me")
                  : t(
                      m.side === "gp"
                        ? "gpBook.chat.gp"
                        : "gpBook.chat.supplier",
                    )}
              </span>
              <span className="ml-2 text-xs text-zinc-500">
                {formatDateTime(m.at, t)}
              </span>
              <span className="block whitespace-pre-wrap text-zinc-800">
                {m.body}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-2 text-sm text-zinc-500">{t("gpBook.chat.empty")}</p>
      )}
      {canWrite ? (
        <form action={postGpChatAction} className="flex flex-col gap-2">
          <input type="hidden" name="lotId" value={lotId} />
          <input type="hidden" name="offerId" value={offerId} />
          <Textarea
            name="body"
            rows={2}
            required
            maxLength={2000}
            aria-label={t("gpBook.chat.write")}
            placeholder={t("gpBook.chat.write")}
          />
          <div>
            <SubmitButton variant="secondary">
              {t("gpBook.chat.send")}
            </SubmitButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}

/** A tela do book do GP para quem é de fora: o GP ou um Supplier convidado. */
export function GpBookScreen({
  user,
  t,
  view,
  saved,
  errorText,
}: {
  /** Quem vê: os links para áreas fechadas na fase ficam em texto (D13a). */
  user: User;
  t: Translate;
  view: GpBookView;
  saved: string;
  errorText: string | null;
}) {
  const { lot, offer } = view;
  const gp = view.side === "gp";
  const prices = offer?.prices ?? {};
  return (
    <div className="space-y-4">
      <ActionError t={t}>{errorText}</ActionError>
      {saved ? (
        <Alert tone="success">
          <span data-gp-saved={saved}>
            {t(`gpBook.saved.${saved}` as DictionaryKey)}
          </span>
        </Alert>
      ) : null}
      <Card title={t("gpBook.card.status")}>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Badge tone={STAGE_TONE[view.stage]}>
            <span data-gp-stage={view.stage}>{stageLabel(t, view.stage)}</span>
          </Badge>
          {lot.familyName ? (
            <span>{t("gpBook.family", { name: lot.familyName })}</span>
          ) : null}
          {lot.dueAt && view.stage === "offers" ? (
            <span>
              {t("gpBook.dueAt", { when: formatDateTime(lot.dueAt, t) })}
            </span>
          ) : null}
          {gp && view.counts ? (
            <span data-gp-counts>
              {t("gpBook.counts", {
                invited: view.counts.invited,
                answered: view.counts.answered,
                accepted: view.counts.accepted,
              })}
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-sm text-zinc-600">
          {t(
            `gpBook.stage.${view.stage}.${gp ? "gp" : "supplier"}` as DictionaryKey,
          )}
        </p>
        {gp && (view.indication?.supplier || view.indication?.factory) ? (
          <p className="mt-2 text-sm" data-gp-own-indication data-no-translate>
            {[
              view.indication.supplier
                ? t("gpBook.indication.yourSupplier", {
                    name: view.indication.supplier,
                  })
                : null,
              view.indication.factory
                ? t("gpBook.indication.yourFactory", {
                    name: view.indication.factory,
                  })
                : null,
              view.indication.supplier ? t("gpBook.indication.rule") : null,
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
        ) : null}
        {offer ? (
          <p className="mt-2 text-sm">
            {t("gpBook.offer.yours")}{" "}
            <Badge tone={STATUS_TONE[offer.status]}>
              <span data-gp-offer-status={offer.status}>
                {statusLabel(t, offer.status)}
              </span>
            </Badge>
          </p>
        ) : null}
      </Card>

      {offer?.open ? (
        <Card title={t("gpBook.card.answer")}>
          <form
            action={answerGpOfferAction}
            className="space-y-3"
            data-gp-offer-form
          >
            <input type="hidden" name="lotId" value={lot.id} />
            <p className="text-sm text-zinc-600">{t("gpBook.answer.hint")}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("gpBook.answer.incoterm")}>
                <Select name="incoterm" defaultValue={offer.incoterm ?? "FOB"}>
                  {SHEET_INCOTERMS.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("gpBook.answer.currency")}>
                <Select name="currency" defaultValue={offer.currency ?? "USD"}>
                  {SHEET_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <ItemsTable
              t={t}
              items={view.items}
              priceFor={(item) => (
                <Input
                  name={`price.${item.id}`}
                  inputMode="decimal"
                  defaultValue={
                    prices[item.id] !== undefined ? String(prices[item.id]) : ""
                  }
                  className="w-28"
                  aria-label={`${t("gpBook.col.price")} ${item.position}`}
                  data-gp-price={item.id}
                />
              )}
            />
            <Field label={t("gpBook.answer.note")}>
              <Textarea
                name="note"
                rows={2}
                maxLength={1000}
                defaultValue={offer.note ?? ""}
              />
            </Field>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                name="declared"
                value="1"
                data-gp-declare
              />
              <span>{t("gpBook.answer.declare")}</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <SubmitButton
                name="decision"
                value="accept"
                variant="primary"
                data-gp-accept
              >
                {t("gpBook.answer.accept")}
              </SubmitButton>
              <SubmitButton
                name="decision"
                value="decline"
                variant="secondary"
                confirmText={t("gpBook.answer.declineConfirm")}
                formNoValidate
                data-gp-decline
              >
                {t("gpBook.answer.decline")}
              </SubmitButton>
            </div>
          </form>
        </Card>
      ) : (
        <Card title={t("gpBook.card.items")}>
          {view.items.length ? (
            <ItemsTable
              t={t}
              items={view.items}
              priceFor={
                offer && Object.keys(prices).length
                  ? (item) =>
                      prices[item.id] !== undefined
                        ? `${offer.incoterm ?? ""} ${offer.currency ?? ""} ${prices[item.id]}`.trim()
                        : "—"
                  : undefined
              }
            />
          ) : (
            <Empty>{t("gpBook.items.empty")}</Empty>
          )}
        </Card>
      )}

      {gp && view.samplings.length ? (
        <div id="amostragem" className="scroll-mt-24">
          <Card title={t("gpBook.card.sampling")}>
            <p className="mb-2 text-sm text-zinc-600">
              {t("gpBook.sampling.hint")}
            </p>
            <div className="space-y-3">
              {view.samplings.map((s) => (
                <div
                  key={s.requestId}
                  className="rounded border border-zinc-200 p-3"
                  data-gp-sampling={s.requestId}
                >
                  <p className="text-sm font-medium">
                    {s.item}{" "}
                    <Badge
                      tone={
                        s.status === "approved"
                          ? "success"
                          : s.status === "submitted"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {t(`gpBook.sampling.status.${s.status}` as DictionaryKey)}
                    </Badge>
                    <span className="ml-2 text-xs text-zinc-500">
                      {t("gpBook.sampling.round", { n: s.round })}
                    </span>
                  </p>
                  {s.files.length ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {s.files.map((f) =>
                        f.kind === "photo" ? (
                          <Thumb
                            key={f.documentId}
                            id={f.documentId}
                            label={f.fileName}
                          />
                        ) : (
                          <a
                            key={f.documentId}
                            href={fileHref(f.documentId)}
                            target="_blank"
                            rel="noopener"
                            className={linkClass}
                          >
                            {f.fileName}
                          </a>
                        ),
                      )}
                    </div>
                  ) : null}
                  {s.canReview ? (
                    <form
                      action={reviewGpSamplingAction}
                      className="mt-2 space-y-2"
                    >
                      <input type="hidden" name="lotId" value={lot.id} />
                      <input
                        type="hidden"
                        name="requestId"
                        value={s.requestId}
                      />
                      <Textarea
                        name="note"
                        rows={2}
                        maxLength={1000}
                        aria-label={t("gpBook.sampling.note")}
                        placeholder={t("gpBook.sampling.note")}
                      />
                      <div className="flex flex-wrap gap-2">
                        <SubmitButton
                          name="decision"
                          value="approve"
                          variant="primary"
                          data-gp-sampling-approve
                        >
                          {t("gpBook.sampling.approve")}
                        </SubmitButton>
                        <SubmitButton
                          name="decision"
                          value="reject"
                          variant="secondary"
                          data-gp-sampling-reject
                        >
                          {t("gpBook.sampling.reject")}
                        </SubmitButton>
                      </div>
                    </form>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {/* Amostras do pedido de amostras (dono, 20/12/2026): o GP aprova a
          amostra de cada produto pelas fotos (e o vídeo) do fornecedor. */}
      {gp && view.sampleReviews.length ? (
        <div id="amostra-pedido" className="scroll-mt-24">
          <Card title={t("gpBook.card.sampleReview")}>
            <p className="mb-2 text-sm text-zinc-600">
              {t("gpBook.sampleReview.hint")}
            </p>
            <div className="space-y-3">
              {view.sampleReviews.map((r) => (
                <div
                  key={r.requirementId}
                  className="rounded border border-zinc-200 p-3"
                  data-gp-sample-review={r.requirementId}
                >
                  <p className="text-sm font-medium">
                    {r.item}{" "}
                    <Badge
                      tone={
                        r.status === "done"
                          ? "success"
                          : r.status === "rejected"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {t(
                        `gpBook.sampleReview.status.${r.status}` as DictionaryKey,
                      )}
                    </Badge>
                    {r.urgent ? (
                      <span className="ml-1">
                        <Badge tone="danger">
                          {t("gpBook.sampleReview.urgent")}
                        </Badge>
                      </span>
                    ) : null}
                    <span className="ml-2 text-xs text-zinc-500">
                      {t("gpBook.sampleReview.order", { n: r.orderNumber })}
                    </span>
                  </p>
                  {r.files.length ? (
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      {r.files.map((f) => {
                        const label = t(
                          `gpBook.sampleReview.file.${f.label}` as DictionaryKey,
                        );
                        return (
                          <span
                            key={f.documentId}
                            className="inline-flex items-center gap-1 text-xs text-zinc-600"
                          >
                            {f.kind === "photo" ? (
                              <Thumb id={f.documentId} label={label} />
                            ) : (
                              <a
                                href={fileHref(f.documentId)}
                                target="_blank"
                                rel="noopener"
                                className={linkClass}
                              >
                                {label}
                              </a>
                            )}
                            {f.kind === "photo" ? label : null}
                          </span>
                        );
                      })}
                    </div>
                  ) : null}
                  {r.note ? (
                    <p className="mt-1 text-xs text-red-700">
                      {t("gpBook.sampleReview.lastNote", { note: r.note })}
                    </p>
                  ) : null}
                  {r.canReview ? (
                    <form
                      action={reviewGpSampleAction}
                      className="mt-2 space-y-2"
                    >
                      <input type="hidden" name="lotId" value={lot.id} />
                      <input
                        type="hidden"
                        name="requirementId"
                        value={r.requirementId}
                      />
                      <Textarea
                        name="note"
                        rows={2}
                        maxLength={1000}
                        aria-label={t("gpBook.sampleReview.note")}
                        placeholder={t("gpBook.sampleReview.note")}
                      />
                      <div className="flex flex-wrap gap-2">
                        <SubmitButton
                          name="decision"
                          value="approve"
                          variant="primary"
                          data-gp-sample-approve
                        >
                          {t("gpBook.sampleReview.approve")}
                        </SubmitButton>
                        <SubmitButton
                          name="decision"
                          value="reject"
                          variant="secondary"
                          data-gp-sample-reject
                        >
                          {t("gpBook.sampleReview.reject")}
                        </SubmitButton>
                      </div>
                    </form>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {gp && view.inspections.length ? (
        <Card title={t("gpBook.card.inspection")}>
          <p className="mb-2 text-sm text-zinc-600">
            {t("gpBook.inspection.hint")}
          </p>
          <ul className="space-y-1 text-sm">
            {view.inspections.map((i) => (
              <li key={i.orderId} data-gp-inspection={i.orderId}>
                <PhaseLink
                  user={user}
                  href={`/app/orders/${i.orderId}/inspection-sheet`}
                  className={linkClass}
                >
                  {t("gpBook.inspection.order", { n: i.orderNumber })}
                </PhaseLink>{" "}
                {t("gpBook.inspection.progress", {
                  submitted: i.submitted,
                  approved: i.approved,
                  total: i.total,
                })}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {view.threads.length ? (
        <div id="conversa" className="scroll-mt-24">
          <Card title={t("gpBook.card.chat")}>
            <p className="mb-2 text-sm text-zinc-600">
              {t(gp ? "gpBook.chat.hint.gp" : "gpBook.chat.hint.supplier")}
            </p>
            <div className="space-y-3">
              {view.threads.map((thread) => (
                <ChatThread
                  key={thread.offerId}
                  t={t}
                  lotId={lot.id}
                  offerId={thread.offerId}
                  canWrite={thread.canWrite}
                  messages={thread.messages}
                  title={
                    gp
                      ? thread.chosen
                        ? t("gpBook.chat.title.chosen")
                        : t("gpBook.chat.title.supplierN", { n: thread.index })
                      : t("gpBook.chat.title.gp")
                  }
                />
              ))}
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

/** O produto novo de uma TS (docs/WANTED_PRODUCTS.md): de onde veio e o envio. */
async function DemandBookPart({
  user,
  lot,
  t,
  sending,
}: {
  user: User;
  lot: BookingLot;
  t: Translate;
  sending: boolean;
}) {
  const source = await demandBookSource(lot);
  const gaps = sending
    ? demandBookGaps(
        lot,
        await getStore().list("booking_items", { filter: { lotId: lot.id } }),
      )
    : [];
  return (
    <div className="mt-2 space-y-2 text-sm" data-demand-book>
      {source ? (
        <>
          <p>
            <PhaseLink user={user} href={source.href} className={linkClass}>
              {t("demandBook.panel.source", {
                n: source.number ?? "—",
                customer: source.customerName ?? "—",
              })}
            </PhaseLink>
          </p>
          {source.cancelled ? (
            <Alert tone="warning">{t("demandBook.panel.cancelled")}</Alert>
          ) : source.awaitingCustomer ? (
            <p className="text-zinc-600">{t("demandBook.panel.awaiting")}</p>
          ) : null}
          {!source.cancelled && demandBookFinal(lot) ? (
            <p data-demand-final>{t("demandBook.panel.final")}</p>
          ) : null}
          {source.schedules.some((s) => s.rounds.length > 1) ? (
            <details>
              <summary className="cursor-pointer font-medium">
                {t("demandBook.panel.schedule")}
              </summary>
              <ul className="mt-1 space-y-1">
                {source.schedules.map((s) => (
                  <li key={s.id}>
                    {s.name}:{" "}
                    {s.rounds.length
                      ? s.rounds
                          .map(
                            (r) =>
                              `${r.quantity.toLocaleString(t.intl)} (${formatDate(r.expectedAt, t)})`,
                          )
                          .join(" · ")
                      : s.quantity.toLocaleString(t.intl)}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </>
      ) : null}
      {sending ? (
        <form
          action={sendDemandBookAction}
          className="flex flex-wrap items-center gap-3"
        >
          <input type="hidden" name="lotId" value={lot.id} />
          <SubmitButton
            variant="primary"
            confirmText={t("demandBook.sendConfirm")}
            disabled={gaps.length > 0}
            data-demand-send
          >
            {t("demandBook.send")}
          </SubmitButton>
          {gaps.length ? (
            <span className="text-amber-800" data-demand-gaps={gaps.join(" ")}>
              {t("demandBook.panel.gaps", {
                list: gaps
                  .map((g) => t(`demandBook.gap.${g}` as DictionaryKey))
                  .join(", "),
              })}
            </span>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

/** Página do book da Wellmix: GP, convites, aceites e a escolha (com nomes). */
export async function GpBookPanelCard({
  user,
  lot,
  t,
  invited,
  sent,
}: {
  user: User;
  lot: BookingLot;
  t: Translate;
  invited: boolean;
  /** A Wellmix acabou de enviar o book dos produtos novos. */
  sent: boolean;
}) {
  const panel = await gpBookPanel(user, lot);
  if (!panel) return null;
  const demand = panel.gpName === null;
  return (
    <div id="book-gp" className="scroll-mt-24" data-gp-panel>
      <Card
        title={t(demand ? "demandBook.panel.title" : "gpBook.panel.title")}
        actions={
          panel.canReopen ? (
            <form action={reopenGpOffersAction}>
              <input type="hidden" name="lotId" value={lot.id} />
              <SubmitButton variant="secondary" data-gp-reopen>
                {t("gpBook.panel.reopen")}
              </SubmitButton>
            </form>
          ) : null
        }
      >
        {invited ? (
          <div className="mb-2">
            <Alert tone="success">{t("gpBook.panel.invited")}</Alert>
          </div>
        ) : null}
        {sent && panel.offers.length ? (
          <div className="mb-2">
            <Alert tone="success">{t("demandBook.sent")}</Alert>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {panel.gpName === null ? null : (
            <span data-gp-name>
              {t("gpBook.panel.gp", { name: panel.gpName })}
            </span>
          )}
          <Badge tone={STAGE_TONE[panel.stage]}>
            <span data-gp-stage={panel.stage}>
              {stageLabel(t, panel.stage)}
            </span>
          </Badge>
          {panel.dueAt ? (
            <span>
              {t("gpBook.dueAt", { when: formatDateTime(panel.dueAt, t) })}
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-sm text-zinc-600">
          {demand && panel.stage === "chosen"
            ? t("demandBook.stage.chosen")
            : t(`gpBook.stage.${panel.stage}.wellmix` as DictionaryKey)}
        </p>
        {demand ? (
          <DemandBookPart
            user={user}
            lot={lot}
            t={t}
            sending={panel.stage === "wellmix"}
          />
        ) : null}
        {panel.gpSupplier || panel.gpFactory ? (
          <p className="mt-2 text-sm" data-gp-panel-indication>
            {panel.gpSupplier ? (
              <>
                {t("gpBook.panel.gpSupplier")}{" "}
                <PhaseLink
                  user={user}
                  href={`/app/parties/${panel.gpSupplier.id}`}
                  className={linkClass}
                >
                  {panel.gpSupplier.name}
                </PhaseLink>
                {". "}
              </>
            ) : null}
            {panel.gpFactory ? (
              <>
                {t("gpBook.panel.gpFactory")}{" "}
                <PhaseLink
                  user={user}
                  href={`/app/parties/${panel.gpFactory.id}`}
                  className={linkClass}
                >
                  {panel.gpFactory.name}
                </PhaseLink>
                {". "}
              </>
            ) : null}
            {panel.gpSupplier ? (
              <span className="text-zinc-600">
                {t("gpBook.panel.preference")}
              </span>
            ) : null}
          </p>
        ) : null}
        {panel.arts.length ? (
          <p className="mt-2 text-sm">
            {t("gpBook.panel.arts")}{" "}
            {panel.arts.map((a) => (
              <a
                key={a.itemId}
                href={fileHref(a.artDocumentId)}
                target="_blank"
                rel="noopener"
                className={`${linkClass} mr-2`}
              >
                {a.position}. {a.name}
              </a>
            ))}
          </p>
        ) : null}
        {panel.offers.length ? (
          <div className="mt-3">
            <Table tools={false}>
              <thead>
                <tr>
                  <Th>{t("gpBook.col.supplier")}</Th>
                  <Th>{t("gpBook.col.status")}</Th>
                  <Th>{t("gpBook.col.incoterm")}</Th>
                  <Th>{t("gpBook.col.currency")}</Th>
                  <Th>{t("gpBook.col.sum")}</Th>
                  <Th>{t("gpBook.col.sumUsd")}</Th>
                  <Th>{t("gpBook.col.answered")}</Th>
                  <Th>{t("gpBook.col.note")}</Th>
                </tr>
              </thead>
              <tbody>
                {panel.offers.map((o) => (
                  <tr key={o.id} data-gp-panel-offer={o.partnerId}>
                    <Td wrap>
                      {o.partnerName}
                      {o.indicated ? (
                        <span className="ml-1">
                          <Badge tone="info">
                            {t("gpBook.panel.indicated")}
                          </Badge>
                        </span>
                      ) : null}
                      {o.hasLogin ? null : (
                        <span className="ml-1 text-xs text-amber-700">
                          {t("gpBook.panel.noLogin")}
                        </span>
                      )}
                    </Td>
                    <Td>
                      <Badge tone={STATUS_TONE[o.status]}>
                        {statusLabel(t, o.status)}
                      </Badge>
                    </Td>
                    <Td>{o.incoterm ?? "—"}</Td>
                    <Td>{o.currency ?? "—"}</Td>
                    <Td>{o.sum ?? "—"}</Td>
                    <Td>{o.totalUsd ?? "—"}</Td>
                    <Td>{o.answeredAt ? formatDate(o.answeredAt, t) : "—"}</Td>
                    <Td wrap>{o.note ?? "—"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        ) : panel.stage === "wellmix" ? null : (
          <p className="mt-2 text-sm text-zinc-500">
            {t("gpBook.panel.noOffers")}
          </p>
        )}
        {panel.offers.some((o) => o.chat.length) ? (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium">
              {t("gpBook.panel.chat")}
            </summary>
            <div className="mt-2 space-y-3" data-no-translate>
              {panel.offers
                .filter((o) => o.chat.length)
                .map((o) => (
                  <div key={o.id}>
                    <p className="font-medium">{o.partnerName}</p>
                    <ul className="space-y-1">
                      {o.chat.map((m) => (
                        <li key={m.id}>
                          <span className="text-zinc-600">
                            {m.side === "gp" ? panel.gpName : o.partnerName}
                            {m.authorName ? ` (${m.authorName})` : ""} ·{" "}
                            {formatDateTime(m.at, t)}:
                          </span>{" "}
                          {m.body}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </details>
        ) : null}
      </Card>
    </div>
  );
}
