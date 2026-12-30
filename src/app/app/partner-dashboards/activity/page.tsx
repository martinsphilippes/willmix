import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { getStore } from "@/lib/db";
import { listByIds, listColumns } from "@/lib/db/lookup";
import { brasiliaDay, formatDateTime } from "@/lib/dates";
import { familyLabel } from "@/lib/families";
import { findStep, stepLabelKey } from "@/lib/flow";
import {
  ACTIVITY_DIMS,
  isActivityMetric,
  type ActivityFact,
} from "@/lib/partner-activity";
import { isPeriod } from "@/lib/partner-finance";
import { DASHBOARD_PARTY_TYPES } from "@/lib/partner-roles";
import { listFamilies } from "@/lib/services/families";
import { partnerActivity } from "@/lib/services/partner-activity";
import { familyOfLines } from "@/lib/services/partner-services";
import { requirementLabel } from "@/i18n";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { partyPickerLabels } from "@/components/party-picker-labels";
import { Card, Empty, PageHeader } from "@/components/ui";
import {
  ActivityDashboard,
  type ActivityRow,
} from "../_components/activity-dashboard";
import { PartnerSelect } from "../_components/partner-select";
import { dashboardParty, one, readPicks } from "../_components/scope";
import { dashTexts } from "../_components/texts";

/**
 * Dashboard "Atividades do time" (dono, 30/12/2026;
 * docs/PARTNER_DASHBOARDS.md): o que o time do fornecedor concluiu no portal,
 * no prazo ou não, e o que está com ele agora. O fornecedor vê só a empresa
 * dele; a Wellmix escolhe uma ou vê todas.
 */
export default async function PartnerActivityPage({
  searchParams,
}: PageProps<"/app/partner-dashboards/activity">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "partnerActivity");
  const sp = await searchParams;
  const { party, choose } = await dashboardParty(user, sp);
  const wellmix = isWellmix(user);
  const t = await getT();
  const { facts, computedAt } = await partnerActivity(user, (id) =>
    party ? id === party.id : wellmix || ownsParty(user, id),
  );
  const store = getStore();
  const [users, parties, families, familyOf] = await Promise.all([
    listColumns(store, "users", ["name"], {
      filter: { id: [...new Set(facts.flatMap((f) => f.user ?? []))] },
    }),
    party
      ? [party]
      : listByIds(store, "parties", [...new Set(facts.map((f) => f.party))]),
    listFamilies(),
    familyOfLines(),
  ]);

  const stepName = (id: string) => {
    const [block, key] = id.split("/");
    const step = findStep(block!, key!);
    return step ? t(stepLabelKey(step)) : t("pdash.step.negotiation");
  };
  const labelOf = (f: ActivityFact) => {
    if (f.key.startsWith("import:"))
      return t(`importFlow.step.${f.label}` as DictionaryKey);
    if (!f.orderId) return t("pdash.activity.answer");
    return requirementLabel(t, { key: f.key, label: f.label, role: f.role });
  };
  // A Pre-order e o pedido têm numerações próprias: a chave diz qual é.
  const orderKey = (f: ActivityFact) =>
    f.number === null ? "" : `${f.orderId ? "o" : "p"}${f.number}`;
  const rows: ActivityRow[] = facts.map((f, i) => ({
    id: String(i),
    label: labelOf(f),
    link: f.link,
    user: f.user,
    step: f.step,
    family: (f.lineId && familyOf.get(f.lineId)) || "",
    order: orderKey(f),
    party: f.party,
    start: f.start,
    due: f.due,
    done: f.done,
  }));
  const p = one(sp.p);
  const m = one(sp.m);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("nav.partnerActivity")}
        subtitle={
          <>
            {t("pdash.activity.question")}
            <span className="block text-xs text-zinc-500" data-dash-fresh="">
              {t("pdash.freshPortal", {
                when: formatDateTime(computedAt, t.intl),
              })}
            </span>
          </>
        }
      />
      {choose ? (
        <div className="flex flex-wrap items-center gap-3">
          <PartnerSelect
            key={party?.id ?? "all"}
            party={party ? { id: party.id, name: party.name } : null}
            types={DASHBOARD_PARTY_TYPES}
            labels={partyPickerLabels(t, wellmix)}
            label={t("pdash.partner")}
          />
          {party ? null : (
            <span className="text-sm text-zinc-500">
              {t("pdash.allPartners")}
            </span>
          )}
        </div>
      ) : null}
      {rows.length ? (
        <ActivityDashboard
          key={party?.id ?? "all"}
          rows={rows}
          names={{
            mon: {},
            party: Object.fromEntries(parties.map((x) => [x.id, x.name])),
            user: Object.fromEntries(users.map((x) => [x.id, x.name])),
            step: Object.fromEntries(
              [...new Set(rows.map((r) => r.step))].map((s) => [
                s,
                stepName(s),
              ]),
            ),
            family: Object.fromEntries(
              families.map((f) => [f.code, familyLabel(f, t.locale)]),
            ),
            order: Object.fromEntries(
              facts.map((f) => [
                orderKey(f),
                f.number === null
                  ? ""
                  : f.orderId
                    ? String(f.number)
                    : t("pdash.preorder", { n: f.number }),
              ]),
            ),
          }}
          today={brasiliaDay(new Date())}
          locale={t.intl}
          texts={dashTexts(t)}
          initial={{
            period: isPeriod(p) ? p : "3m",
            metric: isActivityMetric(m) ? m : "done",
            picks: readPicks(sp, ACTIVITY_DIMS),
          }}
          keep={choose && party ? { party: party.id } : {}}
          showParty={!party && choose}
        />
      ) : (
        <Card>
          <Empty>{t("pdash.activity.empty")}</Empty>
        </Card>
      )}
    </div>
  );
}
