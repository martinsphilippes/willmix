"use client";

import { useEffect, useState } from "react";
import { GalleryDialog, type GalleryPhoto } from "./photo-gallery";

/*
 * Foto igual em todo lugar (dono, 21/12/2026; docs/ARQUITETURA.md, "Foto
 * igual em todo lugar", padrão P8): passar o mouse mostra a prévia grande
 * (photo-hover-preview.tsx) e tocar abre a galeria, com as fotos da mesma
 * linha da tabela ou do mesmo bloco. Um ouvinte só, no layout do portal:
 * toda <img> de /api/files ganha a galeria sem mudar a tela que a desenha.
 *
 * Fica de fora a foto que já é um botão (a miniatura do PhotoGallery, a
 * escolha de um produto), a opção de uma lista, o rótulo de um campo e a
 * foto do cartão que leva a uma página (fora de tabela). Na tabela, quem
 * leva ao item é o nome (P16) e a foto abre a galeria.
 */

const NOT_A_PHOTO =
  "button, label, [role=option], [role=button], [data-photo-no-gallery], dialog[data-gallery], dialog:not([open])";
/** Onde a procura pelas outras fotos do mesmo bloco para. */
const BLOCK = "section, article, form, dialog, aside, main, [role=dialog]";

const fileId = (src: string): string | null => {
  try {
    const path = new URL(src, location.href).pathname;
    return /^\/api\/files\/([A-Za-z0-9_-]{1,64})$/.exec(path)?.[1] ?? null;
  } catch {
    return null;
  }
};

const idOf = (img: HTMLImageElement) => fileId(img.getAttribute("src") ?? "");

function opensGallery(img: HTMLImageElement): boolean {
  if (!idOf(img) || img.closest(NOT_A_PHOTO)) return false;
  const link = img.closest("a[href]");
  if (!link) return true;
  return !!fileId(link.getAttribute("href") ?? "") || !!img.closest("td, th");
}

const photosIn = (root: Element) =>
  Array.from(root.querySelectorAll("img")).filter(opensGallery);

function groupOf(img: HTMLImageElement): HTMLImageElement[] {
  const marked = img.closest("[data-photo-group]");
  if (marked) return photosIn(marked);
  const row = img.closest("tr");
  // Só as fotos desta linha, não as de uma tabela aberta dentro dela.
  if (row) return photosIn(row).filter((p) => p.closest("tr") === row);
  for (let el = img.parentElement; el; el = el.parentElement) {
    const found = photosIn(el);
    if (found.length > 1 || el.matches(BLOCK)) return found;
  }
  return [img];
}

interface Open {
  photos: GalleryPhoto[];
  start: number;
  name: string;
}

export function PhotoTapGallery({
  labels,
}: {
  /** `count` com {n}. */
  labels: { title: string; close: string; open: string; count: string };
}) {
  const [open, setOpen] = useState<Open | null>(null);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      // Abrir em outra aba (Ctrl, botão do meio) segue como sempre.
      if (event.button !== 0 || event.metaKey || event.ctrlKey) return;
      if (event.shiftKey || event.altKey) return;
      const img = event.target;
      if (!(img instanceof HTMLImageElement) || !opensGallery(img)) return;
      event.preventDefault();
      event.stopPropagation();
      const seen = new Map<string, GalleryPhoto>();
      for (const photo of groupOf(img)) {
        const id = idOf(photo)!;
        if (!seen.has(id)) seen.set(id, { id, label: photo.alt || null });
      }
      const id = idOf(img)!;
      if (!seen.has(id)) seen.set(id, { id, label: img.alt || null });
      const photos = [...seen.values()];
      const product = img
        .closest("tr")
        ?.querySelector("[data-item-name]")
        ?.textContent?.trim();
      setOpen({
        photos,
        start: photos.findIndex((p) => p.id === id),
        name: product || img.alt || labels.title,
      });
    };
    // Antes de qualquer outro clique: o do link, o da linha e o do React.
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [labels.title]);

  if (!open) return null;
  return (
    <GalleryDialog
      photos={open.photos}
      start={open.start}
      name={open.name}
      labels={{
        close: labels.close,
        open: labels.open,
        count: labels.count.replace("{n}", String(open.photos.length)),
      }}
      onClose={() => setOpen(null)}
    />
  );
}
