"use client";

import { useState } from "react";
import { Textarea, cx } from "./ui";

/*
 * Sim ou Não de uma linha da tabela (dono, 23/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11): o motivo só aparece com o Não, e aí é obrigatório. Os campos vão
 * no formulário `form` (`d.<chave>` e `n.<chave>`). Sem decisão, fica em
 * amarelo: é a atividade que falta (dono, 28/12/2026).
 */
export function YesNoReview({
  form,
  name,
  label,
  texts,
}: {
  form: string;
  name: string;
  label: string;
  texts: { yes: string; no: string; note: string };
}) {
  const [value, setValue] = useState<"yes" | "no" | null>(null);
  const option = (v: "yes" | "no", text: string, on: string) => (
    <label
      className={cx(
        "relative cursor-pointer px-3 py-1 text-xs font-medium focus-within:ring-2 focus-within:ring-zinc-400",
        value === v
          ? on
          : value === null
            ? "text-zinc-800 hover:bg-white/70"
            : "bg-white text-zinc-700 hover:bg-zinc-50",
      )}
    >
      <input
        type="radio"
        form={form}
        name={`d.${name}`}
        value={v}
        checked={value === v}
        onChange={() => setValue(v)}
        className="absolute inset-0 cursor-pointer opacity-0"
        {...(v === "yes"
          ? { "data-shipping-yes": name }
          : { "data-shipping-no": name })}
      />
      {text}
    </label>
  );
  return (
    <fieldset className="min-w-40 space-y-1.5" data-shipping-review={name}>
      <legend className="sr-only">{label}</legend>
      <div
        className={cx(
          "inline-flex divide-x divide-zinc-300 overflow-hidden rounded-md border border-zinc-300",
          value === null && "field-missing",
        )}
        data-decision-pending={value === null || undefined}
      >
        {option("yes", texts.yes, "bg-emerald-600 text-white")}
        {option("no", texts.no, "bg-red-600 text-white")}
      </div>
      {value === "no" ? (
        <Textarea
          dense
          required
          form={form}
          name={`n.${name}`}
          maxLength={1000}
          placeholder={texts.note}
          aria-label={`${texts.note}: ${label}`}
          className="w-full"
          data-shipping-note={name}
        />
      ) : null}
    </fieldset>
  );
}
