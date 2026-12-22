/*
 * Textos do produto na Nova solicitação: fotos do cadastro e anexos.
 * `pt` é a fonte; `en` e `zh` têm exatamente as mesmas chaves.
 */
export const pt = {
  "lookup.fill.photos": "Fotos do cadastro",
  "lookup.fill.photosNone": "Este produto ainda não tem fotos no cadastro.",
  "lookup.fill.attachmentsHint":
    "Fotos, desenhos ou arquivos do produto que você procura (ajudam a Wellmix a encontrar fornecedores).",
};
export const en: Record<keyof typeof pt, string> = {
  "lookup.fill.photos": "Catalog photos",
  "lookup.fill.photosNone": "This product has no photos in the catalog yet.",
  "lookup.fill.attachmentsHint":
    "Photos, drawings or files of the product you are looking for (they help Wellmix find suppliers).",
};
export const zh: Record<keyof typeof pt, string> = {
  "lookup.fill.photos": "档案照片",
  "lookup.fill.photosNone": "该产品档案中还没有照片。",
  "lookup.fill.attachmentsHint":
    "您要找的产品的照片、图纸或文件（帮助 Wellmix 寻找供应商）。",
};
