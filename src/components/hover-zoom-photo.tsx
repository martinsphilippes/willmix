import { cx } from "./ui";

/**
 * Miniatura da foto do produto nas opções de busca e nas linhas (dono,
 * 19/11/2026). Ao passar o mouse, a prévia grande é a do portal inteiro
 * (photo-hover-preview.tsx, padrão P8). Sem foto, um quadro vazio do mesmo
 * tamanho, para os nomes ficarem alinhados.
 */
export function HoverZoomPhoto({
  photoId,
  className,
  size = "h-10 w-10",
}: {
  photoId: string | null;
  className?: string;
  size?: string;
}) {
  if (!photoId)
    return (
      <span
        aria-hidden
        className={cx(
          size,
          "shrink-0 rounded-md border border-dashed border-zinc-200 bg-zinc-50",
          className,
        )}
        data-hover-zoom-empty
      />
    );
  return (
    <span className={cx("relative shrink-0", className)} data-hover-zoom>
      {/* eslint-disable-next-line @next/next/no-img-element -- arquivo privado servido por /api/files com sessão */}
      <img
        src={`/api/files/${photoId}`}
        alt=""
        loading="lazy"
        className={cx(
          size,
          "rounded-md border border-zinc-200 bg-white object-cover",
        )}
        data-hover-zoom-thumb
      />
    </span>
  );
}
