import type { PhotoKind } from "@/lib/db";
import { LANE_KEYS } from "@/lib/purchase-lanes";
import { COMMERCIAL_KEY } from "@/lib/inspection-sheet";

/*
 * O mapa das fotos e dos vídeos do produto (dono, 23/12/2026;
 * docs/PRODUCT_MEDIA.md): cada lugar do processo em que uma imagem ou um
 * vídeo do produto entra, e o tipo dele na aba Fotos do produto. Ponto novo
 * de envio entra aqui (ou na lista dos que não são do produto): o teste
 * `product-media-rule` reprova o que ficar de fora.
 */

/** Os tipos, na ordem da tela. */
export const MEDIA_GROUPS = [
  "commercial",
  "hd",
  "real",
  "scale",
  "water",
  "product",
  "colors",
  "measure",
  "packaging",
  "label",
  "cartons",
  "battery",
  "art",
  "video",
  "evidence",
  "other",
] as const;
export type MediaGroup = (typeof MEDIA_GROUPS)[number];

/**
 * As fotos que a Ficha mestre acompanha (dono, 23/12/2026: "Troca as 5"): só
 * as que o processo já coleta. A que falta avisa e não segura o pedido.
 */
export const MASTER_PHOTOS = ["scale", "hd", "packaging", "label"] as const;

/** Tipo do cadastro de quem envia à mão. A etiqueta só chega pela Inspeção. */
export const MASTER_PHOTO_KIND: Record<
  (typeof MASTER_PHOTOS)[number],
  PhotoKind | null
> = { scale: "weight_scale", hd: "hd", packaging: "packaging", label: null };

/**
 * Fora da Ficha mestre (dono, 23/12/2026): o arquivo continua no produto, num
 * quadro recolhido à parte, para nada se perder.
 */
export const OUTSIDE_MASTER: readonly MediaGroup[] = [
  "real",
  "measure",
  "cartons",
  "battery",
];

/** Os outros tipos que o processo sempre junta: a tela diz o que falta. */
export const EXPECTED_GROUPS: readonly MediaGroup[] = [
  "commercial",
  "art",
  "video",
];

/** De onde o arquivo veio. */
export const MEDIA_SOURCES = [
  "sankhya",
  "registration",
  "wanted",
  "book",
  "selection",
  "preorder",
  "sampling",
  "quote",
  "packagingStep",
  "artwork",
  "photoRequest",
  "sample",
  "sampleBoxes",
  "inspection",
  "realMedia",
  "showroom",
  "divergence",
  "chat",
  "marketing",
  "order",
] as const;
export type MediaSource = (typeof MEDIA_SOURCES)[number];

/** Fotos do cadastro (`product_photos.kind`). Nulo: não é imagem do produto. */
export const PHOTO_KIND_GROUP: Record<PhotoKind, MediaGroup | null> = {
  original: "product",
  commercial: "commercial",
  dimension_front: "measure",
  dimension_side: "measure",
  dimension_depth: "measure",
  dimension_height: "measure",
  dimension_scale: "measure",
  dimension_other: "measure",
  weight_scale: "scale",
  packaging: "packaging",
  other: "other",
  angle: "product",
  // Cartão de visita do fornecedor e imagem de referência não são o produto.
  business_card: null,
  prompt: null,
  supplier: "product",
  hd: "hd",
  die_cut: "art",
  real: "real",
};

/** Itens dos passos do pedido, pela chave sem o produto (`baseKeyOf`). */
export const STEP_KEY_GROUP: Record<string, [MediaGroup, MediaSource] | null> =
  {
    [LANE_KEYS.dieCut]: ["art", "packagingStep"],
    [LANE_KEYS.hdPhoto]: ["hd", "packagingStep"],
    [LANE_KEYS.art]: ["art", "artwork"],
    [LANE_KEYS.artFinal]: ["art", "artwork"],
    [LANE_KEYS.samplePhotoScale]: ["scale", "sample"],
    [LANE_KEYS.samplePhotoWater]: ["water", "sample"],
    [LANE_KEYS.samplePhotoPackage]: ["packaging", "sample"],
    [LANE_KEYS.sampleVideo]: ["video", "sample"],
    // Aposentadas em 21 e 22/12/2026: o que foi enviado continua no produto.
    [LANE_KEYS.samplePhotoBox]: ["cartons", "sample"],
    [LANE_KEYS.samplePhotoOut]: ["product", "sample"],
    [LANE_KEYS.samplePhotoNumbered]: ["cartons", "sample"],
    // Fotos antigas do passo Inspeção (até 30/11/2026).
    photo_unpacked: ["product", "inspection"],
    photo_packed: ["packaging", "inspection"],
    photo_scale: ["scale", "inspection"],
    production_video: ["video", "inspection"],
    // Documentos, mesmo quando enviados como imagem.
    [LANE_KEYS.certificate]: null,
    [LANE_KEYS.memorial]: null,
  };

/** As que recebem vários arquivos: os outros não são versões antigas. */
export const MULTI_FILE_KEYS: readonly string[] = [
  LANE_KEYS.dieCut,
  LANE_KEYS.hdPhoto,
];

/** Grupos de foto do relatório de inspeção (os de hoje e os antigos). */
export const INSPECTION_SLOT_GROUP: Record<string, MediaGroup> = {
  scale_unpacked: "scale",
  package_sides: "packaging",
  assortment: "colors",
  package_label: "label",
  master_dun: "cartons",
  inner_dun: "cartons",
  battery_closure: "battery",
  video: "video",
  [COMMERCIAL_KEY]: "commercial",
};

/** O grupo antigo do relatório (30/11 a 20/12/2026), pelo nome dele. */
export function inspectionGroup(slot: string): MediaGroup {
  const known = INSPECTION_SLOT_GROUP[slot];
  if (known) return known;
  if (slot.includes("scale")) return "scale";
  if (slot.startsWith("packed") || slot.startsWith("package"))
    return "packaging";
  if (slot.startsWith("master") || slot.startsWith("inner")) return "cartons";
  return "product";
}

const mimeOf = (mime: string | null | undefined) => (mime ?? "").toLowerCase();
export const isVideo = (mime: string | null | undefined) =>
  mimeOf(mime).startsWith("video/");
export const isImage = (mime: string | null | undefined) =>
  mimeOf(mime).startsWith("image/");

/** Entra na coleção: imagem e vídeo; na arte e na faca, também PDF e afins. */
export const showsMedia = (group: MediaGroup, mime: string) =>
  isImage(mime) || isVideo(mime) || group === "art" || group === "hd";

/** Todo vídeo fica em Vídeos, venha de onde vier (menos o de uma ocorrência). */
export const finalGroup = (group: MediaGroup, mime: string): MediaGroup =>
  isVideo(mime) && group !== "evidence" ? "video" : group;
