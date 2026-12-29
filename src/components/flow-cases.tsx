import type { FlowCase as Task } from "@/lib/services/flow";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { completion } from "@/lib/completion";
import { milestoneTitle } from "@/lib/milestones";
import type { StepSituation } from "@/lib/step-situation";
import type { TurnParty } from "@/lib/turn";
import { taskTextValues } from "@/lib/task-text";
import {
  caseHref,
  itemsInStep,
  productOfCase,
  type FlowStep,
} from "@/lib/flow";
import { Empty, Table, Td, TextLink, Th, cx, rowClass } from "./ui";
import { SituationHeads } from "./order-standard-cells";
import { CompletionTd, SlaTd, TurnTd } from "./situation-cells";
import { PhotoGallery } from "./photo-gallery";
import { galleryProps } from "./photo-gallery-props";
import { StepTouchHeads, StepTouchTds } from "./step-touch-cells";
import type { StepTouchCells } from "@/lib/services/step-touch";

/*
 * Casos de um passo do fluxo (docs/FLOW_MENU.md): o que espera ação do login,
 * das atrasadas às sem prazo, com há quantos dias chegou e o atalho para a
 * tela onde se resolve. Usado na tela do passo e no Overview do bloco. Na
 * Certificação, uma linha por produto (docs/FLOW_MENU.md).
 */

const DAY = 86_400_000;

/**
 * "Resolver" sempre à vista (dono, 14/11/2026: é a entrada do passo): no
 * celular a tabela rola de lado e a coluna fica fixa à direita, com fundo
 * opaco que acompanha o realce da linha.
 */
const PIN =
  "sticky right-0 z-10 shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)] lg:shadow-none";

export function caseTitle(task: Task, t: Translate): string {
  if (task.text) return t(task.text.title, taskTextValues(t, task.text));
  if (task.stageKey && task.orderNumber)
    return t("tasks.orderStage", {
      n: task.orderNumber,
      stage: task.milestone
        ? milestoneTitle(t, task.milestone)
        : t(`stage.${task.stageKey}` as DictionaryKey),
    });
  return task.title;
}

export function caseDetail(task: Task, step: FlowStep, t: Translate): string {
  if (task.kind === "requirement" && task.items?.length) {
    const mine = itemsInStep(step, task);
    if (mine.length) return mine.map((i) => i.label).join(", ");
  }
  return task.text
    ? t(task.text.detail, taskTextValues(t, task.text))
    : task.detail;
}

export function FlowCases({
  step,
  tasks,
  t,
  now = new Date(),
  suppliers,
  photos,
  touches,
  viewer,
  situations,
}: {
  step: FlowStep;
  tasks: Task[];
  t: Translate;
  now?: Date;
  /** Quem vê: o caso espera por ele ("Aguardando você"). */
  viewer: TurnParty | null;
  /**
   * Completude e prazo de cada pedido no passo (dono, 24/12/2026;
   * `stepSituations`). O caso sem pedido é uma atividade só, a fazer.
   */
  situations?: ReadonlyMap<string, StepSituation> | null;
  /**
   * 1º acesso e 1º download do passo (dono, 17/12/2026;
   * docs/STEP_TOUCHES.md): pelo pedido (`<pedido>`) e pelo produto do caso
   * (`<pedido>|<item>`). Sem o mapa, a tabela fica sem as duas colunas.
   */
  touches?: ReadonlyMap<string, StepTouchCells> | null;
  /**
   * Casos por produto (Vendas → Ofertas): a foto do produto na primeira
   * coluna (regra 4 das tabelas dos passos, docs/FLOW_MENU.md), produto →
   * documento da foto.
   */
  photos?: Map<string, string>;
  /** Fornecedor de cada pedido (pedido → nome); só para a Wellmix. */
  suppliers?: Map<string, string>;
}) {
  if (!tasks.length) return <Empty>{t("flow.cases.empty")}</Empty>;
  return (
    <Table>
      <thead>
        <tr>
          {photos ? (
            <Th className="w-14">{t("stepProducts.col.photo")}</Th>
          ) : null}
          <Th>{t("flow.cases.what")}</Th>
          <Th>{t("flow.cases.detail")}</Th>
          <Th>{t("flow.cases.order")}</Th>
          {suppliers ? <Th>{t("flow.cases.supplier")}</Th> : null}
          <SituationHeads t={t} omit={["step"]} />
          {touches ? <StepTouchHeads t={t} /> : null}
          <Th>{t("flow.cases.since")}</Th>
          <Th className={cx(PIN, "bg-zinc-50")}>
            <span className="sr-only">{t("common.actions")}</span>
          </Th>
        </tr>
      </thead>
      <tbody>
        {tasks.map((task, i) => {
          const since = task.sinceAt ? Date.parse(task.sinceAt) : NaN;
          const days = Number.isFinite(since)
            ? Math.max(0, Math.floor((now.getTime() - since) / DAY))
            : null;
          const situation = task.orderId ? situations?.get(task.orderId) : null;
          return (
            <tr
              key={i}
              data-flow-case
              data-flow-case-overdue={task.overdue ? "1" : "0"}
              data-flow-case-order={task.orderId ?? undefined}
              data-flow-case-item={productOfCase(step, task) ?? undefined}
              className={cx(rowClass, "group/row")}
            >
              {photos ? (
                <Td className="w-14" data-flow-case-photo>
                  <PhotoGallery
                    name={caseDetail(task, step, t) || caseTitle(task, t)}
                    className="h-10 w-10"
                    {...galleryProps(
                      t,
                      task.productId && photos.get(task.productId)
                        ? [
                            {
                              documentId: photos.get(task.productId)!,
                              kind: null,
                            },
                          ]
                        : [],
                    )}
                  />
                </Td>
              ) : null}
              {/* Uma informação por coluna (dono, 05/12/2026). */}
              <Td className="font-medium text-zinc-900">
                {caseTitle(task, t)}
              </Td>
              <Td className="text-zinc-700">
                {caseDetail(task, step, t) || "—"}
              </Td>
              <Td className="whitespace-nowrap">
                {task.orderNumber ? `#${task.orderNumber}` : "—"}
              </Td>
              {suppliers ? (
                <Td>{(task.orderId && suppliers.get(task.orderId)) || "—"}</Td>
              ) : null}
              <TurnTd
                t={t}
                party={viewer ?? "wellmix"}
                viewer={viewer ?? "wellmix"}
                href={caseHref(step, task)}
              />
              <SlaTd t={t} dueAt={task.dueAt ?? situation?.dueAt} now={now} />
              <CompletionTd
                t={t}
                c={situation?.completion ?? completion(0, 1)}
              />
              {touches ? (
                <StepTouchTds
                  t={t}
                  cells={
                    task.orderId
                      ? (touches.get(
                          `${task.orderId}|${productOfCase(step, task) ?? ""}`,
                        ) ?? touches.get(task.orderId))
                      : null
                  }
                />
              ) : null}
              <Td className="whitespace-nowrap">
                {days === null ? "—" : t("flow.cases.days", { n: days })}
              </Td>
              <Td
                className={cx(
                  "whitespace-nowrap bg-white text-right transition-colors group-hover/row:bg-[color-mix(in_srgb,var(--color-brand-50)_40%,white)]",
                  PIN,
                )}
              >
                <TextLink href={caseHref(step, task)} data-flow-case-open>
                  {t("flow.cases.open")}
                </TextLink>
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
