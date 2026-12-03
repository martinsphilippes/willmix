import Link from "next/link";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { User } from "@/lib/db";
import { Alert, Card } from "@/components/ui";
import { one } from "./_shared";
import { AutoContinue } from "./_auto";
import { SubmitButton } from "@/components/submit-button";
import { sankhyaOrdersLoadAction } from "@/app/app/actions/sankhya-integration";
import { ordersLoadProgress } from "@/lib/services/sankhya-orders-load";

/*
 * Aba Carga do Sankhya → Carga dos pedidos (só o administrador;
 * docs/SANKHYA_INTEGRACAO.md, seção 9): grava no portal os pedidos e os
 * embarques montados da cópia das views de compra (um pedido por cadeia
 * 1100 → 1104, embarques 35 à parte). Até 02/12/2026 era a aba Pedidos, com
 * o ensaio (pedidos por situação, lista e detalhe) para conferir a regra
 * antes da carga; o ensaio saiu da tela em 03/12/2026 (dono) e a carga veio
 * para a aba Carga, junto da rodada diária que a roda toda noite.
 */

type Params = Record<string, string | string[] | undefined>;

export async function OrdersLoadCard({
  t,
  q,
  user,
}: {
  t: Translate;
  q: Params;
  user: User;
}) {
  const load = await ordersLoadProgress(user);
  const running = load.phase === "orders" || load.phase === "shipments";
  const auto = one(q.load) === "auto" && running;
  const error = one(q.load) === "error";
  const pct = load.total ? Math.round((load.done / load.total) * 100) : 0;
  return (
    <Card title={t("sankhyaOrders.load.title")}>
      <div className="space-y-3 text-sm" id="orders-load" data-orders-load>
        <p className="text-zinc-600">{t("sankhyaOrders.load.hint")}</p>
        {error ? (
          <Alert tone="danger">
            {t("sankhyaOrders.load.error", { detail: one(q.detail) || "—" })}
          </Alert>
        ) : null}
        {load.phase !== "idle" ? (
          <div data-orders-load-phase={load.phase}>
            <p>
              {t(`sankhyaOrders.load.phase.${load.phase}` as DictionaryKey)}
              {running ? ` · ${load.done}/${load.total} (${pct}%)` : ""}
            </p>
            <p className="text-zinc-600">
              {t("sankhyaOrders.load.counts", {
                created: load.created,
                updated: load.updated,
                pending: load.withPending,
                containers: load.containers,
              })}
            </p>
            {load.replenishments ||
            load.removedOrders ||
            load.rejectedPreOrders ||
            load.cancelledTracks ? (
              <p className="text-zinc-600">
                {t("sankhyaOrders.load.replenishments", {
                  n: load.replenishments ?? 0,
                  rejected: load.rejectedPreOrders ?? 0,
                  cancelled: load.cancelledTracks ?? 0,
                  removed: load.removedOrders ?? 0,
                })}
              </p>
            ) : null}
            {load.finishedAt ? (
              <p className="text-zinc-600">
                {t("sankhyaOrders.load.finished", {
                  at: new Date(load.finishedAt).toLocaleString(t.intl, {
                    timeZone: "America/Sao_Paulo",
                  }),
                })}
              </p>
            ) : null}
            {load.skipped.length ? (
              <details>
                <summary>
                  {t("sankhyaOrders.load.skipped", {
                    n: load.skipped.length,
                  })}
                </summary>
                <ul className="mt-1 list-disc pl-5">
                  {load.skipped.map((s) => (
                    <li key={s.key}>
                      {s.key}: {s.reason}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <form action={sankhyaOrdersLoadAction}>
            <input type="hidden" name="restart" value="1" />
            <input type="hidden" name="auto" value="1" />
            <SubmitButton pendingText="…" data-orders-load-start>
              {load.phase === "idle"
                ? t("sankhyaOrders.load.start")
                : t("sankhyaOrders.load.restart")}
            </SubmitButton>
          </form>
          {running ? (
            <form id="orders-load-auto" action={sankhyaOrdersLoadAction}>
              <input type="hidden" name="auto" value="1" />
              <SubmitButton variant="secondary" pendingText="…">
                {t("sankhyaOrders.load.continue")}
              </SubmitButton>
            </form>
          ) : null}
          {auto ? (
            <Link
              href="/app/settings/sankhya?tab=load#orders-load"
              className="self-center text-sm underline"
            >
              {t("sankhyaOrders.load.stop")}
            </Link>
          ) : null}
        </div>
        {auto ? <AutoContinue formId="orders-load-auto" /> : null}
      </div>
    </Card>
  );
}
