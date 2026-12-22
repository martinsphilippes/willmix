import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isWellmix } from "@/lib/auth/permissions";
import { requireScreen } from "@/lib/auth/guard";
import { linkInPhase, phaseHref } from "@/lib/auth/phase";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  defaultDesk,
  desksFor,
  isDeskKey,
  loadDesk,
} from "@/lib/services/desks";
import {
  Badge,
  Card,
  OpenLink,
  PageHeader,
  Table,
  Td,
  TextLink,
  Th,
  cx,
  formatDate,
  linkClass,
} from "@/components/ui";
import { ActionsTd, ActionsTh } from "@/components/table-parts";

/*
 * Mesa de trabalho por papel (docs/DESKS.md): o que espera cada área na
 * etapa Pedido, com o prazo de cada passo. Dentro de Pendências: todos os
 * papéis que têm mesa já abrem essa tela.
 */
export default async function DeskPage({
  searchParams,
}: PageProps<"/app/tasks/desk">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/tasks/desk");
  requireScreen(user, "tasks");
  const desks = desksFor(user);
  if (!desks.length) redirect("/app/tasks");
  const { desk: asked, due: askedDue } = await searchParams;
  const desk =
    isDeskKey(asked) && desks.includes(asked) ? asked : defaultDesk(user)!;
  const t = await getT();
  // Go-live gradual (dono, 21/12/2026, D13a): o que leva a uma área fechada
  // na fase não aparece, como nas Pendências (docs/GO_LIVE.md).
  const loaded = (await loadDesk(user, desk)).map((q) => ({
    ...q,
    rows: q.rows.filter((r) => linkInPhase(user, r.link)),
  }));
  // Filtro do prazo (dono, 04/12/2026: as filas no padrão das tabelas, com
  // busca e filtros): todas, atrasadas ou no prazo.
  const due = askedDue === "late" || askedDue === "onTime" ? askedDue : null;
  const queues = loaded.map((q) => ({
    ...q,
    rows: due
      ? q.rows.filter((r) => (due === "late" ? !!r.late : !r.late))
      : q.rows,
  }));
  const total = queues.reduce((n, q) => n + q.rows.length, 0);
  const all = loaded.flatMap((q) => q.rows);
  const counts = {
    all: all.length,
    late: all.filter((r) => r.late).length,
    onTime: all.filter((r) => !r.late).length,
  };
  const wellmix = isWellmix(user);

  return (
    <>
      <PageHeader
        t={t}
        title={t("desk.title")}
        subtitle={t(`desk.${desk}.subtitle` as DictionaryKey)}
        actions={
          <Link href="/app/tasks" className={linkClass}>
            {t("desk.back")}
          </Link>
        }
      />
      {desks.length > 1 ? (
        <nav className="mb-4 flex flex-wrap gap-2" data-desk-tabs>
          {desks.map((d) => (
            <Link
              key={d}
              href={`/app/tasks/desk?desk=${d}`}
              data-desk-tab={d}
              aria-current={d === desk ? "page" : undefined}
              className={cx(
                "rounded-full border px-3 py-1 text-sm",
                d === desk
                  ? "border-brand-600 bg-brand-50 font-medium text-brand-700"
                  : "border-zinc-200 text-zinc-600 hover:bg-zinc-50",
              )}
            >
              {t(`desk.${d}.name` as DictionaryKey)}
            </Link>
          ))}
        </nav>
      ) : null}
      <nav className="mb-4 flex flex-wrap gap-2 text-sm" data-desk-filters>
        {(["all", "late", "onTime"] as const).map((f) => {
          const active = (due ?? "all") === f;
          return (
            <Link
              key={f}
              href={`/app/tasks/desk?desk=${desk}${f === "all" ? "" : `&due=${f}`}`}
              data-desk-filter={f}
              aria-current={active ? "page" : undefined}
              className={cx(
                "rounded-full border px-3 py-1",
                active
                  ? "border-brand-600 bg-brand-50 font-semibold text-brand-700"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-50",
              )}
            >
              {t(`desk.filter.${f}`)} ({counts[f]})
            </Link>
          );
        })}
      </nav>
      <div className="space-y-4" data-desk={desk} data-desk-total={total}>
        {queues.map((q) => (
          <Card
            key={q.key}
            title={t(`desk.queue.${desk}.${q.key}` as DictionaryKey)}
            actions={
              <Badge tone={q.rows.length ? "warning" : "neutral"}>
                {q.rows.length}
              </Badge>
            }
          >
            <div data-desk-queue={q.key} data-count={q.rows.length}>
              {q.rows.length ? (
                <Table alwaysSearch>
                  <thead>
                    <tr>
                      <Th>{t("desk.col.kind")}</Th>
                      <Th>{t("desk.col.item")}</Th>
                      <Th>{t("desk.col.note")}</Th>
                      <Th>{t("desk.col.order")}</Th>
                      {wellmix ? <Th>{t("desk.col.supplier")}</Th> : null}
                      <Th>{t("desk.col.situation")}</Th>
                      <Th>{t("desk.col.due")}</Th>
                      <ActionsTh label={t("tableParts.actions")} />
                    </tr>
                  </thead>
                  <tbody>
                    {q.rows.map((r) => {
                      const late = !!r.late;
                      return (
                        <tr key={r.id} data-desk-row={r.id}>
                          {/* Uma informação por coluna (docs/FLOW_MENU.md, regra 1). */}
                          <Td className="whitespace-nowrap text-zinc-700">
                            {r.kindKey ? t(r.kindKey as DictionaryKey) : "—"}
                          </Td>
                          <Td>
                            <TextLink
                              href={r.link}
                              className="font-medium text-zinc-900 no-underline hover:underline"
                            >
                              {r.title || "—"}
                            </TextLink>
                          </Td>
                          <Td className="text-xs text-amber-700">
                            {r.note || <span className="text-zinc-400">—</span>}
                          </Td>
                          <Td>
                            {r.orderNumber &&
                            r.orderId &&
                            phaseHref(user, `/app/orders/${r.orderId}`) ? (
                              <TextLink href={`/app/orders/${r.orderId}`}>
                                #{r.orderNumber}
                              </TextLink>
                            ) : r.orderNumber ? (
                              `#${r.orderNumber}`
                            ) : (
                              "—"
                            )}
                          </Td>
                          {wellmix ? <Td>{r.supplier ?? "—"}</Td> : null}
                          <Td className="whitespace-nowrap">
                            {r.returned ? (
                              <Badge tone="danger">
                                {t("desk.situation.returned")}
                              </Badge>
                            ) : late ? (
                              <Badge tone="danger">{t("desk.late")}</Badge>
                            ) : (
                              <Badge tone="neutral">
                                {t("desk.situation.open")}
                              </Badge>
                            )}
                          </Td>
                          <Td>
                            {r.dueAt ? (
                              <span
                                className={late ? "text-red-700" : undefined}
                              >
                                {formatDate(r.dueAt, t)}
                              </span>
                            ) : (
                              "—"
                            )}
                          </Td>
                          <ActionsTd>
                            <OpenLink href={r.link} label={t("desk.open")} />
                          </ActionsTd>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              ) : (
                <p className="text-sm text-zinc-500">{t("desk.empty")}</p>
              )}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
