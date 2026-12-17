/*
 * Histórico do passo (dono, 17/12/2026; docs/FLOW_MENU.md, "Histórico do
 * passo"): na coluna da direita da tela do pedido no passo, acima das
 * conversas, o que aconteceu com cada ação do passo (enviada, alterada,
 * aprovada, devolvida, limpa…), de quem e quando, pela auditoria do portal
 * (`audit_log`, entidade "requirement"). Aqui, a leitura de cada registro.
 */

export const STEP_HISTORY_KINDS = [
  "submit",
  "edit",
  "resubmit",
  "approve",
  "reject",
  "clear",
  "reopen",
  "auto",
  "photoAdd",
  "photoRemove",
] as const;
export type StepHistoryKind = (typeof STEP_HISTORY_KINDS)[number];

const BY_ACTION: Record<string, StepHistoryKind> = {
  "requirement.approve": "approve",
  "requirement.reject": "reject",
  "requirement.clear": "clear",
  "requirement.reopen": "reopen",
  "requirement.auto": "auto",
  "requirement.photo_add": "photoAdd",
  "requirement.photo_remove": "photoRemove",
};

const field = (v: unknown, key: string): unknown =>
  v && typeof v === "object" ? (v as Record<string, unknown>)[key] : undefined;

const text = (v: unknown): string | null =>
  typeof v === "string" && v.trim()
    ? v.trim()
    : typeof v === "number"
      ? String(v)
      : null;

/**
 * O que o registro diz: o envio de um item já feito é uma alteração; de um
 * devolvido, um reenvio. Ação que não é do item (ou desconhecida): nulo.
 */
export function stepHistoryKind(
  action: string,
  before: unknown,
): StepHistoryKind | null {
  if (action === "requirement.submit") {
    const status = field(before, "status");
    return status === "done"
      ? "edit"
      : status === "rejected"
        ? "resubmit"
        : "submit";
  }
  return BY_ACTION[action] ?? null;
}

/**
 * O valor informado e o de antes (só quando mudou, na alteração e na
 * limpeza), e os arquivos que saíram ou entraram.
 */
export function stepHistoryValues(
  kind: StepHistoryKind,
  before: unknown,
  after: unknown,
): { value: string | null; previous: string | null; files: string[] } {
  const files = (v: unknown) => {
    const list = field(v, "files");
    return Array.isArray(list)
      ? list.filter((x): x is string => typeof x === "string").slice(0, 12)
      : [];
  };
  const now = text(field(after, "value"));
  const was = text(field(before, "value"));
  switch (kind) {
    case "submit":
    case "resubmit":
    case "auto":
      return { value: now, previous: null, files: [] };
    case "edit":
      return { value: now, previous: was !== now ? was : null, files: [] };
    case "clear":
      return { value: null, previous: was, files: files(before) };
    case "photoAdd":
      return { value: null, previous: null, files: files(after) };
    case "photoRemove":
      return { value: null, previous: null, files: files(before) };
    default:
      return { value: null, previous: null, files: [] };
  }
}
