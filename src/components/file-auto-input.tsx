"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { createUploadTokenAction } from "@/app/app/actions/uploads";
import { CameraButton, addPhotoTo } from "@/components/camera-button";
import { uploadOne } from "@/components/direct-upload";
import { acceptsOnlyVideo, acceptsPhoto } from "@/components/file-field";
import { useUiTexts } from "@/components/ui-texts";
import { isVideoFile } from "@/components/video-shrink";

/** Teto do envio pela Server Action na Vercel (~4,5 MB); acima disso o arquivo sobe direto ao armazenamento. */
const SERVER_MAX_BYTES = 4 * 1024 * 1024;

/**
 * Anexo de arquivo (PDF, planilha, imagem, arte) que envia sozinho ao escolher.
 * Até 4 MB vai no próprio formulário. Acima disso, o navegador pede um token e
 * sobe o arquivo em pedaços direto ao armazenamento, com progresso; o
 * formulário então só leva o id do arquivo (`uploadedFileId`). Cancelar a
 * escolha não muda nada: dá para tocar de novo a qualquer momento.
 */
export function FileAutoInput({
  name,
  label,
  pendingLabel,
  uploadingLabel,
  tooBigLabel,
  serverOnlyLabel,
  failedLabel,
  accept,
  className,
}: {
  name: string;
  label: string;
  pendingLabel: string;
  /** Com {percent}. */
  uploadingLabel: string;
  tooBigLabel: string;
  /** Ambiente sem envio direto (modo memória): só até 4 MB. */
  serverOnlyLabel: string;
  failedLabel: string;
  accept?: string;
  /** Largura do botão (ex.: "w-full sm:w-auto" ao lado do botão de foto). */
  className?: string;
}) {
  const texts = useUiTexts();
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const { pending } = useFormStatus();
  const busy = pending || progress !== null;
  const inputRef = useRef<HTMLInputElement>(null);

  // Arquivo escolhido antes de a página ficar pronta (rede lenta, iPad na
  // fábrica, máquina carregada): o onChange ainda não existia e nada subia.
  // Pronta a página, a escolha que ficou no campo segue o caminho de sempre.
  useEffect(() => {
    const input = inputRef.current;
    if (input?.files?.length)
      input.dispatchEvent(new Event("change", { bubbles: true }));
  }, []);

  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const form = input.form;
    const file = input.files?.[0];
    if (!file || !form) return;
    setError(null);
    // Campo de vídeo: o seletor do aparelho deixa trocar para "todos os
    // arquivos"; o que não é vídeo nem sobe (dono, 23/12/2026).
    if (acceptsOnlyVideo(accept) && !isVideoFile(file)) {
      setError(texts.notVideo);
      input.value = "";
      return;
    }
    if (file.size <= SERVER_MAX_BYTES) {
      form.requestSubmit();
      return;
    }
    setProgress(0);
    try {
      const token = await createUploadTokenAction();
      if (token.mode === "server") {
        setError(serverOnlyLabel);
        input.value = "";
        return;
      }
      if (file.size > token.maxBytes) {
        setError(tooBigLabel);
        input.value = "";
        return;
      }
      // Appwrite ou Supabase (link assinado), conforme o token.
      const key = await uploadOne(token, file, (fraction) =>
        setProgress(Math.min(99, Math.round(fraction * 100))),
      );
      // O arquivo não vai no corpo da requisição: só o id do que já subiu.
      input.value = "";
      const hidden = document.createElement("input");
      hidden.type = "hidden";
      hidden.name = "uploadedFileId";
      hidden.value = key;
      form.appendChild(hidden);
      form.requestSubmit();
    } catch (err) {
      console.error("upload direto falhou", err);
      // O motivo real ajuda a diagnosticar (ex.: 401 sem permissão no bucket,
      // "Failed to fetch" quando o domínio não está cadastrado no Appwrite).
      const detail =
        err instanceof Error && err.message
          ? ` (${err.message.slice(0, 160)})`
          : "";
      setError(`${failedLabel}${detail}`);
      input.value = "";
    } finally {
      setProgress(null);
    }
  }

  const text =
    progress !== null
      ? uploadingLabel.replace("{percent}", String(progress))
      : pending
        ? pendingLabel
        : label;

  return (
    <span className={`inline-flex flex-col gap-1 ${className ?? ""}`}>
      {/* O campo de arquivo (invisível) cobre o botão inteiro: o toque cai
          direto nele. No iPad/iPhone, tocar num rótulo com o campo escondido
          dentro não abria o seletor. */}
      <span
        aria-busy={busy || undefined}
        className={`relative inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold shadow-sm transition focus-within:ring-2 focus-within:ring-brand-200 ${
          busy
            ? "cursor-wait border-zinc-200 bg-zinc-50 text-zinc-500"
            : "cursor-pointer border-brand-300 bg-white text-brand-700 hover:bg-brand-50 active:bg-brand-100"
        }`}
        data-file-button=""
      >
        {busy ? (
          <span
            aria-hidden
            className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          />
        ) : (
          <span aria-hidden>📎</span>
        )}
        <span aria-hidden>{text}</span>
        <input
          ref={inputRef}
          name={name}
          type="file"
          accept={accept}
          disabled={busy}
          onChange={onChange}
          aria-label={text}
          title={text}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait"
        />
      </span>
      {acceptsPhoto(accept) ? (
        <CameraButton
          disabled={busy}
          onPhoto={(photo) => {
            if (inputRef.current) addPhotoTo(inputRef.current, photo);
          }}
        />
      ) : null}
      {error ? (
        <span role="alert" className="text-xs font-medium text-red-700">
          {error}
        </span>
      ) : null}
    </span>
  );
}
