/**
 * Dicionário do módulo "auto-translate" (tradução automática da tela;
 * docs/TRANSLATION.md): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "autoTranslate.note": "Textos traduzidos automaticamente",
  "autoTranslate.showOriginal": "Ver original",
  "autoTranslate.showTranslation": "Ver tradução",
  "autoTranslate.settings.label": "Traduzir os textos da tela automaticamente",
  "autoTranslate.settings.hint":
    "Sim: tudo o que foi digitado no portal (produtos, observações, respostas, planilhas) aparece no idioma de quem vê, pela IA, com o original a um toque. Só com a IA ligada (modo API).",
  "autoTranslate.settings.model.label": "Modelo da tradução",
  "autoTranslate.settings.model.hint":
    "Usado na tradução da tela e das conversas. Recomendado: claude-haiku-5-5 (o mais barato que traduz bem; cerca de 1/20 do custo do Sonnet). O modelo da IA acima continua nas outras tarefas (fotos, NCM, planilhas).",
  "autoTranslate.settings.key.label": "Credencial da IA",
  "autoTranslate.settings.key.hint":
    "Opcional. Sem ela, o portal usa o AI Gateway da Vercel do próprio projeto (cobrado na conta da Vercel). Cole aqui uma chave da Anthropic (sk-ant-…) ou do AI Gateway (vck_…) para cobrar nela. Fica cifrada; ninguém vê o valor depois de salvar, só o final.",
  "autoTranslate.settings.key.placeholder": "Colar a chave para trocar",
  "autoTranslate.settings.key.saved":
    "Gravada: {provider} terminando em ••••{last4}",
  "autoTranslate.settings.key.none": "Nenhuma gravada na tela",
  "autoTranslate.settings.key.clear": "Tirar a credencial gravada",
  "autoTranslate.settings.key.provider.anthropic": "Anthropic",
  "autoTranslate.settings.key.provider.gateway": "AI Gateway",
  "autoTranslate.settings.source": "Credencial em uso",
  "autoTranslate.settings.source.env": "variável de ambiente da Vercel",
  "autoTranslate.settings.source.screen": "a gravada nesta tela",
  "autoTranslate.settings.source.vercel": "AI Gateway da Vercel (sem chave)",
  "autoTranslate.settings.translationModel": "tradução em {model}",
  "settings.error.ai_key_invalid":
    "A credencial da IA parece incompleta: cole a chave inteira, sem espaços.",
  "settings.error.ai_key_no_encryption":
    "O servidor está sem a chave de cifra (SANKHYA_ENCRYPTION_KEY ou SESSION_SECRET): a credencial não foi gravada.",
  "settings.error.ai_model_invalid":
    "Nome de modelo inválido (só letras, números, ponto, hífen e barra).",
};

export const en = {
  "autoTranslate.note": "Texts translated automatically",
  "autoTranslate.showOriginal": "Show original",
  "autoTranslate.showTranslation": "Show translation",
  "autoTranslate.settings.label": "Translate on-screen texts automatically",
  "autoTranslate.settings.hint":
    "Yes: everything typed in the portal (products, notes, answers, spreadsheets) shows in the viewer's language, by AI, with the original one tap away. Only with AI on (API mode).",
  "autoTranslate.settings.model.label": "Translation model",
  "autoTranslate.settings.model.hint":
    "Used to translate screens and conversations. Recommended: claude-haiku-5-5 (the cheapest that translates well; about 1/20 of Sonnet's cost). The AI model above stays for the other tasks (photos, NCM, spreadsheets).",
  "autoTranslate.settings.key.label": "AI credential",
  "autoTranslate.settings.key.hint":
    "Optional. Without it, the portal uses the project's own Vercel AI Gateway (billed to the Vercel account). Paste an Anthropic key (sk-ant-…) or an AI Gateway key (vck_…) here to bill it instead. It is encrypted; nobody sees the value after saving, only its ending.",
  "autoTranslate.settings.key.placeholder": "Paste the key to replace",
  "autoTranslate.settings.key.saved": "Saved: {provider} ending in ••••{last4}",
  "autoTranslate.settings.key.none": "None saved on this screen",
  "autoTranslate.settings.key.clear": "Remove the saved credential",
  "autoTranslate.settings.key.provider.anthropic": "Anthropic",
  "autoTranslate.settings.key.provider.gateway": "AI Gateway",
  "autoTranslate.settings.source": "Credential in use",
  "autoTranslate.settings.source.env": "Vercel environment variable",
  "autoTranslate.settings.source.screen": "the one saved on this screen",
  "autoTranslate.settings.source.vercel": "Vercel AI Gateway (no key)",
  "autoTranslate.settings.translationModel": "translation on {model}",
  "settings.error.ai_key_invalid":
    "The AI credential looks incomplete: paste the whole key, without spaces.",
  "settings.error.ai_key_no_encryption":
    "The server has no encryption key (SANKHYA_ENCRYPTION_KEY or SESSION_SECRET): the credential was not saved.",
  "settings.error.ai_model_invalid":
    "Invalid model name (letters, numbers, dot, hyphen and slash only).",
};

export const zh = {
  "autoTranslate.note": "文本已自动翻译",
  "autoTranslate.showOriginal": "查看原文",
  "autoTranslate.showTranslation": "查看译文",
  "autoTranslate.settings.label": "自动翻译页面文本",
  "autoTranslate.settings.hint":
    "是：门户中输入的所有内容（产品、备注、回复、表格）都会通过 AI 以查看者的语言显示，一点即可查看原文。仅在 AI 开启（API 模式）时生效。",
  "autoTranslate.settings.model.label": "翻译模型",
  "autoTranslate.settings.model.hint":
    "用于翻译页面和对话。推荐：claude-haiku-5-5（能良好翻译的最便宜模型，成本约为 Sonnet 的 1/20）。上面的 AI 模型仍用于其他任务（照片、NCM、表格）。",
  "autoTranslate.settings.key.label": "AI 凭证",
  "autoTranslate.settings.key.hint":
    "可选。没有凭证时，门户使用项目自身的 Vercel AI Gateway（费用计入 Vercel 账户）。在此粘贴 Anthropic 密钥（sk-ant-…）或 AI Gateway 密钥（vck_…）以改由其计费。凭证会被加密；保存后任何人都看不到其值，只显示结尾。",
  "autoTranslate.settings.key.placeholder": "粘贴密钥以更换",
  "autoTranslate.settings.key.saved": "已保存：{provider}，结尾 ••••{last4}",
  "autoTranslate.settings.key.none": "此页面未保存凭证",
  "autoTranslate.settings.key.clear": "删除已保存的凭证",
  "autoTranslate.settings.key.provider.anthropic": "Anthropic",
  "autoTranslate.settings.key.provider.gateway": "AI Gateway",
  "autoTranslate.settings.source": "正在使用的凭证",
  "autoTranslate.settings.source.env": "Vercel 环境变量",
  "autoTranslate.settings.source.screen": "此页面保存的凭证",
  "autoTranslate.settings.source.vercel": "Vercel AI Gateway（无需密钥）",
  "autoTranslate.settings.translationModel": "翻译使用 {model}",
  "settings.error.ai_key_invalid":
    "AI 凭证似乎不完整：请粘贴完整密钥，不要有空格。",
  "settings.error.ai_key_no_encryption":
    "服务器缺少加密密钥（SANKHYA_ENCRYPTION_KEY 或 SESSION_SECRET）：凭证未保存。",
  "settings.error.ai_model_invalid":
    "模型名称无效（只能包含字母、数字、点、连字符和斜杠）。",
};
