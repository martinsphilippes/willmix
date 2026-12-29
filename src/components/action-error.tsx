import type { ReactNode } from "react";
import type { Translate } from "@/i18n";
import { FieldErrors } from "./field-errors";

/**
 * O aviso de erro de um envio, um só em todo o portal (dono, 21/12/2026;
 * docs/ARQUITETURA.md, "Erro que leva ao campo e mantém o digitado", padrão
 * P5). Quando a validação diz quais campos recusou (`?fields=`, posto pelas
 * ações), o aviso lista cada um, marca de vermelho, abre o bloco, a aba ou a
 * caixa em que ele está e leva até o primeiro; senão, mostra o texto do
 * erro. Sem texto, não mostra nada.
 */
export function ActionError({
  t,
  children,
}: {
  t: Translate;
  /** O texto do erro, no idioma de quem vê; vazio = sem erro. */
  children: ReactNode;
}) {
  if (!children) return null;
  return (
    <FieldErrors
      before={t("form.invalid.before")}
      fallback={children}
      hint={t("sheet.missingHint")}
    />
  );
}
