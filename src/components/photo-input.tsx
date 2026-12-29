"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { directFileValue } from "@/lib/direct-file";
import { CameraButton, addPhotoTo } from "./camera-button";
import { SERVER_MAX_BYTES, uploadDirect } from "./direct-upload";
import { useFormDoneSignal } from "./submit-button";

/**
 * Campo de foto: a galeria e, no celular e no tablet, a câmera; reduz cada imagem
 * no próprio aparelho (lado maior 1600 px, JPEG ~82%) antes de enviar, e mostra
 * miniaturas. Sem isso, fotos de 4-8 MB estourariam o limite do envio pela
 * Server Action e a rede lenta na fábrica. O original só é reduzido, nunca
 * editado: continua sendo a evidência.
 */
export function PhotoInput({
  name,
  multiple = true,
  capture = false,
  camera = true,
  maxDimension = 1600,
  quality = 0.82,
  required = false,
  label,
  hint,
  className,
  autoSubmit = false,
  disabled = false,
  compact = false,
  dense = false,
  pendingLabel,
  direct = false,
  uploadingLabel,
  failedLabel,
  plus = false,
  icon = "📷",
  onFiles,
}: {
  /**
   * A tela usa a foto na hora (busca de produtos parecidos): recebe os
   * arquivos já reduzidos e o campo volta vazio, fora do formulário.
   */
  onFiles?: (files: File[]) => void;
  /** Com `compact`: o desenho do botão (a galeria usa outro que a câmera). */
  icon?: string;
  /**
   * Com `compact`: botão quadrado só com "+" (o `label` vira o nome
   * acessível). Usado para acrescentar fotos a um item já enviado.
   */
  plus?: boolean;
  /**
   * O lote acima do teto da requisição sobe sempre direto ao armazenamento.
   * Com `direct`, a Server Action registra o arquivo já subido pela chave
   * (`uploadedPhotoId`); sem ele, a chave vai no próprio campo e a ação lê o
   * arquivo por `files` (padrão P9).
   */
  direct?: boolean;
  /** Com {percent}: progresso do envio direto. */
  uploadingLabel?: string;
  /** Falha do envio direto (o motivo técnico vai entre parênteses). */
  failedLabel?: string;
  name: string;
  multiple?: boolean;
  /**
   * O próprio botão abre a câmera (só onde há outro para a galeria). Sem
   * isto, o botão escolhe a foto e, no celular e no tablet, "Tirar foto"
   * aparece ao lado (`camera`; padrão P8).
   */
  capture?: "environment" | "user" | false;
  camera?: boolean;
  maxDimension?: number;
  quality?: number;
  required?: boolean;
  label: string;
  hint?: string;
  className?: string;
  /** Envia o formulário assim que a foto estiver pronta (busca automática). */
  autoSubmit?: boolean;
  /** Recurso indisponível: campo inativo e esmaecido. */
  disabled?: boolean;
  /** Botão pequeno (cabe numa linha) em vez da área grande pontilhada. */
  compact?: boolean;
  /** Com `compact`: botão ainda menor (linhas finas da ficha). */
  dense?: boolean;
  /** Texto enquanto reduz/envia (ex.: "Enviando…"). */
  pendingLabel?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  // A dica do botão grande (ex.: "a busca começa ao escolher") também é lida.
  const hintId = useId();
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Campos escondidos com os ids das fotos que já subiram direto.
  const uploaded = useRef<HTMLInputElement[]>([]);

  function clearUploaded() {
    uploaded.current.forEach((el) => el.remove());
    uploaded.current = [];
    if (inputRef.current) inputRef.current.required = required;
  }

  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const form = input.form;
    const files = Array.from(input.files ?? []);
    setError(null);
    // Mais uma foto da câmera: as que já subiram direto ficam.
    const kept = input.dataset.append === "1" ? uploaded.current.length : 0;
    delete input.dataset.append;
    if (!kept) clearUploaded();
    if (files.length === 0) {
      setPreviews([]);
      return;
    }
    setBusy(true);
    try {
      const transfer = new DataTransfer();
      const urls: string[] = [];
      // Todas as fotos são reduzidas ao mesmo tempo (antes, uma por vez).
      const reducedFiles = await Promise.all(
        files.map((file) => shrink(file, maxDimension, quality)),
      );
      if (onFiles) {
        input.value = "";
        onFiles(reducedFiles);
        return;
      }
      for (const reduced of reducedFiles) {
        transfer.items.add(reduced);
        urls.push(URL.createObjectURL(reduced));
      }
      input.files = transfer.files;
      setPreviews((old) => {
        if (kept) return [...old, ...urls];
        old.forEach((u) => URL.revokeObjectURL(u));
        return urls;
      });
      const total = reducedFiles.reduce((sum, f) => sum + f.size, 0);
      if (form && total > SERVER_MAX_BYTES) {
        // Lote grande demais para a requisição: sobe direto ao armazenamento
        // e o formulário leva só os ids.
        const ids = await uploadDirect(reducedFiles, setProgress);
        if (ids) {
          input.value = "";
          input.required = false;
          for (const [i, id] of ids.entries()) {
            const hidden = document.createElement("input");
            hidden.type = "hidden";
            hidden.name = direct ? "uploadedPhotoId" : name;
            hidden.value = direct
              ? id
              : directFileValue(id, reducedFiles[i].name);
            form.appendChild(hidden);
            uploaded.current.push(hidden);
          }
        }
      }
      if (autoSubmit) form?.requestSubmit();
    } catch (err) {
      console.error("envio da foto falhou", err);
      const detail =
        err instanceof Error && err.message
          ? ` (${err.message.slice(0, 160)})`
          : "";
      setError(`${failedLabel ?? "Falha no envio"}${detail}`);
      input.value = "";
      clearUploaded();
      setPreviews((old) => {
        old.forEach((u) => URL.revokeObjectURL(u));
        return [];
      });
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  const { pending } = useFormStatus();
  // Envio no lugar (sem navegar): avisa a barra de progresso que terminou.
  useFormDoneSignal(pending);
  // Terminou o envio do formulário: os ids já foram usados; a próxima foto
  // começa limpa (sem miniaturas antigas nem ids repetidos).
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending) {
      uploaded.current.forEach((el) => el.remove());
      uploaded.current = [];
      if (inputRef.current) inputRef.current.required = required;
      setPreviews((old) => {
        old.forEach((u) => URL.revokeObjectURL(u));
        return [];
      });
    }
    wasPending.current = pending;
  }, [pending, required]);
  const working = busy || pending;
  const workingText =
    progress !== null && uploadingLabel
      ? uploadingLabel.replace("{percent}", String(progress))
      : pendingLabel;
  const errorLine = error ? (
    <span role="alert" className="block text-xs font-medium text-red-700">
      {error}
    </span>
  ) : null;
  /* O campo de arquivo (invisível) cobre o botão inteiro: o toque cai direto
     nele. No iPad/iPhone, tocar num rótulo com o campo escondido dentro não
     abria o seletor. */
  /* Segundo caminho: se o toque (ou o clique do trackpad do iPad) cair no
     botão e não no campo invisível, o próprio botão abre o seletor. Quando o
     toque já caiu no campo, o navegador abre sozinho e isto não faz nada. */
  const openFromButton = (event: React.MouseEvent<HTMLElement>) => {
    const field = inputRef.current;
    if (!field || field.disabled || working) return;
    if (event.target === field) return;
    field.click();
  };
  // O campo de arquivo invisível cobre o botão inteiro e só ele: o botão
  // recorta o que passar (overflow-hidden). No Safari e no portal instalado
  // no Mac, o campo é mais largo que o botão e roubava o clique do vizinho:
  // a câmera da galeria de fotos do item do book abria o "+" (dono,
  // 10/12/2026).
  const input = (
    <input
      ref={inputRef}
      name={name}
      type="file"
      data-field-inner=""
      accept="image/*"
      capture={capture === false ? undefined : capture}
      multiple={multiple}
      required={required}
      disabled={disabled}
      onChange={onChange}
      aria-label={working && workingText ? workingText : label}
      aria-describedby={hint && !compact ? hintId : undefined}
      title={label}
      className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
    />
  );

  const cameraButton =
    camera && capture === false ? (
      <CameraButton
        compact={plus}
        disabled={disabled || working}
        className={
          compact ? (plus || dense ? "ml-1" : "ml-1.5 min-h-11") : "mt-2 w-full"
        }
        onPhoto={(photo) => {
          if (inputRef.current) addPhotoTo(inputRef.current, photo);
        }}
      />
    ) : null;

  if (compact) {
    const button = (
      <span
        aria-disabled={disabled || working || undefined}
        aria-busy={working || undefined}
        data-photo-button=""
        data-field-box=""
        onClick={openFromButton}
        className={`relative inline-flex shrink-0 items-center overflow-hidden justify-center gap-1.5 rounded-md border font-semibold shadow-sm transition focus-within:ring-2 focus-within:ring-brand-200 ${
          plus
            ? "h-9 w-9 text-sm"
            : dense
              ? "min-h-7 px-2.5 py-0.5 text-xs"
              : "min-h-11 gap-2 rounded-lg px-4 py-2 text-sm"
        } ${
          disabled || working
            ? "pointer-events-none cursor-wait border-zinc-200 bg-zinc-50 text-zinc-500"
            : "cursor-pointer border-brand-300 bg-white text-brand-700 hover:bg-brand-50 active:bg-brand-100"
        } ${className ?? ""}`}
      >
        {working ? (
          <span
            aria-hidden
            className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          />
        ) : (
          <span
            aria-hidden
            className={plus ? "text-lg leading-none" : undefined}
          >
            {plus ? "+" : icon}
          </span>
        )}
        {plus ? null : (
          <span aria-hidden>
            {working && workingText ? workingText : label}
          </span>
        )}
        {input}
      </span>
    );
    return errorLine ? (
      <span className="inline-flex max-w-full flex-col items-end gap-1">
        {button}
        {cameraButton}
        {errorLine}
      </span>
    ) : (
      <>
        {button}
        {cameraButton}
      </>
    );
  }

  return (
    <div className={className}>
      <div
        aria-disabled={disabled || undefined}
        data-photo-button=""
        data-field-box=""
        onClick={openFromButton}
        className={
          disabled
            ? "relative flex cursor-not-allowed flex-col overflow-hidden items-center justify-center gap-1 rounded-lg border-2 border-dashed border-zinc-300 bg-zinc-50 px-3 py-2.5 text-center text-[13px] text-zinc-400 opacity-70"
            : "relative flex cursor-pointer flex-col overflow-hidden items-center justify-center gap-1 rounded-lg border-2 border-dashed border-brand-300 bg-brand-50/60 px-3 py-2.5 text-center text-[13px] text-brand-800 transition focus-within:ring-2 focus-within:ring-brand-200 hover:bg-brand-50 active:bg-brand-100"
        }
      >
        <span aria-hidden className="text-lg leading-none">
          📷
        </span>
        <span aria-hidden className="font-semibold">
          {working ? (workingText ?? "…") : label}
        </span>
        {hint ? (
          <span id={hintId} className="text-xs text-brand-700/80">
            {hint}
          </span>
        ) : null}
        {input}
      </div>
      {cameraButton}
      {errorLine ? <div className="mt-1.5">{errorLine}</div> : null}
      {previews.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {previews.map((src) => (
            <li key={src}>
              {/* eslint-disable-next-line @next/next/no-img-element -- pré-visualização local (blob:) */}
              <img
                src={src}
                alt=""
                className="h-16 w-16 rounded-lg border border-zinc-200 object-cover"
              />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Foto já reduzida acima deste tamanho é reduzida de novo (menor e mais leve). */
const TARGET_BYTES = 1.2 * 1024 * 1024;

/**
 * Lê a imagem: `createImageBitmap` e, se o navegador não conseguir (alguns
 * iPads com HEIC), pela tag <img>, que o Safari decodifica.
 */
async function decodeImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}> {
  try {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return {
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        close: () => URL.revokeObjectURL(url),
      };
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }
}

/**
 * Reduz a foto no aparelho (JPEG, lado maior até `maxDimension`); se ainda
 * passar de ~1,2 MB, reduz mais um pouco (até 3 tentativas). Foto pequena em
 * JPEG/PNG/WebP fica como está; o que o navegador não decodificar vai original.
 */
export async function shrink(
  file: File,
  maxDimension: number,
  quality: number,
) {
  if (file.type && !file.type.startsWith("image/")) return file;
  // Vetor (SVG) não vira foto: vai como está (arte da embalagem).
  if (file.type === "image/svg+xml") return file;
  let image: Awaited<ReturnType<typeof decodeImage>>;
  try {
    image = await decodeImage(file);
  } catch {
    return file;
  }
  try {
    const light = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
    if (
      light &&
      Math.max(image.width, image.height) <= maxDimension &&
      file.size < 600 * 1024
    )
      return file;
    let dimension = maxDimension;
    let q = quality;
    let best: Blob | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const scale = Math.min(
        1,
        dimension / Math.max(image.width, image.height),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      // JPEG não tem transparência: fundo branco (sem isso, o transparente
      // de um PNG, como uma arte, vira preto).
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image.source, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", q),
      );
      if (!blob) break;
      best = blob;
      if (blob.size <= TARGET_BYTES) break;
      dimension = Math.round(dimension * 0.8);
      q = Math.max(0.6, q - 0.1);
    }
    if (!best) return file;
    const name = (file.name || "foto").replace(/\.[^.]+$/, "") + ".jpg";
    return new File([best], name, {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    image.close();
  }
}
