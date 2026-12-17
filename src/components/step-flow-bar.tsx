import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Requirement } from "@/lib/db";
import { LANE_KEYS } from "@/lib/purchase-lanes";
import { laneRequirements, stepProductLanes } from "@/lib/step-products";
import { partyOfRole, turnNameKey, type TurnParty } from "@/lib/turn";
import { PercentBar } from "./flow-entities";
import { Badge, Card, cx } from "./ui";

/*
 * Como o passo anda (dono, 05/12/2026: "primeiro deveria acontecer o quê?
 * Quem está esperando o quê de quem?"; docs/FLOW_MENU.md, "Pedido, depois
 * produto"): a ordem de cada produto, quem faz cada parte e quantos produtos
 * já passaram dela. Na Arte, antes da arte: o material do fornecedor (die
 * cut e foto em alta; mandou, a agência pode começar, sem aprovação) e o
 * briefing da Wellmix (não obrigatório).
 *
 * Completude (dono, 17/12/2026): no alto, o % do passo inteiro (os itens
 * feitos de todos os produtos, só os do passo: sem o material do fornecedor
 * nem o briefing da Arte) e, em cada cartão, o % daquela parte; os cartões
 * dividem a largura toda do bloco.
 */

interface Stage {
  id: string;
  label: string;
  who: TurnParty | null;
  done: number;
  total: number;
  /** Só o briefing: escrito ou não (sem contagem por produto). */
  flag?: boolean;
}

export function StepFlowBar({
  t,
  stepId,
  requirements,
  trading = false,
  briefWritten = null,
}: {
  t: Translate;
  stepId: string;
  /** Todos os itens do pedido. */
  requirements: readonly Requirement[];
  trading?: boolean;
  /** Na Arte: o briefing escrito (nulo fora da Arte). */
  briefWritten?: boolean | null;
}) {
  const lanes = stepProductLanes(stepId);
  if (!lanes) return null;
  const whoOf = (base: string): TurnParty | null => {
    const r = requirements.find(
      (x) => x.key === base || x.key.startsWith(`${base}__`),
    );
    return r ? partyOfRole(r.role, { trading }) : null;
  };
  const count = (bases: readonly string[]) => {
    const byItem = laneRequirements("order/art-material", requirements);
    const byStep = laneRequirements(stepId, requirements);
    let done = 0;
    let total = 0;
    const source = bases.every((b) => lanes.includes(b)) ? byStep : byItem;
    for (const row of source.values()) {
      const rs = bases.map((b) => row.get(b)).filter(Boolean) as Requirement[];
      if (!rs.length) continue;
      total++;
      if (rs.every((r) => r.status === "done")) done++;
    }
    return { done, total };
  };
  const stages: Stage[] = [];
  if (stepId === "order/art") {
    const material = count([LANE_KEYS.dieCut, LANE_KEYS.hdPhoto]);
    if (material.total)
      stages.push({
        id: "material",
        label: t("stepFlow.material"),
        who: whoOf(LANE_KEYS.dieCut),
        ...material,
      });
    stages.push({
      id: "brief",
      label: t("stepFlow.brief"),
      who: "wellmix",
      done: briefWritten ? 1 : 0,
      total: 1,
      flag: true,
    });
  }
  for (const lane of lanes) {
    const c = count([lane]);
    if (!c.total) continue;
    stages.push({
      id: lane,
      label: t(`stepProducts.lane.${lane}` as DictionaryKey),
      who: whoOf(lane),
      ...c,
    });
  }
  if (!stages.length) return null;
  // O passo inteiro: só as partes do passo, contadas produto a produto.
  const own = stages.filter((s) => !s.flag && lanes.includes(s.id));
  const done = own.reduce((n, s) => n + s.done, 0);
  const total = own.reduce((n, s) => n + s.total, 0);
  const overall = total ? Math.round((done / total) * 100) : 0;
  return (
    <Card
      title={t("stepFlow.title")}
      actions={
        total ? (
          <span
            className="flex w-64 max-w-full items-center gap-2 text-xs text-zinc-600"
            title={t("stepFlow.overall.hint", {
              done: String(done),
              total: String(total),
            })}
            data-step-flow-overall={overall}
          >
            <span className="whitespace-nowrap">{t("stepFlow.overall")}</span>
            <PercentBar percent={overall} />
          </span>
        ) : null
      }
    >
      <p className="mb-3 text-sm text-zinc-600">{t("stepFlow.hint")}</p>
      {/* Os cartões dividem a largura toda (dono, 17/12/2026). */}
      <ol className="flex flex-wrap gap-2" data-step-flow>
        {stages.map((s, i) => {
          const complete = s.done === s.total;
          const percent = s.total ? Math.round((s.done / s.total) * 100) : 0;
          return (
            <li
              key={s.id}
              className={cx(
                "min-w-[11rem] flex-1 basis-0 rounded-xl border px-3 py-2",
                complete
                  ? "border-emerald-200 bg-emerald-50/50"
                  : "border-zinc-200 bg-white",
              )}
              data-step-flow-stage={s.id}
              data-done={complete ? "1" : "0"}
            >
              <div className="text-sm font-semibold text-zinc-900">
                {i + 1}. {s.label}
              </div>
              {s.who ? (
                <div className="text-xs text-zinc-500">
                  {t("stepFlow.by", { who: t(turnNameKey(s.who)) })}
                </div>
              ) : null}
              <div className="mt-1">
                {s.flag ? (
                  <Badge tone={complete ? "success" : "neutral"}>
                    {t(
                      complete
                        ? "stepFlow.brief.done"
                        : "stepFlow.brief.missing",
                    )}
                  </Badge>
                ) : (
                  <>
                    <Badge tone={complete ? "success" : "neutral"}>
                      {t("stepFlow.count", {
                        done: String(s.done),
                        total: String(s.total),
                      })}
                    </Badge>
                    <div className="mt-1.5">
                      <PercentBar
                        percent={percent}
                        data-step-flow-percent={percent}
                      />
                    </div>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
