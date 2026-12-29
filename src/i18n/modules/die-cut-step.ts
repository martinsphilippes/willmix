/**
 * Dicionário do módulo "die-cut-step" (pedido do dono em 10/11/2026): etapa
 * "Die Cut" do fornecedor escolhido, com os quatro itens que ele envia ou
 * valida (die-cut, foto em alta, pedido mínimo e prazo de produção). Mesmas
 * chaves em pt, en e zh.
 */
export const pt = {
  "dieCut.terms.values": "{moq} peças · {days} dias",
  "dieCut.error.die_cut_send_first":
    "Envie primeiro o arquivo do item; depois o + acrescenta outras fotos.",
  "dieCut.error.mime": "Escolha uma imagem (foto).",
  "dieCut.error.invalid_moq":
    "Pedido mínimo inválido: informe um número inteiro de peças, maior que zero.",
  "dieCut.error.invalid_lead_time":
    "Prazo inválido: informe um número inteiro de dias, de 1 a 720.",
  "dieCut.error.terms_required":
    "Preencha o pedido mínimo e o prazo de produção para confirmar.",
  "dieCut.error.photo_required": "Escolha pelo menos uma foto.",
  "dieCut.open": "Abrir a Embalagem",
  "dieCut.view": "Ver a Embalagem",
  "dieCut.orderHint":
    "Die-cut, foto em alta, pedido mínimo e prazo de produção de cada produto ficam no passo Embalagem.",
  "dieCut.orderHint.supplier":
    "A faca, a foto em alta e o prazo de cada produto também ficam no passo Embalagem.",
  "dieCut.stageHelp.supplier":
    "Envie a faca (die cut) e a foto em alta resolução de cada produto e confirme o prazo de produção em dias.",
  "dieCut.negotiated": "Negociado: {moq} peças · {days} dias.",
  "notif.dieCut.subject": "Die Cut completo: {product}",
  "notif.dieCut.changedSubject":
    "Fornecedor mudou pedido mínimo ou prazo: {product}",
  "notif.dieCut.body":
    "Pedido mínimo: {moq} peças. Prazo de produção: {days} dias.",
  "notif.dieCut.changed": "Antes: {moq} peças e {days} dias.",
};

export const en: Record<keyof typeof pt, string> = {
  "dieCut.terms.values": "{moq} pieces · {days} days",
  "dieCut.error.die_cut_send_first":
    "Send the item's file first; then + adds more photos.",
  "dieCut.error.mime": "Choose an image (photo).",
  "dieCut.error.invalid_moq":
    "Invalid minimum order: enter a whole number of pieces, above zero.",
  "dieCut.error.invalid_lead_time":
    "Invalid lead time: enter a whole number of days, from 1 to 720.",
  "dieCut.error.terms_required":
    "Fill in the minimum order and the lead time to confirm.",
  "dieCut.error.photo_required": "Choose at least one photo.",
  "dieCut.open": "Open Packaging",
  "dieCut.view": "View Packaging",
  "dieCut.orderHint":
    "Die-cut, high-resolution photo, minimum order and lead time of each product are in the Packaging step.",
  "dieCut.orderHint.supplier":
    "The die-cut, the high-resolution photo and the lead time of each product are also in the Packaging step.",
  "dieCut.stageHelp.supplier":
    "Send the die-cut and the high-resolution photo of each product and confirm the production lead time in days.",
  "dieCut.negotiated": "Negotiated: {moq} pieces · {days} days.",
  "notif.dieCut.subject": "Die Cut complete: {product}",
  "notif.dieCut.changedSubject":
    "Supplier changed minimum order or lead time: {product}",
  "notif.dieCut.body": "Minimum order: {moq} pieces. Lead time: {days} days.",
  "notif.dieCut.changed": "Before: {moq} pieces and {days} days.",
};

export const zh: Record<keyof typeof pt, string> = {
  "dieCut.terms.values": "{moq} 件 · {days} 天",
  "dieCut.error.die_cut_send_first":
    "请先上传该项的文件；之后可用 + 添加更多照片。",
  "dieCut.error.mime": "请选择图片（照片）。",
  "dieCut.error.invalid_moq": "起订量无效：请输入大于零的整数件数。",
  "dieCut.error.invalid_lead_time":
    "交期无效：请输入 1 到 720 之间的整数天数。",
  "dieCut.error.terms_required": "请填写起订量和交期后再确认。",
  "dieCut.error.photo_required": "请至少选择一张照片。",
  "dieCut.open": "打开包装",
  "dieCut.view": "查看包装",
  "dieCut.orderHint": "每个产品的刀模、高清照片、起订量和交期都在包装步骤中。",
  "dieCut.orderHint.supplier": "每个产品的刀模、高清照片和交期也在包装步骤中。",
  "dieCut.stageHelp.supplier":
    "请提交每个产品的刀模图 (die cut) 和高清照片，并确认生产交期（天）。",
  "dieCut.negotiated": "已谈定：{moq} 件 · {days} 天。",
  "notif.dieCut.subject": "刀模环节已完成：{product}",
  "notif.dieCut.changedSubject": "供应商修改了起订量或交期：{product}",
  "notif.dieCut.body": "起订量：{moq} 件。交期：{days} 天。",
  "notif.dieCut.changed": "之前：{moq} 件，{days} 天。",
};
