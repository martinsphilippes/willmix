"use client";

import { useEffect, useRef, useState } from "react";
import { variationDescription } from "@/lib/product-registration";
import { Textarea } from "@/components/ui";

/*
 * Descrição do produto filho, aberta para editar (dono, 30/12/2026). Sem
 * mexer, acompanha a do pai enquanto se digita ("CANECA - AZUL") e vai em
 * branco: o servidor a monta igual. Escrita à mão, vale o que foi escrito,
 * até voltar para a automática.
 */
export function ChildDescription({
  name,
  parent,
  variation,
  saved,
  labels,
}: {
  /** `f.var.<id>.childDescr`. */
  name: string;
  /** A descrição do pai gravada (a da tela vale assim que muda). */
  parent: string;
  variation: string;
  /** A escrita à mão; vazia: a automática. */
  saved: string;
  labels: { field: string; reset: string };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState(saved);
  const [base, setBase] = useState(parent);
  useEffect(() => {
    const input = ref.current
      ?.closest("form")
      ?.querySelector<HTMLInputElement>('[name="f.descrPt"]');
    if (!input) return;
    const follow = () => setBase(input.value);
    input.addEventListener("input", follow);
    return () => input.removeEventListener("input", follow);
  }, []);
  const auto = variationDescription(base, variation) ?? "";
  const own = typed.trim() && typed.trim() !== auto ? typed : "";
  return (
    <div ref={ref} data-child-description={own ? "own" : "auto"}>
      <input type="hidden" name={name} value={own} />
      <Textarea
        dense
        rows={2}
        value={typed || auto}
        onChange={(e) => setTyped(e.target.value.replace(/\n/g, " "))}
        maxLength={100}
        aria-label={labels.field}
      />
      {own ? (
        <button
          type="button"
          onClick={() => setTyped("")}
          className="mt-0.5 text-[11px] text-brand-700 underline-offset-2 hover:underline"
          data-child-description-reset
        >
          {labels.reset}
        </button>
      ) : null}
    </div>
  );
}
