"use client";

import { createContext, type ReactNode } from "react";

/*
 * Envio em andamento de um `ActionForm` (src/components/action-form.tsx).
 * O formulário dele envia pelo próprio `onSubmit` (para não limpar os campos
 * quando a ação devolve um erro), e o `useFormStatus` do React não enxerga
 * esse envio: o `SubmitButton` lê este contexto para mostrar o indicador e o
 * texto de "Enviando…", como em qualquer outro formulário do portal.
 */
export const ActionPendingContext = createContext(false);

/**
 * O aviso de quem só consulta (docs/EQUIPE_ACESSOS.md, seção 15), ou nulo
 * para quem faz: com ele, o `SubmitButton` fica travado e explica o motivo.
 * O servidor recusa de qualquer jeito (`requireUser`).
 */
export const ViewOnlyContext = createContext<string | null>(null);

export function ViewOnlyProvider({
  message,
  children,
}: {
  message: string | null;
  children: ReactNode;
}) {
  return <ViewOnlyContext value={message}>{children}</ViewOnlyContext>;
}
