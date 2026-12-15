"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { GUIDE_FRAME_PATH } from "@/lib/guide";

/*
 * Guia Wellmix no portal (dono, 15/12/2026; docs/GUIDE.md): o balão no canto
 * de baixo da tela, o Guia na página do Treinamento e o botão "Perguntar ao
 * Guia" do curso. Tudo some enquanto a prova final de um curso está aberta:
 * o player avisa por mensagem a cada segundo (src/lib/guide/exam-watch.ts) e
 * a trava vale até 4 s depois do último aviso.
 */

const EXAM_GRACE_MS = 4000;
let examUntil = 0;
const listeners = new Set<() => void>();
let installed = false;
let expiry: ReturnType<typeof setTimeout> | null = null;

function notify() {
  listeners.forEach((l) => l());
}

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("message", (ev: MessageEvent) => {
    if (ev.origin !== window.location.origin) return;
    const data = ev.data as { wmGuideExam?: unknown } | null;
    if (!data || typeof data.wmGuideExam !== "boolean") return;
    const was = examUntil > Date.now();
    examUntil = data.wmGuideExam ? Date.now() + EXAM_GRACE_MS : 0;
    if (expiry) clearTimeout(expiry);
    if (examUntil) expiry = setTimeout(notify, EXAM_GRACE_MS + 50);
    if (was !== examUntil > Date.now()) notify();
  });
}

function subscribe(listener: () => void) {
  install();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A prova final de um curso está aberta nesta tela? */
export function useGuideExamOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => examUntil > Date.now(),
    () => false,
  );
}

const OPEN_EVENT = "wm-guide-open";

export interface GuideLabels {
  open: string;
  close: string;
  title: string;
  full: string;
}

function GuideIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M4 5h16v11h-7l-5 4v-4H4V5Z" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1V13" />
      <path d="M12 15.5h.01" />
    </svg>
  );
}

/** O balão do Guia (no layout do portal, só para quem usa o Guia). */
export function GuideBubble({ labels }: { labels: GuideLabels }) {
  const exam = useGuideExamOpen();
  const [open, setOpen] = useState(false);
  // O Guia só carrega na primeira vez que abre e fica carregado depois
  // (a conversa continua), menos na prova final, que o descarrega.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const onOpen = () => {
      setOpen(true);
      setLoaded(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  if (exam) return null;
  return (
    // Com o painel de chat aberto (o mesmo canto), o balão sai da frente.
    <div
      className="print:hidden [body:has([data-chat-drawer])_&]:hidden"
      data-guide-bubble
    >
      {loaded ? (
        <section
          role="dialog"
          aria-label={labels.title}
          aria-hidden={!open}
          data-guide-panel={open ? "open" : "closed"}
          className={`fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-2 right-2 z-40 ${open ? "flex" : "hidden"} h-[calc(100dvh-var(--wm-header)-1rem)] flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl sm:bottom-40 sm:left-auto sm:right-4 sm:h-[min(46rem,calc(100dvh-var(--wm-header)-11rem))] sm:w-[30rem]`}
        >
          <header className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-brand-700 px-3 py-2 text-white">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <GuideIcon className="h-4.5 w-4.5" />
              {labels.title}
            </span>
            <span className="flex items-center gap-1">
              <a
                href={GUIDE_FRAME_PATH}
                target="_blank"
                rel="noopener"
                className="rounded-md px-2 py-1 text-xs font-medium text-white/90 hover:bg-white/10"
                data-guide-full
              >
                {labels.full}
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={labels.close}
                title={labels.close}
                className="rounded-md px-2 py-1 text-lg leading-none text-white/90 hover:bg-white/10"
                data-guide-close
              >
                ×
              </button>
            </span>
          </header>
          <iframe
            src={GUIDE_FRAME_PATH}
            title={labels.title}
            className="block min-h-0 w-full flex-1 bg-white"
            data-guide-frame="bubble"
          />
        </section>
      ) : null}
      <button
        type="button"
        onClick={() => {
          setLoaded(true);
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-label={open ? labels.close : labels.open}
        title={open ? labels.close : labels.open}
        data-guide-button
        className={`fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-3 z-40 ${open ? "hidden sm:flex" : "flex"} h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg ring-2 ring-white transition hover:bg-brand-700 sm:right-4 sm:h-13 sm:w-13`}
      >
        {open ? (
          <span aria-hidden className="text-2xl leading-none">
            ×
          </span>
        ) : (
          <GuideIcon className="h-6 w-6" />
        )}
      </button>
    </div>
  );
}

/** "Perguntar ao Guia" (no curso do Treinamento): abre o balão. */
export function GuideOpenButton({ label }: { label: string }) {
  const exam = useGuideExamOpen();
  if (exam) return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
      data-guide-open
    >
      <GuideIcon className="h-4 w-4" />
      {label}
    </button>
  );
}

/** O Guia dentro da página do Treinamento (a lista de cursos). */
export function GuideTrainingPanel({
  title,
  about,
}: {
  title: string;
  about: string;
}) {
  const exam = useGuideExamOpen();
  if (exam) return null;
  return (
    <section
      className="mt-4 overflow-hidden rounded-xl border border-zinc-200 bg-white"
      data-guide-training
    >
      <div className="flex items-start gap-3 border-b border-zinc-200 px-4 py-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <GuideIcon className="h-4.5 w-4.5" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-zinc-900">
            {title}
          </h2>
          <p className="text-sm text-zinc-600">{about}</p>
        </div>
      </div>
      <iframe
        src={GUIDE_FRAME_PATH}
        title={title}
        loading="lazy"
        className="block h-[calc(100dvh-15rem)] min-h-[560px] w-full bg-white"
        data-guide-frame="training"
      />
    </section>
  );
}
