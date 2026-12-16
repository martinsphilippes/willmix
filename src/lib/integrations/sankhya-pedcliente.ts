import { SankhyaError } from "./sankhya-client";

/*
 * Pedidos do cliente no Sankhya (`sankhya.VW_AD_PEDCLIENTE_ITEM_WELL`):
 * histórico da Nova solicitação, aba Análise e base de vendas do Painel
 * comercial (docs/PURCHASE_HISTORY.md seção 9).
 *
 * Contar uma vez (técnico do Sankhya, 14/12/2026): a view traz o pedido de
 * reserva e o pedido gerado dele, e a quantidade aparecia em dobro (CJ 5
 * cortadores, 14406, Hiper Diferente, pedido de 10/12: 192 peças). O item
 * que gerou outro pedido fica de fora (`ITEM_GEROU_OUTRO_PEDIDO = 'S'`);
 * sem valor na coluna, o item conta.
 */
export const PEDCLIENTE_VIEW = "sankhya.VW_AD_PEDCLIENTE_ITEM_WELL";

export const PEDCLIENTE_ONCE = "ISNULL(ITEM_GEROU_OUTRO_PEDIDO, 'N') <> 'S'";

/** O filtro, quando vale (`once`), para juntar ao WHERE com AND. */
export const onceFilter = (once: boolean): string[] =>
  once ? [PEDCLIENTE_ONCE] : [];

/** A view respondeu que não tem a coluna: as próximas leituras vão sem ela. */
let onceMissing = false;

/**
 * Roda a leitura com o filtro; se o Sankhya disser que a coluna não existe
 * na view, roda de novo sem ele (o histórico não para por isso) e avisa no
 * log. Outros erros seguem para quem chamou.
 */
export async function countOnce<T>(
  run: (once: boolean) => Promise<T>,
): Promise<T> {
  if (onceMissing) return run(false);
  try {
    return await run(true);
  } catch (e) {
    if (
      e instanceof SankhyaError &&
      /ITEM_GEROU_OUTRO_PEDIDO/i.test(e.detail ?? "")
    ) {
      onceMissing = true;
      console.error(
        "[sankhya] VW_AD_PEDCLIENTE_ITEM_WELL sem ITEM_GEROU_OUTRO_PEDIDO; leitura sem o filtro",
        e.detail,
      );
      return run(false);
    }
    throw e;
  }
}

/** Para os testes: esquece que a coluna faltou. */
export function resetCountOnce() {
  onceMissing = false;
}
