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
 *
 * Valor com IPI (dono, 17/12/2026): o histórico mostra o valor do item com o
 * IPI da nota (`VALOR_IPI_ITEM_BRL`, o mesmo nome da view de compras; no
 * pedido de 10/12, R$ 143,51 + R$ 9,33 de IPI a 6,5% = R$ 152,84, R$ 0,80
 * por unidade), não só o líquido após o desconto.
 */
export const PEDCLIENTE_VIEW = "sankhya.VW_AD_PEDCLIENTE_ITEM_WELL";

export const PEDCLIENTE_ONCE = "ISNULL(ITEM_GEROU_OUTRO_PEDIDO, 'N') <> 'S'";

/** Coluna do valor do IPI do item, em R$. */
export const PEDCLIENTE_IPI = "VALOR_IPI_ITEM_BRL";

/** Valor do item com o IPI, para o SELECT (sem IPI na linha, soma zero). */
export const PEDCLIENTE_VALUE_WITH_IPI = `(VALOR_ITEM_APOS_DESCONTO_BRL + ISNULL(${PEDCLIENTE_IPI}, 0))`;

/** O que a leitura usa da view: o filtro "uma vez" e a coluna do IPI. */
export interface PedClienteColumns {
  once: boolean;
  ipi: boolean;
}

/** O filtro, quando vale (`once`), para juntar ao WHERE com AND. */
export const onceFilter = (once: boolean): string[] =>
  once ? [PEDCLIENTE_ONCE] : [];

const COLUMN: Record<keyof PedClienteColumns, string> = {
  once: "ITEM_GEROU_OUTRO_PEDIDO",
  ipi: PEDCLIENTE_IPI,
};

/** Colunas que a view respondeu não ter: as próximas leituras vão sem elas. */
const missing: PedClienteColumns = { once: false, ipi: false };

/**
 * Roda a leitura com as colunas que a view tem; se o Sankhya disser que uma
 * delas não existe, roda de novo sem ela (o histórico não para por isso) e
 * avisa no log. Outros erros seguem para quem chamou.
 */
export async function readPedCliente<T>(
  run: (columns: PedClienteColumns) => Promise<T>,
): Promise<T> {
  for (;;) {
    const columns = { once: !missing.once, ipi: !missing.ipi };
    try {
      return await run(columns);
    } catch (e) {
      if (!(e instanceof SankhyaError)) throw e;
      const absent = (
        Object.keys(COLUMN) as Array<keyof PedClienteColumns>
      ).find(
        (k) => columns[k] && new RegExp(COLUMN[k], "i").test(e.detail ?? ""),
      );
      if (!absent) throw e;
      missing[absent] = true;
      console.error(
        `[sankhya] VW_AD_PEDCLIENTE_ITEM_WELL sem ${COLUMN[absent]}; leitura sem a coluna`,
        e.detail,
      );
    }
  }
}

/** A leitura só com o filtro "uma vez" (quem não usa o IPI). */
export const countOnce = <T>(run: (once: boolean) => Promise<T>): Promise<T> =>
  readPedCliente(({ once }) => run(once));

/** Para os testes: esquece as colunas que faltaram. */
export function resetCountOnce() {
  missing.once = false;
  missing.ipi = false;
}
