"use client";

import { useUiTexts } from "./ui-texts";
import { useTouch } from "./use-touch";

/**
 * "Tirar foto", ao lado de todo campo que aceita foto (dono, 21/12/2026,
 * padrão P8): só no celular e no tablet. Abre a câmera de trás e entrega a
 * foto ao campo, que segue o caminho de sempre. No computador, nada aparece.
 */
export function CameraButton({
  onPhoto,
  disabled = false,
  compact = false,
  className,
}: {
  onPhoto: (photo: File) => void;
  disabled?: boolean;
  /** Só o ícone (ao lado do "+" da linha). */
  compact?: boolean;
  className?: string;
}) {
  const texts = useUiTexts();
  const touch = useTouch();
  if (!touch) return null;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-md border border-brand-300 bg-white font-semibold text-brand-700 ${
        compact ? "h-9 w-9 text-base" : "min-h-9 px-3 py-1.5 text-sm"
      } ${disabled ? "pointer-events-none opacity-60" : ""} ${className ?? ""}`}
      data-camera-button=""
    >
      <span aria-hidden>📷</span>
      {compact ? null : <span aria-hidden>{texts.camera}</span>}
      {/* Cobre o botão: no iPhone e no iPad, o toque precisa cair no campo. */}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled}
        aria-label={texts.camera}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        onChange={(event) => {
          const photo = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (photo) onPhoto(photo);
        }}
      />
    </span>
  );
}

/**
 * Põe a foto da câmera no campo, junto das que já estavam se ele aceita
 * várias (`data-append` avisa o campo de que as anteriores ficam).
 */
export function addPhotoTo(input: HTMLInputElement, photo: File) {
  const list = new DataTransfer();
  if (input.multiple)
    for (const file of Array.from(input.files ?? [])) list.items.add(file);
  list.items.add(photo);
  input.files = list.files;
  if (input.multiple) input.dataset.append = "1";
  input.dispatchEvent(new Event("change", { bubbles: true }));
}
