import "server-only";

import { runJobSteps, type JobStep } from "@/lib/job-steps";

/*
 * O job diário de cobrança (`/api/jobs/reminders`, cron das 11:00 UTC): os
 * lembretes de prazo e mais de uma dúzia de tarefas em fila. Cada passo roda
 * isolado (`runJobSteps`): o que falha volta no JSON, em `failed`, e os
 * outros rodam.
 */
export const REMINDER_JOB_STEPS: readonly JobStep[] = [
  // Tarefas de arte e certificado dos pedidos de compra com o papel de quem
  // as recebe.
  {
    name: "laneRoles",
    run: async () =>
      (await import("./purchase-order")).normalizeLaneRoles(undefined, {
        force: true,
      }),
  },
  // Lembretes de prazo dos pedidos: um aviso por pessoa (reminders.ts).
  {
    name: "reminders",
    run: async () => (await import("./reminders")).runReminders(),
  },
  // Resumo diário das parcelas a fornecedores vencidas ou vencendo.
  {
    name: "payablesDue",
    run: async () => (await import("./supplier-terms")).notifyPayablesDue(),
  },
  // Fornecedor que ainda não confirmou o recebimento de pagamento feito.
  {
    name: "toConfirm",
    run: async () =>
      (await import("./supplier-terms")).notifySuppliersToConfirm(),
  },
  // Cadastros e itens de pedido pendentes vão para o Sankhya (fase 3).
  {
    name: "sankhya",
    run: async () =>
      (await import("@/lib/integrations/sankhya-sync")).runSankhyaSync(null),
  },
  // Pedidos incluídos pelo portal no Sankhya que ficaram sem o track lido
  // (docs/INQUIRY_ORDER.md, seção 13): lê de novo.
  {
    name: "portalTracks",
    run: async () => (await import("./inquiry-order")).refreshPortalTracks(),
  },
  // Pre-orders 1100 redirecionadas para um pedido do portal que ainda não
  // foram canceladas no Sankhya (docs/INQUIRY_ORDER.md, seção 19).
  {
    name: "preOrderRedirects",
    run: async () =>
      (await import("./pre-order-redirect")).cancelRedirectedPreOrders(),
  },
  // Fotos do Sankhya: recomeça a passada (só baixa o NUVERSAOIMG que mudou).
  {
    name: "sankhyaImages",
    run: async () =>
      (
        await import("@/lib/integrations/sankhya-images")
      ).scheduleImageRefresh(),
  },
  // Materiais = Composição do Sankhya (dono, 03/12/2026): copia a lista de
  // composições (AD_COMPOSICOES) para o catálogo. Sem credencial, não muda nada.
  {
    name: "materials",
    run: async () =>
      (await import("./materials")).syncMaterialsFromSankhya(null, {
        refresh: true,
      }),
  },
  // Solicitações ao fornecedor que passaram do SLA da negociação.
  {
    name: "supplierRequestsLate",
    run: async () =>
      (
        await import("./supplier-request-negotiation")
      ).notifyLateSupplierRequests(),
  },
  // Amostragem que passou do prazo sem as fotos e vídeos (docs/SUPPLIER_SAMPLING.md).
  {
    name: "samplingLate",
    run: async () =>
      (await import("./supplier-request-sampling")).notifyLateSampling(),
  },
  // Programação de compra: rodadas que chegaram ao dia viram pedidos filhos.
  {
    name: "purchaseRounds",
    run: async () =>
      (await (await import("./purchase-rounds")).spawnDueRounds(null)).length,
  },
  // Pedido de compra: o que o sistema confere sozinho (NCM validado, ficha
  // completa, certificação válida, sinal pago ou conta corrente).
  {
    name: "purchaseGates",
    run: async () =>
      (await import("./purchase-gates")).refreshAllPurchaseGates(),
  },
  // Boletos do Sankhya: busca diária dos títulos a receber dos pedidos com
  // forma de pagamento (o boleto pago destrava o pedido; docs/CUSTOMER_PAYMENT.md).
  {
    name: "chargesSynced",
    run: async () =>
      (await import("./customer-payment")).syncAllSankhyaCharges(),
  },
  // Forma de pagamento do cliente: parcela que chegou ao momento sem boleto
  // avisa o financeiro (gerar no Sankhya) e o vendedor (docs/CUSTOMER_PAYMENT.md).
  {
    name: "chargesToIssue",
    run: async () =>
      (await import("./customer-payment")).notifyChargesToIssue(),
  },
  // Confirmação do cliente (dono, 22/11/2026; docs/ORDER_TERMS.md): um
  // lembrete por dia, até o limite das Configurações; com o último, o vendedor.
  {
    name: "confirmReminders",
    run: async () =>
      (await import("./confirm-reminders")).remindCustomerConfirmations(),
  },
  // Cotação de compra (docs/PURCHASE_DEMAND.md): lembrete antes de vencer e
  // o aviso de "sem resposta" (também correm a cada abertura das telas).
  // Arte por produto em todo pedido (dono, 05/12/2026; docs/ARTWORK.md,
  // "Um processo só"): converte os que ainda têm a arte do pedido inteiro.
  {
    name: "artLanes",
    run: async () => (await import("./art-lanes")).adoptAllArtLanes(),
  },
  // Os itens por produto dos pedidos de amostras de antes (docs/SAMPLE_FLOW.md).
  {
    name: "sampleLanes",
    run: async () =>
      (await import("./sample-pickup")).adoptAllSamplePickupLanes(),
  },
  {
    name: "purchaseQuotes",
    run: async () => (await import("./purchase-quote")).sweepQuotes(),
  },
];

/**
 * Roda o job e monta a resposta: os números dos lembretes no alto (como
 * sempre), o resultado de cada passo pelo nome (nulo no que falhou), `ok`,
 * `failed` (passo e erro) e `ms` (quanto cada um levou).
 */
export async function runRemindersJob(
  steps: readonly JobStep[] = REMINDER_JOB_STEPS,
) {
  const { results, failed, ms } = await runJobSteps("reminders", steps);
  const { reminders, ...rest } = results;
  return {
    ...(reminders && typeof reminders === "object" ? reminders : {}),
    ...rest,
    ok: failed.length === 0,
    failed,
    ms,
  };
}
