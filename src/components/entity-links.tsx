import type { ReactNode } from "react";
import { childKindLabel, childSortKey } from "@/lib/order-kind";
import type { Translate } from "@/i18n";
import type { User } from "@/lib/db";
import { getStore } from "@/lib/db";
import type { Order } from "@/lib/db/schema";
import { listColumns } from "@/lib/db/lookup";
import { isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { TextLink, cx } from "@/components/ui";
import {
  entityLinkAccess,
  linksForOrder,
  selectionHref,
  type EntityLinkAccess,
  type EntityLinks,
} from "@/lib/services/entity-links";

/*
 * Ligações entre book, seleção, produto e pedido (fase 4b,
 * docs/MILESTONES.md): links só de leitura para as telas que o login abre
 * (`entityLinkAccess`, só a Wellmix). Quem não abre a tela não vê o link.
 */

export type EntityLinkKind =
  "book" | "selection" | "supplierRequests" | "products" | "orders";

/** Os links de cada tipo pedido, na ordem do mapa (book → … → pedido). */
export function entityLinkNodes({
  t,
  links,
  access,
  kinds,
}: {
  t: Translate;
  links: Pick<
    EntityLinks,
    "selections" | "supplierRequests" | "products" | "orders"
  > &
    Partial<Pick<EntityLinks, "lots">>;
  access: EntityLinkAccess;
  kinds: readonly EntityLinkKind[];
}): ReactNode[] {
  const out: ReactNode[] = [];
  const want = new Set(kinds);
  if (want.has("book") && access.book)
    for (const lot of links.lots ?? [])
      out.push(
        <TextLink
          key={`lot-${lot.id}`}
          href={`/app/booking/lots/${lot.id}`}
          title={lot.fileName}
          data-entity-link="book"
        >
          {t("entityLinks.book", { n: lot.number })}
        </TextLink>,
      );
  if (want.has("selection") && access.book)
    for (const s of links.selections)
      out.push(
        <TextLink
          key={`sel-${s.id}`}
          href={selectionHref(s)}
          data-entity-link="selection"
        >
          {t("entityLinks.selection")}
        </TextLink>,
      );
  if (want.has("supplierRequests") && access.supplierRequests)
    for (const r of links.supplierRequests)
      out.push(
        <TextLink
          key={`sr-${r.id}`}
          href={`/app/supplier-requests/${r.id}`}
          data-entity-link="supplier-request"
        >
          {t("entityLinks.supplierRequest", { n: r.number })}
        </TextLink>,
      );
  if (want.has("products") && access.products)
    for (const p of links.products)
      out.push(
        <TextLink
          key={`p-${p.id}`}
          href={`/app/products/${p.id}`}
          title={p.sku ?? undefined}
          data-entity-link="product"
        >
          {p.name}
        </TextLink>,
      );
  if (want.has("orders") && access.orders)
    for (const o of links.orders)
      out.push(
        <TextLink
          key={`o-${o.id}`}
          href={`/app/orders/${o.id}`}
          data-entity-link="order"
        >
          {t("orders.number", { number: o.number })}
        </TextLink>,
      );
  return out;
}

/**
 * A linhagem de um item do book numa linha, um elo por passo (dono,
 * 17/12/2026, como a "Origem do pedido"): (Book →) Seleção → Consulta →
 * Pedido, sem
 * os produtos e sem repetir o mesmo destino (os itens da mesma Consulta
 * abrem a mesma tela: um elo por número).
 */
export function ItemLineage({
  t,
  links,
  access,
  empty = null,
}: {
  t: Translate;
  links: Pick<EntityLinks, "selections" | "supplierRequests" | "orders"> &
    Partial<Pick<EntityLinks, "lots">>;
  access: EntityLinkAccess;
  empty?: ReactNode;
}) {
  const steps: ReactNode[] = [];
  // O book, quando quem chama o passa (a ficha do produto; no book, não).
  if (access.book && links.lots?.length)
    steps.push(
      <EntityLinkList
        nodes={links.lots.map((lot) => (
          <TextLink
            key={lot.id}
            href={`/app/booking/lots/${lot.id}`}
            title={lot.fileName}
            data-entity-link="book"
          >
            {t("entityLinks.book", { n: lot.number })}
          </TextLink>
        ))}
      />,
    );
  if (access.book && links.selections.length)
    steps.push(
      <TextLink
        href={selectionHref(links.selections[0])}
        data-entity-link="selection"
      >
        {t("entityLinks.selection")}
      </TextLink>,
    );
  const consultas = links.supplierRequests.filter(
    (r, i, all) => all.findIndex((x) => x.number === r.number) === i,
  );
  if (access.supplierRequests && consultas.length)
    steps.push(
      <EntityLinkList
        nodes={consultas.map((r) => (
          <TextLink
            key={r.id}
            href={`/app/supplier-requests/${r.id}`}
            data-entity-link="supplier-request"
          >
            {t("entityLinks.consulta", { n: r.number })}
          </TextLink>
        ))}
      />,
    );
  const orders = links.orders.filter(
    (o, i, all) => all.findIndex((x) => x.id === o.id) === i,
  );
  if (access.orders && orders.length)
    steps.push(
      <EntityLinkList
        nodes={orders.map((o) => (
          <TextLink
            key={o.id}
            href={`/app/orders/${o.id}`}
            data-entity-link="order"
          >
            {t("orders.number", { number: o.number })}
          </TextLink>
        ))}
      />,
    );
  if (!steps.length) return <>{empty}</>;
  return (
    <span
      className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
      data-entity-lineage=""
    >
      {steps.map((step, i) => (
        <span key={i} className="inline-flex items-center gap-x-1.5">
          {i > 0 ? (
            <span className="text-zinc-400" aria-hidden>
              →
            </span>
          ) : null}
          {step}
        </span>
      ))}
    </span>
  );
}

/** Os links em linha, separados por "·" (vazio: nada). */
export function EntityLinkList({
  nodes,
  className,
  empty = null,
}: {
  nodes: ReactNode[];
  className?: string;
  empty?: ReactNode;
}) {
  if (!nodes.length) return <>{empty}</>;
  return (
    <span className={cx("flex flex-wrap items-center gap-x-1.5", className)}>
      {nodes.map((node, i) => (
        <span key={i} className="inline-flex items-center gap-x-1.5">
          {i > 0 ? <span className="text-zinc-400">·</span> : null}
          {node}
        </span>
      ))}
    </span>
  );
}

/**
 * "Origem do pedido" no alto do pedido: a linhagem numa linha só, um elo por
 * passo (dono, 17/12/2026): Book → Seleção → Consulta → Pedido pai →
 * entregas. Sem os produtos (estão na aba Produtos) e sem repetir o mesmo
 * destino: a Consulta é uma só, ainda que tenha muitos itens. No filho da
 * programação, a linhagem é a do pai, com o filho marcado. A Wellmix e o
 * fornecedor do pedido veem; cada elo só vira link para quem abre a tela
 * (o fornecedor não abre o book nem a Seleção da Wellmix: ficam em texto).
 */
export async function OrderOriginLinks({
  order,
  user,
  t,
}: {
  order: Pick<Order, "id" | "number" | "parentOrderId" | "roundIndex"> & {
    sampleOrder?: boolean | null;
  };
  user: User;
  t: Translate;
}) {
  const wellmix = isWellmix(user);
  if (!wellmix && user.role !== "supplier") return null;
  const access = entityLinkAccess(user);
  const store = getStore();
  const parent = order.parentOrderId
    ? await store.get("orders", order.parentOrderId)
    : null;
  const rootId = parent?.id ?? order.id;
  const [links, children] = await Promise.all([
    linksForOrder(rootId),
    listColumns(
      store,
      "orders",
      ["number", "roundIndex", "sampleOrder", "sampleIndex", "sampleUrgent"],
      {
        filter: { parentOrderId: rootId },
      },
    ).catch(() => []),
  ]);
  if (!links.lots.length && !links.supplierRequests.length && !parent)
    return null;
  const current = (label: string, attr: string) => (
    <span
      className="font-semibold text-zinc-900"
      aria-current="page"
      data-entity-link={attr}
    >
      {label}
    </span>
  );
  const plain = (label: string, attr: string) => (
    <span className="text-zinc-700" data-entity-link={attr}>
      {label}
    </span>
  );
  const steps: ReactNode[] = [];
  // Book: um elo por book (quase sempre um só).
  if (links.lots.length)
    steps.push(
      <EntityLinkList
        nodes={links.lots.map((lot) =>
          access.book ? (
            <TextLink
              key={lot.id}
              href={`/app/booking/lots/${lot.id}`}
              title={lot.fileName}
              data-entity-link="book"
            >
              {t("entityLinks.book", { n: lot.number })}
            </TextLink>
          ) : (
            <span key={lot.id}>
              {plain(t("entityLinks.book", { n: lot.number }), "book")}
            </span>
          ),
        )}
      />,
    );
  // Seleção: uma só (só a Wellmix trabalha nela).
  if (wellmix && links.selections.length)
    steps.push(
      access.book ? (
        <TextLink
          href={selectionHref(links.selections[0])}
          data-entity-link="selection"
        >
          {t("entityLinks.selection")}
        </TextLink>
      ) : (
        plain(t("entityLinks.selection"), "selection")
      ),
    );
  // Consulta: os itens da consulta abrem a mesma tela; um elo por número.
  const consultas = links.supplierRequests.filter(
    (r, i, all) => all.findIndex((x) => x.number === r.number) === i,
  );
  const seesConsulta = wellmix
    ? access.supplierRequests
    : canOpen(user, "quotes");
  if (consultas.length)
    steps.push(
      <EntityLinkList
        nodes={consultas.map((r) =>
          seesConsulta ? (
            <TextLink
              key={r.id}
              href={`/app/supplier-requests/${r.id}`}
              data-entity-link="supplier-request"
            >
              {t("entityLinks.consulta", { n: r.number })}
            </TextLink>
          ) : (
            <span key={r.id}>
              {plain(
                t("entityLinks.consulta", { n: r.number }),
                "supplier-request",
              )}
            </span>
          ),
        )}
      />,
    );
  // O pedido pai e as entregas (filhos).
  const rootNumber = parent?.number ?? order.number;
  const rootLabel = children.length
    ? t("entityLinks.parentOrder", { n: rootNumber })
    : t("orders.number", { number: rootNumber });
  steps.push(
    parent ? (
      <TextLink href={`/app/orders/${parent.id}`} data-entity-link="order">
        {rootLabel}
      </TextLink>
    ) : (
      current(rootLabel, "order")
    ),
  );
  if (children.length) {
    const sorted = [...children].sort(
      (a, b) => childSortKey(a) - childSortKey(b) || a.number - b.number,
    );
    steps.push(
      <EntityLinkList
        nodes={sorted.map((c) => {
          const label = `${childKindLabel(t, c)} #${c.number}`;
          return c.id === order.id ? (
            <span key={c.id}>{current(label, "child-order")}</span>
          ) : (
            <TextLink
              key={c.id}
              href={`/app/orders/${c.id}`}
              data-entity-link="child-order"
            >
              {label}
            </TextLink>
          );
        })}
      />,
    );
  }
  return (
    <nav
      aria-label={t("entityLinks.orderTitle")}
      className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-zinc-200/80 bg-white px-3 py-2 text-xs"
      data-order-origin=""
    >
      <span className="font-semibold uppercase tracking-wide text-zinc-500">
        {t("entityLinks.orderTitle")}
      </span>
      {steps.map((step, i) => (
        <span key={i} className="inline-flex items-center gap-x-2">
          {i > 0 ? (
            <span className="text-zinc-400" aria-hidden>
              →
            </span>
          ) : null}
          {step}
        </span>
      ))}
    </nav>
  );
}
