import type {
  Requirement,
  RequirementTemplate,
  RequirementType,
  Role,
  StageStatus,
} from "@/lib/db/schema";
import { titleWithName } from "@/lib/placeholder-name";

/*
 * Pedido de compra das solicitações ao fornecedor (docs/PURCHASE_ORDER.md):
 * regras puras das três raias que correm em paralelo na etapa "Preparação,
 * arte e certificação", item a item do pedido.
 *
 * - Fornecedor: checklist da linha do produto (padrão: faca e foto em alta),
 *   MOQ e prazo de produção confirmados.
 * - Agência de arte: arte do produto (SLA em dias), validação da Wellmix
 *   (aprova ou devolve, com SLA), arte final com o selo depois do certificado.
 * - Certificadora (OCP, Inmetro): certificado do produto, só quando a linha
 *   do produto exige certificação (mapa do processo, passo P6). O produto que
 *   já tem certificação válida pelo período do pedido não renova (P8).
 * - Cadastro e fiscal (Wellmix): NCM validado e ficha mestre completa do
 *   produto (P9/P14), conferidos sozinhos pelo sistema.
 *
 * A sequência segue o mapa do processo (docs/PURCHASE_ORDER.md, "Sequência"):
 * a arte espera a faca e a foto em alta; a arte final espera a arte validada e
 * o certificado; o contrato só começa com todas as raias concluídas; o sinal
 * (ou a conta corrente) vem depois das duas assinaturas e libera a produção.
 *
 * Cada requisito leva o item do pedido na chave (`base__itemId`).
 */

export const LANE_SEPARATOR = "__";

export const laneKey = (base: string, itemId: string) =>
  `${base}${LANE_SEPARATOR}${itemId}`;

/** A parte da chave antes do item (`art__abc` → `art`). */
export const baseKeyOf = (key: string) => key.split(LANE_SEPARATOR)[0];

/** O item do pedido da chave, ou nulo para os requisitos do pedido inteiro. */
export function itemIdOf(key: string): string | null {
  const i = key.indexOf(LANE_SEPARATOR);
  return i < 0 ? null : key.slice(i + LANE_SEPARATOR.length);
}

export const LANE_KEYS = {
  dieCut: "die_cut",
  hdPhoto: "hd_photo",
  moq: "moq_confirmed",
  leadTime: "lead_time_confirmed",
  art: "art",
  artReview: "art_review",
  certificate: "certificate",
  /**
   * Memorial de certificação do produto (dono, 06/12/2026): a Wellmix
   * completa os dados que a certificadora pede (src/lib/cert-memorial.ts),
   * junto do certificado.
   */
  memorial: "cert_memorial_item",
  artFinal: "art_final",
  /**
   * Artwork baixado pelo Supplier (dono, 17/12/2026; docs/FLOW_MENU.md,
   * "Contrato antes da Embalagem"): o sistema conclui quando o fornecedor do
   * pedido baixa o artwork do produto (a arte, ou a arte com o selo quando
   * existe). Com ele e o sinal pago, a Pré-produção começa.
   */
  artDownloaded: "art_downloaded",
  ncmValidated: "ncm_validated",
  sheetComplete: "sheet_complete",
  /**
   * Data da retirada por produto (18/12/2026). Aposentada (dono,
   * 22/12/2026): a data é uma por pedido, nos dados do pedido para o booking
   * (`order_shipping.pickupDate`). Fica só para ler o que já foi gravado.
   */
  samplePickup: "sample_pickup",
  /**
   * Fotos da amostra de cada produto e a aprovação (dono, 20/12/2026;
   * docs/SAMPLE_FLOW.md, "Fotos da amostra e aprovação"): no pedido de
   * amostras, o fornecedor carrega a foto da caixa (obrigatória) e, se
   * quiser, a do produto fora da caixa; na amostra emergencial, a foto do
   * produto na balança, a foto na balança com água (se houver, para validar
   * os ml) e o vídeo do produto. A Wellmix (ou o GP do book) aprova a
   * amostra, ou reprova com o motivo e a foto volta para o fornecedor. Sem
   * a aprovação de todos os produtos, o passo seguinte não abre.
   * Ajuste do dono (20/12/2026, "Fotos pedidas na amostra"): a emergencial
   * de sempre pede as mesmas da emergencial e a foto da embalagem. A foto da
   * caixa, a de fora da caixa e (dono, 22/12/2026) a das caixas numeradas
   * não são mais pedidas: a de cada caixa vem da Montagem de caixas.
   */
  samplePhotoBox: "sample_photo_box",
  samplePhotoOut: "sample_photo_out",
  samplePhotoScale: "sample_photo_scale",
  samplePhotoWater: "sample_photo_water",
  samplePhotoNumbered: "sample_photo_numbered",
  samplePhotoPackage: "sample_photo_package",
  sampleVideo: "sample_video",
  sampleReview: "sample_review",
} as const;

/** O que o fornecedor envia de cada produto da amostra, para a aprovação. */
export const SAMPLE_MEDIA_KEYS = [
  LANE_KEYS.samplePhotoBox,
  LANE_KEYS.samplePhotoOut,
  LANE_KEYS.samplePhotoScale,
  LANE_KEYS.samplePhotoWater,
  LANE_KEYS.samplePhotoNumbered,
  LANE_KEYS.samplePhotoPackage,
  LANE_KEYS.sampleVideo,
] as const;
/** O que a aprovação espera (o obrigatório de cada tipo de amostra). */
const SAMPLE_REQUIRED_MEDIA: readonly string[] = [
  LANE_KEYS.samplePhotoScale,
  LANE_KEYS.samplePhotoPackage,
  LANE_KEYS.sampleVideo,
];
export const isSampleMediaKey = (key: string) =>
  !!itemIdOf(key) &&
  (SAMPLE_MEDIA_KEYS as readonly string[]).includes(baseKeyOf(key));

/**
 * Sinal pago ao fornecedor ou conta corrente (passos P12?/P12 do mapa): item
 * do contrato, depois das duas assinaturas. Segura a produção.
 */
export const DOWN_PAYMENT_KEY = "down_payment";
const SIGNED_WELLMIX = "order_signed_wellmix";
const SIGNED_SUPPLIER = "order_signed_supplier";

/**
 * Pedido de amostras (contrato secundário, mapa P17, docs/SAMPLE_ORDER.md):
 * a Wellmix define (gera o pedido ou marca "sem amostras") antes de assinar
 * o contrato; o fornecedor aceita o pedido de amostras à parte.
 */
export const SAMPLE_ORDER_KEY = "sample_order";
export const SAMPLE_ORDER_SUPPLIER_KEY = "sample_order_supplier";
export const SAMPLE_ORDER_KEYS: readonly string[] = [
  SAMPLE_ORDER_KEY,
  SAMPLE_ORDER_SUPPLIER_KEY,
];
export const isSampleOrderKey = (key: string) =>
  SAMPLE_ORDER_KEYS.includes(key);

/*
 * Inspeção do pedido de compra (mapa, R3/R4?; docs/PRODUCTION.md, "Sequência
 * da inspeção"): fotos, peso e vídeo da produção do fornecedor; a declaração
 * de conformidade do fornecedor (ou da trading) depois deles; e a aprovação
 * da Wellmix de todos os SKUs, que o sistema confere e segura o embarque.
 */
export const PRODUCTION_VIDEO_KEY = "production_video";
export const SUPPLIER_CONFORMITY_KEY = "supplier_conformity";
export const SKU_APPROVED_KEY = "sku_approved";
/*
 * Relatório de inspeção por produto (planilha FOR-CI-0001;
 * docs/INSPECTION_SHEET.md): o fornecedor envia as fotos e os dados de cada
 * produto do pedido e a Wellmix valida linha a linha. O sistema confere os
 * dois itens pela tela do relatório.
 */
export const INSPECTION_SHEET_SENT_KEY = "inspection_sheet_sent";
export const INSPECTION_SHEET_APPROVED_KEY = "inspection_sheet_approved";
export const isInspectionSheetKey = (key: string) =>
  key === INSPECTION_SHEET_SENT_KEY || key === INSPECTION_SHEET_APPROVED_KEY;
/**
 * O que o fornecedor manda para a inspeção além do relatório por produto
 * (volta a pendente a cada reprovação). As fotos e o peso por pedido saíram
 * do passo (dono, 30/11/2026): o relatório por produto os substitui.
 */
export const INSPECTION_MEDIA_KEYS: readonly string[] = [PRODUCTION_VIDEO_KEY];

/**
 * Itens antigos da Inspeção, um por pedido (fotos, peso, medidas da inspeção
 * cega) e a aprovação dos SKUs à parte: o relatório de inspeção por produto
 * os substitui (dono, 30/11/2026; docs/INSPECTION_SHEET.md, seção 6). Pedido
 * novo não nasce com eles; no pedido antigo, o que ficou pendente deixa de
 * ser obrigatório e sai das telas (`isRetiredInspectionItem`), e o que já
 * foi enviado fica como histórico.
 */
export const RETIRED_INSPECTION_KEYS: readonly string[] = [
  "photo_unpacked",
  "photo_packed",
  "photo_scale",
  "weight_measured",
  "gross_weight_measured",
  "length_measured",
  "width_measured",
  "height_measured",
  "master_box_measured",
  "inner_box_measured",
  "master_box_cbm_measured",
  "material_found",
  "color_found",
  SKU_APPROVED_KEY,
  // O vídeo do produto no relatório os substitui (dono, 20/12/2026).
  PRODUCTION_VIDEO_KEY,
  SUPPLIER_CONFORMITY_KEY,
];

/**
 * Arte num processo só, por produto (dono, 05/12/2026: "como pode fazer um
 * processo novo, tela nova e ainda existir um processo antigo? A empresa é
 * uma só"; docs/ARTWORK.md, "Um processo só"): a arte da embalagem do pedido
 * inteiro e a aprovação dela pelo fornecedor (pedido clássico, também os do
 * Sankhya) e a aprovação do material de arte pelo Comprador saíram. O que
 * ficou pendente deixa de ser obrigatório e sai das telas; o concluído fica
 * como histórico.
 */
export const RETIRED_ART_KEYS: readonly string[] = [
  "art",
  "art_approval",
  "approval_art_material",
];

/**
 * A validação da arte pela Wellmix saiu também dos pedidos antigos (dono,
 * 17/12/2026: "não existe validação de arte por parte da Wellmix mais"): a
 * que ficou pendente não segura nada e some das telas; a feita fica como
 * histórico.
 */
export const isRetiredArtReview = (r: {
  key: string;
  status?: string | null;
}) => baseKeyOf(r.key) === "art_review" && r.status !== "done";

/**
 * A aprovação da Pré-produção pelo Planner saiu (dono, 18/12/2026: "nesta
 * etapa não tem ação a ser feita do lado da Wellmix"): o início e o ETD são
 * automáticos e o passo conclui com a ciência do Supplier. Não nasce mais
 * nos pedidos novos (21/12/2026); nos antigos, a que ficou pendente não
 * segura nada e some das telas (a ciência a fecha), e a feita fica como
 * histórico.
 */
export const isRetiredPreProductionApproval = (r: {
  key: string;
  status?: string | null;
}) => r.key === "approval_pre_production" && r.status !== "done";

/**
 * O que a amostra não pede mais por produto: a foto da caixa e a de fora da
 * caixa (dono, 21/12/2026), a foto das caixas numeradas (a de cada caixa vem
 * da Montagem de caixas) e a data da retirada (uma por pedido, nos dados do
 * pedido para o booking; dono, 22/12/2026). A não enviada some da tela e não
 * segura nada; a foto enviada fica à vista na aprovação.
 */
export const RETIRED_SAMPLE_KEYS: readonly string[] = [
  "sample_photo_box",
  "sample_photo_out",
  "sample_photo_numbered",
  "sample_pickup",
];
export const isRetiredSampleItem = (r: {
  key: string;
  required?: boolean | null;
  status?: string | null;
}) =>
  r.status !== "done" &&
  !!itemIdOf(r.key) &&
  RETIRED_SAMPLE_KEYS.includes(baseKeyOf(r.key));

/** Item antigo aposentado (Inspeção, arte ou amostra). */
export const isRetiredInspectionItem = (r: {
  key: string;
  required?: boolean | null;
  status?: string | null;
}) =>
  isRetiredArtReview(r) ||
  isRetiredPreProductionApproval(r) ||
  isRetiredSampleItem(r) ||
  (r.required === false &&
    r.status !== "done" &&
    (RETIRED_INSPECTION_KEYS.includes(r.key) ||
      RETIRED_ART_KEYS.includes(r.key)));

/**
 * Itens que o sistema confere sozinho (ninguém marca à mão): o NCM validado
 * na tela fiscal, a ficha mestre completa e o sinal pago (ou a conta corrente).
 */
export const AUTO_GATE_KEYS: readonly string[] = [
  LANE_KEYS.ncmValidated,
  LANE_KEYS.sheetComplete,
  DOWN_PAYMENT_KEY,
  SKU_APPROVED_KEY,
  INSPECTION_SHEET_SENT_KEY,
  INSPECTION_SHEET_APPROVED_KEY,
  LANE_KEYS.artDownloaded,
];

export const isAutoGateKey = (key: string) =>
  AUTO_GATE_KEYS.includes(baseKeyOf(key));

/**
 * As quatro tarefas da Preparação com dono por login (dono, 14/11/2026):
 * arte, validação da arte, certificado e arte final com o selo. Quem recebe
 * cada uma sai de `laneRoute` (src/lib/services/cert-art-routing.ts).
 */
const ROUTED_LANE_BASES = new Set<string>([
  LANE_KEYS.art,
  LANE_KEYS.artReview,
  LANE_KEYS.certificate,
  LANE_KEYS.artFinal,
  // O memorial de certificação: quem cadastra o produto e cria o pedido
  // (dono, 06/12/2026), o responsável pelo pedido.
  LANE_KEYS.memorial,
]);

/** É uma das quatro (`art__item`, `certificate__item`…)? */
export const isRoutedLaneKey = (key: string) =>
  !!itemIdOf(key) && ROUTED_LANE_BASES.has(baseKeyOf(key));

/**
 * Quem faz o item para o "Com quem está" (dono, 17/12/2026: "aparece que
 * agora é para fazer a arte, mas isso é o papel de uma agência e não da
 * Wellmix"): a arte e a arte final com o selo de cada produto são da
 * agência, também no pedido ainda no bolsão das agências. A exceção é o
 * pedido travado pelo Designer da Wellmix (dono, 21/12/2026, D6b): a arte
 * dele vai gravada com o papel da Wellmix (`laneRoleFor`, `artRole`) e o
 * "Com quem está" diz "Designer Wellmix". Quem pode enviar continua pela
 * regra de sempre (`laneRoute`); o resto, o papel gravado.
 */
export function laneTurnRole<R extends string>(r: {
  key: string;
  role?: R | null;
}): R | "agency" | "designer" | null {
  if (!itemIdOf(r.key)) return r.role ?? null;
  const base = baseKeyOf(r.key);
  if (base === LANE_KEYS.art || base === LANE_KEYS.artFinal)
    return r.role === "operator" || r.role === "admin" ? "designer" : "agency";
  // O download do artwork é do Supplier.
  if (base === LANE_KEYS.artDownloaded) return "supplier" as R;
  return r.role ?? null;
}

export type Lane = "supplier" | "art" | "certification" | "registration";

const ART_KEYS = new Set<string>([
  LANE_KEYS.art,
  LANE_KEYS.artReview,
  LANE_KEYS.artFinal,
  LANE_KEYS.artDownloaded,
]);

/** Raia do requisito pela chave base. */
export function laneOf(key: string): Lane {
  const base = baseKeyOf(key);
  if (base === LANE_KEYS.certificate || base === LANE_KEYS.memorial)
    return "certification";
  if (ART_KEYS.has(base)) return "art";
  if (base === LANE_KEYS.ncmValidated || base === LANE_KEYS.sheetComplete)
    return "registration";
  return "supplier";
}

/*
 * Aprovações do mapa no fim de cada marco (dono, 14/11/2026;
 * docs/MILESTONES.md): o GP aprova o cadastro e a certificação, o Comprador
 * o material de arte, o Planner a pré-produção e a Diretoria de compras o
 * sinal. Cada uma é um item obrigatório do pedido de compra, liberado quando
 * as subtarefas do marco estão feitas, e feito só por quem tem a ação
 * (Equipe e acessos).
 */
export interface MilestoneApproval {
  key: string;
  /** Ação (Equipe → Funções e acessos) de quem aprova. */
  action:
    | "approve.productManager"
    | "approve.buyer"
    | "approve.planner"
    | "approve.purchasingDirector";
  /** Itens (pela chave sem o produto) que precisam estar feitos antes. */
  requires: string[];
  label: string;
}

export const MILESTONE_APPROVALS = {
  registration: {
    key: "approval_registration",
    action: "approve.productManager",
    requires: [LANE_KEYS.ncmValidated, LANE_KEYS.sheetComplete],
    label: "Cadastro e fiscal aprovados pelo GP",
  },
  certification: {
    key: "approval_certification",
    action: "approve.productManager",
    requires: [LANE_KEYS.certificate],
    label: "Certificação aprovada pelo GP",
  },
  // Só para ler os pedidos antigos: não nasce desde 05/12/2026
  // (`RETIRED_ART_KEYS`; a ação `approve.buyer` está em RETIRED_ACTIONS).
  artMaterial: {
    key: "approval_art_material",
    action: "approve.buyer",
    // Sem o pedido mínimo (dono, 17/12/2026: já vem do Book).
    requires: [LANE_KEYS.dieCut, LANE_KEYS.hdPhoto, LANE_KEYS.leadTime],
    label: "Embalagem aprovada pelo Comprador",
  },
  // Só para ler os pedidos antigos: não nasce mais (21/12/2026,
  // `isRetiredPreProductionApproval`).
  preProduction: {
    key: "approval_pre_production",
    action: "approve.planner",
    requires: [],
    label: "Pré-produção (dados e ETD) aprovada pelo Planner",
  },
  downPayment: {
    key: "approval_down_payment",
    action: "approve.purchasingDirector",
    requires: [DOWN_PAYMENT_KEY],
    label: "Sinal aprovado pela Diretoria de compras",
  },
} as const satisfies Record<string, MilestoneApproval>;

const APPROVAL_BY_KEY = new Map<string, MilestoneApproval>(
  Object.values(MILESTONE_APPROVALS).map((a) => [a.key, a]),
);

/** A aprovação do mapa de um item, se for uma. */
export const milestoneApprovalOf = (key: string): MilestoneApproval | null =>
  APPROVAL_BY_KEY.get(key) ?? null;

const approvalTemplate = (a: MilestoneApproval): RequirementTemplate => ({
  key: a.key,
  label: a.label,
  type: "confirm",
  required: true,
  role: "operator",
});

/**
 * Aprovações do fim da Preparação: cadastro e (se houver) certificação. A do
 * material de arte pelo Comprador saiu (dono, 05/12/2026: não existe no
 * processo; o material enviado já libera a arte).
 */
export function preparationApprovals(
  lanes: RequirementTemplate[],
): RequirementTemplate[] {
  const cert = lanes.some((r) => baseKeyOf(r.key) === LANE_KEYS.certificate);
  return [
    approvalTemplate(MILESTONE_APPROVALS.registration),
    ...(cert ? [approvalTemplate(MILESTONE_APPROVALS.certification)] : []),
  ];
}

export const DOWN_PAYMENT_APPROVAL = approvalTemplate(
  MILESTONE_APPROVALS.downPayment,
);

/** O que precisa estar concluído antes (mesmo item): a ordem dentro das raias. */
export function prerequisitesOf(key: string): string[] {
  // Contrato: o fornecedor assina depois da Wellmix; o sinal (ou a conta
  // corrente) vem com as duas assinaturas.
  if (key === SIGNED_SUPPLIER) return [SIGNED_WELLMIX];
  // A Wellmix só assina com o pedido de amostras definido (P17 → P11); o
  // fornecedor aceita o pedido de amostras depois de gerado.
  if (key === SIGNED_WELLMIX) return [SAMPLE_ORDER_KEY];
  if (key === SAMPLE_ORDER_SUPPLIER_KEY) return [SAMPLE_ORDER_KEY];
  // Inspeção: a declaração depois das fotos, do peso e do vídeo; a
  // aprovação da Wellmix depois da declaração.
  // O relatório por produto entra antes da declaração (só nos pedidos que o
  // têm: `blockedBy` conta só o anterior que existe); a Wellmix valida o
  // relatório depois de enviado.
  if (key === SUPPLIER_CONFORMITY_KEY)
    return [...INSPECTION_MEDIA_KEYS, INSPECTION_SHEET_SENT_KEY];
  // Validar a linha aprova o SKU, depois da declaração (onde ela existe).
  if (key === INSPECTION_SHEET_APPROVED_KEY)
    return [INSPECTION_SHEET_SENT_KEY, SUPPLIER_CONFORMITY_KEY];
  if (key === SKU_APPROVED_KEY) return [SUPPLIER_CONFORMITY_KEY];
  if (key === DOWN_PAYMENT_KEY) return [SIGNED_WELLMIX, SIGNED_SUPPLIER];
  const item = itemIdOf(key);
  if (!item) return [];
  const base = baseKeyOf(key);
  // A agência só começa a arte com o material do fornecedor do produto: o
  // die cut e a foto em alta (dono, 17/12/2026: "nem todos os itens estão
  // com die cut e foto em alta carregados pelo fornecedor para mudar com
  // quem está"; antes, 05/12/2026, só o die cut segurava). Sem aprovação do
  // material: mandou os dois, pode começar.
  // Com 17/12/2026 (Embalagem 100%), `blockedBy` espera também o prazo e
  // os outros produtos do pedido; aqui fica o material do próprio produto.
  if (base === LANE_KEYS.art)
    return [
      laneKey(LANE_KEYS.dieCut, item),
      laneKey(LANE_KEYS.hdPhoto, item),
      laneKey(LANE_KEYS.leadTime, item),
      // O produto que precisa de certificado só ganha a arte com ele na mão
      // (dono, 02/01/2027).
      laneKey(LANE_KEYS.certificate, item),
    ];
  if (base === LANE_KEYS.artReview) return [laneKey(LANE_KEYS.art, item)];
  // A aprovação da amostra espera o obrigatório do fornecedor (a foto da
  // balança, o vídeo e, na de sempre, a embalagem; as fotos das caixas
  // saíram, dono, 21 e 22/12/2026). `blockedBy` conta
  // só o que existe no pedido.
  if (base === LANE_KEYS.sampleReview)
    return SAMPLE_REQUIRED_MEDIA.map((m) => laneKey(m, item));
  // O certificado espera o memorial de certificação da Wellmix (dono,
  // 06/12/2026: "o certificado deve esperar o memorial? Sim"). Pedido antigo
  // sem o memorial não prende o certificado (`blockedBy` conta só o que existe).
  if (base === LANE_KEYS.certificate)
    return [laneKey(LANE_KEYS.memorial, item)];
  if (base === LANE_KEYS.artFinal)
    return [
      laneKey(LANE_KEYS.art, item),
      laneKey(LANE_KEYS.artReview, item),
      laneKey(LANE_KEYS.certificate, item),
    ];
  // O Supplier baixa o artwork pronto: a arte e, quando existe, a com o selo.
  if (base === LANE_KEYS.artDownloaded)
    return [laneKey(LANE_KEYS.art, item), laneKey(LANE_KEYS.artFinal, item)];
  return [];
}

/** A aprovação e o requisito que ela confere (a validação da arte confere a arte). */
export function approvalSourceOf(key: string): string | null {
  // Embarque: o analista aprova o que a marítima informou (R23, R27).
  if (key === "bl_approval") return "bl";
  if (key === "shipped_approval") return "shipped";
  const item = itemIdOf(key);
  if (item && baseKeyOf(key) === LANE_KEYS.artReview)
    return laneKey(LANE_KEYS.art, item);
  return null;
}

/**
 * A aprovação da amostra de um produto e o que ela confere: o que o
 * fornecedor enviou (fotos e vídeo). Reprovada, tudo o que foi enviado volta
 * para ele com o motivo.
 */
export function sampleReviewSources(key: string): string[] {
  const item = itemIdOf(key);
  if (!item || baseKeyOf(key) !== LANE_KEYS.sampleReview) return [];
  return SAMPLE_MEDIA_KEYS.map((m) => laneKey(m, item));
}

/**
 * Requisitos ainda não liberados (falta o anterior da raia). Só conta o
 * anterior que existe no pedido: sem certificação na linha, a arte final não
 * existe; pedido antigo sem a faca não prende a arte.
 */
export function blockedBy(
  key: string,
  requirements: Array<
    Pick<Requirement, "key" | "status"> & { required?: boolean | null }
  >,
): string[] {
  // Item antigo aposentado não segura ninguém.
  const present = new Set(
    requirements.filter((r) => !isRetiredInspectionItem(r)).map((r) => r.key),
  );
  const done = new Set(
    requirements.filter((r) => r.status === "done").map((r) => r.key),
  );
  // Aprovação do mapa: todos os itens do marco (de todos os produtos).
  const approval = milestoneApprovalOf(key);
  if (approval)
    return [...present].filter(
      (k) =>
        (approval.requires as readonly string[]).includes(baseKeyOf(k)) &&
        !done.has(k),
    );
  // A Arte só libera com a Embalagem 100% feita (dono, 17/12/2026: "o
  // pedido só é liberado para a agência trabalhar na Arte final depois que
  // todos os produtos do pedido ficam com as 3 informações concluídas"): o
  // die cut, a foto em alta e o prazo de todos os produtos do pedido, os do
  // próprio produto primeiro (o "Espera:" da tela fala deles antes). E com o
  // certificado de todos os que precisam dele (dono, 02/01/2027: "o time da
  // Agência não consegue finalizar a arte sem ele"): o trabalho da agência é
  // o pedido inteiro, num prazo só.
  if (baseKeyOf(key) === LANE_KEYS.art && itemIdOf(key)) {
    const own = itemIdOf(key);
    return [...present]
      .filter(
        (k) =>
          !!itemIdOf(k) &&
          (PACKAGING_KEYS.has(baseKeyOf(k)) || isCertificateKey(k)) &&
          !done.has(k),
      )
      .sort(
        (a, b) =>
          Number(itemIdOf(b) === own) - Number(itemIdOf(a) === own) ||
          Number(isCertificateKey(a)) - Number(isCertificateKey(b)),
      );
  }
  return prerequisitesOf(key).filter((k) => present.has(k) && !done.has(k));
}

/** O certificado de um produto do pedido (`certificate__<item>`)? */
export const isCertificateKey = (key: string): boolean =>
  !!itemIdOf(key) && baseKeyOf(key) === LANE_KEYS.certificate;

/** As três informações da Embalagem de cada produto (dono, 17/12/2026). */
const PACKAGING_KEYS: ReadonlySet<string> = new Set([
  LANE_KEYS.dieCut,
  LANE_KEYS.hdPhoto,
  LANE_KEYS.leadTime,
]);

/**
 * Visão do fornecedor na etapa "Preparação, arte e certificação" do pedido de
 * compra (pedido do dono, 13/11/2026): só três tarefas por produto, a faca
 * (die cut), a foto em alta e o prazo de produção. O resto (MOQ, arte,
 * validação, certificado, arte final, NCM ou outro item da linha do produto)
 * continua existindo e valendo; só não aparece para ele nessa seção. A
 * Wellmix vê tudo, e o MOQ segue no quadro Die Cut.
 */
const SUPPLIER_PREPARATION_KEYS = new Set<string>([
  LANE_KEYS.dieCut,
  LANE_KEYS.hdPhoto,
  LANE_KEYS.leadTime,
]);

export function supplierSeesLaneRequirement(
  requirement: Pick<Requirement, "key">,
): boolean {
  return (
    !!itemIdOf(requirement.key) &&
    SUPPLIER_PREPARATION_KEYS.has(baseKeyOf(requirement.key))
  );
}

/**
 * A etapa 2 do pedido de compra como o login Trading a vê (pedido do dono,
 * 13/11/2026): "Die-Cut", com o andamento só das tarefas dele (as de
 * `supplierSeesLaneRequirement`), contado do que está gravado. Com todas
 * feitas, a etapa aparece concluída para ele, mesmo com a arte, a validação
 * ou o certificado ainda abertos para os outros. A etapa de verdade não muda.
 * Nulo quando a etapa não tem tarefa dele (pedido do fluxo antigo).
 */
export interface SupplierLaneView {
  /** Situação mostrada: concluída quando as tarefas dele estão feitas. */
  status: StageStatus;
  done: number;
  total: number;
  percent: number;
  complete: boolean;
  /** Data do último envio, quando a etapa aparece concluída para ele. */
  completedAt: string | null;
}

export function supplierLaneView(
  stage: { status: StageStatus },
  requirements: Array<Pick<Requirement, "key" | "status" | "submittedAt">>,
): SupplierLaneView | null {
  const mine = requirements.filter(supplierSeesLaneRequirement);
  if (!mine.length) return null;
  const done = mine.filter((r) => r.status === "done");
  const complete = done.length === mine.length;
  // Só a etapa que já começou (aberta, parada ou concluída) vira concluída,
  // e só ela mostra a data de conclusão.
  const shownDone =
    complete &&
    (stage.status === "active" ||
      stage.status === "blocked" ||
      stage.status === "done");
  return {
    status: shownDone ? "done" : stage.status,
    done: done.length,
    total: mine.length,
    percent: Math.round((done.length / mine.length) * 100),
    complete,
    completedAt: shownDone
      ? (done
          .map((r) => r.submittedAt)
          .filter((at): at is string => !!at)
          .sort()
          .at(-1) ?? null)
      : null,
  };
}

/** O prazo de produção confirmado de um item do pedido (`lead_time_confirmed__item`). */
export const isLeadTimeKey = (key: string) =>
  !!itemIdOf(key) && baseKeyOf(key) === LANE_KEYS.leadTime;

export interface LaneItem {
  id: string;
  name: string;
  /** Itens a mais do checklist da linha do produto (a faca e a foto em alta sempre entram). */
  lineRequirements?: RequirementTemplate[] | null;
  /**
   * A linha do produto exige certificação (P6): certificado e arte final com o
   * selo. Sem valor, entra (comportamento de antes).
   */
  certificationRequired?: boolean;
  /**
   * O produto já tem certificação válida de cada tipo que a linha exige pelo
   * período do pedido (`certificationCoversHorizon`): sem certificado novo.
   * Só a reposição e a encomenda leem (sem arte, a arte final só nasce com
   * certificado novo).
   */
  certificationCovered?: boolean;
}

const req = (
  key: string,
  label: string,
  type: RequirementType,
  role: Role,
): RequirementTemplate => ({ key, label, type, required: true, role });

/**
 * Requisitos da etapa "Preparação, arte e certificação" do pedido de compra:
 * as três raias, para cada produto do pedido.
 */
/** Itens dos marcos Material de arte e Arte (chave-base). */
const ART_LANE_BASES: ReadonlySet<string> = new Set([
  LANE_KEYS.dieCut,
  LANE_KEYS.hdPhoto,
  LANE_KEYS.moq,
  LANE_KEYS.leadTime,
  LANE_KEYS.art,
  LANE_KEYS.artReview,
  LANE_KEYS.artFinal,
  LANE_KEYS.artDownloaded,
]);

export function laneRequirements(
  items: LaneItem[],
  roles: { art: Role; ocp: Role },
  /**
   * Sem os marcos Material de arte e Arte (dono, 15/11/2026): o pedido de
   * compra da reposição ou da encomenda repete a arte já aprovada ("Não tem
   * arte"). Só o pedido de produto novo (do Book) faz faca, foto, MOQ,
   * prazo, arte e validação. Na reposição e na encomenda, a arte final com
   * o selo só nasce quando o produto precisa de certificado novo (a linha
   * exige e a certificação válida não cobre o período do pedido).
   */
  options: { art?: boolean } = {},
): RequirementTemplate[] {
  const withArt = options.art !== false;
  const out: RequirementTemplate[] = [];
  for (const item of items) {
    // Sem nome real (vazio ou de exemplo), fica só o título da tarefa.
    const of = (label: string) => titleWithName(label, item.name);
    const certified = item.certificationRequired !== false;
    // Cadastro e fiscal: NCM validado e ficha mestre completa (o sistema confere).
    out.push(
      req(
        laneKey(LANE_KEYS.ncmValidated, item.id),
        of("NCM validado"),
        "confirm",
        "operator",
      ),
      req(
        laneKey(LANE_KEYS.sheetComplete, item.id),
        of("Ficha mestre completa"),
        "confirm",
        "operator",
      ),
    );
    // Sempre a faca e a foto em alta (menos sem arte); a linha do produto
    // acrescenta os itens dela (a ficha de compra é do fluxo antigo e fica
    // de fora).
    const base: RequirementTemplate[] = withArt
      ? [
          req(LANE_KEYS.dieCut, "Faca (die cut)", "file", "supplier"),
          req(LANE_KEYS.hdPhoto, "Foto em alta resolução", "photo", "supplier"),
        ]
      : [];
    const extra = (item.lineRequirements ?? []).filter(
      (r) =>
        r.key !== "purchase_sheet" &&
        // O pedido mínimo saiu da Embalagem (dono, 17/12/2026), também do
        // checklist da família.
        r.key !== LANE_KEYS.moq &&
        (withArt || !ART_LANE_BASES.has(r.key)) &&
        !base.some((b) => b.key === r.key),
    );
    const checklist = [...base, ...extra];
    for (const r of checklist)
      out.push({ ...r, key: laneKey(r.key, item.id), label: of(r.label) });
    // O pedido mínimo saiu da Embalagem (dono, 17/12/2026: "já é
    // obrigatoriamente preenchido na etapa de Book"); o pedido antigo com
    // ele aberto é fechado pelo portal (refreshPurchaseGates).
    if (withArt)
      out.push(
        req(
          laneKey(LANE_KEYS.leadTime, item.id),
          of("Prazo de produção confirmado (dias)"),
          "number",
          "supplier",
        ),
        // Artwork pronto (dono, 17/12/2026): a agência sobe o artwork, sem
        // revisão nem validação da Wellmix (o pedido antigo segue com a
        // validação que já tem).
        req(
          laneKey(LANE_KEYS.art, item.id),
          of("Layout da Embalagem"),
          "file",
          roles.art,
        ),
      );
    if (certified)
      out.push(
        // Memorial de certificação (dono, 06/12/2026): o que a Wellmix
        // entrega à certificadora; o produto já certificado pelo período do
        // pedido não renova e não precisa dele.
        ...(item.certificationCovered
          ? []
          : [
              req(
                laneKey(LANE_KEYS.memorial, item.id),
                of("Memorial de certificação"),
                "confirm",
                "operator",
              ),
            ]),
        req(
          laneKey(LANE_KEYS.certificate, item.id),
          of("Certificado (Inmetro)"),
          "file",
          roles.ocp,
        ),
        // A arte final com o selo é do marco Arte: sem arte, só com
        // certificado novo.
        ...(withArt || !item.certificationCovered
          ? [
              req(
                laneKey(LANE_KEYS.artFinal, item.id),
                of("Arte final com o selo"),
                "file",
                roles.art,
              ),
            ]
          : []),
      );
    // O Supplier baixa o artwork pronto (o sistema confere pelo download).
    if (withArt)
      out.push(
        req(
          laneKey(LANE_KEYS.artDownloaded, item.id),
          of("Artwork baixado pelo Supplier"),
          "confirm",
          "supplier",
        ),
      );
  }
  return out;
}

const DAY = 86_400_000;
const addDays = (iso: string, days: number) =>
  new Date(new Date(iso).getTime() + days * DAY).toISOString();

/** Prazos de cada passo (Configurações → SLA), em dias corridos. */
export interface LaneSla {
  /** Dias da agência para mandar a arte, desde a faca e a foto em alta. */
  artDays: number;
  /** Dias da Wellmix para validar a arte, desde o envio. */
  reviewDays: number;
  /** Dias do fornecedor para faca, foto em alta, MOQ e prazo, desde o pedido. */
  dieCutDays?: number;
  /** Dias da certificadora para o certificado, desde o pedido. */
  certDays?: number;
  /** Dias de quem faz a arte para a arte final com o selo, desde a liberação. */
  finalDays?: number;
  /** Dias do cadastro e fiscal para validar o NCM e completar a ficha, desde o pedido. */
  registrationDays?: number;
  /** Dias de cada assinatura: a da Wellmix desde o início do contrato; a do fornecedor desde a da Wellmix. */
  signatureDays?: number;
  /** Dias do financeiro para pagar o sinal, desde as duas assinaturas. */
  downPaymentDays?: number;
  /** Dias do fornecedor para fotos, vídeo e declaração, desde o início da produção. */
  inspectionMediaDays?: number;
  /** Dias da Wellmix para aprovar os SKUs, desde a declaração do fornecedor. */
  inspectionReviewDays?: number;
}

/** Dias do passo pela chave, ou nulo quando o passo segue o prazo da etapa. */
function daysOf(key: string, sla: LaneSla): number | null {
  if (
    key === SIGNED_WELLMIX ||
    key === SIGNED_SUPPLIER ||
    key === SAMPLE_ORDER_KEY ||
    key === SAMPLE_ORDER_SUPPLIER_KEY
  )
    return sla.signatureDays ?? null;
  if (key === DOWN_PAYMENT_KEY) return sla.downPaymentDays ?? null;
  if (
    INSPECTION_MEDIA_KEYS.includes(key) ||
    key === SUPPLIER_CONFORMITY_KEY ||
    key === INSPECTION_SHEET_SENT_KEY
  )
    return sla.inspectionMediaDays ?? null;
  if (key === SKU_APPROVED_KEY || key === INSPECTION_SHEET_APPROVED_KEY)
    return sla.inspectionReviewDays ?? null;
  if (!itemIdOf(key)) return null;
  switch (baseKeyOf(key)) {
    case LANE_KEYS.art:
      return sla.artDays;
    case LANE_KEYS.artReview:
      return sla.reviewDays;
    case LANE_KEYS.certificate:
    case LANE_KEYS.memorial:
      return sla.certDays ?? null;
    case LANE_KEYS.artFinal:
      return sla.finalDays ?? null;
    case LANE_KEYS.artDownloaded:
      return null;
    case LANE_KEYS.ncmValidated:
    case LANE_KEYS.sheetComplete:
      return sla.registrationDays ?? null;
    default:
      return sla.dieCutDays ?? null;
  }
}

/**
 * Quando o passo foi liberado: o último anterior concluído (envio mais
 * recente), ou o pedido (o início do contrato, para a assinatura da Wellmix)
 * quando não há anterior. Nulo enquanto algum anterior falta.
 */
export function unlockedAt(
  key: string,
  orderCreatedAt: string,
  requirements: Array<Pick<Requirement, "key" | "submittedAt" | "status">>,
  stageStartedAt?: string | null,
): string | null {
  if (blockedBy(key, requirements).length) return null;
  // Fotos, vídeo e declaração: o mesmo prazo, do início da produção (R3).
  if (key === SUPPLIER_CONFORMITY_KEY || key === INSPECTION_SHEET_SENT_KEY)
    return stageStartedAt ?? null;
  const present = prerequisitesOf(key)
    .map((k) => requirements.find((r) => r.key === k))
    .filter((r): r is NonNullable<typeof r> => !!r);
  const times = present
    .map((r) => r.submittedAt)
    .filter((t): t is string => !!t)
    .sort();
  if (times.length) return times.at(-1)!;
  if (key === SIGNED_WELLMIX || key === SAMPLE_ORDER_KEY)
    return stageStartedAt ?? null;
  if (INSPECTION_MEDIA_KEYS.includes(key)) return stageStartedAt ?? null;
  return orderCreatedAt;
}

/**
 * Prazo de um requisito do pedido de compra: cada passo conta da liberação
 * (o anterior concluído) mais os dias dele nas Configurações. Nulo quando o
 * passo ainda não foi liberado ou segue o prazo da etapa.
 */
export function laneDueAt(
  key: string,
  orderCreatedAt: string,
  requirements: Array<Pick<Requirement, "key" | "submittedAt" | "status">>,
  sla: LaneSla,
  stageStartedAt?: string | null,
): string | null {
  const days = daysOf(key, sla);
  if (days === null) return null;
  const from = unlockedAt(key, orderCreatedAt, requirements, stageStartedAt);
  return from ? addDays(from, days) : null;
}

/**
 * Arquivos de outras tarefas que esta usa (dono, 14/11/2026): a validação
 * traz a arte enviada; a arte final, a arte validada e o certificado (o
 * selo). Só a chave do rótulo e o documento; quem chama busca o arquivo.
 * Usado no detalhe do pedido e na tela do passo do menu (docs/FLOW_MENU.md).
 */
export function laneInputKeys(
  key: string,
  requirements: readonly Pick<Requirement, "key" | "status" | "documentId">[],
): {
  label:
    | "lane.input.art"
    | "lane.input.review"
    | "lane.input.certificate"
    | `lane.input.${(typeof SAMPLE_MEDIA_KEYS)[number]}`;
  documentId: string;
}[] {
  const item = itemIdOf(key);
  if (!item) return [];
  const base = baseKeyOf(key);
  // A aprovação da amostra mostra as fotos e o vídeo enviados.
  if (base === LANE_KEYS.sampleReview)
    return SAMPLE_MEDIA_KEYS.flatMap((m) => {
      const src = requirements.find((x) => x.key === laneKey(m, item));
      return src?.status === "done" && src.documentId
        ? [
            {
              label: `lane.input.${m}` as const,
              documentId: src.documentId,
            },
          ]
        : [];
    });
  if (base !== LANE_KEYS.artReview && base !== LANE_KEYS.artFinal) return [];
  const sibling = (source: string) =>
    requirements.find((x) => x.key === laneKey(source, item));
  const fileOf = (source: string) => {
    const src = sibling(source);
    return src?.status === "done" ? (src.documentId ?? null) : null;
  };
  const reviewed = sibling(LANE_KEYS.artReview)?.status === "done";
  const out: ReturnType<typeof laneInputKeys> = [];
  // A validação mostra a arte enviada; a arte final, só a arte validada.
  const art = fileOf(LANE_KEYS.art);
  if (art && (base === LANE_KEYS.artReview || reviewed))
    out.push({
      label: reviewed ? "lane.input.art" : "lane.input.review",
      documentId: art,
    });
  const certificate =
    base === LANE_KEYS.artFinal ? fileOf(LANE_KEYS.certificate) : null;
  if (certificate)
    out.push({ label: "lane.input.certificate", documentId: certificate });
  return out;
}

/**
 * A arte por produto de todo pedido que não é o de compra do portal (pedido
 * clássico e os vindos do Sankhya; dono, 05/12/2026, um processo só): o
 * fornecedor manda o die cut e a foto em alta, quem faz a arte (a agência do
 * pedido ou, sem ela, a Wellmix) envia a arte de cada produto e a Wellmix
 * aprova ou devolve. Sem MOQ, prazo e cadastro (o pedido já existe no
 * Sankhya) e sem a aprovação do fornecedor.
 */
export function artLaneRequirements(
  items: readonly Pick<LaneItem, "id" | "name">[],
  artRole: Role,
): RequirementTemplate[] {
  return items.flatMap((item) => {
    const of = (label: string) => titleWithName(label, item.name);
    return [
      req(
        laneKey(LANE_KEYS.dieCut, item.id),
        of("Faca (die cut)"),
        "file",
        "supplier",
      ),
      req(
        laneKey(LANE_KEYS.hdPhoto, item.id),
        of("Foto em alta resolução"),
        "photo",
        "supplier",
      ),
      // Sem a validação da Wellmix (dono, 17/12/2026).
      req(
        laneKey(LANE_KEYS.art, item.id),
        of("Layout da Embalagem"),
        "file",
        artRole,
      ),
    ];
  });
}
