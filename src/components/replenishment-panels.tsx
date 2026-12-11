import type { ReactNode } from "react";
import type { Translate } from "@/i18n";
import { LOCALE_NAMES } from "@/i18n";
import type { Request, RequestPreOrder } from "@/lib/db/schema";
import type { ReplenishmentSupplierRow } from "@/lib/services/replenishment-suppliers";
import { sankhyaCurrency } from "@/lib/integrations/sankhya-orders-plan";
import { Alert, Badge, Card, LinkButton, TextLink, formatDate } from "./ui";
import { ChatFloatingForm } from "./chat-floating-form";
import { ChatOnly } from "./chat-access";
import type { PartnerLoginFixTexts } from "./partner-login-fix";
import { ReplenishmentLoginFix } from "./replenishment-login-fix";

/*
 * Reposição vinda do Sankhya (dono, 11/12/2026; docs/PURCHASE_DEMAND.md,
 * "Reposição vinda do Sankhya"): os quadros da tela do lote e do produto.
 * "O que fazer agora" (o próximo passo: a Estratégia de compra, resposta do
 * dono), a Pre-order do Sankhya (fornecedor, datas, containers e
 * condições; o preço só com "Ver preço de compra") e os Fornecedores, com
 * o login e a conversa de cada um.
 */

/** Dia AAAA-MM-DD na tela, sem o fuso mudar o dia. */
const day = (value: string | null | undefined, t: Translate) =>
  value ? formatDate(`${value.slice(0, 10)}T12:00:00.000Z`, t) : "—";

/** Moeda de origem do texto do Sankhya ("RMB PARA US$" → RMB). */
function originCurrency(text: string | null) {
  if (!text) return null;
  const code = sankhyaCurrency(text.split(/\bPARA\b/i)[0]);
  return code === "CNY" ? "RMB" : (code ?? text);
}

/** Preço da Pre-order: Incoterm, moeda e valor, nessa ordem. */
export function preOrderPrice(pre: RequestPreOrder, t: Translate) {
  const value =
    pre.unitPrice == null
      ? null
      : new Intl.NumberFormat(t.intl, { maximumFractionDigits: 4 }).format(
          pre.unitPrice,
        );
  return (
    [pre.incoterm, originCurrency(pre.currency), value]
      .filter(Boolean)
      .join(" ") || "—"
  );
}

export function ReplenishmentNextStep({
  rows,
  t,
  canOpenStrategy,
}: {
  rows: Pick<Request, "status" | "purchaseDecisionId" | "orderId">[];
  t: Translate;
  canOpenStrategy: boolean;
}) {
  const ordered = rows.length > 0 && rows.every((r) => !!r.orderId);
  const decided = rows.some((r) => !!r.purchaseDecisionId);
  const waiting = rows.some(
    (r) => r.status === "REQUESTED" && !r.purchaseDecisionId,
  );
  return (
    <div
      className="mb-3"
      data-replenishment-next={
        ordered
          ? "ordered"
          : waiting
            ? "strategy"
            : decided
              ? "decided"
              : "none"
      }
    >
      <Alert tone={waiting ? "warning" : "info"}>
        <span className="block font-semibold">{t("repSnk.next.title")}</span>
        <span className="block">
          {ordered
            ? t("repSnk.next.ordered")
            : waiting
              ? t("repSnk.next.strategy")
              : t("repSnk.next.inStrategy")}
        </span>
        {!ordered && canOpenStrategy ? (
          <span className="mt-1.5 block">
            <LinkButton
              href={
                waiting
                  ? "/app/purchase-strategy"
                  : "/app/purchase-strategy?tab=open"
              }
              variant={waiting ? "primary" : "secondary"}
              data-replenishment-strategy
            >
              {waiting
                ? t("repSnk.next.strategyOpen")
                : t("repSnk.next.inStrategyOpen")}
            </LinkButton>
          </span>
        ) : null}
        <span className="mt-1.5 block text-xs text-zinc-600">
          {t("repSnk.next.flow")}
        </span>
      </Alert>
    </div>
  );
}

export function ReplenishmentPreOrderCard({
  pre,
  t,
  seePrice,
  supplierHref,
  showItem = true,
}: {
  pre: RequestPreOrder;
  t: Translate;
  /** Preço de compra: só com "Ver preço de compra". */
  seePrice: boolean;
  /** O cadastro do fornecedor da Pre-order (nulo: sem cadastro ou sem acesso). */
  supplierHref: string | null;
  /** Preço e caixas do item (a tela do produto); o lote mostra só o pedido. */
  showItem?: boolean;
}) {
  const rows: Array<[string, ReactNode]> = [
    [
      t("repSnk.preOrder.supplier"),
      pre.supplierName ? (
        <>
          {supplierHref ? (
            <TextLink href={supplierHref}>{pre.supplierName}</TextLink>
          ) : (
            pre.supplierName
          )}
          {pre.supplierCode ? (
            <span className="text-zinc-500"> · {pre.supplierCode}</span>
          ) : null}
          {!pre.supplierId ? (
            <span className="text-amber-700">
              {" "}
              ({t("repSnk.preOrder.notRegistered")})
            </span>
          ) : null}
        </>
      ) : (
        "—"
      ),
    ],
    [
      `${t("repSnk.preOrder.track")} · ${t("repSnk.preOrder.nunota")}`,
      `${pre.track ?? "—"} · ${pre.nunota ?? "—"}`,
    ],
    [t("repSnk.preOrder.orderedAt"), day(pre.orderedAt, t)],
    [t("repSnk.preOrder.etd"), day(pre.etd, t)],
    [t("repSnk.preOrder.eta"), day(pre.eta, t)],
    [t("repSnk.preOrder.deliveryAt"), day(pre.deliveryAt, t)],
    [
      t("repSnk.preOrder.containers"),
      pre.containers == null ? "—" : pre.containers.toLocaleString(t.intl),
    ],
  ];
  if (showItem && seePrice)
    rows.push([t("repSnk.preOrder.terms"), preOrderPrice(pre, t)]);
  if (showItem)
    rows.push([
      t("repSnk.preOrder.boxes"),
      pre.boxes == null ? "—" : pre.boxes.toLocaleString(t.intl),
    ]);
  return (
    <Card title={t("repSnk.preOrder.title")}>
      <div data-replenishment-preorder={pre.track ?? ""}>
        <p className="mb-2 text-xs text-zinc-500">
          {t("repSnk.preOrder.hint")}
        </p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex min-w-0 justify-between gap-3">
              <dt className="text-zinc-500">{label}</dt>
              <dd className="min-w-0 text-right font-medium text-zinc-900">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}

/** Textos do "Gerar o login aqui" (os mesmos da Estratégia de compra). */
export function partnerLoginTexts(
  t: Translate,
  minPassword: number,
): PartnerLoginFixTexts {
  return {
    open: t("partnerLogin.open"),
    loading: t("partnerLogin.loading"),
    title: t("partnerLogin.title"),
    login: t("reqFix.customerLogin.login"),
    loginHint: t("partnerLogin.loginHint"),
    name: t("reqFix.customerLogin.name"),
    password: t("reqFix.customerLogin.password"),
    passwordHint: t("partnerLogin.passwordHint", { n: minPassword }),
    locale: t("partnerLogin.locale"),
    localeNames: LOCALE_NAMES,
    submit: t("partnerLogin.submit"),
    working: t("reqFix.customerLogin.working"),
    cancel: t("partnerLogin.cancel"),
    done: t("partnerLogin.done"),
    changeHint: t("partnerLogin.changeHint"),
    portal: t("reqFix.portal"),
    loginLabel: t("reqFix.login"),
    passwordLabel: t("reqFix.customerLogin.password"),
    copy: t("reqFix.copy"),
    copied: t("reqFix.copied"),
    copyFailed: t("reqFix.copyFailed"),
  };
}

export function ReplenishmentSuppliersCard({
  requestId,
  rows,
  missingPreOrder,
  t,
  canOpenParties,
  login,
}: {
  requestId: string;
  rows: ReplenishmentSupplierRow[];
  missingPreOrder: { code: string | null; name: string | null } | null;
  t: Translate;
  canOpenParties: boolean;
  /** "Gerar o login aqui": só o administrador (nulo para os outros). */
  login: { texts: PartnerLoginFixTexts; minPassword: number } | null;
}) {
  const back = `/app/requests/${requestId}`;
  return (
    <Card title={t("repSnk.suppliers.title")}>
      <div data-replenishment-suppliers={rows.length}>
        <p className="mb-2 text-xs text-zinc-500">
          {t("repSnk.suppliers.hint")}
        </p>
        {missingPreOrder ? (
          <p
            className="mb-2 text-sm text-amber-800"
            data-replenishment-supplier-missing
          >
            {t("repSnk.suppliers.missing", {
              name: missingPreOrder.name ?? "—",
              code: missingPreOrder.code ?? "—",
            })}
          </p>
        ) : null}
        {rows.length === 0 ? (
          <p className="text-sm text-zinc-500">{t("repSnk.suppliers.empty")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-zinc-100">
            {rows.map((row) => (
              <li
                key={row.party.id}
                className="py-2 text-sm"
                data-replenishment-supplier={row.party.id}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-zinc-900">
                    {row.party.name}
                  </span>
                  {row.preOrder ? (
                    <Badge tone="brand">{t("repSnk.suppliers.preOrder")}</Badge>
                  ) : null}
                  {row.preferential ? (
                    <Badge tone="success">
                      {t("repSnk.suppliers.preferential")}
                    </Badge>
                  ) : null}
                  {row.logins.length === 0 ? (
                    <Badge tone="warning">
                      {t("repSnk.suppliers.noLogin")}
                    </Badge>
                  ) : null}
                </div>
                {row.lastPurchaseAt ? (
                  <p className="text-xs text-zinc-500">
                    {t("repSnk.suppliers.lastPurchase", {
                      date: formatDate(row.lastPurchaseAt, t),
                    })}
                  </p>
                ) : null}
                {row.logins.length ? (
                  <ChatOnly>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {row.logins.map((u) => (
                        <ChatFloatingForm
                          key={u.id}
                          back={back}
                          requestId={requestId}
                          partyId={row.party.id}
                          peerUserId={u.id}
                          title={t("repSnk.suppliers.chatWith", {
                            name: u.name,
                          })}
                        >
                          {row.logins.length > 1
                            ? `${t("repSnk.suppliers.chat")}: ${u.name}`
                            : t("repSnk.suppliers.chat")}
                        </ChatFloatingForm>
                      ))}
                    </div>
                  </ChatOnly>
                ) : null}
                {login ? (
                  <ReplenishmentLoginFix
                    partyId={row.party.id}
                    partyName={row.party.name}
                    hasLogin={row.logins.length > 0}
                    minPassword={login.minPassword}
                    texts={login.texts}
                  />
                ) : row.logins.length === 0 ? (
                  <p className="mt-1 text-xs text-zinc-500">
                    {t("repSnk.suppliers.adminLogin")}
                    {canOpenParties ? (
                      <>
                        {" "}
                        <TextLink href={`/app/parties/${row.party.id}`}>
                          {t("repSnk.suppliers.openRecord")}
                        </TextLink>
                      </>
                    ) : null}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
