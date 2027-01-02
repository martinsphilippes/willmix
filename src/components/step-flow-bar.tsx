import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Requirement } from "@/lib/db";
import { LANE_KEYS, laneTurnRole } from "@/lib/purchase-lanes";
import {
  isOptionalLane,
  laneRequirements,
  stepProductLanes,
} from "@/lib/step-products";
import { partyOfRole, turnNameKey, type TurnParty } from "@/lib/turn";
import { PercentBar } from "./flow-entities";
import { Badge, Card, cx } from "./ui";

/*
 * Como o passo anda (dono, 05/12/2026: "primeiro deveria acontecer o quê?
 * Quem está esperando o quê de quem?"; docs/FLOW_MENU.md, "Pedido, depois
 * produto"): a ordem de cada produto, quem faz cada parte e quantos produtos
 * já passaram dela. Na Arte, antes da arte: o material do fornecedor (die
 * cut e foto em alta; mandou, a agência pode começar, sem aprovação), o
 * certificado dos produtos que precisam dele (dono, 02/01/2027) e o
 * briefing da Wellmix (não obrigatório).
 *
 * Completude (dono, 17/12/2026): no alto, o % do passo inteiro (os itens
 * feitos de todos os produtos, só os do passo: sem o material do fornecedor
 * nem o briefing da Arte) e, em cada cartão, o % daquela parte; os cartões
 * dividem a largura toda do bloco.
 *
 * Onde o pedido está (dono, 17/12/2026: "pela tela não parece que estamos
 * neste passo"): a primeira parte ainda por fazer leva o selo "Agora". Na
 * Arte, o material do fornecedor (die cut e foto em alta) segura a arte, e
 * o briefing da Wellmix vem antes dela; a arte e a arte final são da
 * agência.
 */

/** Uma parte do passo que não é por produto (o pedido de amostras). */
export interface ExtraStage {
  id: string;
  label: string;
  who: TurnParty | null;
  done: number;
  total: number;
  /** "2 de 3 dados", "10 de 15 peças": já no idioma de quem vê. */
  count: string;
}

interface Stage {
  id: string;
  label: string;
  who: TurnParty | null;
  done: number;
  total: number;
  /** Só o briefing: escrito ou não (sem contagem por produto). */
  flag?: boolean;
  /** Parte que pode ficar em branco: não segura o passo nem conta no %. */
  optional?: boolean;
  /** O texto da contagem, quando não é por produto. */
  count?: string;
}

export function StepFlowBar({
  t,
  stepId,
  requirements,
  trading = false,
  briefWritten = null,
  agencyMissingHref = null,
  before = null,
  after = null,
}: {
  t: Translate;
  stepId: string;
  /** Todos os itens do pedido. */
  requirements: readonly Requirement[];
  trading?: boolean;
  /** Na Arte: o briefing escrito (nulo fora da Arte). */
  briefWritten?: boolean | null;
  /** Na Arte, o pedido sem agência: onde designá-la (só a Wellmix). */
  agencyMissingHref?: string | null;
  /**
   * Partes do pedido inteiro, antes e depois das dos produtos (dono,
   * 22/12/2026, passo Amostra: os dados do pedido, a Montagem de caixas e a
   * validação). Com elas, a completude do passo é a média das partes.
   */
  before?: readonly ExtraStage[] | null;
  after?: readonly ExtraStage[] | null;
}) {
  const lanes = stepProductLanes(stepId);
  if (!lanes) return null;
  const whoOf = (base: string): TurnParty | null => {
    const r = requirements.find(
      (x) => x.key === base || x.key.startsWith(`${base}__`),
    );
    // A arte e a arte final são da agência (dono, 17/12/2026).
    return r ? partyOfRole(laneTurnRole(r), { trading }) : null;
  };
  const count = (bases: readonly string[]) => {
    const byItem = laneRequirements("order/art-material", requirements);
    const byStep = laneRequirements(stepId, requirements);
    const byCert = laneRequirements("order/certification", requirements);
    let done = 0;
    let total = 0;
    const source = bases.every((b) => lanes.includes(b))
      ? byStep
      : bases.includes(LANE_KEYS.certificate)
        ? byCert
        : byItem;
    for (const row of source.values()) {
      const rs = bases.map((b) => row.get(b)).filter(Boolean) as Requirement[];
      if (!rs.length) continue;
      total++;
      if (rs.every((r) => r.status === "done")) done++;
    }
    return { done, total };
  };
  const stages: Stage[] = [...(before ?? [])];
  if (stepId === "order/art") {
    const material = count([LANE_KEYS.dieCut, LANE_KEYS.hdPhoto]);
    if (material.total)
      stages.push({
        id: "material",
        label: t("stepFlow.material"),
        who: whoOf(LANE_KEYS.dieCut),
        ...material,
      });
    // O produto que precisa de certificado só ganha a arte com ele (dono,
    // 02/01/2027).
    const certificate = count([LANE_KEYS.certificate]);
    if (certificate.total)
      stages.push({
        id: LANE_KEYS.certificate,
        label: t("stepProducts.lane.certificate"),
        who: whoOf(LANE_KEYS.certificate),
        ...certificate,
      });
    // O briefing saiu do passo para a Seleção (dono, 17/12/2026): a parte
    // só aparece quando quem chama ainda diz se está escrito.
    if (briefWritten !== null)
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
    // A foto opcional que ninguém precisa enviar não segura o passo.
    const optional =
      c.done < c.total &&
      [...laneRequirements(stepId, requirements).values()].every((row) => {
        const r = row.get(lane);
        return !r || r.status === "done" || isOptionalLane(r);
      });
    stages.push({
      id: lane,
      optional,
      label: t(`stepProducts.lane.${lane}` as DictionaryKey),
      who: whoOf(lane),
      ...c,
    });
  }
  stages.push(...(after ?? []));
  if (!stages.length) return null;
  // O passo inteiro: só as partes do passo, contadas produto a produto.
  const own = stages.filter((s) => !s.flag && lanes.includes(s.id));
  const done = own.reduce((n, s) => n + s.done, 0);
  const total = own.reduce((n, s) => n + s.total, 0);
  const parts =
    before || after ? stages.filter((s) => !s.optional && s.total) : null;
  const overall = parts
    ? Math.round(
        (parts.reduce((n, s) => n + s.done / s.total, 0) /
          Math.max(1, parts.length)) *
          100,
      )
    : total
      ? Math.round((done / total) * 100)
      : 0;
  // A parte em que o pedido está: a primeira ainda por fazer.
  const currentId =
    stages.find((s) => s.done < s.total && !s.optional)?.id ?? null;
  return (
    <Card
      title={t("stepFlow.title")}
      actions={
        total || parts ? (
          <span
            className="flex w-64 max-w-full items-center gap-2 text-xs text-zinc-600"
            title={
              parts
                ? t("stepFlow.overall.hintParts", { n: String(parts.length) })
                : t("stepFlow.overall.hint", {
                    done: String(done),
                    total: String(total),
                  })
            }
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
          const current = s.id === currentId;
          const percent = s.total ? Math.round((s.done / s.total) * 100) : 0;
          return (
            <li
              key={s.id}
              className={cx(
                "min-w-[11rem] flex-1 basis-0 rounded-xl border px-3 py-2",
                complete
                  ? "border-emerald-200 bg-emerald-50/50"
                  : current
                    ? "border-brand-400 bg-brand-50/40 ring-1 ring-brand-200"
                    : "border-zinc-200 bg-white",
              )}
              data-step-flow-stage={s.id}
              data-done={complete ? "1" : "0"}
              data-step-flow-current={current ? "1" : undefined}
              aria-current={current ? "step" : undefined}
            >
              <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-zinc-900">
                <span>
                  {i + 1}. {s.label}
                </span>
                {current ? (
                  <Badge tone="brand">{t("stepFlow.now")}</Badge>
                ) : null}
                {s.optional ? (
                  <span className="text-xs font-normal text-zinc-500">
                    {t("stepFlow.optional")}
                  </span>
                ) : null}
              </div>
              {s.who ? (
                <div className="text-xs text-zinc-500">
                  {t("stepFlow.by", { who: t(turnNameKey(s.who)) })}
                </div>
              ) : null}
              {agencyMissingHref && s.who === "agency" && !complete ? (
                <a
                  href={agencyMissingHref}
                  className="text-xs text-red-700 underline"
                  data-step-flow-no-agency
                >
                  {t("stepFlow.noAgency")}
                </a>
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
                      {s.count ??
                        t("stepFlow.count", {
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
