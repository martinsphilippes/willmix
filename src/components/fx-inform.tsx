import type { Translate } from "@/i18n";
import type { PaymentWithoutFx } from "@/lib/services/finance";
import { setSupplierPaymentFxAction } from "@/app/app/actions/supplier-terms";
import { missingPaymentText } from "./finance-fx-text";
import { QuickDialog } from "./quick-dialog";
import { SubmitButton } from "./submit-button";
import { Input } from "./ui";

/*
 * "Informar câmbio" na coluna Ações da linha do pedido (tela Financeiro): o
 * botão abre uma caixa (QuickDialog) com um campo por pagamento sem câmbio.
 * O aviso "Falta o câmbio do banco…" fica na coluna "Câmbio pendente"
 * (padrão das tabelas, dono, 05/12/2026: uma informação por coluna, formulário
 * em caixa). Salvar volta para a mesma linha, com custo e margem já
 * recalculados. Só a tela Financeiro (administrador) mostra; a ação confere o
 * papel de novo.
 */
export function FxInform({
  t,
  orderId,
  payments,
  open,
}: {
  t: Translate;
  orderId: string;
  payments: PaymentWithoutFx[];
  /** Já aberto (voltou com erro nesta linha). */
  open: boolean;
}) {
  return (
    <QuickDialog
      label={t("finance.fx.setTitle")}
      title={t("finance.fx.setTitle")}
      closeLabel={t("finance.fx.close")}
      openOnHash={open ? `fx-${orderId}` : undefined}
      data-fx-inform=""
    >
      <div className="space-y-3">
        {payments.map((p) => (
          <form
            key={p.id}
            action={setSupplierPaymentFxAction}
            className="space-y-1"
            data-fx-inform-form={p.id}
          >
            <input type="hidden" name="orderId" value={orderId} />
            <input type="hidden" name="paymentId" value={p.id} />
            <input type="hidden" name="back" value="finance" />
            <label
              htmlFor={`fx-rate-${p.id}`}
              className="block text-xs leading-snug text-zinc-600"
            >
              {missingPaymentText(t, p)}
            </label>
            <div className="flex items-center gap-1.5">
              <Input
                id={`fx-rate-${p.id}`}
                name="fxRate"
                type="number"
                step="any"
                min="0"
                required
                dense
                className="w-32"
                placeholder={t("finance.fx.unitHint", {
                  currency: p.currency,
                })}
                title={t("finance.fx.bankLabel", { currency: p.currency })}
              />
              <SubmitButton
                variant="secondary"
                className="shrink-0 px-2.5 py-1 text-xs"
              >
                {t("finance.fx.setSave")}
              </SubmitButton>
            </div>
          </form>
        ))}
      </div>
    </QuickDialog>
  );
}
