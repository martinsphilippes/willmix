import type { Locale } from "@/lib/db/schema";

/*
 * Tradução automática da tela (dono, 02/12/2026; docs/TRANSLATION.md): tudo
 * o que foi digitado no portal (nome e descrição de produto, observações,
 * respostas, textos das planilhas) aparece no idioma de quem vê. O navegador
 * junta os textos da tela, o servidor traduz pela IA uma vez e guarda; da
 * segunda vez em diante a tradução sai do banco.
 *
 * Módulo puro (sem banco nem navegador): o componente da tela, a rota e os
 * testes usam as mesmas regras.
 */

/** Texto mais longo que vai para a tradução (o resto fica como está). */
export const AUTO_TRANSLATE_MAX_CHARS = 2000;

/** Quantos textos numa chamada à rota. */
export const AUTO_TRANSLATE_BATCH = 60;

const CJK = /[぀-ヿ㐀-䶿一-鿿가-힯]/u;
const LATIN_WORD = /[A-Za-zÀ-ÿ]{2,}/;

/**
 * Molde do texto: espaços juntados e cada número trocado por uma marca
 * (⟦0⟧, ⟦1⟧…), para "Faltam 2 h" e "Faltam 3 h" serem uma tradução só. A
 * tradução volta com as marcas, e os números do texto entram no lugar.
 */
export function textTemplate(text: string): {
  template: string;
  numbers: string[];
} {
  const numbers: string[] = [];
  const template = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\d+(?:[.,]\d+)*/g, (n) => {
      numbers.push(n);
      return `⟦${numbers.length - 1}⟧`;
    });
  return { template, numbers };
}

/** Os números de volta no lugar das marcas; marca que sumiu: null. */
export function fillTemplate(
  translated: string,
  numbers: readonly string[],
): string | null {
  let ok = true;
  const out = translated.replace(/⟦(\d+)⟧/g, (_, i: string) => {
    const n = numbers[Number(i)];
    if (n === undefined) ok = false;
    return n ?? "";
  });
  // A tradução precisa manter todos os números do texto.
  for (let i = 0; i < numbers.length; i++)
    if (!translated.includes(`⟦${i}⟧`)) ok = false;
  return ok ? out : null;
}

/**
 * Vale mandar para a tradução? Precisa ter palavras: código ("WX25267",
 * "40HC", "PO-2026/12"), número, data, e-mail e link ficam como estão.
 */
export function isTranslatable(text: string): boolean {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length < 2 || t.length > AUTO_TRANSLATE_MAX_CHARS) return false;
  const noLinks = t
    .replace(/\bhttps?:\/\/\S+/gi, " ")
    .replace(/\S+@\S+\.\S+/g, " ");
  if (CJK.test(noLinks)) return true;
  if (!LATIN_WORD.test(noLinks)) return false;
  // Uma "palavra" só, com dígito ou sem minúscula e curta: é código.
  const words = noLinks.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    const w = words[0];
    if (/\d/.test(w)) return false;
    if (w.length <= 3) return false;
  }
  return true;
}

const PT_WORDS = new Set(
  "de da do das dos para com não nao que os as é um uma em no na nos nas por mais pelo pela se ao à são sem até seu sua também já está foi ser ou como quando onde este esta isso aqui caixa peças produto pedido preço cor cores tamanho".split(
    " ",
  ),
);
const EN_WORDS = new Set(
  "the and of to with for is in on at by from this that are be or as it an not no yes was will can have has box pieces product order price color colors size".split(
    " ",
  ),
);

/**
 * Palpite do idioma, só para não mandar à IA o que já está no idioma de quem
 * vê. "zh" com ideogramas e sem palavras latinas; "pt" ou "en" por palavras
 * comuns, quando há pelo menos duas e uma língua ganha com folga. Sem
 * certeza: null (a IA decide).
 */
export function guessLocale(text: string): Locale | null {
  const hasCjk = CJK.test(text);
  const latin = text.match(/[A-Za-zÀ-ÿ]+/g) ?? [];
  const longLatin = latin.filter((w) => w.length >= 2);
  if (hasCjk) return longLatin.length === 0 ? "zh" : null;
  let pt = 0;
  let en = 0;
  for (const w of longLatin.map((x) => x.toLowerCase())) {
    if (PT_WORDS.has(w)) pt++;
    if (EN_WORDS.has(w)) en++;
  }
  if (/[ãõçáéíóúâêô]/i.test(text)) pt += 2;
  if (pt >= 2 && pt >= en * 3) return "pt";
  if (en >= 2 && en >= pt * 3) return "en";
  return null;
}

/**
 * O texto vai para a tradução de quem vê em `locale`? Precisa ser traduzível
 * e não parecer já estar nesse idioma. Para quem vê em português (dono,
 * 02/12/2026) só vai o que é claramente de outro idioma: chinês (qualquer
 * ideograma) ou inglês pelo palpite. O português e o texto sem certeza ficam
 * como estão, e a tela toda em português não chama /api/translate.
 */
export function wantsTranslation(text: string, locale: Locale): boolean {
  if (!isTranslatable(text)) return false;
  const guess = guessLocale(text);
  if (guess === locale) return false;
  if (locale !== "pt") return true;
  return guess === "en" || guess === "zh" || CJK.test(text);
}

/** Chave do cache no banco: o idioma de destino e o molde. */
export function cacheKeyInput(target: Locale, template: string): string {
  return `${target}\n${template}`;
}
