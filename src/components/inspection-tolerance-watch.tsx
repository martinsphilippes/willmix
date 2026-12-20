"use client";

import { useEffect } from "react";

/*
 * A regra do mapa na hora (dono, 20/12/2026; docs/INSPECTION_SHEET.md, seção
 * 10): enquanto o Supplier digita, o campo com o valor fora dos 5% do que o
 * portal tem (o código: diferente) fica vermelho com o aviso, e o botão
 * "Enviar assim mesmo" aparece. O servidor confere de novo no envio.
 *
 * Campos: `data-tolerance="exact|percent"` e `data-system="<valor>"`; aviso:
 * `[data-tolerance-alert="<nome do campo>"]`; botão: `[data-inspection-anyway]`.
 */
const digits = (v: string) => v.replace(/\D/g, "");

export function outOfRange(kind: string, typed: string, system: string) {
  const a = typed.trim();
  if (!a || !system) return false;
  if (kind === "exact") return digits(a) !== digits(system);
  const x = Number(a.replace(/\s/g, "").replace(",", "."));
  const y = Number(system);
  if (!Number.isFinite(x) || !Number.isFinite(y) || y === 0) return false;
  return Math.abs(x - y) > Math.abs(y) * 0.05 + 1e-9;
}

export function InspectionToleranceWatch({
  formId,
  initial = false,
}: {
  formId: string;
  /** Já há alerta gravado (o botão começa à vista). */
  initial?: boolean;
}) {
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!form) return;
    const fields = () =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(
          `input[form="${formId}"][data-tolerance], #${formId} input[data-tolerance]`,
        ),
      );
    const check = () => {
      let any = false;
      for (const input of fields()) {
        const bad = outOfRange(
          input.dataset.tolerance ?? "",
          input.value,
          input.dataset.system ?? "",
        );
        any ||= bad;
        input.toggleAttribute("data-out-of-range", bad);
        input.classList.toggle("border-red-500", bad);
        input.classList.toggle("bg-red-50", bad);
        const alert = document.querySelector<HTMLElement>(
          `[data-tolerance-alert="${input.name}"]`,
        );
        if (alert) alert.hidden = !bad;
      }
      for (const button of document.querySelectorAll<HTMLElement>(
        "[data-inspection-anyway]",
      ))
        button.hidden = !(any || initial);
    };
    check();
    document.addEventListener("input", check);
    return () => document.removeEventListener("input", check);
  }, [formId, initial]);
  return null;
}
