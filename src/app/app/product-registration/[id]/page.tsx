import Link from "next/link";
import type { MultiCreate } from "../_components/lookup-fields";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canOpen } from "@/lib/auth/screens";
import { ForbiddenError, isAdmin, isWellmix } from "@/lib/auth/permissions";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { getT } from "@/i18n/server";
import { productNameText } from "@/i18n";
import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";
import {
  ncmFiscalPreview,
  registrationContext,
  similarChoices,
} from "@/lib/services/product-registration";
import { NCM_FISCAL_COLUMNS } from "@/lib/ncm-fiscal";
import {
  VARIANT_FIELDS,
  parentDescription,
  registrationField,
} from "@/lib/product-registration";
import { VariantFamily } from "../_components/variant-family";
import { FieldErrors } from "@/components/field-errors";
import { fieldNamesParam } from "@/components/action-error";
import { PhotoGallery } from "@/components/photo-gallery";
import { Alert, Badge, Card, formatDate, linkClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  DealSummary,
  ItemList,
} from "../../supplier-requests/_components/request-product";
import {
  RegistrationForm,
  type FormExtras,
} from "../_components/registration-form";
import { groupTuple, type GroupTuple } from "@/lib/sankhya-registry";
import { registryLabels } from "@/lib/registry-labels";
import { SimilarColumn, SimilarModal } from "../_components/similar";
import { ManagerBox, RegistrationChat } from "../_components/manager-chat";
import { RegistrationVideo } from "../_components/registration-video";
import { releaseRequestProductAction } from "../../actions/supplier-requests";
import {
  portalTestCopyAction,
  registrationLockAction,
} from "../../actions/product-registration";
import { formatDateTime } from "@/components/inspection-result-card";
import { stepTouchHistory } from "@/lib/services/step-touch";
import { StepTouchHistoryCard } from "@/components/step-touch-history";

/*
 * Pelo produto pai, o cadastro inclui um produto por variação no Sankhya,
 * um depois do outro: a ação pode passar do minuto (dono, 11/12/2026).
 */
export const maxDuration = 300;

/*
 * Cadastrar produto: um produto (docs/PRODUCT_REGISTRATION.md). No alto, o
 * que o processo juntou (fotos, cotação, book, fornecedor e condições); no
 * meio, o cadastro do Sankhya já preenchido; depois, associar a um produto
 * que já existe (ou, com o produto, a vitrine e o CODPROD) e, para o
 * administrador, o de-para dos campos com as colunas do Sankhya.
 */
export default async function ProductRegistrationDetailPage({
  params,
  searchParams,
}: PageProps<"/app/product-registration/[id]">) {
  const user = await getCurrentUser();
  const { id } = await params;
  if (!user) redirect(`/login?next=/app/product-registration/${id}`);
  if (!isWellmix(user)) notFound();
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v : "";
  };
  const t = await getT();
  // Quem cadastra (tela Cadastrar produto) ou o GP do item, só consultando
  // e conversando (dono, 30/11/2026); os outros voltam com o "sem acesso".
  const ctx = await registrationContext(user, id).catch((error) => {
    if (error instanceof ForbiddenError) {
      requireScreen(user, "productRegistration");
      notFound();
    }
    throw error;
  });
  if (!ctx) notFound();
  const r = ctx.request;
  const it = r.item;
  const seesPrice = canSeePurchasePrice(user);
  // 1º acesso e 1º download deste produto no passo (dono, 17/12/2026;
  // docs/STEP_TOUCHES.md): o histórico do passo, abaixo da conversa com o GP.
  const touches = await stepTouchHistory({
    user,
    stepId: "new-product/registration",
    subject: "supplier_request",
    subjectIds: [r.batchId || r.id],
    itemId: r.id,
  }).catch(() => []);
  // Produto pai (dono, 11/12/2026): com variações, o formulário é o do pai e
  // cada variação vira um filho; `?single=1` cadastra só esta variação.
  const variants = ctx.variants && one("single") !== "1" ? ctx.variants : null;
  const formValues = variants
    ? {
        ...ctx.values,
        descrPt:
          parentDescription(ctx.values.descrPt, r.variant?.variation) ?? "",
      }
    : ctx.values;

  // Avisos da volta das ações.
  const error = one("error");
  const errorKey = [
    `productRegistration.error.${error}`,
    `supplierRequests.error.${error}`,
    `common.${error}`,
  ].find((k) => k in dictionaries.pt) as DictionaryKey | undefined;
  const errorText = !error
    ? null
    : errorKey
      ? t(errorKey)
      : fallbackError(t, error);
  const errorFields = fieldNamesParam(sp.fields);
  const notices: string[] = [];
  if (one("registration") === "saved")
    notices.push(t("productRegistration.notice.saved"));
  const productNotice = one("product");
  if (productNotice === "created")
    notices.push(t("productRegistration.notice.created"));
  else if (["linked", "items", "released"].includes(productNotice))
    notices.push(t(`srProduct.notice.${productNotice}` as DictionaryKey));
  const erp = one("erp");
  if (["checked", "unchecked", "cleared"].includes(erp))
    notices.push(t(`srProduct.notice.erp.${erp}` as DictionaryKey));
  else if (erp === "done") notices.push(t("productRegistration.erp.done"));
  if (one("dictionary"))
    notices.push(
      t("productRegistration.notice.dictionary", { n: one("dictionary") }),
    );
  if (one("map") === "saved") notices.push(t("productRegistration.notice.map"));
  if (one("similarApplied"))
    notices.push(
      t("productRegistration.notice.similar", { n: one("similarApplied") }),
    );
  if (one("lists")) notices.push(t("productRegistration.notice.lists"));
  const last = r.registration;
  const offReason =
    last?.sendStatus === "off" &&
    (last.sendDetail === "not_configured" ||
      last.sendDetail === "execution_off" ||
      last.sendDetail === "portal_only")
      ? t(`productRegistration.erp.reason.${last.sendDetail}`)
      : null;

  const { agreedConditions, searchCatalogProducts, suggestCatalogProducts } =
    await import("@/lib/services/supplier-request-product");
  // Produtos parecidos: a busca digitada ou as sugestões pelo código da
  // fábrica e pela descrição.
  // Trava da Pre-order (dono, 16/12/2026; docs/PRODUCT_REGISTRATION.md,
  // "Trava da Pre-order no cadastro"): o produto ainda não cadastrado só se
  // edita com a Pre-order travada para quem vê.
  const { registrationHold } = await import("@/lib/services/registration-lock");
  const hold = await registrationHold(user, r);
  const { getSettings } = await import("@/lib/settings");
  const lockHours = (await getSettings()).registrationLockSlaHours;
  // Livre, quem pode travar já edita: o primeiro cadastro trava para ele.
  const readOnly =
    ctx.readOnly || (!ctx.product && !hold.mine && !hold.canStart);
  const similarQuery = one("pq").slice(0, 80);
  const candidates = readOnly
    ? []
    : similarQuery
      ? await searchCatalogProducts(similarQuery)
      : await suggestCatalogProducts(r);
  const similarId = one("similar");
  const similar =
    !readOnly && similarId && /^[A-Za-z0-9_-]{1,64}$/.test(similarId)
      ? await similarChoices(user, ctx, similarId)
      : null;
  // Os campos com lista: listas do Sankhya e os grupos com os níveis acima.
  const groupTuples: GroupTuple[] = ctx.groups.map((g) =>
    groupTuple(g.value, g.path),
  );
  // Campos fiscais pelo NCM (dono, 27/11/2026): antes da inclusão, o que vai
  // (lido agora no Sankhya); depois, o que foi.
  const fiscalLabel = (column: string) =>
    ctx.dictionary?.fields.find((f) => f.column.toUpperCase() === column)
      ?.label ?? column;
  const fiscalValue = (column: string, value: string) => {
    const option = ctx.dictionary?.options[column]?.find(
      (o) => o.value === value,
    );
    return option ? `${value} - ${option.label}` : value;
  };
  const fiscalRows = (
    values: Record<string, string>,
    counts: Record<string, number> | null,
  ) =>
    NCM_FISCAL_COLUMNS.filter((c) => values[c] !== undefined).map((c) => ({
      column: c,
      label: fiscalLabel(c),
      value: fiscalValue(c, values[c]),
      count: counts?.[c] ?? null,
    }));
  let fiscal: FormExtras["fiscal"] = null;
  if (ctx.product?.sankhyaCode) {
    const sent = last?.fiscal;
    if (sent)
      fiscal = {
        kind: "sent",
        ncm: sent.ncm,
        products: sent.products,
        inactiveOnly: false,
        rows: fiscalRows(sent.values, null),
      };
  } else if (!readOnly) {
    const preview = await ncmFiscalPreview(ctx.values.ncm, ctx.dictionary);
    if (preview?.kind === "fiscal")
      fiscal = {
        kind: "preview",
        ncm: preview.fiscal.ncm,
        products: preview.fiscal.products,
        inactiveOnly: preview.fiscal.inactiveOnly,
        rows: fiscalRows(preview.fiscal.values, preview.fiscal.counts),
      };
    else if (preview) fiscal = preview;
  }
  // "Incluir na lista de cores do Sankhya" (dono, 15/12/2026).
  const colorCreate: MultiCreate | null =
    ctx.registry.canCreate && !readOnly
      ? {
          label: t("productRegistration.multi.createColor"),
          busy: t("productRegistration.multi.creatingColor"),
          errors: {
            forbidden: t("registry.error.forbidden"),
            sankhya_off: t("registry.error.sankhya_off"),
            invalid: t("productRegistration.multi.colorInvalid"),
            failed: t("registry.error.failed"),
          },
        }
      : null;
  const extras: FormExtras = {
    fiscal,
    lines: ctx.lines,
    lists: ctx.lookups.lists,
    groups: groupTuples,
    groupsFromSankhya: ctx.groupsFromSankhya,
    registry: {
      canCreate: ctx.registry.canCreate && !readOnly,
      parents: ctx.registry.parents,
      labels: registryLabels(t),
      color: colorCreate,
    },
    family: ctx.family,
    hiddenFields: variants ? VARIANT_FIELDS : undefined,
    groupLabels: {
      picker: {
        placeholder: t("productRegistration.picker.placeholder"),
        typeMore: t("productRegistration.picker.typeMore"),
        none: t("productRegistration.picker.none"),
        loading: t("productRegistration.picker.loading"),
        pick: t("productRegistration.picker.pick"),
        clear: t("productRegistration.picker.clear"),
      },
      group: t("productRegistration.groupInfo.group"),
      subgroup: t("productRegistration.groupInfo.subgroup"),
      collection: t("productRegistration.groupInfo.collection"),
      category: t("productRegistration.groupInfo.category"),
      fromFamily: t("productRegistration.groupInfo.fromFamily"),
      otherFamilies: t("productRegistration.groupInfo.otherFamilies"),
      mismatch: t("productRegistration.groupInfo.mismatch"),
      family: t("productRegistration.groupInfo.family"),
    },
  };
  const deal = seesPrice
    ? agreedConditions(r)
    : { ...agreedConditions(r), price: null, currency: null };

  // Fotos: a do item (book) e as da amostra.
  // As fotos que ele mandou ficam, também as da amostragem fechada na
  // aprovação (dono, 10/12/2026).
  const sampling = r.sampling ?? null;
  const photos = [
    ...ctx.photoDocumentIds.map((pid) => ({ id: pid, label: null })),
    ...(sampling?.files ?? [])
      .filter((f) => f.kind === "photo")
      .map((f) => ({ id: f.documentId, label: f.fileName })),
  ];
  const name = variants
    ? formValues.descrPt || it.description || "—"
    : (ctx.product?.name ?? ctx.values.descrPt ?? it.description ?? "—");

  // Itens do book a ligar (antes de o produto existir). A relação entre
  // itens de books é decidida na Seleção (dono, 10/12/2026): aqui vêm só os
  // que a Seleção juntou ao escolhido (alternativas, grupo comparado, bloco),
  // já marcados. Escolhido sozinho, nada é perguntado de novo: só o botão
  // discreto "Ligar outro item do book", que abre a busca (`?itens=1`).
  let items = null;
  if (!readOnly && !ctx.product && r.bookingItemId) {
    const svc = await import("@/lib/services/supplier-request-product");
    const itemQuery = one("iq").slice(0, 80);
    const searching = one("itens") === "1" || !!itemQuery;
    const choices = await svc.requestItemChoices(r, itemQuery);
    const fromSelection = choices.suggested.filter(
      (c) => c.item.id !== r.bookingItemId,
    );
    const found = itemQuery
      ? choices.found.filter((c) => !c.item.productId)
      : [];
    const chosen = choices.suggested.filter(
      (c) => c.item.id === r.bookingItemId,
    );
    const checked = new Set(fromSelection.map((c) => c.item.id));
    const search = searching ? (
      <div
        className="mt-2 flex flex-wrap items-center gap-2"
        data-registration-item-search
      >
        <input
          type="search"
          name="iq"
          form="registration-item-search"
          defaultValue={itemQuery}
          placeholder={t("productRegistration.items.searchPlaceholder")}
          className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-2 py-1 text-sm"
          aria-label={t("productRegistration.items.searchPlaceholder")}
        />
        <button
          type="submit"
          form="registration-item-search"
          className="rounded-lg border border-zinc-300 px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
        >
          {t("productRegistration.items.search")}
        </button>
        {itemQuery && !found.length ? (
          <span className="text-xs text-zinc-500">
            {t("productRegistration.items.none")}
          </span>
        ) : null}
      </div>
    ) : (
      <Link
        href={`/app/product-registration/${r.id}?itens=1#itens`}
        className="text-xs text-zinc-500 underline-offset-2 hover:text-zinc-700 hover:underline"
        data-registration-item-link
      >
        {t("productRegistration.items.link")}
      </Link>
    );
    items =
      fromSelection.length || found.length ? (
        <div id="itens">
          <Card dense title={t("productRegistration.items")}>
            <p className="mb-2 text-xs text-zinc-500">
              {t("productRegistration.items.hint")}
            </p>
            <ItemList
              choices={[...chosen, ...fromSelection, ...found]}
              chosenId={r.bookingItemId}
              checkedIds={checked}
              t={t}
            />
            <div className="mt-2">{search}</div>
          </Card>
        </div>
      ) : (
        <div id="itens" className="flex justify-end">
          {searching ? (
            <Card dense className="w-full">
              {search}
            </Card>
          ) : (
            search
          )}
        </div>
      );
  }

  return (
    <div data-product-registration={r.id}>
      <h1 className="mb-1 text-xl font-semibold tracking-tight text-zinc-900">
        {t("productRegistration.detail.title", { n: r.number })}
      </h1>
      <p className="mb-3 text-sm text-zinc-600">{productNameText(t, name)}</p>
      {r.portalOnly ? (
        <div className="mb-3">
          <Badge tone="warning">
            {t("productRegistration.testCopy.badge")}
          </Badge>
        </div>
      ) : null}
      {similar ? (
        <SimilarModal
          requestId={r.id}
          similar={similar.similar}
          fields={similar.fields}
          current={ctx.values}
          t={t}
        />
      ) : null}
      {/* A busca de itens do book (campo dentro do cadastro, pelo `form`). */}
      <form
        id="registration-item-search"
        method="get"
        action={`/app/product-registration/${r.id}#itens`}
        className="hidden"
      >
        <input type="hidden" name="itens" value="1" />
      </form>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="mb-3 space-y-2" data-registration-notices>
            {errorText ? (
              errorFields.length ? (
                <FieldErrors
                  names={errorFields}
                  before={t("form.invalid.before")}
                  fallback={errorText}
                  hint={t("sheet.missingHint")}
                  token={one("at") || undefined}
                />
              ) : (
                <Alert tone="danger">{errorText}</Alert>
              )
            ) : null}
            {notices.map((n) => (
              <Alert key={n} tone="success">
                {n}
              </Alert>
            ))}
            {erp === "error" ? (
              <Alert tone="danger">{t("productRegistration.erp.error")}</Alert>
            ) : null}
            {erp === "off" && offReason ? (
              <Alert tone="warning">
                {t("productRegistration.erp.off", { reason: offReason })}
              </Alert>
            ) : null}
            {one("lock") === "started" ? (
              <Alert tone="success">{t("registrationLock.started")}</Alert>
            ) : one("lock") === "released" ? (
              <Alert tone="success">{t("registrationLock.released")}</Alert>
            ) : null}
            {ctx.product || ctx.readOnly ? null : (
              <div
                data-registration-lock={
                  hold.lock ? (hold.mine ? "mine" : "other") : "free"
                }
              >
                <Alert tone={hold.lock && !hold.mine ? "warning" : "info"}>
                  <span className="font-semibold">
                    {t("registrationLock.title")}:{" "}
                  </span>
                  {hold.lock
                    ? hold.mine
                      ? t("registrationLock.mine", {
                          since: formatDateTime(hold.lock.lockedAt, t.intl),
                          hours: String(lockHours).replace(".", ","),
                        })
                      : t("registrationLock.other", {
                          name: hold.holderName ?? "—",
                          since: formatDateTime(hold.lock.lockedAt, t.intl),
                        })
                    : hold.canStart
                      ? t("registrationLock.free")
                      : t("registrationLock.notBuyer")}
                  {hold.canStart || hold.canRelease ? (
                    <form
                      action={registrationLockAction}
                      className="mt-2 flex flex-wrap gap-2"
                    >
                      <input type="hidden" name="id" value={r.id} />
                      {hold.canStart ? (
                        <SubmitButton
                          name="do"
                          value="start"
                          data-registration-lock-start
                        >
                          {t("registrationLock.start")}
                        </SubmitButton>
                      ) : null}
                      {hold.canRelease ? (
                        <SubmitButton
                          name="do"
                          value="release"
                          variant="secondary"
                          data-registration-lock-release
                        >
                          {t("registrationLock.release")}
                        </SubmitButton>
                      ) : null}
                    </form>
                  ) : null}
                </Alert>
              </div>
            )}
            {ctx.readOnly ? (
              <Alert tone="info">
                <span data-registration-read-only>
                  {t("productRegistration.readOnly")}
                </span>
              </Alert>
            ) : null}
            {ctx.state === "waiting_sample" ? (
              <Alert tone="info">
                {t("productRegistration.detail.waitingSample")}
              </Alert>
            ) : null}
          </div>

          <Card dense className="mb-3">
            <div
              className="flex flex-wrap items-start gap-4"
              data-registration-header
            >
              <PhotoGallery
                photos={photos}
                name={name}
                className="h-24 w-24"
                labels={{
                  title: t("supplierRequests.table.photo"),
                  close: t("supplierRequests.table.close"),
                  open: t("supplierRequests.table.photoOpen"),
                  count: t("productRegistration.photos"),
                  noPhoto: t("supplierRequests.table.noPhoto"),
                }}
              />
              {ctx.artDocumentId ? (
                <figure className="shrink-0" data-registration-art>
                  <PhotoGallery
                    photos={[{ id: ctx.artDocumentId, label: null }]}
                    name={t("productRegistration.header.art")}
                    className="h-24 w-24"
                    badge={false}
                    labels={{
                      title: t("productRegistration.header.art"),
                      close: t("supplierRequests.table.close"),
                      open: t("supplierRequests.table.photoOpen"),
                      count: t("productRegistration.photos"),
                      noPhoto: t("supplierRequests.table.noPhoto"),
                    }}
                  />
                  <figcaption className="mt-1 text-center text-xs text-zinc-600">
                    {t("productRegistration.header.art")}
                  </figcaption>
                </figure>
              ) : null}
              {ctx.videoDocumentId ? (
                <RegistrationVideo
                  requestId={r.id}
                  documentId={ctx.videoDocumentId}
                  watched={ctx.videoWatched}
                  required={!readOnly && !ctx.product}
                  labels={{
                    title: t("productRegistration.video.title"),
                    watched: t("productRegistration.video.watched"),
                    toWatch: t("productRegistration.video.toWatch"),
                    optional: t("productRegistration.video.optional"),
                    open: t("productRegistration.video.open"),
                    play: t("productRegistration.video.play"),
                    pause: t("productRegistration.video.pause"),
                    close: t("productRegistration.video.close"),
                    again: t("productRegistration.video.again"),
                    loading: t("productRegistration.video.loading"),
                    ended: t("productRegistration.video.ended"),
                    done: t("productRegistration.video.done"),
                    expired: t("productRegistration.video.expired"),
                    reset: t("productRegistration.video.reset"),
                    busy: t("productRegistration.video.busy"),
                    busyOther: t("productRegistration.video.busyOther"),
                    hidden: t("productRegistration.video.hidden"),
                    failed: t("productRegistration.video.failed"),
                  }}
                />
              ) : null}
              <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <span data-registration-state={ctx.state}>
                    <Badge
                      tone={
                        ctx.state === "done"
                          ? "success"
                          : ctx.state === "to_register"
                            ? "warning"
                            : ctx.state === "to_send"
                              ? "info"
                              : "neutral"
                      }
                    >
                      {t(`productRegistration.state.${ctx.state}`)}
                    </Badge>
                  </span>
                  {/* Só os atalhos das telas que quem vê abre (o GP só
                      consultando pode não ter todas). */}
                  {canOpen(user, "quotes") ? (
                    <Link
                      href={`/app/supplier-requests/${r.id}?view=item`}
                      className={linkClass}
                    >
                      {t("productRegistration.detail.quote")}
                    </Link>
                  ) : null}
                  {ctx.lot && canOpen(user, "booking") ? (
                    <Link
                      href={`/app/booking/lots/${ctx.lot.id}`}
                      className={linkClass}
                    >
                      {t("productRegistration.detail.book", {
                        n: ctx.lot.number,
                      })}
                    </Link>
                  ) : null}
                  {ctx.product && canOpen(user, "products") ? (
                    <Link
                      href={`/app/products/${ctx.product.id}`}
                      className={linkClass}
                      data-registration-product
                      data-request-product-open
                    >
                      {productNameText(t, ctx.product.name)}
                      {ctx.product.sankhyaCode
                        ? ` · CODPROD ${ctx.product.sankhyaCode}`
                        : ""}
                    </Link>
                  ) : ctx.product ? (
                    <span className="text-zinc-700" data-registration-product>
                      {productNameText(t, ctx.product.name)}
                      {ctx.product.sankhyaCode
                        ? ` · CODPROD ${ctx.product.sankhyaCode}`
                        : ""}
                    </span>
                  ) : null}
                </p>
                <p className="text-zinc-700">
                  {[ctx.supplier?.name, it.factoryItemCode]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </p>
                <DealSummary deal={deal} t={t} />
                {last?.sentAt && last.sendStatus ? (
                  <p
                    className="text-xs text-zinc-600"
                    data-registration-last-send={last.sendStatus}
                  >
                    {t("productRegistration.lastSend", {
                      date: formatDate(last.sentAt, t),
                      status: t(
                        `productRegistration.lastSend.${last.sendStatus}`,
                      ),
                    })}
                    {last.sendDetail && last.sendStatus !== "off"
                      ? ` · ${last.sendDetail}`
                      : offReason
                        ? ` · ${offReason}`
                        : ""}
                  </p>
                ) : null}
                {last?.skipped?.length ? (
                  <p className="text-xs text-amber-800">
                    {t("productRegistration.skipped", {
                      fields: last.skipped
                        .map((s) => s.split(":")[0])
                        .map((fid) =>
                          registrationField(fid)
                            ? t(
                                `productRegistration.field.${fid}` as DictionaryKey,
                              )
                            : fid,
                        )
                        .join(", "),
                    })}
                  </p>
                ) : null}
                {last?.savedAt ? (
                  <p className="text-xs text-zinc-500">
                    {t("productRegistration.savedAt", {
                      date: formatDate(last.savedAt, t),
                    })}
                  </p>
                ) : null}
                {ctx.product && !readOnly ? (
                  r.showcaseReleasedAt ? (
                    <p className="text-xs text-zinc-600">
                      {t("srProduct.released", {
                        date: formatDate(r.showcaseReleasedAt, t),
                      })}
                    </p>
                  ) : (
                    <form
                      action={releaseRequestProductAction}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="home" value="registration" />
                      <span className="text-xs text-amber-800">
                        {t("srProduct.hidden")}
                      </span>
                      <SubmitButton
                        variant="secondary"
                        pendingText={t("srProduct.pending")}
                        data-request-product-release
                      >
                        {t("srProduct.release")}
                      </SubmitButton>
                    </form>
                  )
                ) : null}
              </div>
              <div className="flex min-h-24 w-full flex-col justify-between gap-3 sm:w-auto sm:max-w-[16rem] sm:items-end">
                <ManagerBox manager={ctx.manager} t={t} />
                {photos.length > 1 ? (
                  <ul
                    className="flex flex-wrap gap-1.5 sm:justify-end"
                    data-registration-thumbs
                    aria-label={t("productRegistration.header.otherPhotos")}
                  >
                    {photos.slice(1).map((ph, i) => (
                      <li key={ph.id}>
                        <PhotoGallery
                          photos={[
                            ...photos.slice(i + 1),
                            ...photos.slice(0, i + 1),
                          ]}
                          name={name}
                          className="h-10 w-10"
                          badge={false}
                          labels={{
                            title: t("supplierRequests.table.photo"),
                            close: t("supplierRequests.table.close"),
                            open: t("supplierRequests.table.photoOpen"),
                            count: t("productRegistration.photos"),
                            noPhoto: t("supplierRequests.table.noPhoto"),
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </Card>

          <p className="mb-3 text-sm text-zinc-600">
            {t("productRegistration.detail.intro")}
          </p>

          {ctx.variants && !variants ? (
            <p className="mb-3 text-sm">
              <Link
                href={`/app/product-registration/${r.id}#variacoes`}
                className={linkClass}
                data-registration-family-parent
              >
                {t("productRegistration.family.parent", {
                  n: ctx.variants.length,
                })}
              </Link>
            </p>
          ) : null}
          <RegistrationForm
            requestId={r.id}
            family={
              variants
                ? {
                    count: variants.length,
                    allHaveProduct: variants.every((v) => !!v.product),
                    node: (
                      <VariantFamily
                        rows={variants}
                        parentDescription={formValues.descrPt}
                        lists={ctx.lookups.lists}
                        picker={extras.groupLabels.picker}
                        colorCreate={colorCreate}
                        readOnly={readOnly}
                        singleHref={`/app/product-registration/${r.id}?single=1`}
                        showProducts={canOpen(user, "products")}
                        t={t}
                      />
                    ),
                  }
                : null
            }
            values={formValues}
            columns={ctx.columns}
            extras={extras}
            state={ctx.state}
            items={items}
            readOnly={readOnly}
            t={t}
          />
        </div>
        <aside className="min-w-0 xl:sticky xl:top-20 xl:z-20 xl:max-h-[calc(100vh-6rem)] xl:self-start xl:overflow-y-auto">
          <RegistrationChat
            requestId={r.id}
            manager={ctx.manager}
            messages={ctx.chat}
            userId={user.id}
            t={t}
          />
          <div className="mb-3" data-registration-step-history>
            <StepTouchHistoryCard t={t} entries={touches} />
          </div>
          {readOnly ? null : (
            <SimilarColumn
              requestId={r.id}
              candidates={candidates}
              query={similarQuery}
              chosen={similarId}
              t={t}
            />
          )}
          {/* Cópia de teste só no portal (dono, 15/12/2026): só o administrador. */}
          {isAdmin(user) && !r.portalOnly ? (
            <Card
              className="mt-4"
              dense
              title={t("productRegistration.testCopy.title")}
            >
              <p className="mb-3 text-xs text-zinc-600">
                {t("productRegistration.testCopy.body")}
              </p>
              <form action={portalTestCopyAction}>
                <input type="hidden" name="id" value={r.id} />
                <SubmitButton variant="secondary">
                  {t("productRegistration.testCopy.button")}
                </SubmitButton>
              </form>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
