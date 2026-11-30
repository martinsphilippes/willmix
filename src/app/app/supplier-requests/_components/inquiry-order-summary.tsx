import Link from "next/link";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { InquiryItemState } from "@/lib/inquiry-order";
import type { InquiryOrderView } from "@/lib/services/inquiry-order";
import { Badge, Card, LinkButton, linkClass, type Tone } from "@/components/ui";

/*
 * "Pedido da consulta" (dono, 29/11/2026; docs/INQUIRY_ORDER.md): quantos
 * itens estão decididos e cadastrados, o que falta em cada um e o botão que
 * leva à conferência do pedido. Na Consulta (com o botão) e no alto da
 * própria conferência (sem ele).
 */

const PENDING: readonly InquiryItemState[] = [
  "undecided",
  "waiting_sample",
  "missing_product",
  "missing_code",
];

export const inquiryItemName = (
  item: InquiryOrderView["items"][number],
): string =>
  item.product?.name ||
  item.request.item.productName ||
  item.request.item.description ||
  "—";

function OrderChips({ view, t }: { view: InquiryOrderView; t: Translate }) {
  const s = view.summary;
  const chips: Array<[string, number, Tone]> = [
    ["items", s.total, "neutral"],
    ["approved", s.approved, "info"],
    ["registered", s.registered, "success"],
    ["missing", s.missingProduct + s.missingCode, "warning"],
    ["waitingSample", s.waitingSample, "warning"],
    ["undecided", s.undecided, "warning"],
    ["declined", s.declined, "neutral"],
    ["ordered", s.ordered, "brand"],
  ];
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips
        // Sempre: itens, aprovados e cadastrados; o resto, só com algum.
        .filter(([, n], i) => i < 3 || n > 0)
        .map(([key, n, tone]) => (
          <Badge key={key} tone={tone}>
            <span data-inquiry-order-count={key}>
              {t(`inquiryOrder.summary.${key}` as DictionaryKey, { n })}
            </span>
          </Badge>
        ))}
    </div>
  );
}

function OrderActions({
  view,
  pending,
  compact,
  t,
}: {
  view: InquiryOrderView;
  pending: number;
  compact?: boolean;
  t: Translate;
}) {
  const s = view.summary;
  const href = `/app/supplier-requests/${view.anchor.id}/order`;
  return (
    <div
      className={
        compact
          ? "flex flex-wrap items-center gap-2"
          : "flex flex-wrap items-center gap-3"
      }
    >
      {s.canOrder ? (
        <LinkButton
          href={href}
          variant="primary"
          className={compact ? "px-2.5 py-1 text-xs" : undefined}
          data-inquiry-order-open={view.anchor.id}
        >
          {t("inquiryOrder.open")}
        </LinkButton>
      ) : (
        <span
          className={
            compact ? "text-xs text-zinc-600" : "text-sm text-zinc-600"
          }
          data-inquiry-order-blocked
        >
          {t(
            s.ready === 0 && s.ordered > 0 && pending === 0
              ? "inquiryOrder.blocked.ordered"
              : s.approved === 0 && s.undecided === 0
                ? "inquiryOrder.blocked.none"
                : "inquiryOrder.blocked.pending",
          )}
        </span>
      )}
      {view.orders.length ? (
        <LinkButton
          href={href}
          className={compact ? "px-2.5 py-1 text-xs" : undefined}
          data-inquiry-order-review
        >
          {t("inquiryOrder.review", { n: view.orders.length })}
        </LinkButton>
      ) : null}
    </div>
  );
}

/**
 * A situação do pedido da consulta dentro da Linha do tempo, em 1. Backlog
 * (dono, 30/11/2026): as contagens e o "Criar pedido", sem a lista item a
 * item (essa fica na conferência do pedido).
 */
export function InquiryOrderStatus({
  view,
  t,
}: {
  view: InquiryOrderView;
  t: Translate;
}) {
  const pending = view.items.filter((i) => PENDING.includes(i.state)).length;
  return (
    <div
      className="mt-2 space-y-1.5 border-t border-brand-200 pt-2"
      data-inquiry-order-summary
      data-inquiry-order-compact
    >
      <p className="text-xs font-semibold text-brand-700">
        {t("inquiryOrder.summary.title")}
      </p>
      <OrderChips view={view} t={t} />
      <OrderActions view={view} pending={pending} compact t={t} />
    </div>
  );
}

export function InquiryOrderSummaryCard({
  view,
  canRegister,
  withButton,
  t,
}: {
  view: InquiryOrderView;
  /** Abre Cadastrar produto: o item que falta cadastrar vira link. */
  canRegister: boolean;
  withButton: boolean;
  t: Translate;
}) {
  const pending = view.items.filter((i) => PENDING.includes(i.state));
  return (
    <Card title={t("inquiryOrder.summary.title")}>
      <div className="space-y-3" data-inquiry-order-summary>
        <OrderChips view={view} t={t} />
        {pending.length ? (
          <div>
            <p className="text-sm font-medium text-zinc-800">
              {t("inquiryOrder.summary.pendingTitle")}
            </p>
            <ul
              className="mt-1 space-y-0.5 text-sm text-zinc-700"
              data-inquiry-order-pending
            >
              {pending.map((item) => {
                const registration =
                  item.state === "missing_product" ||
                  item.state === "missing_code";
                const link = registration
                  ? canRegister
                    ? `/app/product-registration/${item.request.id}`
                    : null
                  : `/app/supplier-requests/${item.request.id}?view=item`;
                const text = `${item.label} · ${inquiryItemName(item)}`;
                return (
                  <li
                    key={item.request.id}
                    data-inquiry-order-missing={item.state}
                  >
                    {link ? (
                      <Link href={link} className={linkClass}>
                        {text}
                      </Link>
                    ) : (
                      text
                    )}
                    {": "}
                    {t(`inquiryOrder.state.${item.state}` as DictionaryKey)}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
        {withButton ? (
          <OrderActions view={view} pending={pending.length} t={t} />
        ) : null}
      </div>
    </Card>
  );
}
