/*
 * O que o Modo Sugestão lê da tela (docs/SUGESTOES.md): qual parte está
 * embaixo do ponteiro e o identificador dela. Só no navegador.
 */

/** Marca do próprio modo (cobertura, aviso, caixa): fora da escolha e da foto. */
export const SUGGESTION_UI = "[data-suggestion-ui]";

/** Partes que se destacam: um ícone ou um trecho de texto sobe até uma delas. */
const PARTS =
  "div, section, article, header, footer, main, aside, nav, form, fieldset, dialog, table, thead, tr, td, th, ul, ol, li, h1, h2, h3, h4, p, label, a, button, input, select, textarea, summary, details, img, video, iframe, canvas";

/** A parte da tela num ponto, sem contar a cobertura do modo. */
export function partAt(x: number, y: number): HTMLElement | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (el.closest(SUGGESTION_UI)) continue;
    const part = el.closest<HTMLElement>(PARTS);
    if (part) return part;
  }
  return null;
}

/** Id que o React inventa a cada abertura da tela não identifica nada. */
const stableId = (id: string) => /^[A-Za-z][\w-]*$/.test(id);
const quote = (value: string) =>
  `"${value.replace(/["\\]/g, "\\$&").replace(/\n/g, "\\a ")}"`;

/** Um pedaço do seletor: a tag com o id, um `data-*` ou a posição. */
function step(el: Element): string {
  const tag = el.localName;
  if (el.id && stableId(el.id)) return `${tag}#${el.id}`;
  const data = Array.from(el.attributes).find(
    (a) => /^data-[a-z][\w-]*$/.test(a.name) && a.value.length <= 60,
  );
  const base = data
    ? `${tag}[${data.name}${data.value ? `=${quote(data.value)}` : ""}]`
    : tag;
  const siblings = Array.from(el.parentElement?.children ?? []).filter(
    (s) => s.localName === tag,
  );
  return siblings.length > 1
    ? `${base}:nth-of-type(${siblings.indexOf(el) + 1})`
    : base;
}

/**
 * O identificador da parte: o menor caminho, de baixo para cima, que acha só
 * ela na tela (`document.querySelector` volta nela).
 */
export function selectorOf(el: Element): string {
  const path: string[] = [];
  for (let at: Element | null = el; at; at = at.parentElement) {
    path.unshift(step(at));
    const selector = path.join(" > ");
    if (document.querySelectorAll(selector).length === 1) return selector;
  }
  return path.join(" > ");
}

/** A abertura da tag, com as classes e os atributos, sem o conteúdo. */
export function openingTag(el: Element): string {
  const copy = el.cloneNode(false) as Element;
  // O que foi digitado num campo não vai junto; a foto já mostra.
  copy.removeAttribute("value");
  return copy.outerHTML.replace(/<\/[\w-]+>$/, "").slice(0, 1000);
}

export const partText = (el: HTMLElement) =>
  (el.innerText || el.getAttribute("aria-label") || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1000);

/** Quem rola embaixo do ponteiro (a tabela, a barra lateral), ou a página. */
export function scrollerAt(from: Element | null, dx: number, dy: number) {
  for (let el = from; el && el !== document.body; el = el.parentElement) {
    const style = getComputedStyle(el);
    const y = dy && /auto|scroll/.test(style.overflowY);
    const x = dx && /auto|scroll/.test(style.overflowX);
    if (
      (y && el.scrollHeight > el.clientHeight) ||
      (x && el.scrollWidth > el.clientWidth)
    )
      return el;
  }
  return window;
}

/** O espaço escreve ou comanda aqui: segurar não liga o modo. */
export const usesSpace = (el: EventTarget | null) =>
  el instanceof Element &&
  !!el.closest(
    "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file]), textarea, select, video, audio, iframe, [contenteditable]:not([contenteditable=false]), [role=combobox], [role=textbox], [role=listbox], [role=menu]",
  );

/** O toque curto no espaço aciona este controle (fica como sempre). */
export const spaceActivates = (el: EventTarget | null) =>
  el instanceof Element &&
  !!el.closest("button, summary, input, [role=button], [role=tab]");

export interface SuggestionPhotos {
  page: Blob;
  element: Blob | null;
}

const jpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.82));

/** A foto do que está à vista e o recorte da parte escolhida. */
export async function photograph(
  rect: DOMRect,
): Promise<SuggestionPhotos | null> {
  const { snapdom } = await import("@zumer/snapdom");
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  const shot = await snapdom(document.documentElement, {
    clip: "viewport",
    dpr: 1,
    scale,
    backgroundColor: "#ffffff",
    exclude: [SUGGESTION_UI],
    excludeMode: "remove",
  });
  const page = await shot.toCanvas();
  const pageBlob = await jpeg(page);
  if (!pageBlob) return null;
  const ratio = page.width / window.innerWidth;
  const left = Math.max(0, rect.left);
  const top = Math.max(0, rect.top);
  const width = Math.min(window.innerWidth, rect.right) - left;
  const height = Math.min(window.innerHeight, rect.bottom) - top;
  if (width < 1 || height < 1) return { page: pageBlob, element: null };
  const cut = document.createElement("canvas");
  cut.width = Math.round(width * ratio);
  cut.height = Math.round(height * ratio);
  cut
    .getContext("2d")
    ?.drawImage(
      page,
      left * ratio,
      top * ratio,
      cut.width,
      cut.height,
      0,
      0,
      cut.width,
      cut.height,
    );
  return { page: pageBlob, element: await jpeg(cut) };
}
