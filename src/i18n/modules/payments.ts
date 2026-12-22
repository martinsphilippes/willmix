/**
 * Dicionário do módulo "payments" (sinal por Pix copia e cola, QR Code e
 * comprovante do cliente): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "currency.name.BRL": "Real (BRL)",
  "currency.name.CNY": "Yuan (CNY)",
  "currency.name.RMB": "Yuan (RMB)",
  "currency.name.USD": "Dólar (USD)",
  "currency.name.EUR": "Euro (EUR)",
  "payments.error.proof_required": "Escolha o arquivo do comprovante.",
  "payments.error.invalid_status":
    "Esta solicitação não está mais aguardando o sinal.",
  "payments.error.forbidden":
    "Só o cliente da solicitação envia o comprovante.",
  "payments.error.not_found": "Solicitação não encontrada.",
  "payments.error.mime": "Formato não aceito. Envie uma foto ou um PDF.",
  "payments.error.too_large": "Arquivo grande demais (máximo 30 MB).",
  "settings.error.pix_key_invalid":
    "Chave Pix inválida. Use CPF ou CNPJ válidos, e-mail, celular com +55 ou chave aleatória.",
  "settings.error.pix_incomplete":
    "Para ligar o Pix, preencha também o nome e a cidade do recebedor.",
  "settings.error.pix_too_long": "Recebedor até 25 caracteres e cidade até 15.",
};

export const en: Record<keyof typeof pt, string> = {
  "currency.name.BRL": "Real (BRL)",
  "currency.name.CNY": "Yuan (CNY)",
  "currency.name.RMB": "Yuan (RMB)",
  "currency.name.USD": "Dollar (USD)",
  "currency.name.EUR": "Euro (EUR)",
  "payments.error.proof_required": "Choose the receipt file.",
  "payments.error.invalid_status":
    "This request is no longer waiting for the down payment.",
  "payments.error.forbidden": "Only the request's customer sends the receipt.",
  "payments.error.not_found": "Request not found.",
  "payments.error.mime": "Format not accepted. Send a photo or a PDF.",
  "payments.error.too_large": "File too large (30 MB max).",
  "settings.error.pix_key_invalid":
    "Invalid Pix key. Use a valid CPF or CNPJ, e-mail, mobile with +55 or random key.",
  "settings.error.pix_incomplete":
    "To turn Pix on, also fill in the payee name and city.",
  "settings.error.pix_too_long": "Payee up to 25 characters and city up to 15.",
};

export const zh: Record<keyof typeof pt, string> = {
  "currency.name.BRL": "雷亚尔 (BRL)",
  "currency.name.CNY": "人民币 (CNY)",
  "currency.name.RMB": "人民币 (RMB)",
  "currency.name.USD": "美元 (USD)",
  "currency.name.EUR": "欧元 (EUR)",
  "payments.error.proof_required": "请选择凭证文件。",
  "payments.error.invalid_status": "该申请已不在等待定金状态。",
  "payments.error.forbidden": "只有该申请的客户可以上传凭证。",
  "payments.error.not_found": "未找到申请。",
  "payments.error.mime": "格式不支持。请上传照片或 PDF。",
  "payments.error.too_large": "文件过大（最大 30 MB）。",
  "settings.error.pix_key_invalid":
    "Pix 密钥无效。请使用有效的 CPF 或 CNPJ、电子邮件、带 +55 的手机号或随机密钥。",
  "settings.error.pix_incomplete": "启用 Pix 还需填写收款人名称和城市。",
  "settings.error.pix_too_long": "收款人最多 25 个字符，城市最多 15 个字符。",
};
