import type {
  Order,
  ProductLine,
  RequirementTemplate,
  Role,
  StageKey,
} from "@/lib/db/schema";
import { isOrderOpen } from "@/lib/order-status";
import { stepOfItem } from "@/lib/milestones";
import {
  DOWN_PAYMENT_KEY,
  INSPECTION_SHEET_APPROVED_KEY,
  INSPECTION_SHEET_SENT_KEY,
  PRODUCTION_VIDEO_KEY,
  SUPPLIER_CONFORMITY_KEY,
  SAMPLE_ORDER_KEY,
  SAMPLE_ORDER_SUPPLIER_KEY,
  DOWN_PAYMENT_APPROVAL,
  PRE_PRODUCTION_APPROVAL,
  artLaneRequirements,
  laneRequirements,
  preparationApprovals,
  type LaneItem,
} from "@/lib/purchase-lanes";

/** Item que conclui o Embarque (os dados do embarque são opcionais). */
export const SHIPPED_KEY = "shipped";
/** Aprovações do analista no Embarque (mapa R23 e R27; dono, 05/12/2026). */
export const BL_APPROVAL_KEY = "bl_approval";
export const SHIPPED_APPROVAL_KEY = "shipped_approval";
export const SHIPPED_LABEL = "Embarque confirmado";
/** Dados do embarque que eram obrigatórios antes do "Embarque confirmado". */
export const SHIPPING_OPTIONAL_KEYS = ["ship_date", "eta", "bl"] as const;
/** Dados do embarque que ainda dá para completar depois de confirmado. */
export const SHIPPING_LATE_KEYS = ["ship_date", "eta", "vessel", "bl"] as const;

/**
 * Dado opcional do Embarque já confirmado (BL que chegou depois, data real,
 * navio): ainda pode ser enviado ou trocado até o pedido encerrar. Fase 5g:
 * pelo passo do item (Embarque) e pelo marco Embarque concluído, não mais
 * pela etapa.
 */
export function canCompleteLater(
  requirement: { key: string; required: boolean; step?: string | null },
  shipment: string | null | undefined,
  order: { status: string },
): boolean {
  return (
    stepOfItem(requirement) === "production/shipment" &&
    shipment === "done" &&
    !requirement.required &&
    (SHIPPING_LATE_KEYS as readonly string[]).includes(requirement.key) &&
    isOrderOpen(order.status)
  );
}

/*
 * Modelos dos itens do pedido (fase 5g): os grupos abaixo são só a origem
 * dos itens (cada item nasce com o passo e o marco dele, `step` e
 * `milestoneKey`, `requirementFlowFields(grupo, chave)`). Não há mais
 * registro de etapas: a chave do grupo é a das etapas antigas só para o
 * de-para do passo.
 */
export interface StageTemplate {
  key: StageKey;
  /** Papel responsável padrão (o real é recalculado pelo próximo requisito pendente). */
  responsibleRole: Role;
  /** Campo do pedido que identifica o parceiro responsável. */
  partyField: PartyField | null;
  requirements: (ctx: StageContext) => RequirementTemplate[];
}

export interface StageContext {
  order: Order;
  line: ProductLine | null;
  agencyValidationEnabled: boolean;
  deliveryConfirmationMode: "CUSTOMER" | "WELLMIX" | "BOTH";
  /** Inspeção cega ampliada: medidas, peso bruto, caixa, material e cor (comparados com o snapshot da compra). */
  inspectionExtendedChecks?: boolean;
  /** Produtos do pedido (pedido de compra: as raias são item a item). */
  items?: LaneItem[];
  /**
   * Pedido de compra sem arte (dono, 15/11/2026): reposição ou encomenda
   * (`purchaseWithoutArt`) repete a arte já aprovada e pula os marcos
   * Material de arte e Arte.
   */
  withoutArt?: boolean;
}

/**
 * Pedido de compra da reposição ou da encomenda (com demanda ligada,
 * `orders.demandIds`; na rodada, a do pedido pai): "Não tem arte" (dono,
 * 15/11/2026). Só o pedido de produto novo (do Book) passa por Material de
 * arte e Arte.
 */
export const purchaseWithoutArt = (
  order: Pick<Order, "flow" | "demandIds">,
  parent?: Pick<Order, "demandIds"> | null,
) =>
  isPurchaseFlow(order) &&
  (!!order.demandIds?.length || !!parent?.demandIds?.length);

/** Pedido de compra das solicitações ao fornecedor (docs/PURCHASE_ORDER.md). */
export const isPurchaseFlow = (order: Pick<Order, "flow">) =>
  order.flow === "supplier_request";

/**
 * Medidas extras da inspeção. Opcionais: só entram na comparação quando o
 * snapshot da compra tem o valor esperado. O inspetor nunca vê o esperado.
 */
export const EXTENDED_INSPECTION_REQUIREMENTS: RequirementTemplate[] = [
  {
    key: "gross_weight_measured",
    label: "Peso bruto medido (kg)",
    type: "number",
    required: false,
    role: "supplier",
  },
  {
    key: "length_measured",
    label: "Comprimento medido (cm)",
    type: "number",
    required: false,
    role: "supplier",
  },
  {
    key: "width_measured",
    label: "Largura medida (cm)",
    type: "number",
    required: false,
    role: "supplier",
  },
  {
    key: "height_measured",
    label: "Altura medida (cm)",
    type: "number",
    required: false,
    role: "supplier",
  },
  {
    key: "master_box_cbm_measured",
    label: "CBM da caixa master medido (m³)",
    type: "number",
    required: false,
    role: "supplier",
  },
  {
    key: "master_box_measured",
    label: "Unidades por caixa master encontradas",
    type: "number",
    required: false,
    role: "supplier",
  },
  {
    key: "inner_box_measured",
    label: "Unidades por inner box encontradas",
    type: "number",
    required: false,
    role: "supplier",
  },
  {
    key: "material_found",
    label: "Material encontrado",
    type: "text",
    required: false,
    role: "supplier",
  },
  {
    key: "color_found",
    label: "Cor encontrada",
    type: "text",
    required: false,
    role: "supplier",
  },
];

/**
 * Checklist padrão da Preparação (quando a linha não define o seu): só a ficha de compra (planilha COMPRAS). Ela reúne
 * fornecedor, preço, caixa, pesos, medidas, programação e fotos (a foto na
 * balança é obrigatória nela); o peso líquido por peça é o peso comparado na
 * inspeção. Dieline, foto profissional, peso e etiqueta saíram do checklist.
 */
export const DEFAULT_PREPARATION_REQUIREMENTS: RequirementTemplate[] = [
  {
    key: "purchase_sheet",
    label: "Ficha de compra",
    type: "text",
    required: true,
    role: "supplier",
  },
];

/**
 * Validações da Wellmix na Preparação (Fase B, fluxo de compras): o comprador
 * valida a ficha e as imagens enviadas pelo fornecedor e o cadastro valida o
 * produto. Valem também quando a linha tem requisitos próprios.
 */
export const PREPARATION_VALIDATIONS: RequirementTemplate[] = [
  {
    key: "sheet_validated",
    label: "Ficha e imagens validadas pelo comprador",
    type: "confirm",
    required: true,
    role: "operator",
  },
  {
    key: "product_registered",
    label: "Cadastro do produto validado (cadastro)",
    type: "confirm",
    required: true,
    role: "operator",
  },
];

/**
 * Assinatura do documento do pedido (docs/ORDER_SIGNATURE.md). Decisão do
 * dono (10/11/2026): a assinatura vem DEPOIS da arte. Na etapa "Arte e
 * embalagem", quem faz a arte (a agência; sem ela, a Wellmix) recebe a faca
 * do fornecedor, faz a arte, aplica o selo da certificadora e aperta
 * "Enviar para assinatura" (ORDER_SIGN_SEND). Só então a Wellmix assina e,
 * em seguida, o fornecedor. Os itens de assinatura são do tipo "confirm",
 * mas só a assinatura do documento (nome digitado e aceite, com a versão do
 * documento) os conclui. Pedidos criados antes desta decisão guardam os
 * itens onde nasceram (Wellmix em "Pedido criado", fornecedor na Preparação)
 * e não têm o item de envio.
 */
export const ORDER_SIGN_SEND = "order_sign_send";
/** "Pedido conferido e liberado ao fornecedor" (etapa Pedido criado). */
export const ORDER_CONFIRMED = "order_confirmed";
export const ORDER_SIGNED_WELLMIX = "order_signed_wellmix";
export const ORDER_SIGNED_SUPPLIER = "order_signed_supplier";
export const ORDER_SIGNATURE_KEYS: readonly string[] = [
  ORDER_SIGNED_WELLMIX,
  ORDER_SIGNED_SUPPLIER,
];
export const isOrderSignatureKey = (key: string) =>
  ORDER_SIGNATURE_KEYS.includes(key);
/** O caminho do documento do pedido: envio para assinatura e as duas assinaturas. */
export const isOrderDocumentKey = (key: string) =>
  key === ORDER_SIGN_SEND || isOrderSignatureKey(key);

/** Quem envia a arte da embalagem: a agência do pedido ou, sem ela, a Wellmix. */
export function artRole(
  order: Pick<Order, "agencyId">,
  agencyValidationEnabled: boolean,
): Role {
  return agencyValidationEnabled && order.agencyId ? "agency" : "operator";
}

export const ART_APPROVAL_LABEL = "Aprovação da arte pelo fornecedor";

/**
 * Pedido de compra: a etapa "Arte e embalagem" vira "Contrato e assinaturas".
 * O contrato (documento do pedido com a arte final) só conclui com os dois
 * arquivos assinados e carimbados: o da Wellmix e o do fornecedor.
 */
export const PURCHASE_CONTRACT_REQUIREMENTS: RequirementTemplate[] = [
  // Contrato secundário de amostras (mapa P17, docs/SAMPLE_ORDER.md): a
  // Wellmix gera o pedido de amostras (ou marca "sem amostras") antes de
  // assinar; o fornecedor aceita o pedido de amostras à parte.
  {
    key: SAMPLE_ORDER_KEY,
    label: "Pedido de amostras definido (show room e agência na China)",
    type: "confirm",
    required: true,
    role: "operator",
  },
  {
    key: SAMPLE_ORDER_SUPPLIER_KEY,
    label: "Pedido de amostras aceito pelo fornecedor",
    type: "confirm",
    required: true,
    role: "supplier",
  },
  {
    key: ORDER_SIGNED_WELLMIX,
    label: "Contrato assinado e carimbado pela Wellmix (arquivo)",
    type: "confirm",
    required: true,
    role: "operator",
  },
  {
    key: ORDER_SIGNED_SUPPLIER,
    label: "Contrato assinado e carimbado pelo fornecedor (arquivo)",
    type: "confirm",
    required: true,
    role: "supplier",
  },
  // Mapa do processo (P12?/P12): com as duas assinaturas, o sinal pago (ou a
  // conta corrente com o fornecedor) libera a produção. O sistema confere
  // pela condição de pagamento do pedido e pelas parcelas pagas.
  {
    key: DOWN_PAYMENT_KEY,
    label: "Sinal pago ao fornecedor (ou conta corrente)",
    type: "confirm",
    required: true,
    role: "operator",
  },
];

/**
 * Relatório de inspeção por produto (planilha FOR-CI-0001;
 * docs/INSPECTION_SHEET.md): o fornecedor envia as fotos e os dados de cada
 * produto e a Wellmix valida linha a linha. O sistema confere os dois itens
 * pela tela do relatório.
 */
const INSPECTION_SHEET_SENT: RequirementTemplate = {
  key: INSPECTION_SHEET_SENT_KEY,
  label: "Relatório de inspeção enviado (fotos e dados de cada produto)",
  type: "confirm",
  required: true,
  role: "supplier",
};
const INSPECTION_SHEET_APPROVED: RequirementTemplate = {
  key: INSPECTION_SHEET_APPROVED_KEY,
  label: "Relatório de inspeção validado pela Wellmix",
  type: "confirm",
  required: true,
  role: "operator",
};
export const INSPECTION_SHEET_REQUIREMENTS: RequirementTemplate[] = [
  INSPECTION_SHEET_SENT,
  INSPECTION_SHEET_APPROVED,
];

/**
 * Inspeção do pedido de compra: o relatório por produto, o vídeo, a
 * declaração de conformidade e a validação da Wellmix (que aprova os SKUs).
 */
export const PURCHASE_INSPECTION_REQUIREMENTS: RequirementTemplate[] = [
  INSPECTION_SHEET_SENT,
  {
    key: PRODUCTION_VIDEO_KEY,
    label: "Vídeo da produção",
    type: "file",
    required: true,
    role: "supplier",
  },
  {
    key: SUPPLIER_CONFORMITY_KEY,
    label: "Produto conforme o pedido (declaração do fornecedor)",
    type: "confirm",
    required: true,
    role: "supplier",
  },
  INSPECTION_SHEET_APPROVED,
];

/**
 * Aprovações do mapa no fim da Preparação (dono, 14/11/2026;
 * docs/MILESTONES.md): GP no cadastro e na certificação, Comprador no
 * material de arte.
 */
const withPreparationApprovals = (lanes: RequirementTemplate[]) => [
  ...lanes,
  ...preparationApprovals(lanes),
];

export const STAGE_TEMPLATES: StageTemplate[] = [
  {
    key: "ORDER_CREATED",
    responsibleRole: "operator",
    partyField: null,
    // Pedido de compra: a Wellmix gerou o pedido; ele já nasce conferido e as
    // raias começam na hora (a etapa conclui sozinha, sem itens).
    requirements: ({ order }) =>
      isPurchaseFlow(order)
        ? []
        : [
            {
              key: ORDER_CONFIRMED,
              label: "Pedido conferido e liberado ao fornecedor",
              type: "confirm",
              required: true,
              role: "operator",
            },
            {
              key: "erp_number",
              label: "Número no Sankhya",
              type: "text",
              required: false,
              role: "operator",
            },
          ],
  },
  {
    key: "PREPARATION",
    responsibleRole: "supplier",
    partyField: "supplierId",
    // Pedido de compra: as três raias em paralelo, produto a produto
    // (fornecedor, agência de arte e certificadora; src/lib/purchase-lanes.ts).
    requirements: ({
      order,
      line,
      items,
      agencyValidationEnabled,
      withoutArt,
    }) =>
      isPurchaseFlow(order)
        ? withPreparationApprovals(
            laneRequirements(
              items ?? [],
              {
                art: artRole(order, agencyValidationEnabled),
                // Certificado: da certificadora (OCP) do pedido (dono,
                // 14/11/2026). Quem recebe cada tarefa sai de laneRoute
                // (src/lib/services/cert-art-routing.ts); o papel é a etiqueta.
                ocp: "ocp",
              },
              { art: !withoutArt },
            ),
          )
        : [
            ...(line?.requirements?.length
              ? line.requirements
              : DEFAULT_PREPARATION_REQUIREMENTS),
            ...PREPARATION_VALIDATIONS,
          ],
  },
  {
    /*
     * Arte e embalagem: a agência de marketing faz a arte e envia; o
     * fornecedor confere e aprova para produzir (ou reprova com observação, e
     * a arte volta para quem a fez). Sem agência no pedido (ou com "Arte feita
     * pela agência" desligado nas configurações), quem envia a arte é a Wellmix.
     */
    key: "PACKAGING",
    responsibleRole: "agency",
    partyField: "agencyId",
    requirements: ({ order, agencyValidationEnabled, items }) =>
      isPurchaseFlow(order)
        ? [
            // A amostra é do pedido: vem só no primeiro filho da programação
            // (dono, 02/12/2026; docs/INQUIRY_ORDER.md, seção 12). Desde
            // 17/12/2026 (dono) ela é um pedido filho à parte, nascido na
            // criação do pedido (`samplesApart`): ninguém tem esses itens.
            ...PURCHASE_CONTRACT_REQUIREMENTS.filter(
              (r) =>
                (!order.samplesApart &&
                  !(order.roundIndex && order.roundIndex > 1)) ||
                (r.key !== SAMPLE_ORDER_KEY &&
                  r.key !== SAMPLE_ORDER_SUPPLIER_KEY),
            ),
            DOWN_PAYMENT_APPROVAL,
          ]
        : [
            // Um processo só (dono, 05/12/2026; docs/ARTWORK.md): a arte por
            // produto, com o die cut e a foto em alta do fornecedor e a
            // aprovação da Wellmix; sem a aprovação do fornecedor. Pedido
            // ainda sem produtos: a arte do pedido, até ganhar os produtos
            // (`adoptArtLanes`).
            ...(items?.length
              ? artLaneRequirements(
                  items,
                  artRole(order, agencyValidationEnabled),
                )
              : [
                  {
                    key: "art",
                    label: "Arte da embalagem",
                    type: "file" as const,
                    required: true,
                    role: artRole(order, agencyValidationEnabled),
                  },
                ]),
            // Arte enviada e selo aplicado: quem fez a arte manda o documento do
            // pedido para as duas assinaturas (a Wellmix também pode mandar).
            {
              key: ORDER_SIGN_SEND,
              label: "Documento do pedido enviado para assinatura",
              type: "confirm",
              required: true,
              role: artRole(order, agencyValidationEnabled),
            },
            {
              key: ORDER_SIGNED_WELLMIX,
              label: "Documento do pedido assinado pela Wellmix",
              type: "confirm",
              required: true,
              role: "operator",
            },
            {
              key: ORDER_SIGNED_SUPPLIER,
              label: "Documento do pedido assinado pelo fornecedor",
              type: "confirm",
              required: true,
              role: "supplier",
            },
          ],
  },
  {
    key: "INSPECTION",
    responsibleRole: "supplier",
    partyField: "supplierId",
    // O relatório de inspeção por produto é o passo (dono, 30/11/2026;
    // docs/INSPECTION_SHEET.md, seção 6): as fotos, o peso e as medidas por
    // pedido saíram (o relatório os pede por produto), e a aprovação dos
    // SKUs é a validação das linhas dele. Pedido de compra (mapa R3/R4?,
    // docs/PRODUCTION.md): também o vídeo da produção e a declaração de
    // conformidade do fornecedor (ou da trading).
    requirements: ({ order }) =>
      isPurchaseFlow(order)
        ? [PRE_PRODUCTION_APPROVAL, ...PURCHASE_INSPECTION_REQUIREMENTS]
        : INSPECTION_SHEET_REQUIREMENTS,
  },
  {
    key: "SHIPPING",
    responsibleRole: "shipping_line",
    partyField: "shippingLineId",
    // Data, chegada, navio e BL são opcionais (dá para avançar sem eles); o
    // "Embarque confirmado" é o que conclui a etapa. Quem informa é a
    // marítima, com o analista aprovando o BL e o embarque (mapa R23 e R27;
    // dono, 05/12/2026). Sem marítima no pedido, a Wellmix registra no lugar
    // dela (a tela diz isso); o papel continua o da marítima.
    requirements: () => {
      const role: Role = "shipping_line";
      return [
        {
          key: "ship_date",
          label: "Data de embarque",
          type: "date",
          required: false,
          role,
        },
        {
          key: "eta",
          label: "Previsão de chegada",
          type: "date",
          required: false,
          role,
        },
        {
          key: "vessel",
          label: "Navio / viagem",
          type: "text",
          required: false,
          role,
        },
        {
          key: "bl",
          label: "Bill of Lading (BL)",
          type: "file",
          required: false,
          role,
        },
        {
          key: BL_APPROVAL_KEY,
          label: "Aprovar o BL",
          type: "approval",
          required: false,
          role: "operator",
        },
        {
          key: SHIPPED_KEY,
          label: SHIPPED_LABEL,
          type: "confirm",
          required: true,
          role,
        },
        {
          key: SHIPPED_APPROVAL_KEY,
          label: "Aprovar o embarque",
          type: "approval",
          required: true,
          role: "operator",
        },
      ];
    },
  },
  {
    key: "CUSTOMS",
    responsibleRole: "broker",
    partyField: "brokerId",
    requirements: ({ order }) => {
      const role: Role = order.brokerId ? "broker" : "operator";
      return [
        {
          key: "process_number",
          label: "Número do processo",
          type: "text",
          required: true,
          role,
        },
        {
          key: "customs_docs",
          label: "Documentos aduaneiros",
          type: "file",
          required: true,
          role,
        },
        {
          key: "estimated_costs",
          label: "Custos previstos",
          type: "number",
          required: false,
          role,
        },
        {
          key: "actual_costs",
          label: "Custos realizados",
          type: "number",
          required: true,
          role,
        },
        {
          key: "release",
          label: "Liberação aduaneira",
          type: "confirm",
          required: true,
          role,
        },
      ];
    },
  },
  {
    key: "TRANSPORT",
    responsibleRole: "carrier",
    partyField: "carrierId",
    requirements: ({ order }) => {
      const role: Role = order.carrierId ? "carrier" : "operator";
      return [
        {
          key: "plate",
          label: "Placa do veículo",
          type: "text",
          required: true,
          role,
        },
        {
          key: "eta",
          label: "Previsão de entrega",
          type: "date",
          required: true,
          role,
        },
        {
          key: "status_update",
          label: "Situação do transporte",
          type: "text",
          required: false,
          role,
        },
        {
          key: "delivered",
          label: "Entrega realizada",
          type: "confirm",
          required: true,
          role,
        },
      ];
    },
  },
  {
    key: "DELIVERED",
    responsibleRole: "customer",
    partyField: "customerId",
    requirements: ({ deliveryConfirmationMode }) => [
      {
        key: "receipt_confirmed",
        label: "Recebimento confirmado",
        type: "confirm",
        required: true,
        role: deliveryConfirmationMode === "WELLMIX" ? "operator" : "customer",
      },
    ],
  },
];

/** Campo do pedido que identifica o parceiro de cada papel externo. */
export type PartyField =
  | "customerId"
  | "supplierId"
  | "agencyId"
  | "brokerId"
  | "shippingLineId"
  | "carrierId"
  | "comexId"
  | "logisticsId"
  | "ocpId"
  | "marketingAgencyId";

export const ROLE_PARTY_FIELD: Record<Role, PartyField | null> = {
  admin: null,
  operator: null,
  legal: null,
  customer: "customerId",
  supplier: "supplierId",
  agency: "agencyId",
  broker: "brokerId",
  shipping_line: "shippingLineId",
  carrier: "carrierId",
  comex: "comexId",
  logistics: "logisticsId",
  ocp: "ocpId",
  marketing_agency: "marketingAgencyId",
};
