import { Table, Td, Th } from "@/components/ui";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { MemoryLine, ReplacedRule } from "@/lib/commission";

/*
 * Memória de cálculo de uma comissão (docs/COMMISSIONS.md): cada linha com o
 * item, a regra, a base, a taxa e o valor; o que foi substituído e por quê;
 * e o que ficou pendente. Usada nos lançamentos e no simulador.
 */

export const fmtMoney = (t: Translate, n: number, currency: string) =>
  `${currency} ${n.toLocaleString(t.intl, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function pendingText(t: Translate, code: string) {
  const [kind, what] = code.split(":");
  if (kind === "base")
    return t("commission.pending.base", {
      what: t(`commission.rule.base.${what}` as DictionaryKey),
    });
  if (kind === "currency") return t("commission.pending.currency", { what });
  return t("commission.pending.item_price");
}

export function CommissionMemory({
  lines,
  replaced,
  pending,
  currency,
  t,
}: {
  lines: MemoryLine[];
  replaced: ReplacedRule[];
  pending: string[];
  currency: string;
  t: Translate;
}) {
  return (
    <div className="space-y-2 text-sm" data-commission-memory>
      {lines.length ? (
        <Table dense>
          <thead>
            <tr>
              <Th>{t("commission.memory.item")}</Th>
              <Th>{t("commission.memory.rule")}</Th>
              <Th className="text-right">{t("commission.memory.base")}</Th>
              <Th className="text-right">{t("commission.memory.rate")}</Th>
              <Th className="text-right">{t("commission.memory.value")}</Th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {lines.map((l, i) => (
              <tr key={i}>
                <Td>{l.itemName ?? t("commission.memory.order")}</Td>
                <Td>
                  {l.componentName}
                  {l.note === "floor" || l.note === "cap"
                    ? ` · ${t(`commission.memory.note.${l.note}`)}`
                    : ""}
                  <span className="block text-xs text-zinc-500">
                    {l.agreementName} · v{l.version}
                  </span>
                </Td>
                <Td className="text-right">
                  {l.base === null
                    ? "—"
                    : l.kind === "per_unit"
                      ? l.base.toLocaleString(t.intl)
                      : fmtMoney(t, l.base, currency)}
                </Td>
                <Td className="text-right">
                  {l.rate === null ? "—" : `${l.rate.toLocaleString(t.intl)}%`}
                </Td>
                <Td className="text-right font-medium">
                  {fmtMoney(t, l.value, currency)}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : null}
      {replaced.length ? (
        <div>
          <p className="text-xs font-medium text-zinc-600">
            {t("commission.memory.replaced")}
          </p>
          <ul className="text-xs text-zinc-600">
            {replaced.map((r, i) => (
              <li key={i}>
                {r.itemName ? `${r.itemName}: ` : ""}
                {t("commission.memory.replacedLine", {
                  rule: r.componentName,
                  agreement: r.agreementName,
                  by: r.byAgreementName,
                  reason: t(`commission.memory.reason.${r.reason}`),
                })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {pending.length ? (
        <div>
          <p className="text-xs font-medium text-amber-800">
            {t("commission.memory.pending")}
          </p>
          <ul className="text-xs text-amber-800">
            {pending.map((p) => (
              <li key={p}>{pendingText(t, p)}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
