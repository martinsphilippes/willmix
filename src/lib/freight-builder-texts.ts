/** Textos da montagem da Solicitação de Container, já no idioma da tela. */
export interface BuilderTexts {
  [key: string]: string;
}

export const fillText = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
