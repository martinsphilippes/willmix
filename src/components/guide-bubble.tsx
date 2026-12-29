"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { GUIDE_FRAME_PATH } from "@/lib/guide";
import {
  clampGuideOffset,
  GUIDE_DRAG_THRESHOLD,
  GUIDE_POS_KEY,
  parseGuideOffset,
  type GuideOffset,
  type GuideRect,
} from "@/lib/guide/drag";
import {
  GuideChat,
  GuideSpark,
  type GuideChatLabels,
} from "@/components/guide-chat";

/*
 * Guia Wellmix no portal (dono, 15/12/2026; docs/GUIDE.md): o balão no canto
 * de baixo da tela (desde 16/12/2026, um chat simples, src/components/
 * guide-chat.tsx), o Guia completo na página do Treinamento e o botão
 * "Perguntar ao Guia" do curso. O balão se arrasta (useGuideDrag). Tudo some enquanto a prova final de um curso está aberta:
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

/** No celular o painel ocupa a tela: só o botão anda. */
const DESKTOP_QUERY = "(min-width: 640px)";

/**
 * Arrastar o balão (dono, 23/12/2026; docs/GUIDE.md, seção 8): o botão (a
 * qualquer momento) e o painel (pelo cabeçalho) andam juntos pelo mesmo
 * deslocamento, presos à tela e guardados no navegador. Um toque sem
 * arrasto continua abrindo e fechando; dois cliques no cabeçalho voltam ao
 * canto.
 */
function useGuideDrag(open: boolean) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [offset, setOffset] = useState<GuideOffset>({ x: 0, y: 0 });
  const [desktop, setDesktop] = useState(false);
  const offsetRef = useRef(offset);
  const dragged = useRef(false);

  const apply = useCallback((next: GuideOffset, save = false) => {
    offsetRef.current = next;
    setOffset(next);
    if (save)
      try {
        window.localStorage.setItem(GUIDE_POS_KEY, JSON.stringify(next));
      } catch {
        /* sem armazenamento: vale até recarregar */
      }
  }, []);

  /** Os retângulos à vista, na posição de origem (sem o deslocamento). */
  const clamp = useCallback((wanted: GuideOffset) => {
    const cur = offsetRef.current;
    const rects: GuideRect[] = [];
    for (const el of [buttonRef.current, panelRef.current]) {
      if (!el || !el.getClientRects().length) continue;
      const r = el.getBoundingClientRect();
      // O painel no celular não anda (ocupa a tela).
      const moves =
        el === buttonRef.current || window.matchMedia(DESKTOP_QUERY).matches;
      if (!moves) continue;
      rects.push({
        left: r.left - cur.x,
        top: r.top - cur.y,
        right: r.right - cur.x,
        bottom: r.bottom - cur.y,
      });
    }
    return clampGuideOffset(wanted, rects, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
  }, []);

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const sync = () => setDesktop(mq.matches);
    sync();
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(GUIDE_POS_KEY);
    } catch {
      /* sem armazenamento: fica no canto */
    }
    const restore = requestAnimationFrame(() =>
      apply(clamp(parseGuideOffset(saved))),
    );
    const onResize = () => apply(clamp(offsetRef.current));
    mq.addEventListener("change", sync);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(restore);
      mq.removeEventListener("change", sync);
      window.removeEventListener("resize", onResize);
    };
  }, [apply, clamp]);

  // Abriu o painel: a posição de agora pode deixá-lo fora da tela.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => apply(clamp(offsetRef.current)));
    return () => cancelAnimationFrame(id);
  }, [open, apply, clamp]);

  const start = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      const sx = e.clientX;
      const sy = e.clientY;
      const id = e.pointerId;
      const from = offsetRef.current;
      let moving = false;
      dragged.current = false;
      // Pela janela: o ponteiro sai de cima do botão antes de o arrasto começar.
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        const dx = ev.clientX - sx;
        const dy = ev.clientY - sy;
        if (!moving && Math.hypot(dx, dy) < GUIDE_DRAG_THRESHOLD) return;
        if (!moving) {
          moving = true;
          dragged.current = true;
        }
        ev.preventDefault();
        apply(clamp({ x: from.x + dx, y: from.y + dy }));
      };
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        if (!moving) return;
        apply(offsetRef.current, true);
        // O clique que vem junto (soltar em cima do botão) é ignorado; soltar
        // fora não deixa o próximo clique preso.
        setTimeout(() => {
          dragged.current = false;
        }, 0);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    [apply, clamp],
  );

  /** Depois de um arrasto, o clique que vem junto não abre nem fecha. */
  const consumeDrag = () => {
    const was = dragged.current;
    dragged.current = false;
    return was;
  };

  const reset = () => apply(clamp({ x: 0, y: 0 }), true);
  const transform =
    offset.x || offset.y
      ? `translate(${offset.x}px, ${offset.y}px)`
      : undefined;

  return {
    buttonRef,
    panelRef,
    start,
    consumeDrag,
    reset,
    buttonStyle: { transform },
    panelStyle: { transform: desktop ? transform : undefined },
    desktop,
  };
}

/** O balão do Guia (no layout do portal, só para quem usa o Guia). */
export function GuideBubble({
  open: openLabel,
  labels,
  firstName,
}: {
  open: string;
  labels: GuideChatLabels;
  firstName: string;
}) {
  const exam = useGuideExamOpen();
  const [open, setOpen] = useState(false);
  // O chat monta na primeira vez que abre e fica montado (a conversa
  // continua), menos na prova final, que o tira da tela.
  const [loaded, setLoaded] = useState(false);
  const {
    buttonRef,
    panelRef,
    start: dragStart,
    consumeDrag,
    reset: dragReset,
    buttonStyle,
    panelStyle,
    desktop,
  } = useGuideDrag(open && loaded);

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
          ref={panelRef}
          style={panelStyle}
          role="dialog"
          aria-label={labels.title}
          aria-hidden={!open}
          data-guide-panel={open ? "open" : "closed"}
          className={`fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 ${open ? "flex" : "hidden"} h-[calc(100dvh-var(--wm-header)-1rem)] flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_12px_48px_-12px_rgba(0,0,0,0.35)] sm:inset-x-auto sm:bottom-[calc(9.5rem+env(safe-area-inset-bottom))] sm:right-4 sm:h-[min(40rem,calc(100dvh-var(--wm-header)-11rem))] sm:w-[24rem]`}
        >
          <GuideChat
            labels={labels}
            firstName={firstName}
            fullHref={GUIDE_FRAME_PATH}
            onClose={() => setOpen(false)}
            autoFocus={open}
            onDragStart={desktop ? dragStart : undefined}
            onDragReset={dragReset}
          />
        </section>
      ) : null}
      <button
        ref={buttonRef}
        style={buttonStyle}
        type="button"
        onPointerDown={dragStart}
        onClick={() => {
          if (consumeDrag()) return;
          setLoaded(true);
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-label={open ? labels.close : openLabel}
        title={open ? labels.close : openLabel}
        data-guide-button
        className={`fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-3 z-40 ${open ? "hidden sm:flex" : "flex"} h-12 w-12 cursor-grab touch-none select-none items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-900/20 transition-[scale] hover:scale-105 active:cursor-grabbing sm:right-4 sm:h-13 sm:w-13`}
      >
        {open ? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
            className="h-5.5 w-5.5"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        ) : (
          <GuideSpark className="h-6 w-6" />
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
      <GuideSpark className="h-4 w-4" />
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
          <GuideSpark className="h-4.5 w-4.5" />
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
