"use client";

import { useState } from "react";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { ItemCode } from "@/components/table-parts";
import { Button, Table, Td, Th, rowClass } from "@/components/ui";

/*
 * A contraproposta da Wellmix para o fornecedor (dono, 23/12/2026;
 * docs/PURCHASE_DEMAND.md, "Preço campeão e contraproposta automática"):
 * produto a produto, ele aceita, põe um novo preço ou recusa. Os preços já
 * vêm na moeda e no Incoterm da resposta dele. Nada diz de onde o preço veio
 * nem que há outros fornecedores.
 */
export interface ProposalLine {
  productId: string;
  name: string;
  /** O código do produto, em cinza embaixo do nome. */
  code: string | null;
  quantityText: string;
  /** "FOB USD 1,25": o que ele tinha oferecido. */
  offeredText: string;
  /** O proposto; nulo quando não há proposta neste produto. */
  proposedText: string | null;
  /** O preço dele foi mantido: nada a responder. */
  own: boolean;
  decision: "accept" | "reject" | "counter" | null;
  counterPrice: number | null;
}

export interface ProposalLabels {
  product: string;
  quantity: string;
  offered: string;
  proposed: string;
  answer: string;
  accept: string;
  counter: string;
  reject: string;
  kept: string;
  noPrice: string;
  acceptAll: string;
  newPrice: string;
  rejectHint: string;
  submit: string;
  note: string;
}

export function QuoteProposalForm({
  quoteId,
  currency,
  lines,
  labels,
  intl,
  action,
}: {
  quoteId: string;
  currency: string;
  lines: ProposalLine[];
  labels: ProposalLabels;
  intl: string;
  action: (form: FormData) => Promise<void>;
}) {
  const [choice, setChoice] = useState<Record<string, string>>(() =>
    Object.fromEntries(lines.map((l) => [l.productId, l.decision ?? ""])),
  );
  const open = lines.filter((l) => !l.own);
  const pick = (productId: string, value: string) =>
    setChoice((c) => ({ ...c, [productId]: value }));
  return (
    <form action={action} className="space-y-3" data-quote-proposal-form>
      <input type="hidden" name="quoteId" value={quoteId} />
      {open.length > 1 && open.every((l) => l.proposedText) ? (
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            setChoice((c) => ({
              ...c,
              ...Object.fromEntries(open.map((l) => [l.productId, "accept"])),
            }))
          }
          data-quote-proposal-accept-all
        >
          {labels.acceptAll}
        </Button>
      ) : null}
      <Table tools={false}>
        <thead>
          <tr>
            <Th>{labels.product}</Th>
            <Th>{labels.quantity}</Th>
            <Th>{labels.offered}</Th>
            <Th>{labels.proposed}</Th>
            <Th>{labels.answer}</Th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => {
            const key = `decision.${l.productId}`;
            const chosen = choice[l.productId];
            const option = (value: "accept" | "counter" | "reject") => (
              <label className="flex items-center gap-1.5 text-sm">
                <input
                  type="radio"
                  name={key}
                  value={value}
                  required
                  checked={chosen === value}
                  onChange={() => pick(l.productId, value)}
                  data-quote-proposal-option={`${l.productId}:${value}`}
                />
                {labels[value]}
              </label>
            );
            return (
              <tr
                key={l.productId}
                className={rowClass}
                data-quote-proposal-line={l.productId}
              >
                <Td className="font-medium">
                  {l.name}
                  <ItemCode code={l.code} />
                </Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {l.quantityText}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {l.offeredText}
                </Td>
                <Td
                  className="whitespace-nowrap font-semibold tabular-nums"
                  data-quote-proposal-price
                >
                  {l.own ? "—" : (l.proposedText ?? labels.noPrice)}
                </Td>
                <Td>
                  {l.own ? (
                    <span className="text-sm text-zinc-600">{labels.kept}</span>
                  ) : (
                    <div className="space-y-2">
                      <input
                        type="hidden"
                        name="productIds"
                        value={l.productId}
                      />
                      <div className="flex flex-wrap gap-3">
                        {l.proposedText ? option("accept") : null}
                        {option("counter")}
                        {option("reject")}
                      </div>
                      {chosen === "counter" ? (
                        <MoneyInput
                          name={`price.${l.productId}`}
                          currency={currency}
                          autoDecimal
                          required
                          locale={intl}
                          defaultAmount={l.counterPrice}
                          ariaLabel={`${labels.newPrice}: ${l.name}`}
                          inputData={{ "data-quote-proposal-new": l.productId }}
                          className="max-w-40"
                        />
                      ) : null}
                      {chosen === "reject" ? (
                        <p className="text-xs text-zinc-500">
                          {labels.rejectHint}
                        </p>
                      ) : null}
                    </div>
                  )}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      <p className="text-xs text-zinc-500">{labels.note}</p>
      <SubmitButton data-quote-proposal-submit>{labels.submit}</SubmitButton>
    </form>
  );
}
