import { inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { editRequestVariantAction } from "@/app/app/actions/supplier-requests";

/*
 * "Mudar variação e arte" no item da Consulta (dono, 10/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Variação, cancelados e containers na
 * Consulta"): a variação pode mudar no mesmo diálogo (a fábrica não consegue
 * a cor, a Wellmix troca para ver se a nova é possível), sem cancelar o item.
 * Só a Wellmix que decide a cotação, até o pedido. Com a resposta já dada, o
 * item volta para o fornecedor responder.
 */
export interface VariantEditLabels {
  title: string;
  hint: string;
  again: string;
  variation: string;
  art: string;
  artCurrent: string;
  removeArt: string;
  save: string;
  saving: string;
}

export function RequestVariantEdit({
  id,
  variation,
  artId,
  answered,
  labels,
}: {
  id: string;
  variation: string | null;
  artId: string | null;
  answered: boolean;
  labels: VariantEditLabels;
}) {
  return (
    <details
      className="mt-3 rounded-lg border border-zinc-200 bg-white"
      data-request-variant-edit
    >
      <summary className="cursor-pointer select-none px-3 py-2 text-sm font-semibold text-brand-800">
        {labels.title}
      </summary>
      <form action={editRequestVariantAction} className="space-y-3 px-3 pb-3">
        <input type="hidden" name="id" value={id} />
        <p className="text-xs text-zinc-600">{labels.hint}</p>
        {answered ? (
          <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
            {labels.again}
          </p>
        ) : null}
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs font-medium text-zinc-700">
            {labels.variation}
            <input
              name="variation"
              type="text"
              maxLength={60}
              defaultValue={variation ?? ""}
              className={`${inputClass} mt-1 w-56`}
              data-request-variant-text
            />
          </label>
          <label className="block text-xs font-medium text-zinc-700">
            {labels.art}
            <input
              name="art"
              type="file"
              accept="image/*"
              className="mt-1 block text-xs"
              data-request-variant-art
            />
          </label>
          {artId ? (
            <span className="flex items-center gap-2 text-xs text-zinc-600">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/files/${artId}?thumb=1`}
                alt={labels.artCurrent}
                className="h-10 w-10 rounded-md object-cover ring-1 ring-zinc-200"
              />
              <label className="flex items-center gap-1">
                <input type="checkbox" name="removeArt" value="1" />
                {labels.removeArt}
              </label>
            </span>
          ) : null}
          <SubmitButton pendingText={labels.saving} data-request-variant-save>
            {labels.save}
          </SubmitButton>
        </div>
      </form>
    </details>
  );
}
