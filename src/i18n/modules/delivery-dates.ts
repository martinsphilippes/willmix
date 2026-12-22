/*
 * Prazo de entrega, ETD e ETA (dono, 22/12/2026; docs/PRODUCTION.md). Mesmas
 * chaves nos três idiomas.
 */

export const pt = {
  "deliveryDates.due": "Prazo de entrega",
  "deliveryDates.settings.title": "Prazo de entrega e ETA",
  "deliveryDates.settings.deadline":
    "Prazo de entrega sem programação: Pre-order + (dias)",
  "deliveryDates.settings.margin": "Margem do ETA: ETD + trânsito + (dias)",
  "deliveryDates.settings.startSlack":
    "Início de cada entrega: folga para contrato e sinal (dias)",
  "preProduction.col.due": "Prazo de entrega",
  "preProduction.col.due.hint":
    "A data prometida: a da programação ou, sem ela, a Pre-order mais os dias das Configurações. Não muda",
  "preProduction.col.eta": "ETA",
  "preProduction.col.eta.hint":
    "Automático: até o sinal ser pago, o Prazo de entrega; depois, ETD + trânsito + margem",
} as const;

export const en: Record<keyof typeof pt, string> = {
  "deliveryDates.due": "Delivery deadline",
  "deliveryDates.settings.title": "Delivery deadline and ETA",
  "deliveryDates.settings.deadline":
    "Delivery deadline without a schedule: Pre-order + (days)",
  "deliveryDates.settings.margin": "ETA margin: ETD + transit + (days)",
  "deliveryDates.settings.startSlack":
    "Start of each delivery: slack for contract and down payment (days)",
  "preProduction.col.due": "Delivery deadline",
  "preProduction.col.due.hint":
    "The promised date: the scheduled one or, without a schedule, the Pre-order plus the days in Settings. It does not change",
  "preProduction.col.eta": "ETA",
  "preProduction.col.eta.hint":
    "Automatic: until the down payment, the delivery deadline; after it, ETD + transit + margin",
};

export const zh: Record<keyof typeof pt, string> = {
  "deliveryDates.due": "交货期限",
  "deliveryDates.settings.title": "交货期限和 ETA",
  "deliveryDates.settings.deadline": "无排程时的交货期限：Pre-order +（天）",
  "deliveryDates.settings.margin": "ETA 余量：ETD + 运输时间 +（天）",
  "deliveryDates.settings.startSlack": "每批开始：合同和定金的预留时间（天）",
  "preProduction.col.due": "交货期限",
  "preProduction.col.due.hint":
    "承诺日期：排程日期；无排程时为 Pre-order 加设置中的天数。不会变动",
  "preProduction.col.eta": "ETA",
  "preProduction.col.eta.hint":
    "自动：付定金前为交货期限；之后为 ETD + 运输时间 + 余量",
};
