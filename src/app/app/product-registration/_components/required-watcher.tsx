"use client";

import { useEffect } from "react";

/*
 * Obrigatórios do Cadastrar produto (dono, 29/11/2026): o campo obrigatório
 * vazio fica em vermelho, e volta ao normal assim que é preenchido ou
 * escolhido. Marca `data-missing` no quadro do campo
 * (`[data-registration-required]`; com `data-required-if`, só quando o
 * outro campo foi preenchido) olhando o valor de `f.<campo>` (nas
 * listas, o campo escondido; na marca, também o nome).
 */
export function RequiredWatcher({ formId }: { formId: string }) {
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!form) return;
    const check = () => {
      let missing = 0;
      form
        .querySelectorAll<HTMLElement>("[data-registration-required]")
        .forEach((box) => {
          const id = box.dataset.registrationRequired ?? "";
          // Obrigatório só quando outro campo foi preenchido (ou marcado).
          const other = box.dataset.requiredIf;
          if (other) {
            const el = form.querySelector<HTMLInputElement>(
              `[name="${CSS.escape(`f.${other}`)}"]`,
            );
            const value = el?.value.trim() ?? "";
            const wanted = box.dataset.requiredEquals;
            if (wanted ? value !== wanted : value === "") {
              box.dataset.requiredOff = "1";
              delete box.dataset.missing;
              return;
            }
            delete box.dataset.requiredOff;
          }
          const filled = [`f.${id}`, `f.${id}:name`].some((name) => {
            const el = box.querySelector<HTMLInputElement>(
              `[name="${CSS.escape(name)}"]`,
            );
            return !!el && el.value.trim() !== "";
          });
          if (filled) delete box.dataset.missing;
          else {
            box.dataset.missing = "1";
            missing++;
          }
        });
      form.dataset.registrationMissing = String(missing);
    };
    check();
    // Vindo do botão "Completar o cadastro" da lista (`#missing`, dono,
    // 15/12/2026): leva ao primeiro obrigatório que falta e põe o cursor nele.
    if (window.location.hash === "#missing") {
      const box = form.querySelector<HTMLElement>("[data-missing]");
      if (box) {
        box.scrollIntoView({ block: "center" });
        box
          .querySelector<HTMLElement>(
            "input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])",
          )
          ?.focus({ preventScroll: true });
      }
    }
    form.addEventListener("input", check);
    form.addEventListener("change", check);
    // As listas com busca gravam num campo escondido, sem evento.
    const observer = new MutationObserver(check);
    observer.observe(form, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["value"],
    });
    return () => {
      form.removeEventListener("input", check);
      form.removeEventListener("change", check);
      observer.disconnect();
    };
  }, [formId]);
  return null;
}
