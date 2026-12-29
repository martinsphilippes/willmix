"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createSuggestionAction } from "@/app/app/actions/suggestions";
import type { Locale } from "@/lib/db/schema";
import {
  openingTag,
  partAt,
  partText,
  photograph,
  scrollerAt,
  selectorOf,
  spaceActivates,
  SUGGESTION_UI,
  usesSpace,
  type SuggestionPhotos,
} from "@/lib/suggestion-target";
import { DialogBox } from "./dialog-box";
import { Button, cx, Field, Textarea } from "./ui";
import { VoiceRecorder, type VoiceLabels } from "./voice-recorder";

/*
 * Modo Sugestão (dono, 25/12/2026; docs/SUGESTOES.md), só para a equipe
 * Wellmix: o botão da barra vermelha, ou a tecla Espaço segurada fora de uma
 * caixa de texto. O ponteiro vira a seta sem perna, cada parte da tela se
 * destaca, e o clique abre a caixa da sugestão em vez de fazer a ação.
 *
 * Uma cobertura transparente por cima de tudo recebe o ponteiro: nada da tela
 * reage enquanto o modo está ligado, nem um botão desligado escapa da escolha.
 */

/** Quanto tempo o Espaço fica preso para ligar o modo (menos, é um toque). */
const HOLD_MS = 350;
const SENT_MS = 4000;

/** A seta sem perna; a ponta fica no canto de cima, à esquerda. */
const POINTER = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"><path d="M2 2 23 10.5 13.5 13.5 10.5 23Z" fill="#b91c1c" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>',
)}") 2 2, crosshair`;

export interface SuggestionLabels {
  button: string;
  tip: string;
  on: string;
  onButton: string;
  onHold: string;
  shooting: string;
  sent: string;
  title: string;
  photo: string;
  noPhoto: string;
  body: string;
  save: string;
  saving: string;
  error: string;
  voice: VoiceLabels;
}

interface Picked {
  path: string;
  pageTitle: string;
  selector: string;
  elementTag: string;
  elementText: string;
  viewport: string;
  photos: SuggestionPhotos | null;
}

const TOGGLE = "[data-suggestion-toggle]";

export function SuggestionMode({
  labels,
  locale,
}: {
  labels: SuggestionLabels;
  locale: Locale;
}) {
  const [mode, setMode] = useState<"off" | "on" | "hold">("off");
  const [shooting, setShooting] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [sent, setSent] = useState(false);
  // Para o ouvinte do teclado, que é um só durante a vida da tela.
  const paused = useRef(false);
  useEffect(() => {
    paused.current = mode === "on" || shooting || picked !== null;
  }, [mode, shooting, picked]);

  useEffect(() => {
    let timer = 0;
    /** O Espaço está preso, e o que ele faria com um toque curto. */
    let held: { target: Element | null; scrolls: boolean } | null = null;
    let armed = false;
    const reset = () => {
      window.clearTimeout(timer);
      held = null;
      armed = false;
      setMode((m) => (m === "hold" ? "off" : m));
    };
    // Preso, o Espaço repete: nada disso rola a tela nem escreve na caixa.
    const onRepeat = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !held || !e.repeat) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const onDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || e.defaultPrevented || held) return;
      if (e.ctrlKey || e.metaKey || e.altKey || paused.current) return;
      if (usesSpace(e.target)) return;
      const scrolls = !spaceActivates(e.target);
      // A tela rolaria já no toque e a parte apontada sairia do lugar: a
      // rolagem fica para quando soltar, se foi só um toque.
      if (scrolls) e.preventDefault();
      held = { target: e.target as Element | null, scrolls };
      timer = window.setTimeout(() => {
        armed = true;
        setMode("hold");
      }, HOLD_MS);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !held) return;
      if (armed) {
        // Soltar não aciona o botão que estava com o foco.
        e.preventDefault();
        e.stopPropagation();
      } else if (held.scrolls) {
        const step = window.innerHeight * 0.85 * (e.shiftKey ? -1 : 1);
        scrollerAt(held.target, 0, step).scrollBy({
          top: step,
          behavior: "smooth",
        });
      }
      reset();
    };
    window.addEventListener("keydown", onRepeat, true);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp, true);
    window.addEventListener("blur", reset);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onRepeat, true);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp, true);
      window.removeEventListener("blur", reset);
    };
  }, []);

  useEffect(() => {
    if (!sent) return;
    const timer = window.setTimeout(() => setSent(false), SENT_MS);
    return () => window.clearTimeout(timer);
  }, [sent]);

  async function pick(part: HTMLElement) {
    // Antes da foto: a tela pode mudar enquanto ela é tirada.
    const what = {
      path: location.pathname + location.search + location.hash,
      pageTitle: (
        document.querySelector<HTMLElement>("main h1")?.innerText ??
        document.title
      ).slice(0, 255),
      selector: selectorOf(part).slice(0, 2000),
      elementTag: openingTag(part),
      elementText: partText(part),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
    };
    setSent(false);
    setShooting(true);
    let photos: SuggestionPhotos | null = null;
    try {
      photos = await photograph(part.getBoundingClientRect());
    } catch (error) {
      console.error("suggestion photo failed", error);
    }
    setPicked({ ...what, photos });
    setShooting(false);
  }

  const active = (mode !== "off" || shooting) && !picked;
  return (
    <>
      <button
        type="button"
        aria-pressed={mode === "on"}
        aria-label={labels.button}
        title={labels.tip}
        onClick={() => {
          setSent(false);
          setMode((m) => (m === "on" ? "off" : "on"));
        }}
        data-suggestion-toggle={mode}
        className={cx(
          "inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium focus-visible:outline-white",
          mode === "off"
            ? "bg-black/15 text-white hover:bg-black/25"
            : "bg-amber-300 text-zinc-900",
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          aria-hidden
          className="h-4 w-4"
        >
          <path d="M3.5 3.5 21 10.5l-7.8 2.7L10.5 21Z" />
        </svg>
        <span className="hidden lg:inline">{labels.button}</span>
      </button>
      {active ? (
        <Cover
          shooting={shooting}
          status={
            shooting
              ? labels.shooting
              : `${labels.on} ${mode === "hold" ? labels.onHold : labels.onButton}`
          }
          onPick={(part) => void pick(part)}
          onExit={() => setMode("off")}
        />
      ) : null}
      {picked
        ? createPortal(
            <SuggestionDialog
              picked={picked}
              labels={labels}
              locale={locale}
              onClose={() => setPicked(null)}
              onSent={() => {
                setPicked(null);
                setSent(true);
              }}
            />,
            document.body,
          )
        : null}
      {sent
        ? createPortal(
            <p
              role="status"
              data-suggestion-ui=""
              data-suggestion-sent=""
              className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-medium text-white shadow-lg"
            >
              {labels.sent}
            </p>,
            document.body,
          )
        : null}
    </>
  );
}

/** A cobertura: destaca a parte embaixo do ponteiro e recebe o clique. */
function Cover({
  shooting,
  status,
  onPick,
  onExit,
}: {
  shooting: boolean;
  status: string;
  onPick: (part: HTMLElement) => void;
  onExit: () => void;
}) {
  const cover = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<DOMRect | null>(null);
  const latest = useRef({ shooting, onPick, onExit });
  useEffect(() => {
    latest.current = { shooting, onPick, onExit };
  });
  // Com uma caixa aberta, só o que está dentro dela recebe o ponteiro (a da
  // sugestão, que fecha quando a cobertura volta, não conta).
  const [host] = useState<Element>(
    () =>
      Array.from(
        document.querySelectorAll(`dialog:modal:not(${SUGGESTION_UI})`),
      ).at(-1) ?? document.body,
  );

  useEffect(() => {
    const el = cover.current;
    if (!el) return;
    // Na camada mais alta do navegador, por cima de painéis e caixas.
    el.showPopover();
    let at = { x: -1, y: -1 };
    const look = () => {
      if (latest.current.shooting) return;
      setBox(partAt(at.x, at.y)?.getBoundingClientRect() ?? null);
    };
    // A tela não fica sabendo do ponteiro (menus fecham com o toque fora).
    const quiet = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const onMove = (e: PointerEvent) => {
      e.stopPropagation();
      at = { x: e.clientX, y: e.clientY };
      look();
    };
    const onClick = (e: MouseEvent) => {
      quiet(e);
      if (latest.current.shooting || e.button !== 0) return;
      const part = partAt(e.clientX, e.clientY);
      if (!part) return;
      // O botão do modo continua valendo, para sair por ele.
      if (part.closest(TOGGLE)) return latest.current.onExit();
      setBox(part.getBoundingClientRect());
      latest.current.onPick(part);
    };
    const onWheel = (e: WheelEvent) => {
      quiet(e);
      const line = e.deltaMode === 1 ? 16 : 1;
      const [dx, dy] =
        e.shiftKey && !e.deltaX
          ? [e.deltaY * line, 0]
          : [e.deltaX * line, e.deltaY * line];
      scrollerAt(partAt(e.clientX, e.clientY), dx, dy).scrollBy(dx, dy);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      quiet(e);
      if (!latest.current.shooting) latest.current.onExit();
    };
    const silent = ["pointerdown", "mousedown", "pointerup", "mouseup"];
    for (const type of silent) el.addEventListener(type, quiet);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("click", onClick);
    el.addEventListener("contextmenu", quiet);
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", look, true);
    // A cobertura sai da página com o componente, e os ouvintes dela junto.
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", look, true);
    };
  }, []);

  return createPortal(
    <div
      ref={cover}
      popover="manual"
      data-suggestion-ui=""
      data-suggestion-cover={shooting ? "shooting" : "on"}
      style={{ cursor: shooting ? "progress" : POINTER }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-transparent p-0"
    >
      {box ? (
        <div
          data-suggestion-highlight=""
          className="pointer-events-none fixed rounded-sm bg-brand-600/10 outline-2 outline-brand-600"
          style={{
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          }}
        />
      ) : null}
      <p
        role="status"
        className="pointer-events-none fixed bottom-6 left-1/2 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-lg"
      >
        {status}
      </p>
    </div>,
    host,
  );
}

/** A caixa: a foto do que foi clicado, o texto e a voz. */
function SuggestionDialog({
  picked,
  labels,
  locale,
  onClose,
  onSent,
}: {
  picked: Picked;
  labels: SuggestionLabels;
  locale: Locale;
  onClose: () => void;
  onSent: () => void;
}) {
  const [body, setBody] = useState("");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // A caixa, ao abrir, põe o foco no "×": o campo o recebe logo depois.
  useEffect(() => {
    const frame = requestAnimationFrame(() => field.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  const element = picked.photos?.element ?? null;
  useEffect(() => {
    if (!element) return;
    const url = URL.createObjectURL(element);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o endereço da foto só existe no navegador e é solto ao fechar
    setPhoto(url);
    return () => URL.revokeObjectURL(url);
  }, [element]);

  async function save() {
    setSaving(true);
    setFailed(false);
    const { photos, ...what } = picked;
    const form = new FormData();
    for (const [key, value] of Object.entries(what)) form.set(key, value);
    form.set("body", body);
    if (photos) form.set("pagePhoto", photos.page, "tela.jpg");
    if (photos?.element) form.set("elementPhoto", photos.element, "parte.jpg");
    if (audio) form.set("audio", audio, "voz");
    try {
      const { error } = await createSuggestionAction(form);
      if (!error) return onSent();
    } catch (error) {
      console.error("suggestion failed", error);
    }
    setFailed(true);
    setSaving(false);
  }

  return (
    <DialogBox
      open
      onClose={onClose}
      title={labels.title}
      size="md"
      // Tocar fora sem querer perderia o que foi escrito ou gravado.
      outside={!body && !audio && !recording}
      data-suggestion-ui=""
      data-suggestion-dialog=""
    >
      <div className="space-y-3 text-zinc-900">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto local, ainda não enviada
          <img
            src={photo}
            alt={labels.photo}
            data-photo-no-preview=""
            data-suggestion-photo=""
            className="mx-auto max-h-60 max-w-full rounded-lg border border-zinc-200 object-contain"
          />
        ) : picked.photos ? null : (
          <p className="text-xs text-zinc-500">{labels.noPhoto}</p>
        )}
        <Field label={labels.body}>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={5000}
            rows={4}
            ref={field}
            data-suggestion-body=""
          />
        </Field>
        <VoiceRecorder
          locale={locale}
          labels={labels.voice}
          onAudio={setAudio}
          onText={(text) =>
            setBody((b) => (b ? `${b.trimEnd()} ${text}` : text).slice(0, 5000))
          }
          onRecording={setRecording}
        />
        {failed ? (
          <p role="alert" className="text-sm text-red-700">
            {labels.error}
          </p>
        ) : null}
        <div className="flex justify-end">
          <Button
            type="button"
            disabled={saving || recording || (!body.trim() && !audio)}
            onClick={() => void save()}
            data-suggestion-save=""
          >
            {saving ? labels.saving : labels.save}
          </Button>
        </div>
      </div>
    </DialogBox>
  );
}
