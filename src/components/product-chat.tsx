"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  productChatPostAction,
  productChatSendFileAction,
  productChatViewAction,
} from "@/app/app/actions/product-chat";
import { CameraButton } from "@/components/camera-button";
import { SERVER_MAX_BYTES, uploadDirect } from "./direct-upload";
import type { ProductChatView } from "@/lib/services/product-chat";
import { ChatIcon } from "./chat-open-button";

/*
 * Ícone de mensagem na linha do produto (dono, 17/12/2026, passo Embalagem):
 * abre a conversa do produto entre a Agência e o Supplier, com a Wellmix
 * assistindo (src/lib/services/product-chat.ts). O aviso leva à tela do
 * passo com `?chat=<item do pedido>`, que abre a conversa sozinha.
 */

export interface ProductChatLabels {
  open: string;
  title: string;
  hint: string;
  empty: string;
  placeholder: string;
  send: string;
  sending: string;
  close: string;
  loading: string;
  error: string;
  noAgency: string;
  /** Anexos (dono, 17/12/2026). */
  attach: string;
  uploading: string;
  fileError: string;
  side: { wellmix: string; supplier: string; agency: string };
}

const SIDE_TONE: Record<string, string> = {
  wellmix: "bg-red-50 border-red-200",
  supplier: "bg-sky-50 border-sky-200",
  agency: "bg-amber-50 border-amber-200",
};

export function ProductChatButton({
  orderId,
  orderItemId,
  stepId,
  labels,
}: {
  orderId: string;
  orderItemId: string;
  stepId: string;
  labels: ProductChatLabels;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<ProductChatView | null>(null);
  const [error, setError] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [fileError, setFileError] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setError(false);
    const res = await productChatViewAction({ orderId, orderItemId });
    if (res.ok) setView(res.data);
    else setError(true);
  }, [orderId, orderItemId]);

  // O aviso abre a conversa do produto (?chat=<item>).
  useEffect(() => {
    const chat = new URLSearchParams(window.location.search).get("chat");
    if (chat !== orderItemId) return;
    const timer = window.setTimeout(() => setOpen(true), 0);
    return () => window.clearTimeout(timer);
  }, [orderItemId]);

  useEffect(() => {
    if (!open) return;
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 15000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, load]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [view]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(false);
    const res = await productChatPostAction({
      orderId,
      orderItemId,
      stepId,
      body,
    });
    setSending(false);
    if (res.ok) {
      setView(res.data);
      setText("");
    } else setError(true);
  };

  // Uma mensagem por arquivo; o texto digitado vai com o primeiro.
  const sendFiles = async (files: File[]) => {
    if (!files.length || uploading) return;
    setFileError(false);
    let caption = text.trim();
    for (const file of files) {
      setUploading(file.name);
      const form = new FormData();
      form.set("orderId", orderId);
      form.set("orderItemId", orderItemId);
      form.set("stepId", stepId);
      if (caption) form.set("body", caption);
      try {
        if (file.size > SERVER_MAX_BYTES) {
          const ids = await uploadDirect([file], () => undefined);
          if (!ids) {
            setFileError(true);
            break;
          }
          form.set("uploadedFileId", ids[0]);
        } else form.set("file", file);
        const res = await productChatSendFileAction(form);
        if (!res.ok) {
          setFileError(true);
          break;
        }
        setView(res.data);
        if (caption) {
          caption = "";
          setText("");
        }
      } catch {
        setFileError(true);
        break;
      }
    }
    setUploading(null);
  };

  return (
    <>
      <button
        type="button"
        aria-label={labels.open}
        title={labels.open}
        data-product-chat-open={orderItemId}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-400 transition hover:bg-brand-50 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <ChatIcon />
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end bg-black/20 p-0 sm:items-center sm:justify-center sm:p-4 print:hidden"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={labels.title}
            data-product-chat={orderItemId}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full flex-col rounded-t-xl bg-white text-left shadow-xl sm:max-w-lg sm:rounded-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-4 py-3">
              <div className="min-w-0 whitespace-normal">
                <div className="font-semibold text-zinc-900">
                  {labels.title}
                </div>
                <p className="mt-0.5 text-xs text-zinc-500">{labels.hint}</p>
                {view && (view.supplierName || view.agencyName) ? (
                  <p className="mt-1 text-xs text-zinc-600" data-no-translate>
                    {[
                      view.supplierName
                        ? `${labels.side.supplier}: ${view.supplierName}`
                        : null,
                      view.agencyName
                        ? `${labels.side.agency}: ${view.agencyName}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
                {view && !view.agencyName ? (
                  <p className="mt-1 text-xs text-amber-700">
                    {labels.noAgency}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100"
                aria-label={labels.close}
              >
                ✕
              </button>
            </div>
            <div
              ref={list}
              className="min-h-[12rem] flex-1 space-y-2 overflow-y-auto whitespace-normal px-4 py-3"
              data-product-chat-messages
            >
              {!view && !error ? (
                <p className="text-sm text-zinc-500">{labels.loading}</p>
              ) : null}
              {view && !view.messages.length ? (
                <p className="text-sm text-zinc-500">{labels.empty}</p>
              ) : null}
              {view?.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg border px-3 py-2 text-sm ${SIDE_TONE[m.side] ?? ""} ${m.mine ? "ml-8" : "mr-8"}`}
                  data-product-chat-message={m.side}
                >
                  <div className="mb-0.5 flex flex-wrap items-baseline justify-between gap-2 text-xs text-zinc-500">
                    <span data-no-translate>
                      <span className="font-medium text-zinc-700">
                        {m.author}
                      </span>{" "}
                      · {labels.side[m.side]}
                      {m.company && m.side !== "wellmix"
                        ? ` · ${m.company}`
                        : ""}
                    </span>
                    <span className="tabular-nums">
                      {new Date(m.at).toLocaleString()}
                    </span>
                  </div>
                  {m.attachment ? (
                    <a
                      href={`/api/files/${m.attachment.id}`}
                      target="_blank"
                      rel="noopener"
                      className="mb-1 block text-brand-700 underline"
                      data-product-chat-attachment
                      data-no-translate
                    >
                      {m.attachment.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/files/${m.attachment.id}`}
                          alt={m.attachment.name}
                          className="max-h-48 rounded border border-zinc-200"
                        />
                      ) : (
                        <>📎 {m.attachment.name}</>
                      )}
                    </a>
                  ) : null}
                  {m.attachment &&
                  m.body === `📎 ${m.attachment.name}` ? null : (
                    <p className="whitespace-pre-wrap break-words text-zinc-900">
                      {m.body}
                    </p>
                  )}
                </div>
              ))}
            </div>
            {error ? (
              <p className="px-4 pb-1 text-xs text-red-700">{labels.error}</p>
            ) : null}
            {fileError ? (
              <p className="px-4 pb-1 text-xs text-red-700">
                {labels.fileError}
              </p>
            ) : null}
            {uploading ? (
              <p className="px-4 pb-1 text-xs text-zinc-600" data-no-translate>
                {labels.uploading} {uploading}
              </p>
            ) : null}
            {view?.canWrite ? (
              <form
                className="flex items-end gap-2 border-t border-zinc-200 px-4 py-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={2}
                  maxLength={4000}
                  placeholder={labels.placeholder}
                  aria-label={labels.placeholder}
                  data-product-chat-input
                  className="min-w-0 flex-1 resize-y rounded-md border border-zinc-300 px-2 py-1.5 text-sm focus:border-brand-500 focus:outline-none"
                />
                <CameraButton
                  compact
                  disabled={!!uploading}
                  onPhoto={(photo) => void sendFiles([photo])}
                />
                <label
                  className={`relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-zinc-300 text-zinc-600 hover:bg-zinc-50 ${uploading ? "opacity-50" : ""}`}
                  title={labels.attach}
                  data-product-chat-attach
                >
                  <span aria-hidden>📎</span>
                  <input
                    type="file"
                    multiple
                    disabled={!!uploading}
                    aria-label={labels.attach}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    onChange={(e) => {
                      const files = Array.from(e.currentTarget.files ?? []);
                      e.currentTarget.value = "";
                      void sendFiles(files);
                    }}
                  />
                </label>
                <button
                  type="submit"
                  disabled={sending || !!uploading || !text.trim()}
                  data-product-chat-send
                  className="rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {sending ? labels.sending : labels.send}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
