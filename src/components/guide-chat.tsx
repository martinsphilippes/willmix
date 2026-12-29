"use client";

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  GUIDE_CHAT_MAX_TEXT,
  GUIDE_CHAT_DEFAULT_MODEL,
  GUIDE_CHAT_MODEL_KEY,
  GUIDE_CHAT_PATH,
  isGuideModel,
  safeGuideHref,
  type GuideChatEvent,
  type GuideChatSource,
} from "@/lib/guide/chat";
import { GUIDE_MODELS, type GuideModel } from "@/lib/guide";

/*
 * O chat do balão do Guia Wellmix (dono, 16/12/2026; docs/GUIDE.md, "Chat do
 * balão"): simples como um chat comum. Uma conversa por aba do navegador
 * (sessionStorage), as perguntas vão à rota /api/guide/chat com a tela
 * aberta, e cada resposta mostra as fontes num toque.
 */

export interface GuideChatLabels {
  title: string;
  subtitle: string;
  hello: string;
  intro: string;
  suggestions: string[];
  placeholder: string;
  send: string;
  newChat: string;
  full: string;
  close: string;
  thinking: string;
  searching: string;
  sources: string;
  copy: string;
  copied: string;
  disclaimer: string;
  /** "Modelo" e o nome de cada um ("Haiku 5.5 · mais rápido"). */
  model: string;
  models: Record<GuideModel, string>;
  errors: Record<string, string>;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  sources?: GuideChatSource[];
  /** O modelo que respondeu. */
  model?: string;
  error?: boolean;
}

const STORE_KEY = "wm-guide-chat:v1";

function readStored(): ChatMessage[] {
  try {
    const raw = window.sessionStorage.getItem(STORE_KEY);
    const list = raw ? (JSON.parse(raw) as ChatMessage[]) : [];
    return Array.isArray(list) ? list.slice(-40) : [];
  } catch {
    return [];
  }
}

function writeStored(list: ChatMessage[]) {
  try {
    window.sessionStorage.setItem(STORE_KEY, JSON.stringify(list.slice(-40)));
  } catch {
    /* sem armazenamento: a conversa fica só na tela */
  }
}

/* ------------------------- Markdown enxuto ------------------------- */

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re =
    /(\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*([^*\s][^*]*)\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[2]) out.push(<strong key={k}>{m[2]}</strong>);
    else if (m[3])
      out.push(
        <code key={k} className="rounded bg-zinc-200/70 px-1 text-[0.85em]">
          {m[3]}
        </code>,
      );
    else if (m[4]) {
      const href = safeGuideHref(m[5]);
      out.push(
        href ? (
          <a
            key={k}
            href={href}
            target={href.startsWith("/") ? undefined : "_blank"}
            rel="noopener"
            className="font-medium text-brand-700 underline decoration-brand-300 underline-offset-2 hover:decoration-brand-700"
          >
            {m[4]}
          </a>
        ) : (
          m[4]
        ),
      );
    } else if (m[6]) out.push(<em key={k}>{m[6]}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Markdown das respostas (parágrafos, listas, títulos, tabelas e realces). */
export function GuideMarkdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let b = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const key = `b${b++}`;
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    if (heading) {
      blocks.push(
        <p key={key} className="font-semibold text-zinc-900">
          {inline(heading[1], key)}
        </p>,
      );
      i++;
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i]))
          rows.push(
            lines[i]
              .trim()
              .slice(1, -1)
              .split("|")
              .map((c) => c.trim()),
          );
        i++;
      }
      blocks.push(
        <div key={key} className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className="border-b border-zinc-200">
                  {r.map((c, ci) => {
                    const Cell = ri === 0 ? "th" : "td";
                    return (
                      <Cell
                        key={ci}
                        className="px-1.5 py-1 text-left align-top"
                      >
                        {inline(c, `${key}-${ri}-${ci}`)}
                      </Cell>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    const bullet = /^\s*[-*•]\s+/;
    const num = /^\s*\d+[.)]\s+/;
    if (bullet.test(line) || num.test(line)) {
      const ordered = num.test(line);
      const re = ordered ? num : bullet;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i])) {
        items.push(lines[i].replace(re, ""));
        i++;
        // Linha recuada logo abaixo: continua o item.
        while (
          i < lines.length &&
          /^\s{2,}\S/.test(lines[i]) &&
          !bullet.test(lines[i]) &&
          !num.test(lines[i])
        ) {
          items[items.length - 1] += ` ${lines[i].trim()}`;
          i++;
        }
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List
          key={key}
          className={`space-y-1 pl-5 ${ordered ? "list-decimal" : "list-disc"} marker:text-zinc-400`}
        >
          {items.map((it, k) => (
            <li key={k}>{inline(it, `${key}-${k}`)}</li>
          ))}
        </List>,
      );
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^#{1,6}\s/.test(lines[i]) &&
      !bullet.test(lines[i]) &&
      !num.test(lines[i]) &&
      !/^\s*\|.*\|\s*$/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={key}>
        {para.map((p, k) => (
          <Fragment key={k}>
            {k ? <br /> : null}
            {inline(p, `${key}-${k}`)}
          </Fragment>
        ))}
      </p>,
    );
  }
  return <div className="space-y-2">{blocks}</div>;
}

/* ------------------------------ ícones ------------------------------ */

const ICON = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
  "aria-hidden": true,
};

export function GuideSpark({ className }: { className?: string }) {
  return (
    <svg {...ICON} className={className}>
      <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7L4.5 10.9 10.1 9 12 3.5Z" />
      <path d="M19 15.5 19.7 17.3 21.5 18l-1.8.7L19 20.5l-.7-1.8-1.8-.7 1.8-.7.7-1.8Z" />
    </svg>
  );
}

const SendIcon = () => (
  <svg {...ICON} className="h-4.5 w-4.5" strokeWidth={2.2}>
    <path d="M12 19V5" />
    <path d="m5.5 11.5 6.5-6.5 6.5 6.5" />
  </svg>
);
const NewIcon = () => (
  <svg {...ICON} className="h-4.5 w-4.5">
    <path d="M12 20h8" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);
const ExpandIcon = () => (
  <svg {...ICON} className="h-4.5 w-4.5">
    <path d="M14 4h6v6" />
    <path d="M10 20H4v-6" />
    <path d="M20 4l-7 7" />
    <path d="M4 20l7-7" />
  </svg>
);
const CloseIcon = () => (
  <svg {...ICON} className="h-5 w-5">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
const CopyIcon = () => (
  <svg {...ICON} className="h-3.5 w-3.5">
    <rect x="8" y="8" width="12" height="12" rx="2" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </svg>
);
const BookIcon = () => (
  <svg {...ICON} className="h-3.5 w-3.5">
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" />
    <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
  </svg>
);

/* ------------------------------ o chat ------------------------------ */

function Sources({
  sources,
  label,
  children,
}: {
  sources: GuideChatSource[];
  label: string;
  /** Ao lado do botão (o copiar); a lista aberta vem embaixo dos dois. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
        data-guide-sources
      >
        <BookIcon />
        {label} ({sources.length})
      </button>
      {children}
      {open ? (
        <ol className="mt-1 basis-full space-y-1.5" data-guide-source-list>
          {sources.map((s, i) => (
            <li
              key={s.id}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium text-zinc-800">
                  {i + 1}. {s.title}
                </span>
                {s.url && safeGuideHref(s.url) ? (
                  <a
                    href={safeGuideHref(s.url)!}
                    target={s.url.startsWith("/") ? undefined : "_blank"}
                    rel="noopener"
                    className="shrink-0 text-brand-700 hover:underline"
                  >
                    ↗
                  </a>
                ) : null}
              </div>
              <p className="mt-0.5 line-clamp-3 text-zinc-500">{s.excerpt}</p>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function CopyButton({
  text,
  labels,
}: {
  text: string;
  labels: GuideChatLabels;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      title={labels.copy}
      aria-label={labels.copy}
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
    >
      <CopyIcon />
      {done ? labels.copied : null}
    </button>
  );
}

/** O modelo que respondeu, ao lado do copiar ("Haiku 5.5"). */
function ModelTag({
  id,
  labels,
}: {
  id: string | undefined;
  labels: GuideChatLabels;
}) {
  if (!id) return null;
  const name = isGuideModel(id) ? labels.models[id].split(" · ")[0] : id;
  return (
    <span className="px-1 text-[11px] text-zinc-400" data-guide-answer-model>
      {name}
    </span>
  );
}

export function GuideChat({
  labels,
  firstName,
  fullHref,
  onClose,
  autoFocus,
  onDragStart,
  onDragReset,
}: {
  labels: GuideChatLabels;
  firstName: string;
  fullHref: string;
  onClose: () => void;
  autoFocus: boolean;
  /** Arrastar o painel pelo cabeçalho (o balão, no computador). */
  onDragStart?: (e: PointerEvent<HTMLElement>) => void;
  /** Dois cliques no cabeçalho: o balão volta ao canto. */
  onDragReset?: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [model, setModel] = useState<GuideModel>(GUIDE_CHAT_DEFAULT_MODEL);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    // A conversa da aba volta quando o balão monta (sessionStorage).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessages(readStored());
    try {
      const m = window.localStorage.getItem(GUIDE_CHAT_MODEL_KEY);
      if (isGuideModel(m)) setModel(m);
    } catch {
      /* sem armazenamento: fica o padrão */
    }
  }, []);

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [draft]);

  const update = (list: ChatMessage[]) => {
    setMessages(list);
    writeStored(list);
  };

  async function ask(text: string) {
    const q = text.trim().slice(0, GUIDE_CHAT_MAX_TEXT);
    if (!q || busy) return;
    const base = [...messages, { role: "user" as const, text: q }];
    update(base);
    setDraft("");
    setBusy(true);
    setStatus(labels.thinking);
    const ctrl = new AbortController();
    abort.current = ctrl;
    const fail = (code: string) =>
      update([
        ...base,
        {
          role: "assistant",
          text: labels.errors[code] ?? labels.errors.default,
          error: true,
        },
      ]);
    try {
      const res = await fetch(GUIDE_CHAT_PATH, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        signal: ctrl.signal,
        body: JSON.stringify({
          messages: base
            .filter((m) => !m.error)
            .slice(-20)
            .map((m) => ({ role: m.role, text: m.text })),
          path: window.location.pathname,
          title: document.title,
          model,
        }),
      });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        fail(j.error ?? (res.status === 401 ? "session_expired" : "default"));
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let done = false;
      while (!done) {
        const chunk = await reader.read();
        done = chunk.done;
        buf += decoder.decode(chunk.value ?? new Uint8Array(), {
          stream: !done,
        });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const ev = JSON.parse(line) as GuideChatEvent;
          if (ev.type === "status") setStatus(`${labels.searching} ${ev.text}`);
          else if (ev.type === "answer") {
            update([
              ...base,
              {
                role: "assistant",
                text: ev.text,
                sources: ev.sources,
                model: ev.model,
              },
            ]);
            return;
          } else if (ev.type === "error") {
            fail(ev.code);
            return;
          }
        }
      }
      fail("default");
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      fail("default");
    } finally {
      if (abort.current === ctrl) abort.current = null;
      setBusy(false);
      setStatus(null);
    }
  }

  function reset() {
    abort.current?.abort();
    update([]);
    setDraft("");
    input.current?.focus();
  }

  const hello = labels.hello.replace(
    "{name}",
    firstName ? `, ${firstName}` : "",
  );

  return (
    <div className="flex h-full min-h-0 flex-col" data-no-translate>
      <header
        className={`flex items-center gap-2.5 border-b border-zinc-100 px-3.5 py-2.5 ${onDragStart ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""}`}
        onPointerDown={(e) => {
          if (!onDragStart) return;
          if ((e.target as HTMLElement).closest("button, a, select, input"))
            return;
          onDragStart(e);
        }}
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest("button, a, select, input"))
            return;
          onDragReset?.();
        }}
        data-guide-drag
      >
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white">
          <GuideSpark className="h-4.5 w-4.5" />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-sm font-semibold text-zinc-900">
            {labels.title}
          </span>
          <span className="flex items-center gap-1 text-xs text-zinc-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {labels.subtitle}
          </span>
        </span>
        <span className="flex items-center text-zinc-500">
          {messages.length ? (
            <button
              type="button"
              onClick={reset}
              title={labels.newChat}
              aria-label={labels.newChat}
              className="rounded-lg p-1.5 hover:bg-zinc-100 hover:text-zinc-800"
              data-guide-new
            >
              <NewIcon />
            </button>
          ) : null}
          <a
            href={fullHref}
            target="_blank"
            rel="noopener"
            title={labels.full}
            aria-label={labels.full}
            className="rounded-lg p-1.5 hover:bg-zinc-100 hover:text-zinc-800"
            data-guide-full
          >
            <ExpandIcon />
          </a>
          <button
            type="button"
            onClick={onClose}
            title={labels.close}
            aria-label={labels.close}
            className="rounded-lg p-1.5 hover:bg-zinc-100 hover:text-zinc-800"
            data-guide-close
          >
            <CloseIcon />
          </button>
        </span>
      </header>

      <div
        ref={scroller}
        className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4"
        data-guide-messages
      >
        {!messages.length ? (
          <div className="flex h-full flex-col justify-end gap-4">
            <div>
              <p className="text-lg font-semibold tracking-tight text-zinc-900">
                {hello}
              </p>
              <p className="mt-1 text-sm text-zinc-500">{labels.intro}</p>
            </div>
            <div className="flex flex-col items-start gap-2">
              {labels.suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void ask(s)}
                  className="rounded-2xl border border-zinc-200 bg-white px-3 py-2 text-left text-sm text-zinc-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
                  data-guide-suggestion
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div
                    className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2 text-sm text-white"
                    data-guide-user-message
                  >
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex flex-col items-start gap-1">
                  <div
                    className={`max-w-[92%] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm leading-relaxed ${m.error ? "bg-amber-50 text-amber-900" : "bg-zinc-100 text-zinc-800"}`}
                    data-guide-answer
                  >
                    <GuideMarkdown text={m.text} />
                  </div>
                  {!m.error ? (
                    <div className="w-full max-w-[92%] pl-1">
                      {m.sources?.length ? (
                        <Sources sources={m.sources} label={labels.sources}>
                          <CopyButton text={m.text} labels={labels} />
                          <ModelTag id={m.model} labels={labels} />
                        </Sources>
                      ) : (
                        <span className="flex items-center gap-1">
                          <CopyButton text={m.text} labels={labels} />
                          <ModelTag id={m.model} labels={labels} />
                        </span>
                      )}
                    </div>
                  ) : null}
                </div>
              ),
            )}
            {busy ? (
              <div className="flex items-center gap-2" data-guide-typing>
                <span className="inline-flex gap-1 rounded-2xl rounded-bl-md bg-zinc-100 px-3.5 py-3">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" />
                </span>
                {status ? (
                  <span className="truncate text-xs text-zinc-400">
                    {status}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>

      <form
        className="px-3 pb-2.5 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(draft);
        }}
      >
        <div className="flex items-end gap-2 rounded-2xl border border-zinc-200 bg-white py-1.5 pl-3.5 pr-1.5 shadow-sm focus-within:border-brand-300 focus-within:ring-2 focus-within:ring-brand-100">
          <textarea
            ref={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void ask(draft);
              }
            }}
            rows={1}
            maxLength={GUIDE_CHAT_MAX_TEXT}
            placeholder={labels.placeholder}
            aria-label={labels.placeholder}
            className="max-h-36 min-h-[1.5rem] flex-1 resize-none border-0 bg-transparent py-1 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-0"
            data-guide-input
          />
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            title={labels.send}
            aria-label={labels.send}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700 disabled:bg-zinc-200 disabled:text-zinc-400"
            data-guide-send
          >
            <SendIcon />
          </button>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[11px] text-zinc-400">
          <label className="flex items-center gap-1" data-guide-model>
            <span>{labels.model}:</span>
            <select
              value={model}
              onChange={(e) => {
                const v = e.target.value;
                if (!isGuideModel(v)) return;
                setModel(v);
                try {
                  window.localStorage.setItem(GUIDE_CHAT_MODEL_KEY, v);
                } catch {
                  /* sem armazenamento: vale só nesta tela */
                }
              }}
              aria-label={labels.model}
              className="cursor-pointer rounded-md border-0 bg-transparent py-0 pl-1 pr-5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 focus:ring-1 focus:ring-brand-200"
              data-guide-model-select
            >
              {GUIDE_MODELS.map((m) => (
                <option key={m} value={m}>
                  {labels.models[m]}
                </option>
              ))}
            </select>
          </label>
          <span className="truncate">{labels.disclaimer}</span>
        </div>
      </form>
    </div>
  );
}
