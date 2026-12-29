import { ItemCode } from "@/components/table-parts";
import Link from "next/link";
import type { Translate } from "@/i18n";
import { productNameText } from "@/i18n";
import { errorTextFor } from "@/i18n/error-text";
import { can, canSeePurchasePrice } from "@/lib/auth/function-access";
import type {
  PurchaseQuote,
  PurchaseQuoteResponse,
  QuoteProposalItem,
  SupplierRequest,
  User,
} from "@/lib/db/schema";
import {
  closingPrice,
  compareQuote,
  quoteShortContainers,
} from "@/lib/services/quote-round";
import { responseState, type QuoteState } from "@/lib/services/purchase-quote";
import {
  Alert,
  Badge,
  Card,
  Field,
  Table,
  Td,
  Textarea,
  Th,
  cx,
  linkClass,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { PartyPicker } from "@/components/party-picker";
import { partyPickerLabels } from "@/components/party-picker-labels";
import {
  chooseQuoteSupplierAction,
  confirmQuoteAwardsAction,
  quoteNoAnswerAction,
} from "../../actions/purchase-demand";

/*
 * A rodada do preço campeão no quadro da Pre-order de compra (dono,
 * 23/12/2026; docs/PURCHASE_DEMAND.md, "Preço campeão e contraproposta
 * automática"): os preços comparáveis num container cheio, o campeão de cada
 * produto, a resposta de cada fornecedor à contraproposta e o que o Comprador
 * decide ou confirma. Só a Wellmix vê.
 */
export async function QuoteRoundPanel({
  user,
  quote,
  responses,
  requests,
  state,
  supplierName,
  codeOf,
  sampleReady,
  homeField,
  t,
  now,
}: {
  user: User;
  quote: PurchaseQuote;
  responses: PurchaseQuoteResponse[];
  /** As Pre-orders que nasceram desta. */
  requests: SupplierRequest[];
  state: QuoteState;
  supplierName: (supplierId: string) => string;
  /** O código do produto, em cinza embaixo do nome. */
  codeOf: (productId: string) => string | null;
  sampleReady: Map<string, boolean>;
  homeField: React.ReactNode;
  t: Translate;
  now: Date;
}) {
  const answered = responses.filter((r) => r.status === "answered");
  const seesPrice = canSeePurchasePrice(user);
  const canChoose = can(user, "purchaseQuote.choose");
  const round = quote.round ?? null;
  const price = (v: number, digits = 4) =>
    v.toLocaleString(t.intl, {
      minimumFractionDigits: 2,
      maximumFractionDigits: digits,
    });
  const count = (v: number) => v.toLocaleString(t.intl);
  const itemName = (productId: string) =>
    productNameText(
      t,
      quote.items.find((i) => i.productId === productId)?.name ?? "",
    );
  const comparison =
    answered.length && seesPrice && quote.status !== "cancelled"
      ? await compareQuote(quote, answered, now)
      : null;
  const champions = round?.champions ?? comparison?.champions ?? [];
  const deciding = state === "closed" && canChoose;
  // Os que o Comprador pode escolher: os aceites integrais, ou quem respondeu.
  const options =
    round?.stage === "choose"
      ? answered.filter((r) => round.accepted?.includes(r.id))
      : answered;
  const short =
    deciding && options.length
      ? await quoteShortContainers(quote, options)
      : new Map<string, number>();
  const hidden = (
    <>
      <input type="hidden" name="quoteId" value={quote.id} />
      {homeField}
    </>
  );
  const shortNote = (n: number | undefined) =>
    n ? (
      <span className="text-xs text-amber-800" data-quote-short={n}>
        {t("quote.round.short", { n })}
      </span>
    ) : null;
  /** O aviso dos containers incompletos, confirmado antes de seguir. */
  const shortConfirm = (any: boolean) =>
    any ? (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
        <p className="text-sm text-amber-950">{t("quote.round.shortWarn")}</p>
        <label className="mt-2 flex items-center gap-2 text-sm font-medium text-amber-950">
          <input
            type="checkbox"
            name="shortConfirmed"
            data-quote-short-confirm
          />
          {t("quote.round.shortConfirm")}
        </label>
      </div>
    ) : null;
  const decisionText = (r: PurchaseQuoteResponse, item: QuoteProposalItem) => {
    if (item.own) return t("quote.round.own");
    if (item.decision === "accept") return t("quote.round.accepted");
    if (item.decision === "reject") return t("quote.round.rejected");
    if (item.decision === "counter" && item.counterPrice !== null)
      return t("quote.round.countered", {
        price: `${r.currency ?? ""} ${price(item.counterPrice)}`.trim(),
      });
    return responseState(r, now) === "open"
      ? t("quote.round.waiting")
      : t("quote.round.noReply");
  };
  const chooseForm = (title: string, hint: string, submit: string) => (
    <form
      action={chooseQuoteSupplierAction}
      className="space-y-3"
      data-quote-choose-form
    >
      {hidden}
      <p className="text-sm font-semibold text-zinc-900">{title}</p>
      <p className="text-sm text-zinc-600">{hint}</p>
      {options.map((r) => {
        const ready = sampleReady.get(r.id) ?? false;
        const total = quote.items.reduce(
          (sum, i) => sum + (closingPrice(r, i.productId) ?? 0) * i.quantity,
          0,
        );
        return (
          <label
            key={r.id}
            className={cx(
              "flex flex-wrap items-center gap-2 text-sm",
              !ready && "text-zinc-400",
            )}
          >
            <input
              type="radio"
              name="responseId"
              value={r.id}
              required
              defaultChecked={options.length === 1 && ready}
              disabled={!ready}
              data-quote-winner-option={r.supplierId}
              data-quote-winner-ready={ready ? "1" : "0"}
            />
            {supplierName(r.supplierId)}
            {seesPrice ? (
              <span className="tabular-nums text-zinc-600">
                {`${r.incoterm ?? ""} ${r.currency ?? ""} ${price(total, 2)}`.trim()}
              </span>
            ) : null}
            {ready ? null : (
              <span className="text-xs text-amber-800">
                ({t("quoteSampling.choose.blocked")})
              </span>
            )}
            {shortNote(short.get(r.id))}
          </label>
        );
      })}
      {options.some((r) => !sampleReady.get(r.id)) ? (
        <p className="text-xs text-zinc-500" data-quote-choose-sampling-hint>
          {t("quoteSampling.choose.hint")}
        </p>
      ) : null}
      {shortConfirm(options.some((r) => !!short.get(r.id)))}
      <Field label={t("demand.notes")}>
        <Textarea name="note" rows={2} />
      </Field>
      <SubmitButton data-quote-choose>{submit}</SubmitButton>
    </form>
  );

  return (
    <>
      {comparison ? (
        <Card title={t("quote.round.compareTitle")}>
          <p className="mb-2 text-xs text-zinc-600">
            {t("quote.round.compareHint", {
              cbm: count(comparison.containerCbm),
              currency: comparison.base,
            })}
          </p>
          <Table tools={false} data-quote-champions>
            <thead>
              <tr>
                <Th>{t("common.product")}</Th>
                {answered.map((r) => (
                  <Th key={r.id}>{supplierName(r.supplierId)}</Th>
                ))}
                <Th>{t("quote.round.champion")}</Th>
                <Th>{t("quote.round.championSupplier")}</Th>
              </tr>
            </thead>
            <tbody>
              {quote.items.map((item) => {
                const champion = champions.find(
                  (c) => c.productId === item.productId,
                );
                const winner = champion
                  ? answered.find((r) => r.id === champion.responseId)
                  : null;
                return (
                  <tr
                    key={item.productId}
                    className={rowClass}
                    data-quote-champion-row={item.productId}
                  >
                    <Td className="font-medium">
                      {itemName(item.productId)}
                      <ItemCode code={codeOf(item.productId)} />
                    </Td>
                    {answered.map((r) => {
                      const key = `${r.id}:${item.productId}`;
                      const value = comparison.prices.get(key) ?? null;
                      const pieces = comparison.pieces.get(key) ?? null;
                      const plus =
                        r.incoterm === "EXW" ? r.incotermValue : null;
                      const offered = r.prices?.find(
                        (p) => p.productId === item.productId,
                      )?.unitPrice;
                      const reply = r.proposal?.items.find(
                        (i) => i.productId === item.productId,
                      );
                      return (
                        <Td
                          key={r.id}
                          className="tabular-nums"
                          data-quote-comparable={r.supplierId}
                        >
                          <span
                            className={cx(
                              "block",
                              champion?.responseId === r.id &&
                                "font-semibold text-emerald-700",
                            )}
                          >
                            {value !== null
                              ? `FOB ${comparison.base} ${price(value)}`
                              : t("quote.round.notComparable")}
                          </span>
                          <span className="block text-xs text-zinc-500">
                            {offered !== undefined
                              ? `${r.incoterm ?? ""} ${r.currency ?? ""} ${price(offered)}`.trim()
                              : "—"}
                            {plus != null && pieces
                              ? ` + ${t("quote.round.plusShare", {
                                  value: `${r.currency ?? ""} ${price(plus, 2)}`,
                                  pieces: count(pieces),
                                })}`
                              : ""}
                          </span>
                          {reply ? (
                            <span
                              className="block text-xs text-zinc-700"
                              data-quote-reply={reply.decision ?? "none"}
                            >
                              {!reply.own && reply.unitPrice !== null
                                ? `${t("quote.round.proposed", {
                                    price:
                                      `${r.currency ?? ""} ${price(reply.unitPrice)}`.trim(),
                                  })} · `
                                : ""}
                              {decisionText(r, reply)}
                            </span>
                          ) : null}
                        </Td>
                      );
                    })}
                    <Td
                      className="whitespace-nowrap font-semibold tabular-nums"
                      data-quote-champion-price
                    >
                      {champion
                        ? `FOB ${comparison.base} ${price(champion.price)}`
                        : "—"}
                    </Td>
                    <Td data-quote-champion-supplier={winner?.supplierId ?? ""}>
                      {winner ? supplierName(winner.supplierId) : "—"}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      ) : null}

      {state === "open" || state === "proposal" ? (
        <p className="mb-3 text-sm text-zinc-600" data-quote-waiting={state}>
          {t(
            state === "proposal"
              ? "quote.round.waitingReplies"
              : "quote.waitingAnswers",
          )}
        </p>
      ) : null}

      {state === "placing" ? (
        <div className="mb-3" data-quote-placing>
          <Alert tone="neutral">{t("quote.round.placing")}</Alert>
        </div>
      ) : null}

      {deciding && round?.stage === "choose" ? (
        <Card title={t("quote.round.chooseTitle")}>
          {chooseForm(
            t("quote.round.chooseLead", { n: options.length }),
            t("quote.round.chooseHint"),
            t("quote.round.chooseSubmit"),
          )}
        </Card>
      ) : null}

      {deciding && round?.stage === "confirm" && round.awards ? (
        <Card
          title={
            round.awards.length > 1
              ? t("quote.round.splitTitle", { n: round.awards.length })
              : t("quote.round.confirmTitle")
          }
        >
          <form
            action={confirmQuoteAwardsAction}
            className="space-y-3"
            data-quote-confirm-form
          >
            {hidden}
            <p className="text-sm text-zinc-600">
              {t(
                round.awards.length > 1
                  ? "quote.round.splitHint"
                  : "quote.round.confirmHint",
              )}
            </p>
            {round.hold?.includes("sampling") ? (
              <Alert tone="warning">{t("quote.round.holdSampling")}</Alert>
            ) : null}
            <ul className="space-y-2">
              {round.awards.map((a) => {
                const r = answered.find((x) => x.id === a.responseId);
                return (
                  <li
                    key={a.responseId}
                    className="rounded-lg border border-zinc-200 p-3 text-sm"
                    data-quote-award={a.supplierId}
                  >
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-zinc-900">
                      {supplierName(a.supplierId)}
                      {shortNote(a.shortContainers)}
                    </p>
                    <ul className="mt-1 text-zinc-700">
                      {a.items.map((i) => (
                        <li key={i.productId}>
                          {itemName(i.productId)}
                          {seesPrice
                            ? ` · ${`${r?.incoterm ?? ""} ${r?.currency ?? ""} ${price(i.unitPrice)}`.trim()}`
                            : ""}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
            {shortConfirm(round.awards.some((a) => !!a.shortContainers))}
            <Field label={t("demand.notes")}>
              <Textarea name="note" rows={2} />
            </Field>
            <SubmitButton data-quote-confirm>
              {round.awards.length > 1
                ? t("quote.round.splitSubmit", { n: round.awards.length })
                : t("quote.round.confirmSubmit")}
            </SubmitButton>
          </form>
          {options.length > 1 ? (
            <details className="mt-4 border-t border-zinc-100 pt-3">
              <summary className="cursor-pointer text-sm font-medium text-brand-700">
                {t("quote.round.oneInstead")}
              </summary>
              <div className="mt-3">
                {chooseForm(
                  t("quote.round.oneTitle"),
                  t("quote.round.oneHint"),
                  t("quote.round.chooseSubmit"),
                )}
              </div>
            </details>
          ) : null}
        </Card>
      ) : null}

      {deciding && !round ? (
        <Card title={t("quote.round.decideTitle")}>
          <div className="grid gap-6 lg:grid-cols-2" data-quote-decide>
            {chooseForm(
              t(
                answered.length === 1
                  ? "quote.round.onlyOne"
                  : "quote.round.noCompare",
              ),
              t("quote.round.decideHint"),
              t("quote.round.chooseSubmit"),
            )}
            <div className="space-y-4">
              <p className="text-sm text-zinc-600">
                {t("quote.round.otherWays")}
              </p>
              <form action={quoteNoAnswerAction} className="space-y-2">
                {hidden}
                <input type="hidden" name="what" value="invite" />
                <PartyPicker
                  name="supplierId"
                  type="supplier"
                  alsoTypes={["trading", "supplier_partner", "factory"]}
                  required
                  activeOnly
                  labels={partyPickerLabels(t)}
                  ariaLabel={t("quote.supplier")}
                />
                <SubmitButton variant="secondary" data-quote-invite>
                  {t("quote.inviteMore")}
                </SubmitButton>
              </form>
              {responses.some((r) => r.status === "invited") ? (
                <form action={quoteNoAnswerAction}>
                  {hidden}
                  <input type="hidden" name="what" value="reopen" />
                  <SubmitButton variant="secondary" data-quote-reopen>
                    {t("quote.reopen", { hours: quote.hours })}
                  </SubmitButton>
                </form>
              ) : null}
            </div>
          </div>
        </Card>
      ) : null}

      {quote.status === "approved" ? (
        <Card title={t("quote.approvedTitle")}>
          <ul className="space-y-3 text-sm" data-quote-supplier-requests>
            {(round?.awards ?? []).map((a) => {
              const mine = requests.filter(
                (r) => r.quoteResponseId === a.responseId,
              );
              const first = mine[0];
              const orderId =
                a.orderId ?? mine.find((r) => r.orderId)?.orderId ?? null;
              return (
                <li
                  key={a.responseId}
                  className="space-y-1"
                  data-quote-result={a.supplierId}
                >
                  <p className="flex flex-wrap items-center gap-2">
                    <strong>{supplierName(a.supplierId)}</strong>
                    {first ? (
                      <Link
                        href={`/app/supplier-requests/${first.id}`}
                        className={linkClass}
                        data-quote-supplier-request={first.id}
                      >
                        {t("quote.supplierRequest", { n: first.number })}
                      </Link>
                    ) : null}
                    {orderId ? (
                      <Link
                        href={`/app/orders/${orderId}`}
                        className={linkClass}
                        data-quote-order={orderId}
                      >
                        {t("quote.round.openOrder")}
                      </Link>
                    ) : a.error && first ? (
                      <>
                        <Badge tone="warning">
                          {t("quote.round.orderPending")}
                        </Badge>
                        <Link
                          href={`/app/supplier-requests/${first.id}/order`}
                          className={linkClass}
                          data-quote-create-order={first.id}
                        >
                          {t("quote.round.createOrder")}
                        </Link>
                      </>
                    ) : (
                      <Badge tone="neutral">{t("quote.round.creating")}</Badge>
                    )}
                  </p>
                  {a.error && !orderId ? (
                    <p
                      className="text-xs text-amber-800"
                      data-quote-order-error={a.error}
                    >
                      {errorTextFor(t, a.error, [
                        "quote.error",
                        "inquiryOrder.error",
                        "purchaseOrder.error",
                        "common",
                      ])}
                    </p>
                  ) : null}
                  <p className="text-zinc-600">
                    {a.items.map((i) => itemName(i.productId)).join(", ")}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
