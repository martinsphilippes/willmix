"use client";

import { useEffect } from "react";

/*
 * A regra do mapa na hora (dono, 20/12/2026; docs/INSPECTION_SHEET.md, seção
 * 10): enquanto o Supplier digita, o campo com o valor fora dos 5% do que o
 * portal tem (o código: diferente) fica vermelho com o aviso, e o botão
 * "Enviar assim mesmo" aparece. O servidor confere de novo no envio.
 *
 * Conferência cega (seção 10.9): o campo do Supplier não traz o valor do
 * portal; traz `data-check="<pedido>|<item>|<campo>"` e a tela pergunta a
 * `/api/inspection/check`, que responde só se bate. Quem vê o portal (a
 * Wellmix) compara aqui mesmo, com `data-system`.
 *
 * Aviso: `[data-tolerance-alert="<nome do campo>"]`; botão:
 * `[data-inspection-anyway]`.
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
    const bad = new Map<string, boolean>();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const inputs = () =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(
          `input[form="${formId}"][data-tolerance], #${formId} input[data-tolerance]`,
        ),
      );
    const paint = (input: HTMLInputElement, out: boolean) => {
      bad.set(input.name, out);
      input.toggleAttribute("data-out-of-range", out);
      input.classList.toggle("border-red-500", out);
      input.classList.toggle("bg-red-50", out);
      const alert = document.querySelector<HTMLElement>(
        `[data-tolerance-alert="${input.name}"]`,
      );
      if (alert) alert.hidden = !out;
      const any = [...bad.values()].some(Boolean);
      for (const button of document.querySelectorAll<HTMLElement>(
        "[data-inspection-anyway]",
      ))
        button.hidden = !(any || initial);
    };
    const check = (input: HTMLInputElement) => {
      const kind = input.dataset.tolerance ?? "";
      if (input.dataset.system !== undefined) {
        paint(input, outOfRange(kind, input.value, input.dataset.system));
        return;
      }
      const target = input.dataset.check;
      if (!target) return;
      if (!input.value.trim()) {
        paint(input, false);
        return;
      }
      clearTimeout(timers.get(input.name));
      timers.set(
        input.name,
        setTimeout(async () => {
          const [orderId, itemId, field] = target.split("|");
          const value = input.value;
          const res = await fetch("/api/inspection/check", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ orderId, itemId, field, value }),
          }).catch(() => null);
          const json = res?.ok
            ? ((await res.json().catch(() => null)) as { out?: boolean } | null)
            : null;
          if (input.value === value) paint(input, !!json?.out);
        }, 350),
      );
    };
    for (const input of inputs())
      if (input.dataset.system !== undefined) check(input);
      else bad.set(input.name, input.hasAttribute("data-out-of-range"));
    const onInput = (event: Event) => {
      const input = event.target as HTMLInputElement | null;
      if (input?.matches?.("input[data-tolerance]")) check(input);
    };
    document.addEventListener("input", onInput);
    return () => {
      document.removeEventListener("input", onInput);
      for (const t of timers.values()) clearTimeout(t);
    };
  }, [formId, initial]);
  return null;
}
