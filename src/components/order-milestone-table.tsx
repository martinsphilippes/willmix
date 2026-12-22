import Link from "next/link";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { blockLabelKey } from "@/lib/flow";
import {
  MILESTONE_KEYS,
  milestoneLabelKey,
  type MilestoneView,
} from "@/lib/milestones";
import { PercentBar } from "./flow-entities";
import { ActionsTd, ActionsTh } from "./table-parts";
import {
  Badge,
  OpenLink,
  Table,
  Td,
  Th,
  cx,
  formatDate,
  isOverdue,
} from "./ui";

/*
 * Marcos do pedido só para acompanhar (dono, 06/12/2026: "os Marcos viram só
 * acompanhamento"; docs/FLOW_MENU.md, "Página do pedido"): uma linha por
 * marco, uma informação por coluna (Nº, Marco, Situação, Andamento, Prazo,
 * Com quem está) e o ícone que abre a tela do passo daquele pedido, onde a
 * ação é feita, na ordem do Mapa e com a conversa do passo. Sem formulário
 * nenhum aqui. Os blocos (Pedido, Produção, Entrega) são linhas de título.
 */

const TONE = {
  done: "success",
  active: "brand",
  waiting: "neutral",
  na: "neutral",
} as const;

export interface MilestoneTableRow {
  view: MilestoneView;
  /** Tarefa de quem vê no marco: liberada agora, só depois ou nenhuma. */
  mine: "now" | "later" | null;
  /** Com quem está o que falta agora no marco (nomes dos papéis). */
  holders: string[];
  /** Tela do passo do pedido para agir; nulo = sem tela para quem vê. */
  stepHref: string | null;
}

export function OrderMilestoneTable({
  rows,
  t,
}: {
  rows: MilestoneTableRow[];
  t: Translate;
}) {
  const blocks = [...new Set(rows.map((r) => r.view.block))];
  return (
    <div data-order-milestones="">
      <Table tools={false}>
        <thead>
          <tr>
            <Th className="w-10 text-right">{t("milestone.col.number")}</Th>
            <Th>{t("milestone.col.milestone")}</Th>
            <Th>{t("milestone.col.state")}</Th>
            <Th>{t("milestone.col.progress")}</Th>
            <Th>{t("milestone.col.due")}</Th>
            <Th>{t("milestone.col.holder")}</Th>
            <ActionsTh label={t("milestone.col.step")} />
          </tr>
        </thead>
        <tbody>
          {blocks.flatMap((block) => {
            const mine = rows.filter((r) => r.view.block === block);
            const counted = mine.filter((r) => r.view.state !== "na");
            const done = counted.filter((r) => r.view.state === "done").length;
            return [
              <tr
                key={`block-${block}`}
                className="bg-zinc-50"
                data-milestone-block={block}
                data-milestone-block-active={
                  mine.some((r) => r.view.state === "active") ? "" : undefined
                }
              >
                <Td
                  colSpan={7}
                  className="text-xs font-semibold uppercase tracking-wide text-zinc-500"
                >
                  {t(blockLabelKey(block))}
                  <span
                    className="ml-2 font-normal normal-case tracking-normal tabular-nums"
                    data-milestone-block-count={`${done}/${counted.length}`}
                  >
                    {t("milestone.block.progress", {
                      done,
                      total: counted.length,
                    })}
                  </span>
                </Td>
              </tr>,
              ...mine.map((row) => (
                <MilestoneLine key={row.view.key} row={row} t={t} />
              )),
            ];
          })}
        </tbody>
      </Table>
    </div>
  );
}

function MilestoneLine({ row, t }: { row: MilestoneTableRow; t: Translate }) {
  const m = row.view;
  const late = m.state === "active" && isOverdue(m.dueAt);
  const name = t(milestoneLabelKey(m.key));
  return (
    <tr
      id={`milestone-${m.key}`}
      className={cx(
        "scroll-mt-24",
        row.mine === "now" && "bg-amber-50/60",
        m.state === "active" && row.mine !== "now" && "bg-brand-50/30",
      )}
      data-milestone={m.key}
      data-milestone-state={m.state}
      data-milestone-mine={row.mine ?? undefined}
    >
      <Td className="text-right tabular-nums text-zinc-500">
        {/* O nº e o nome abrem a tela do passo, como o ícone da linha
            (P16; como na tabela dos produtos do passo). */}
        {row.stepHref ? (
          <Link
            href={row.stepHref}
            className="hover:text-brand-700 hover:underline"
          >
            {MILESTONE_KEYS.indexOf(m.key) + 1}
          </Link>
        ) : (
          MILESTONE_KEYS.indexOf(m.key) + 1
        )}
      </Td>
      <Td
        className={cx(
          "whitespace-nowrap",
          m.state === "active"
            ? "font-semibold text-brand-800"
            : m.state === "done"
              ? "font-medium text-zinc-900"
              : "text-zinc-500",
        )}
      >
        {row.stepHref ? (
          <Link
            href={row.stepHref}
            className="hover:text-brand-700 hover:underline"
            data-milestone-name
          >
            {name}
          </Link>
        ) : (
          <span data-milestone-name>{name}</span>
        )}
      </Td>
      <Td className="whitespace-nowrap">
        <Badge tone={TONE[m.state]}>
          {m.state === "waiting" && m.waitingFor
            ? t("milestone.state.waiting", {
                name: t(milestoneLabelKey(m.waitingFor)),
              })
            : t(`milestone.state.${m.state}` as DictionaryKey)}
        </Badge>
        {row.mine ? (
          <Badge
            tone={row.mine === "now" ? "warning" : "neutral"}
            className="ml-1.5"
          >
            {t(`milestone.mine.${row.mine}` as DictionaryKey)}
          </Badge>
        ) : null}
      </Td>
      <Td className="whitespace-nowrap text-xs text-zinc-500">
        {m.state === "na" ? (
          "—"
        ) : (
          <span className="flex items-center gap-2">
            <span className="w-20">
              <PercentBar percent={m.percent} muted={m.state !== "active"} />
            </span>
            <span className="tabular-nums" data-milestone-count>
              {t("orderView.stage.reqs", { done: m.done, total: m.total })}
            </span>
          </span>
        )}
      </Td>
      <Td
        className={cx(
          "whitespace-nowrap tabular-nums",
          late ? "font-semibold text-red-700" : "text-zinc-600",
        )}
        data-milestone-late={late ? "" : undefined}
      >
        {m.state === "active" && m.dueAt ? formatDate(m.dueAt, t) : "—"}
      </Td>
      <Td className="text-zinc-700" data-milestone-holder>
        {m.state === "active" && row.holders.length
          ? row.holders.join(", ")
          : "—"}
      </Td>
      {/* A cor da linha também na coluna presa à direita (P15). */}
      <ActionsTd
        className={cx(
          row.mine === "now" &&
            "bg-[color-mix(in_srgb,var(--color-amber-50)_60%,white)]",
          m.state === "active" &&
            row.mine !== "now" &&
            "bg-[color-mix(in_srgb,var(--color-brand-50)_30%,white)]",
        )}
      >
        {row.stepHref ? (
          <OpenLink
            href={row.stepHref}
            label={t("milestone.openStep", { milestone: name })}
            data-milestone-step-href={row.stepHref}
          />
        ) : null}
      </ActionsTd>
    </tr>
  );
}
