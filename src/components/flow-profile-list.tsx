import type { Translate } from "@/i18n";
import type { User } from "@/lib/db/schema";
import type { FlowBlock } from "@/lib/flow";
import { ADMIN_PROFILE, readFlowProfiles } from "@/lib/services/flow-profiles";
import { listViewProfiles } from "@/lib/services/profile-view";
import { cache } from "react";

// Os quatro quadros da linha do tempo leem a mesma linha uma vez por página.
const readOnce = cache(readFlowProfiles);
const labelsOnce = cache(listViewProfiles);

/*
 * Ações paradas por perfil no quadro do bloco da Linha do tempo geral (dono,
 * 10/12/2026; docs/FLOW_MENU.md, "Ações paradas por perfil"): quantas
 * pendências do bloco estão com cada perfil (Gerente de produto, Supplier,
 * Despachante…), as atrasadas e a mais antiga, da que tem mais atrasadas à
 * que tem menos. Os números vêm prontos (src/lib/services/flow-profiles.ts).
 */
export async function FlowProfileList({
  user,
  block,
  t,
  now,
}: {
  user: User;
  block: FlowBlock;
  t: Translate;
  now: Date;
}) {
  const data = await readOnce(user, now).catch((error: unknown) => {
    console.error("[flow-profiles] leitura", error);
    return null;
  });
  if (!data)
    return (
      <p className="mt-2 px-1 text-[11px] text-zinc-500" data-flow-profiles>
        {t("flow.profiles.computing")}
      </p>
    );
  const labels = new Map(
    (await labelsOnce(t).catch(() => [])).map((p) => [p.key, p.label]),
  );
  const rows = data.rows
    .map((r) => ({ ...r, c: r.blocks[block] }))
    .filter((r) => r.c && r.c.count > 0)
    .sort(
      (a, b) =>
        b.c!.overdue - a.c!.overdue ||
        b.c!.count - a.c!.count ||
        (labels.get(a.key) ?? a.key).localeCompare(labels.get(b.key) ?? b.key),
    );
  return (
    <div className="mt-2 px-1" data-flow-profiles={block}>
      <p
        className="text-[11px] font-medium text-zinc-600"
        title={t("flow.profiles.hint")}
      >
        {t("flow.profiles.title")}
      </p>
      {rows.length ? (
        <ul className="mt-1 space-y-0.5">
          {rows.map((r) => {
            const c = r.c!;
            const label =
              r.key === ADMIN_PROFILE
                ? t("flow.profiles.admin")
                : (labels.get(r.key) ?? r.key);
            return (
              <li
                key={r.key}
                data-flow-profile={r.key}
                data-flow-profile-count={c.count}
                data-flow-profile-overdue={c.overdue}
                className="flex items-baseline justify-between gap-2 text-xs"
                title={
                  c.oldestDays !== null
                    ? t("flow.profiles.oldest", { n: c.oldestDays })
                    : undefined
                }
              >
                <span className="truncate text-zinc-700">
                  {label}
                  {r.group === "external" ? (
                    <span className="ml-1 text-[10px] text-zinc-400">
                      {t("flow.profiles.external")}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-semibold text-zinc-900">{c.count}</span>
                  {c.overdue ? (
                    <span className="ml-1.5 font-semibold text-red-700">
                      {t("flow.profiles.late", { n: c.overdue })}
                    </span>
                  ) : null}
                  {c.oldestDays !== null ? (
                    <span className="ml-1.5 text-[10px] text-zinc-500">
                      {t("flow.profiles.days", { n: c.oldestDays })}
                    </span>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-1 text-[11px] text-zinc-500">
          {t("flow.profiles.none")}
        </p>
      )}
      <p className="mt-1 text-[10px] text-zinc-400">
        {t("flow.profiles.asOf", {
          at: new Date(data.computedAt).toLocaleTimeString(
            t.locale === "zh" ? "zh-CN" : t.locale === "en" ? "en-US" : "pt-BR",
            {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "America/Sao_Paulo",
            },
          ),
        })}
      </p>
    </div>
  );
}
