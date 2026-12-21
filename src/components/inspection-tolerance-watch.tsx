"use client";

import { useEffect } from "react";
import {
  INSPECTION_FIELDS,
  sheetValueProblem,
  type InspectionField,
  type SheetValueProblem,
} from "@/lib/inspection-sheet";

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
 *
 * Validação na hora (dono, 21/12/2026: "as validações dos campos devem
 * ocorrer ao ser inputado o valor alterado de célula e não depois de clicar
 * em Salvar apenas"): todo campo com `data-sheet-field="<dado>"` é conferido
 * pela regra do servidor (`sheetValueProblem`: EAN com 13 dígitos e o dígito
 * verificador, DUN com 14, número maior que zero, inteiro) quando a célula
 * muda; o erro aparece em `[data-field-error="<nome do campo>"]`, some assim
 * que o valor é corrigido, e o Salvar ou Enviar do formulário não sai com um
 * campo inválido (vai para o primeiro). Só o valor válido é comparado com o
 * portal.
 */
const isField = (v: string | undefined): v is InspectionField =>
  !!v && (INSPECTION_FIELDS as readonly string[]).includes(v);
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
  messages,
}: {
  formId: string;
  /** Já há alerta gravado (o botão começa à vista). */
  initial?: boolean;
  /** O texto de cada erro de valor. */
  messages: Record<SheetValueProblem, string>;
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
      const red = out || input.hasAttribute("data-invalid");
      input.classList.toggle("border-red-500", red);
      input.classList.toggle("bg-red-50", red);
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
    const fields = () =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(
          `input[form="${formId}"][data-sheet-field], #${formId} input[data-sheet-field]`,
        ),
      );
    /** Confere o formato; devolve se o valor vale. */
    const validate = (input: HTMLInputElement): boolean => {
      const field = input.dataset.sheetField;
      if (!isField(field)) return true;
      const problem = sheetValueProblem(field, input.value);
      input.toggleAttribute("data-invalid", !!problem);
      input.setAttribute("aria-invalid", problem ? "true" : "false");
      input.classList.toggle("border-red-500", !!problem);
      input.classList.toggle("bg-red-50", !!problem);
      const box = document.querySelector<HTMLElement>(
        `[data-field-error="${input.name}"]`,
      );
      if (box) {
        box.textContent = problem ? messages[problem] : "";
        box.hidden = !problem;
      }
      return !problem;
    };
    const check = (input: HTMLInputElement) => {
      if (input.dataset.sheetField && !validate(input)) {
        // Valor inválido: nada a comparar com o portal.
        if (input.dataset.tolerance) {
          clearTimeout(timers.get(input.name));
          bad.set(input.name, false);
          const alert = document.querySelector<HTMLElement>(
            `[data-tolerance-alert="${input.name}"]`,
          );
          if (alert) alert.hidden = true;
        }
        return;
      }
      const kind = input.dataset.tolerance ?? "";
      if (!kind) return;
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
    // O valor gravado que já não vale aparece logo ao abrir.
    for (const input of fields()) if (input.value.trim()) validate(input);
    const mine = (input: HTMLInputElement) =>
      input.form?.id === formId || input.getAttribute("form") === formId;
    const onInput = (event: Event) => {
      const input = event.target as HTMLInputElement | null;
      if (!input?.matches?.("input") || !mine(input)) return;
      // Enquanto digita: o erro já aceso some assim que o valor vale; o
      // formato só é cobrado quando a célula muda (sem acusar o EAN pela
      // metade).
      if (input.hasAttribute("data-invalid")) validate(input);
      if (input.matches("input[data-tolerance]")) {
        if (input.hasAttribute("data-invalid")) return;
        if (
          input.dataset.sheetField &&
          isField(input.dataset.sheetField) &&
          sheetValueProblem(input.dataset.sheetField, input.value)
        )
          return;
        check(input);
      }
    };
    const onChange = (event: Event) => {
      const input = event.target as HTMLInputElement | null;
      if (input?.matches?.("input[data-sheet-field]") && mine(input))
        check(input);
    };
    const onSubmit = (event: Event) => {
      const form = event.target as HTMLFormElement | null;
      if (form?.id !== formId) return;
      const wrong = fields().filter((input) => !validate(input));
      if (!wrong.length) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      wrong[0].focus();
      wrong[0].scrollIntoView({ block: "center", behavior: "smooth" });
    };
    document.addEventListener("input", onInput);
    document.addEventListener("change", onChange);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("input", onInput);
      document.removeEventListener("change", onChange);
      document.removeEventListener("submit", onSubmit, true);
      for (const t of timers.values()) clearTimeout(t);
    };
  }, [formId, initial, messages]);
  return null;
}
