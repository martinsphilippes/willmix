"use client";

import { useEffect, useState } from "react";
import { autosaveRegistrationAction } from "../../actions/product-registration";

/*
 * Rascunho automático do Cadastrar produto (dono, 15/12/2026: "quando
 * atualiza, sai e volta, estou perdendo os dados"). A cada pausa na
 * digitação (e ao esconder ou sair da página), o formulário inteiro vai para
 * o mesmo rascunho do "Gravar rascunho" (`autosaveRegistrationAction`), sem
 * recarregar. Só grava quando os campos mudaram desde a última gravação; as
 * listas com busca mudam um campo escondido, sem evento (MutationObserver,
 * como o `RequiredWatcher`).
 */

const PAUSE_MS = 1500;

/** Os campos que o rascunho guarda (os mesmos do envio). */
function snapshot(form: HTMLFormElement): string {
  const entries: string[] = [];
  for (const [key, value] of new FormData(form).entries())
    if (key.startsWith("f.") && typeof value === "string")
      entries.push(`${key}=${value}`);
  return entries.join("\n");
}

export function RegistrationAutosave({
  formId,
  labels,
}: {
  formId: string;
  labels: { saving: string; saved: string; failed: string };
}) {
  const [status, setStatus] = useState<
    | { kind: "idle" }
    | { kind: "saving" }
    | { kind: "saved"; at: string }
    | { kind: "failed" }
  >({ kind: "idle" });

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    let last = snapshot(form);
    let timer: ReturnType<typeof setTimeout> | null = null;
    let running = false;
    let again = false;
    let submitting = false;

    const save = async () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (submitting) return;
      const now = snapshot(form);
      if (now === last) return;
      if (running) {
        again = true;
        return;
      }
      running = true;
      setStatus({ kind: "saving" });
      const result = await autosaveRegistrationAction(new FormData(form)).catch(
        () => null,
      );
      running = false;
      if (result?.ok) {
        last = now;
        setStatus({ kind: "saved", at: result.savedAt });
      } else setStatus({ kind: "failed" });
      if (again) {
        again = false;
        void save();
      }
    };

    const later = () => {
      if (submitting) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void save(), PAUSE_MS);
    };
    const now = () => void save();
    const hidden = () => {
      if (document.visibilityState === "hidden") now();
    };
    // Os botões do formulário gravam do jeito de sempre.
    const submit = () => {
      submitting = true;
      if (timer) clearTimeout(timer);
    };

    form.addEventListener("input", later);
    form.addEventListener("change", later);
    form.addEventListener("submit", submit);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", now);
    const observer = new MutationObserver(later);
    observer.observe(form, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["value"],
    });
    return () => {
      form.removeEventListener("input", later);
      form.removeEventListener("change", later);
      form.removeEventListener("submit", submit);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", now);
      observer.disconnect();
      // Saindo da tela pelo menu: grava o que faltou.
      if (timer) now();
    };
  }, [formId]);

  if (status.kind === "idle") return null;
  const text =
    status.kind === "saving"
      ? labels.saving
      : status.kind === "failed"
        ? labels.failed
        : labels.saved.replace(
            "{time}",
            new Date(status.at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          );
  return (
    <span
      role="status"
      className={
        status.kind === "failed"
          ? "text-xs text-red-700"
          : "text-xs text-zinc-500"
      }
      data-registration-autosave={status.kind}
    >
      {text}
    </span>
  );
}
