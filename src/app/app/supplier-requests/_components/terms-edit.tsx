import { inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { editRequestTermsAction } from "@/app/app/actions/supplier-requests";

/*
 * "Mudar preço" no item da Consulta (dono, 08/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Mudar programação e preço na Consulta"): o
 * quadro recolhido abaixo do resumo do item, só para a Wellmix com "Ver preço
 * de compra", até o produto entrar no pedido. Só o preço (na unidade da
 * cotação: peça ou embalagem): a programação de cada cor vem da Seleção e
 * muda lá ("Rever a escolha"). Com a resposta do fornecedor já dada, o aviso
 * diz que o item volta para ele responder.
 */
export interface TermsEditLabels {
  title: string;
  hint: string;
  again: string;
  price: string;
  priceHint: string;
  save: string;
  saving: string;
}

export function RequestTermsEdit({
  id,
  price,
  currency,
  answered,
  labels,
}: {
  id: string;
  price: number | null;
  currency: string | null;
  /** O fornecedor já respondeu (ou foi aprovado): volta para ele. */
  answered: boolean;
  labels: TermsEditLabels;
}) {
  return (
    <details
      className="mt-3 rounded-lg border border-zinc-200 bg-white"
      data-request-terms-edit
    >
      <summary className="cursor-pointer select-none px-3 py-2 text-sm font-semibold text-brand-800">
        {labels.title}
      </summary>
      <form action={editRequestTermsAction} className="space-y-3 px-3 pb-3">
        <input type="hidden" name="id" value={id} />
        <p className="text-xs text-zinc-600">{labels.hint}</p>
        {answered ? (
          <p
            className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900"
            data-request-terms-again
          >
            {labels.again}
          </p>
        ) : null}
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs font-medium text-zinc-700">
            {labels.price}
            {currency ? ` (${currency})` : ""}
            <input
              name="price"
              type="text"
              inputMode="decimal"
              required
              defaultValue={
                price === null ? "" : String(price).replace(".", ",")
              }
              title={labels.priceHint}
              className={`${inputClass} mt-1 w-32 text-right tabular-nums`}
              data-request-terms-price
            />
          </label>
          <SubmitButton pendingText={labels.saving} data-request-terms-save>
            {labels.save}
          </SubmitButton>
        </div>
      </form>
    </details>
  );
}
