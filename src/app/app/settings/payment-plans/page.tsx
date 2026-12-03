import { redirect } from "next/navigation";
import { PAYMENT_CONDITIONS_PATH } from "@/lib/nav";

/**
 * Endereço antigo das Formas de pagamento do cliente (dono, 15/11/2026).
 * Desde 03/12/2026 (docs/CUSTOMER_PAYMENT.md, seção 9) a fonte é uma só, as
 * condições de pagamento do Sankhya, em Cadastros → Condições de pagamento;
 * este endereço leva para lá (links e favoritos antigos seguem valendo).
 */
export default function PaymentPlansPage() {
  redirect(PAYMENT_CONDITIONS_PATH);
}
