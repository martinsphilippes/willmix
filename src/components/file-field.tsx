"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
} from "react";
import { useFormStatus } from "react-dom";
import { directFileValue } from "@/lib/direct-file";
import { isStaleDeployError } from "@/lib/stale-deploy";
import { CameraButton, addPhotoTo } from "./camera-button";
import {
  DIRECT_MAX_BYTES,
  SERVER_MAX_BYTES,
  uploadDirect,
} from "./direct-upload";
import { useUiTexts } from "./ui-texts";
import { isVideoFile } from "./video-shrink";

/*
 * O campo de arquivo do portal (dono, 21/12/2026; docs/ARQUITETURA.md,
 * "Envio de arquivo sempre direto", padrão P9): é o <input type="file"> de
 * sempre, com três coisas a mais.
 *
 * - Arquivo grande não falha: acima do que a requisição aceita (cerca de
 *   4 MB na Vercel, somando os arquivos do formulário), ele sobe direto ao
 *   armazenamento na hora da escolha, com o andamento à vista, e o formulário
 *   leva só a chave, com o mesmo nome do campo (`files`/`oneFile` no
 *   servidor). Clicou em enviar antes de terminar: o envio sai sozinho no fim.
 * - No celular e no tablet, campo que aceita foto ganha "Tirar foto".
 * - Arquivo acima do teto é recusado antes de subir.
 *
 * `<Input type="file">` já é este campo; nenhum <input type="file"> cru nas
 * telas (teste upload-field-rule).
 */
export function FileField({
  onChange,
  required,
  name,
  camera = true,
  ref,
  ...props
}: Omit<ComponentProps<"input">, "type"> & {
  /** Sem o "Tirar foto" (já há um ao lado). */
  camera?: boolean;
}) {
  const texts = useUiTexts();
  const input = useRef<HTMLInputElement | null>(null);
  const [sent, setSent] = useState<{ key: string; name: string }[]>([]);
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Cada escolha tem a sua vez: a troca no meio do envio descarta a anterior.
  const turn = useRef(0);
  const submitAfter = useRef<{ by: HTMLElement | null } | null>(null);

  // Formulário enviado: a chave já foi usada, e o campo recomeça vazio.
  const { pending } = useFormStatus();
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending) setSent([]);
    wasPending.current = pending;
  }, [pending]);

  const change = async (event: ChangeEvent<HTMLInputElement>) => {
    onChange?.(event);
    const field = event.currentTarget;
    const mine = ++turn.current;
    submitAfter.current = null;
    // Mais uma foto da câmera: as que já subiram ficam.
    const more = field.dataset.append === "1";
    delete field.dataset.append;
    if (!more) setSent([]);
    setError(null);
    setPercent(null);
    field.setCustomValidity("");
    const files = Array.from(field.files ?? []);
    if (!files.length || !name) return;
    // Campo só de vídeo: o que não é vídeo é recusado na escolha.
    if (acceptsOnlyVideo(props.accept) && !files.every(isVideoFile)) {
      field.value = "";
      setError(texts.notVideo);
      return;
    }
    if (files.some((f) => f.size > DIRECT_MAX_BYTES)) {
      field.value = "";
      setError(
        texts.tooBig.replace("{max}", String(DIRECT_MAX_BYTES / 1_000_000)),
      );
      return;
    }
    if (formBytes(field) <= SERVER_MAX_BYTES) return;
    // Enquanto sobe, o formulário não sai (ver `onInvalid`).
    field.setCustomValidity(texts.uploading.replace("{percent}", "0"));
    setPercent(0);
    try {
      const keys = await uploadDirect(files, (p) => {
        if (turn.current === mine) setPercent(p);
      });
      if (turn.current !== mine) return;
      field.setCustomValidity("");
      if (keys) {
        field.value = "";
        const added = keys.map((key, i) => ({ key, name: files[i].name }));
        setSent((old) => (more ? [...old, ...added] : added));
      }
      const waiting = submitAfter.current as { by: HTMLElement | null } | null;
      submitAfter.current = null;
      // Depois de a tela trazer as chaves para o formulário.
      if (waiting)
        window.setTimeout(() => field.form?.requestSubmit(waiting.by), 0);
    } catch (err) {
      if (turn.current !== mine) return;
      console.error("envio direto do arquivo falhou", err);
      field.setCustomValidity("");
      field.value = "";
      // Portal atualizado com a tela aberta: escolher de novo não resolve.
      setError(isStaleDeployError(err) ? texts.stale : texts.failed);
    } finally {
      if (turn.current === mine) setPercent(null);
    }
  };

  const photo = acceptsPhoto(props.accept);
  return (
    <>
      <input
        {...props}
        ref={(el) => {
          input.current = el;
          if (typeof ref === "function") return ref(el);
          if (ref) ref.current = el;
        }}
        type="file"
        name={name}
        required={required && !sent.length}
        onChange={change}
        onInvalid={(event) => {
          if (percent === null) return props.onInvalid?.(event);
          // Ainda subindo: em vez do balão do navegador, espera e envia.
          event.preventDefault();
          const active = document.activeElement;
          submitAfter.current = {
            by:
              active instanceof HTMLButtonElement && active.type === "submit"
                ? active
                : null,
          };
        }}
      />
      {camera && photo ? (
        <CameraButton
          className="mt-1"
          disabled={props.disabled || percent !== null}
          onPhoto={(file) => {
            if (input.current) addPhotoTo(input.current, file);
          }}
        />
      ) : null}
      {sent.map((file) => (
        <input
          key={file.key}
          type="hidden"
          name={name}
          value={directFileValue(file.key, file.name)}
          data-direct-file=""
        />
      ))}
      {percent !== null || sent.length || error ? (
        <span
          role={error ? "alert" : "status"}
          className={`mt-1 block text-xs ${error ? "font-medium text-red-700" : "text-zinc-600"}`}
          data-file-status={error ? "error" : percent !== null ? "up" : "ready"}
        >
          {error ??
            (percent !== null
              ? texts.uploading.replace("{percent}", String(percent))
              : `${texts.ready} ${sent.map((f) => f.name).join(", ")}`)}
        </span>
      ) : null}
    </>
  );
}

/** Tudo o que este formulário levaria de arquivo na requisição. */
function formBytes(field: HTMLInputElement): number {
  const inputs = field.form
    ? Array.from(field.form.elements).filter(
        (el): el is HTMLInputElement =>
          el instanceof HTMLInputElement && el.type === "file" && !!el.name,
      )
    : [field];
  return inputs.reduce(
    (sum, el) =>
      sum + Array.from(el.files ?? []).reduce((s, f) => s + f.size, 0),
    0,
  );
}

/** Todos os tipos do campo são de vídeo. */
export function acceptsOnlyVideo(accept: string | undefined): boolean {
  return (
    !!accept && accept.split(",").every((x) => x.trim().startsWith("video/"))
  );
}

export function acceptsPhoto(accept: string | undefined): boolean {
  return !!accept && /image\/(\*|jpeg)/.test(accept);
}
