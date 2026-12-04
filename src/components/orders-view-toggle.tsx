import Link from "next/link";
import type { Translate } from "@/i18n";
import { cx } from "@/components/ui";

/*
 * Pedidos em lista ou em calendário (dono, 04/12/2026;
 * docs/PURCHASE_SCHEDULE.md, "Calendário da programação"): o seletor à
 * direita do título de Pedidos (a lista e o passo Pedidos do menu da
 * Wellmix) e do calendário.
 */
export function OrdersViewToggle({
  view,
  t,
  listHref = "/app/orders",
}: {
  view: "list" | "calendar";
  t: Translate;
  /**
   * Onde a "Lista" leva: para a Wellmix, o passo Pedidos do menu
   * (`/app/flow/order/orders`, "Todos no passo"); para os outros, Pedidos.
   */
  listHref?: string;
}) {
  const options = [
    ["list", listHref, t("purchaseCalendar.view.list")],
    ["calendar", "/app/orders/calendar", t("purchaseCalendar.view.calendar")],
  ] as const;
  return (
    <div
      role="group"
      aria-label={t("purchaseCalendar.view.label")}
      className="inline-flex shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-white text-xs"
      data-orders-view={view}
    >
      {options.map(([value, href, label]) => (
        <Link
          key={value}
          href={href}
          aria-current={view === value ? "page" : undefined}
          className={cx(
            "px-2.5 py-1.5 font-medium",
            view === value
              ? "bg-brand-600 text-white"
              : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900",
          )}
          data-orders-view-option={value}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
