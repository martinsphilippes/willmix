/**
 * Dicionário do módulo "requirement-files" (fotos e arquivos do checklist do
 * pedido): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "requirement.photo.add": "Tirar ou escolher foto",
  "requirement.file.add": "Escolher arquivo",
  "requirement.video.add": "Escolher vídeo",
  "orders.error.video_only":
    "Aqui só entra vídeo (MP4, MOV ou WebM). Escolha um vídeo.",
  "requirement.sending": "Enviando…",
  "requirement.file.tooBig":
    "Arquivo grande demais (máx. 50 MB). Reduza ou envie em PDF compactado.",
  "requirement.file.uploading": "Enviando… {percent}%",
  "requirement.file.serverOnly":
    "Neste ambiente o envio é limitado a 4 MB. Reduza ou envie em PDF compactado.",
  "requirement.file.failed":
    "O envio falhou. Verifique a conexão e tente de novo.",
  "orders.error.upload_missing":
    "O arquivo enviado não foi encontrado no armazenamento. Envie de novo.",
  "orders.error.too_large": "Arquivo grande demais (máx. 50 MB).",
  "orders.error.money_required": "Informe o valor (ex.: 1.234,56).",
  "orders.error.date_invalid": "Informe uma data válida.",
  "orders.error.eta_before_ship_date":
    "A previsão de chegada não pode ser antes da data de embarque.",
  "orders.error.ship_date_after_eta":
    "A data de embarque não pode ser depois da previsão de chegada já informada.",
  "orders.error.delivery_before_eta":
    "A previsão de entrega não pode ser antes da previsão de chegada do navio.",
  "orders.error.eta_after_delivery":
    "A previsão de chegada não pode ser depois da previsão de entrega já informada.",
  "orders.error.mime":
    "Formato de arquivo não aceito: envie PDF, imagem, planilha, ZIP ou arte (AI, PSD, EPS, CDR, TIFF).",
  "requirement.remove": "Excluir",
  "requirement.removeConfirm":
    "Excluir este arquivo? O item volta a pendente e você pode enviar outro.",
  "requirement.reject.label": "Motivo da reprovação",
  "requirement.reject.placeholder":
    "O que está errado e o que precisa mudar (vai para quem enviou).",
  "requirement.reject.hint":
    "Obrigatório, com pelo menos {n} caracteres. Quem enviou recebe o motivo e precisa enviar de novo.",
  "requirement.reject.confirm": "Confirmar a reprovação",
  "requirement.decided.approved": "Aprovado. O item foi concluído.",
  "requirement.decided.rejected":
    "Reprovado. O motivo foi enviado a quem fez o envio, que precisa enviar de novo; o item voltou para ele.",
  "orders.error.reject_note_short":
    "Para reprovar, escreva o motivo com pelo menos 10 caracteres.",
};

export const en: Record<keyof typeof pt, string> = {
  "requirement.photo.add": "Take or choose photo",
  "requirement.file.add": "Choose file",
  "requirement.video.add": "Choose video",
  "orders.error.video_only":
    "Only a video goes here (MP4, MOV or WebM). Choose a video.",
  "requirement.sending": "Sending…",
  "requirement.file.tooBig":
    "File too large (max. 50 MB). Reduce it or send a compressed PDF.",
  "requirement.file.uploading": "Uploading… {percent}%",
  "requirement.file.serverOnly":
    "Uploads in this environment are limited to 4 MB. Reduce the file or send a compressed PDF.",
  "requirement.file.failed":
    "The upload failed. Check your connection and try again.",
  "orders.error.upload_missing":
    "The uploaded file was not found in storage. Please upload it again.",
  "orders.error.too_large": "File too large (max. 50 MB).",
  "orders.error.money_required": "Enter the amount (e.g. 1,234.56).",
  "orders.error.date_invalid": "Enter a valid date.",
  "orders.error.eta_before_ship_date":
    "The arrival estimate cannot be earlier than the shipment date.",
  "orders.error.ship_date_after_eta":
    "The shipment date cannot be later than the arrival estimate already entered.",
  "orders.error.delivery_before_eta":
    "The delivery estimate cannot be earlier than the vessel's arrival estimate.",
  "orders.error.eta_after_delivery":
    "The arrival estimate cannot be later than the delivery estimate already entered.",
  "orders.error.mime":
    "File format not accepted: send a PDF, image, spreadsheet, ZIP or artwork (AI, PSD, EPS, CDR, TIFF).",
  "requirement.remove": "Delete",
  "requirement.removeConfirm":
    "Delete this file? The item goes back to pending and you can send another.",
  "requirement.reject.label": "Reason for rejection",
  "requirement.reject.placeholder":
    "What is wrong and what must change (sent to whoever submitted it).",
  "requirement.reject.hint":
    "Required, at least {n} characters. The submitter gets the reason and must send it again.",
  "requirement.reject.confirm": "Confirm rejection",
  "requirement.decided.approved": "Approved. The item is done.",
  "requirement.decided.rejected":
    "Rejected. The reason was sent to the submitter, who must send it again; the item went back to them.",
  "orders.error.reject_note_short":
    "To reject, write the reason with at least 10 characters.",
};

export const zh: Record<keyof typeof pt, string> = {
  "requirement.photo.add": "拍照或选择照片",
  "requirement.file.add": "选择文件",
  "requirement.video.add": "选择视频",
  "orders.error.video_only":
    "此处只能上传视频（MP4、MOV 或 WebM）。请选择视频。",
  "requirement.sending": "正在发送…",
  "requirement.file.tooBig":
    "文件过大（最大 50 MB）。请压缩或发送压缩后的 PDF。",
  "requirement.file.uploading": "上传中… {percent}%",
  "requirement.file.serverOnly":
    "当前环境上传限制为 4 MB。请压缩文件或发送压缩后的 PDF。",
  "requirement.file.failed": "上传失败。请检查网络后重试。",
  "orders.error.upload_missing": "未在存储中找到已上传的文件，请重新上传。",
  "orders.error.too_large": "文件过大（最大 50 MB）。",
  "orders.error.money_required": "请输入金额（例如 1,234.56）。",
  "orders.error.date_invalid": "请输入有效日期。",
  "orders.error.eta_before_ship_date": "预计到港日期不能早于装船日期。",
  "orders.error.ship_date_after_eta": "装船日期不能晚于已填写的预计到港日期。",
  "orders.error.delivery_before_eta": "预计送达日期不能早于船舶预计到港日期。",
  "orders.error.eta_after_delivery":
    "预计到港日期不能晚于已填写的预计送达日期。",
  "orders.error.mime":
    "不支持的文件格式：请发送 PDF、图片、表格、ZIP 或设计稿（AI、PSD、EPS、CDR、TIFF）。",
  "requirement.remove": "删除",
  "requirement.removeConfirm":
    "删除此文件？该项将恢复为待处理，您可以重新上传。",
  "requirement.reject.label": "驳回原因",
  "requirement.reject.placeholder": "哪里有问题、需要修改什么(会发给提交人)。",
  "requirement.reject.hint":
    "必填,至少 {n} 个字符。提交人会收到原因并需要重新提交。",
  "requirement.reject.confirm": "确认驳回",
  "requirement.decided.approved": "已批准。该事项已完成。",
  "requirement.decided.rejected":
    "已驳回。原因已发给提交人,需要重新提交;该事项已退回给他。",
  "orders.error.reject_note_short": "驳回时请填写至少 10 个字符的原因。",
};
