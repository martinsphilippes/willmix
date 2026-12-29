import type { Translate } from "@/i18n";
import type { Completion } from "@/lib/completion";
import { formatDateTime } from "@/lib/dates";
import { dueSla } from "@/lib/due";
import { turnTone, turnWaitingKey, type TurnParty } from "@/lib/turn";
import { StatusLink } from "./status-link";
import { Badge, Td, cx, formatDate } from "./ui";

/*
 * As três colunas de toda tabela de nível 1 (dono, 24/12/2026;
 * docs/ORDER_TABLES.md, "Completude, com quem está e prazo"), iguais para a
 * Wellmix e para os parceiros: quanto das atividades da linha já foi feito,
 * com quem está a atividade pendente e o prazo (SLA) dela, com o atraso. O
 * teste `tests/unit/situation-cells-rule.test.ts` reprova a tabela sem elas.
 */

/** Completude: o percentual, a barra fina e "3 de 5 atividades" na dica. */
export function CompletionTd({
  c,
  t,
}: {
  /** Nulo quando a linha não tem atividade a contar. */
  c: Completion | null | undefined;
  t: Translate;
}) {
  return (
    <Td
      className={c?.total ? "whitespace-nowrap" : "text-right text-zinc-500"}
      data-row-completion={c?.total ? c.percent : "none"}
      data-sort={c?.total ? c.percent : undefined}
    >
      <CompletionBar
        c={c}
        hint={
          c?.total
            ? t("orderTable.completion.hint", { done: c.done, total: c.total })
            : undefined
        }
      />
    </Td>
  );
}

/** O percentual e a barra fina; sem atividade a contar, "—". */
export function CompletionBar({
  c,
  hint,
}: {
  c: Completion | null | undefined;
  hint?: string;
}) {
  if (!c?.total) return "—";
  const tone =
    c.percent >= 100
      ? "bg-emerald-500"
      : c.percent >= 50
        ? "bg-brand-500"
        : "bg-amber-500";
  return (
    <span className="flex min-w-16 flex-col gap-1" title={hint}>
      <span className="text-right text-xs font-semibold tabular-nums text-zinc-800">
        {c.percent}%
      </span>
      <span
        aria-hidden
        className="block h-1.5 w-full overflow-hidden rounded-full bg-zinc-200"
      >
        <span
          className={`block h-full rounded-full ${tone}`}
          style={{ width: `${c.percent}%` }}
        />
      </span>
    </span>
  );
}

/**
 * Com quem está: "Aguardando você" quando a vez é de quem vê, "Aguardando
 * fornecedor", "Aguardando agência"…; o selo leva ao lugar de agir.
 */
export function TurnTd({
  t,
  party,
  viewer,
  href,
  className,
}: {
  t: Translate;
  party: TurnParty | null | undefined;
  /**
   * Quem lê "Aguardando você": o parceiro e, nas Pendências, a Wellmix (o que
   * é do login). Nas outras listas a Wellmix lê "Aguardando Wellmix".
   */
  viewer?: TurnParty | null;
  href?: string | null;
  className?: string;
}) {
  return (
    <Td
      className={cx("whitespace-nowrap", className)}
      data-row-turn={party ?? "none"}
      data-row-turn-you={party && party === viewer ? "" : undefined}
    >
      <TurnBadge t={t} party={party} viewer={viewer} href={href} />
    </Td>
  );
}

export function TurnBadge({
  t,
  party,
  viewer,
  href,
}: {
  t: Translate;
  party: TurnParty | null | undefined;
  viewer?: TurnParty | null;
  href?: string | null;
}) {
  return party ? (
    <StatusLink tone={turnTone(party)} href={href}>
      {party === viewer ? t("turn.waiting.you") : t(turnWaitingKey(party))}
    </StatusLink>
  ) : (
    "—"
  );
}

/** Prazo (SLA) da atividade pendente: a data e "No prazo", "Vence hoje" ou "Atrasada 3 dias". */
export function SlaText({
  t,
  dueAt,
  now,
  exact,
}: {
  t: Translate;
  dueAt: string | null | undefined;
  now?: Date;
  /** Prazo em horas: mostra a hora e atrasa na hora em que vence. */
  exact?: boolean;
}) {
  const sla = dueSla(dueAt, now, exact);
  if (sla.state === "none")
    return <span className="text-zinc-500">{t("orderTable.sla.none")}</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="tabular-nums">
        {exact
          ? formatDateTime(dueAt, t.locale, { year: false })
          : formatDate(dueAt, t)}
      </span>
      <Badge
        tone={
          sla.state === "late"
            ? "danger"
            : sla.state === "today"
              ? "warning"
              : "success"
        }
      >
        {sla.state === "late"
          ? sla.days > 1
            ? t("orderTable.sla.late", { n: sla.days })
            : t(
                sla.days
                  ? "orderTable.sla.lateOne"
                  : "orderTable.sla.lateToday",
              )
          : t(`orderTable.sla.${sla.state}`)}
      </Badge>
    </span>
  );
}

export function SlaTd({
  t,
  dueAt,
  pending = true,
  now,
  exact,
  className,
}: {
  t: Translate;
  dueAt: string | null | undefined;
  /** Sem atividade pendente, a linha não tem prazo a mostrar ("—"). */
  pending?: boolean;
  now?: Date;
  exact?: boolean;
  className?: string;
}) {
  const show = pending || !!dueAt;
  return (
    <Td
      className={cx("whitespace-nowrap", className)}
      data-row-sla={show ? dueSla(dueAt, now, exact).state : "done"}
      data-sort={dueAt ?? ""}
    >
      {show ? <SlaText t={t} dueAt={dueAt} now={now} exact={exact} /> : "—"}
    </Td>
  );
}
