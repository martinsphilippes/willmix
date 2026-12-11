import { Input } from "@/components/ui";
import {
  MULTI_NAME_SEPARATOR,
  multiCodes,
  nameKey,
} from "@/lib/product-registration";
import type { LookupOption } from "@/lib/services/sankhya-lookups";

/*
 * Campo de texto aberto com a lista do Sankhya só como sugestão (o Pantone;
 * dono, 11/12/2026): quem cadastra digita o código da cor ("286 C"); no
 * envio, o texto acha o código na lista AD_PANTONES ou vira um registro novo
 * nela. Grava só o texto (`f.<campo>:name`): o código é achado no envio.
 */

/** O texto mostrado: o digitado, ou os nomes dos códigos já escolhidos. */
export function freeTextShown(
  typed: string | undefined,
  codes: string | undefined,
  options: readonly LookupOption[],
): string {
  if (typed?.trim()) return typed.split(MULTI_NAME_SEPARATOR).join(", ");
  return multiCodes(codes)
    .map((code) => options.find((o) => o.code === code)?.name ?? code)
    .join(", ");
}

/** Sugestões da lista, uma vez por tela (`list` do campo). */
export function FreeTextOptions({
  id,
  options,
}: {
  id: string;
  options: readonly LookupOption[];
}) {
  if (!options.length) return null;
  const names = [...new Set(options.map((o) => o.name.trim()))].filter(Boolean);
  return (
    <datalist id={id}>
      {names.map((name) => (
        <option key={name} value={name} />
      ))}
    </datalist>
  );
}

export function FreeTextField({
  fieldId,
  shown,
  listId,
  placeholder,
  ariaLabel,
}: {
  /** O id do campo (ou `var.<consulta>.<campo>`). */
  fieldId: string;
  shown: string;
  /** O id do <datalist> das sugestões (sem lista: null). */
  listId: string | null;
  placeholder: string;
  ariaLabel: string;
}) {
  return (
    <Input
      name={`f.${nameKey(fieldId)}`}
      defaultValue={shown}
      maxLength={300}
      list={listId ?? undefined}
      autoComplete="off"
      placeholder={placeholder}
      aria-label={ariaLabel}
      data-registration-free-text={fieldId}
    />
  );
}
