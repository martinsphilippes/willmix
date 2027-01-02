import type { ReactNode } from "react";
import type { Translate } from "@/i18n";
import { Badge, Table, Td, Th, cx, rowClass } from "./ui";

/*
 * Peças do padrão das telas de passo (dono, 05/12/2026; docs/FLOW_MENU.md,
 * "Padrão das telas de passo"): toda ação do pedido no passo é um bloco
 * "ação aberta" (o que é, quem faz, o formulário dela ou de quem é a vez),
 * na ordem do Mapa, e só aparece quando o pré-requisito foi feito; o que
 * ainda não pode ser feito vira uma linha "mais N ações aparecem depois…";
 * o que já foi feito vai para a tabela "Já feito", uma informação por
 * coluna. Todo cartão de passo usa estas peças, para a tela ser igual em
 * todo passo.
 */

type DataAttrs = Record<
  `data-${string}`,
  string | number | boolean | undefined
>;

/** Uma ação aberta: título, quem faz, o aviso da recusa e o formulário. */
export function StepActionBlock({
  t,
  title,
  by,
  optional,
  onBehalf,
  rejected,
  facts,
  waitingFor,
  children,
  data,
}: {
  t: Translate;
  title: ReactNode;
  /** Quem faz (o papel, já traduzido). */
  by: string;
  optional?: boolean;
  /** Passo de parceiro que o pedido não tem: a Wellmix registra. */
  onBehalf?: boolean;
  /** Recusada: o motivo (ou `true` sem motivo). */
  rejected?: string | true | null;
  /** O que já se sabe para fazer a ação (datas, arquivo anterior…). */
  facts?: ReactNode;
  /** Sem `children`: de quem é a vez (o papel, já traduzido). */
  waitingFor?: string | null;
  /** O formulário da ação (só quando quem vê pode fazê-la). */
  children?: ReactNode;
  data?: DataAttrs;
}) {
  return (
    <li
      className="rounded-lg border border-zinc-200 p-3"
      data-step-action="open"
      {...data}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-zinc-900">{title}</span>
        {optional ? (
          <Badge tone="neutral">{t("stepActions.optional")}</Badge>
        ) : null}
        {rejected ? (
          <Badge tone="danger">{t("reqStatus.rejected")}</Badge>
        ) : null}
      </div>
      <p className="mt-0.5 text-xs text-zinc-500">
        {t("stepActions.by", { who: by })}
        {onBehalf ? ` · ${t("stepActions.onBehalf")}` : null}
      </p>
      {typeof rejected === "string" && rejected ? (
        <p className="mt-1 text-xs text-red-700">{rejected}</p>
      ) : null}
      {facts ? <div className="mt-1 text-xs text-zinc-600">{facts}</div> : null}
      <div className="mt-2">
        {children ?? (
          <p className="text-sm text-zinc-600" data-step-action-waiting>
            {t("stepActions.waitingFor", { who: waitingFor ?? by })}
          </p>
        )}
      </div>
    </li>
  );
}

/** A lista das ações abertas, o aviso das que vêm depois e o "Já feito". */
export function StepActions({
  t,
  open,
  later = 0,
  done,
  data,
}: {
  t: Translate;
  /** Os `StepActionBlock` das ações que já podem ser feitas. */
  open: ReactNode[];
  /** Quantas esperam uma ação anterior (não aparecem ainda). */
  later?: number;
  /** A tabela `StepDoneTable` (ou nada). */
  done?: ReactNode;
  data?: DataAttrs;
}) {
  return (
    <div className="space-y-3" data-step-actions {...data}>
      {open.length ? (
        <ul className="space-y-3">{open}</ul>
      ) : !later && !done ? (
        <p className="text-sm text-zinc-500">{t("stepActions.none")}</p>
      ) : null}
      {later ? (
        <p className="text-xs text-zinc-500" data-step-actions-later={later}>
          {t("stepActions.later", { n: String(later) })}
        </p>
      ) : null}
      {done ?? null}
    </div>
  );
}

export interface StepDoneRow {
  key: string;
  action: ReactNode;
  info: ReactNode;
  by: ReactNode;
  at: ReactNode;
  /**
   * Editar e limpar a linha (dono, 17/12/2026): os botões de quem ainda pode
   * refazer a ação; nulo quando não pode.
   */
  actions?: ReactNode;
  data?: DataAttrs;
}

/**
 * A coluna Ações fica presa à direita da tabela: com a conversa e o
 * histórico ao lado, a tabela rola e os botões continuam à vista.
 */
const PINNED_RIGHT =
  "sticky right-0 z-[1] shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)]";

/**
 * "Já feito": Ação | Informado | Quem fez | Em, uma informação por coluna, e
 * Ações (editar e limpar) quando alguma linha tem o que fazer.
 */
export function StepDoneTable({
  t,
  rows,
  title,
}: {
  t: Translate;
  rows: StepDoneRow[];
  /** Título acima da tabela (padrão: "Já feito"). */
  title?: string;
}) {
  if (!rows.length) return null;
  const withActions = rows.some((r) => !!r.actions);
  return (
    <div data-step-actions-done>
      <h3 className="mb-1 text-sm font-semibold text-zinc-700">
        {title ?? t("stepActions.done")}
      </h3>
      <Table tools={false}>
        <thead>
          <tr>
            <Th>{t("stepActions.col.action")}</Th>
            <Th>{t("stepActions.col.info")}</Th>
            <Th>{t("stepActions.col.by")}</Th>
            <Th>{t("stepActions.col.at")}</Th>
            {withActions ? (
              <Th className={cx("bg-zinc-50 text-right", PINNED_RIGHT)}>
                {t("stepActions.col.actions")}
              </Th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.key}
              className={rowClass}
              data-step-action="done"
              {...r.data}
            >
              <Td className="font-medium text-zinc-900">{r.action}</Td>
              <Td>{r.info ?? "—"}</Td>
              <Td className="whitespace-nowrap">{r.by ?? "—"}</Td>
              <Td className="whitespace-nowrap">{r.at ?? "—"}</Td>
              {withActions ? (
                <Td
                  className={cx(
                    "whitespace-nowrap bg-white text-right",
                    PINNED_RIGHT,
                  )}
                >
                  {r.actions ? (
                    <span
                      className="inline-flex items-center justify-end gap-1.5"
                      data-step-done-actions
                    >
                      {r.actions}
                    </span>
                  ) : null}
                </Td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
