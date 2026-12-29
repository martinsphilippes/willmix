"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { isRestoringForm, submittedForm } from "./form-keeper";
import { revealField } from "./form-values";
import { Alert } from "./ui";

/*
 * "Algum campo tem valor inválido" dizendo QUAL: a volta de um envio recusado
 * traz os nomes dos campos (?fields=…); aqui cada um é achado na tela pelo
 * nome, aparece com o rótulo que a pessoa vê, fica com a borda vermelha e um
 * clique leva até ele (o primeiro já recebe o foco). Campo que não está na
 * tela: fica o aviso geral.
 */
type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

interface Found {
  name: string;
  label: string;
}

/** Nomes dos campos da volta de um envio recusado (?fields=a,b), validados. */
export function fieldNamesParam(raw: unknown): string[] {
  return typeof raw === "string"
    ? raw
        .split(",")
        .filter((k) => /^[A-Za-z][A-Za-z0-9_.]{0,59}$/.test(k))
        .slice(0, 20)
    : [];
}

/** O aviso do `ActionError`: lê do endereço o erro e os campos recusados. */
export function FieldErrors({
  before,
  fallback,
  hint,
}: {
  /** Texto antes da lista ("Confira: "). */
  before: string;
  /** O texto do erro (enquanto procura, ou se nenhum campo está na tela). */
  fallback: ReactNode;
  hint: string;
}) {
  const query = useSearchParams();
  const names =
    query.get("error") === "invalid_input"
      ? fieldNamesParam(query.get("fields"))
      : [];
  // Muda a cada recusa: marca e leva de novo ao primeiro campo.
  const token = query.get("at");
  const [found, setFound] = useState<Found[] | null>(null);
  const key = names.join(",");

  // Depois da hidratação (os campos já estão na tela): acha, marca e leva
  // até o primeiro.
  useEffect(() => {
    let focus = 0;
    const find = window.setTimeout(() => {
      const list = markInvalidFields(key.split(",").filter(Boolean));
      setFound(list);
      const first = list[0]?.name;
      if (first) focus = window.setTimeout(() => goToField(first), 150);
      // Em geral depois de o FormKeeper devolver o que foi digitado (20 +
      // 40 ms); se a devolução atrasar, ela não tira a marca (`clear`).
    }, 120);
    return () => {
      window.clearTimeout(find);
      window.clearTimeout(focus);
    };
  }, [key, token]);

  if (!found || !found.length) return <Alert tone="danger">{fallback}</Alert>;
  return (
    <Alert tone="danger">
      <p data-field-errors={found.map((f) => f.name).join(" ")}>
        {before}
        {found.map((f, i) => (
          <span key={f.name}>
            {i > 0 ? ", " : null}
            <button
              type="button"
              onClick={() => goToField(f.name)}
              className="font-semibold underline underline-offset-2"
            >
              {f.label}
            </button>
          </span>
        ))}
        .
      </p>
      <p className="mt-0.5 text-xs opacity-80">{hint}</p>
    </Alert>
  );
}

/** Marca de vermelho cada campo recusado; a marca some ao corrigir. */
export function markInvalidFields(names: readonly string[]): Found[] {
  const list: Found[] = [];
  for (const name of names) {
    const el = findField(name);
    if (!el) continue;
    el.setAttribute("aria-invalid", "true");
    el.classList.add("ring-2", "ring-red-400");
    const clear = () => {
      // No aparelho lento, o digitado volta depois da marca: não é correção.
      if (isRestoringForm()) return;
      el.removeEventListener("input", clear);
      el.removeAttribute("aria-invalid");
      el.classList.remove("ring-2", "ring-red-400");
    };
    el.addEventListener("input", clear);
    list.push({ name, label: labelOf(el, name) });
  }
  return list;
}

/** O campo visível com esse nome (o dinheiro visível usa data-money). */
function findField(name: string): Field | null {
  const usable = (el: Element): el is Field =>
    (el instanceof HTMLInputElement ||
      el instanceof HTMLSelectElement ||
      el instanceof HTMLTextAreaElement) &&
    !(el instanceof HTMLInputElement && el.type === "hidden") &&
    !el.disabled;
  const esc = CSS.escape(name);
  const matches = (el: Element) =>
    el.getAttribute("name") === name || el.getAttribute("data-money") === name;
  const form = submittedForm();
  const inForm = form ? Array.from(form.elements).filter(matches) : [];
  const candidates = [
    ...inForm,
    ...Array.from(
      document.querySelectorAll(`[name="${esc}"], [data-money="${esc}"]`),
    ),
  ].filter(usable);
  return (
    candidates.find((el) => el.offsetParent !== null) ?? candidates[0] ?? null
  );
}

function labelOf(el: Field, name: string): string {
  const clean = (s: string | null | undefined) =>
    (s ?? "")
      .replace(/\s*\*\s*$/, "")
      .replace(/\s+/g, " ")
      .trim();
  // O texto do rótulo (sem asterisco, ajuda, símbolo de moeda ou opções de
  // uma lista dentro do <label>).
  const marked = (root: Element | null | undefined) =>
    root?.matches?.("[data-field-label]")
      ? clean((root as HTMLElement).innerText)
      : clean(
          root?.querySelector<HTMLElement>("[data-field-label]")?.innerText,
        );
  const label = el.labels?.[0];
  const fromMarker = marked(label) || marked(el.closest("[data-field-row]"));
  if (fromMarker) return fromMarker;
  const fromLabel = clean(label?.innerText.split("\n")[0]);
  if (fromLabel) return fromLabel;
  const aria = clean(el.getAttribute("aria-label"));
  if (aria) return aria;
  // Placeholder só quando é palavra ("Prazo"), não um exemplo ("0,00").
  const hint = clean(el.getAttribute("placeholder"));
  if (hint && !/^[\d\s.,%-]+$/.test(hint)) return hint;
  return name;
}

/** Leva ao campo, abrindo antes o bloco, a aba ou a caixa em que ele está. */
export function goToField(name: string) {
  const el = findField(name);
  if (!el) return;
  revealField(el);
  const reduce = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  window.setTimeout(() => el.focus({ preventScroll: true }), reduce ? 0 : 350);
}
