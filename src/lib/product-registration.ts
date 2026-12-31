import { parseNumberInput } from "@/lib/number-input";
import { isNoPowerDetail } from "@/lib/booking-lots";

/*
 * Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): o
 * produto que veio do book e foi aprovado na cotação ganha o cadastro do
 * Sankhya no portal, com todos os campos da tela "Produto" do Sankhya (aba
 * Compras) e as 72 colunas da planilha de cadastro da Wellmix, já
 * preenchidos com o que o processo juntou (book, seleção, negociação e
 * amostra). Daqui o cadastro vai ao Sankhya pela API (DatasetSP.save na
 * entidade Produto, TGFPRO).
 *
 * Regra pura: o catálogo de campos, o de-para com as colunas da TGFPRO e a
 * conversão dos valores. Sem banco e sem rede.
 *
 * De-para: os campos padrão da TGFPRO têm a coluna conhecida (DESCRPROD,
 * REFFORN, NCM...). Os personalizados (AD_*) do Sankhya da Wellmix não estão
 * no código: a coluna é achada no dicionário do Sankhya (TDDCAM) pela
 * descrição do campo, a mesma da tela do Sankhya ("Gerente de Produto",
 * "Factory Code"...) ou o cabeçalho da planilha. O administrador corrige um
 * campo que não for achado (ou for achado errado) na própria tela.
 */

/*
 * Ordem dos blocos (dono, 30/11/2026): Identificação (com o Grupo e a linha,
 * os códigos Wellmix e Sankhya e o código do item na fábrica), Medidas e
 * pesos (com as caixas master e inner), Embalagem logo depois (dono,
 * 11/12/2026), Características, Alimentação, Certificações, Fiscal,
 * Informações adicionais e Supplier e Factory. "Situação" (descontinuado, solicita compra...) logo depois de
 * Características (dono, 30/11/2026). "group", "master" e "inner" saíram da tela:
 * os campos foram para Identificação e Medidas e pesos.
 */
export const REGISTRATION_SECTIONS = [
  "identity",
  "measures",
  "packing",
  "features",
  "status",
  "power",
  "certs",
  "fiscal",
  "other",
  "supplier",
] as const;
export type RegistrationSection = (typeof REGISTRATION_SECTIONS)[number];

export type RegistrationFieldType =
  /** Texto de uma linha. */
  | "text"
  /** Texto longo (várias linhas). */
  | "longtext"
  /** Número com decimais (medidas, pesos, CBM). */
  | "number"
  /** Número inteiro (peças, dias, idade). */
  | "int"
  /** Sim ou Não (as chaves do Sankhya): vai como "S" ou "N". */
  | "yesno"
  /** Data (vai como DD/MM/AAAA). */
  | "date"
  /** Código de outra tabela do Sankhya, com o nome ao lado (só na tela). */
  | "code"
  /**
   * Código escolhido numa lista lida do Sankhya, com busca ao digitar (dono,
   * 27/11/2026): grupo, linha, tipo de embalagem, unidades, marcas e país.
   * Sem a lista (Sankhya fora do ar ou não configurado), vira um "code".
   */
  | "lookup"
  /**
   * Vários códigos de uma lista do Sankhya (técnico, 28/11/2026):
   * composição, cores solicitadas, Pantone e sazonalidade. Os códigos ficam
   * separados por vírgula e vão para a sub-aba do produto (`subEntity`),
   * uma linha por código, depois da inclusão.
   */
  | "multi"
  /**
   * Parceiro do Sankhya (CODPARC), achado pela busca nos parceiros do
   * portal que têm código do Sankhya: o Supplier e a fábrica.
   */
  | "partner";

/** Listas do Sankhya que os campos "lookup" e "multi" usam. */
export const LOOKUP_KINDS = [
  "group",
  "line",
  "packageType",
  "unit",
  "brand",
  "brandWellmix",
  "country",
  "port",
  "composition",
  "color",
  "pantone",
  "seasonality",
  "layout",
] as const;
export type LookupKind = (typeof LOOKUP_KINDS)[number];

export interface RegistrationField {
  id: string;
  section: RegistrationSection;
  type: RegistrationFieldType;
  /** Coluna da TGFPRO já conhecida (campo padrão ou AD_ lido na carga). */
  column?: string;
  /**
   * Como o campo se chama no Sankhya e na planilha: a coluna é procurada no
   * dicionário (TDDCAM.DESCRCAMPO) por estes nomes.
   */
  labels: readonly string[];
  /**
   * Obrigatório: "portal" para gravar o produto no portal; "sankhya" para
   * enviar ao Sankhya (o asterisco da tela dele).
   */
  required?: "portal" | "sankhya";
  /** Unidade mostrada ao lado do número. */
  unit?: "m" | "kg" | "m3" | "days" | "pcs" | "ml";
  /** Valor de partida (S/N ou a unidade). */
  initial?: string;
  max?: number;
  /** Lista do Sankhya do campo "lookup". */
  lookup?: LookupKind;
  /** Coluna que recebe o nome escolhido, além do código. */
  nameColumn?: string;
  /** Vai o nome escolhido na lista, não o código (a marca, em MARCA). */
  sendName?: boolean;
  /** Só no portal: nunca vai ao Sankhya. */
  portalOnly?: boolean;
  /**
   * Lido do Sankhya, não enviado (dono, 15/12/2026): a coluna da consulta de
   * produto de onde vem o valor (o DUN-14 das caixas, EAN_CX e EAN_IN).
   */
  readFrom?: string;
  /** Sub-aba do produto (entidade) que recebe os códigos do campo "multi". */
  subEntity?: string;
  /**
   * Campo "multi" digitado em texto aberto (o Pantone; dono, 11/12/2026): a
   * lista do Sankhya só sugere, e no envio o texto acha o código na lista ou
   * vira um registro novo nela (`freeTextNames`, `pantoneKey`).
   */
  freeText?: boolean;
  /**
   * Vai ao Sankhya fora da TGFPRO (volume alternativo); o texto diz onde
   * ("" = não vai: o Sankhya calcula).
   */
  target?: string;
  /**
   * Gerado na inclusão no Sankhya (o SKU = REFFORN, "WX" + CODPROD; dono,
   * 27/11/2026): só mostrado, nunca digitado, pré-preenchido, copiado do
   * semelhante nem enviado pelo formulário.
   */
  generated?: boolean;
  /**
   * Só no Relatório de inspeção (dono, 11/12/2026: as medidas da caixa
   * master só existem lá): fora do formulário, do rascunho, dos obrigatórios
   * e da completude. A validação do relatório leva ao cadastro e ao Sankhya.
   */
  inspectionOnly?: boolean;
  /**
   * Valor fixo, fora do formulário (dono, 30/11/2026: a unidade de venda e a
   * de compra vão sempre "UN - UNIDADE"): gravado e enviado sempre assim.
   */
  fixed?: string;
  /**
   * Mostrado no cabeçalho, sem edição na tela (dono, 30/11/2026: o Gerente
   * de Produto vem de quem travou o book ou do produto que já existe).
   */
  header?: boolean;
  /**
   * Vem do book, fora do formulário (dono, 17/12/2026: a Linha de produto é
   * escolhida ou criada na capa do book, obrigatória lá).
   */
  fromBook?: boolean;
  /**
   * Pergunta do memorial de certificação (dono, 06/12/2026;
   * docs/CERTIFICATION.md, "Memorial de certificação por produto"): feita já
   * no cadastro, para o memorial do pedido nascer completo. Só no portal,
   * fora da completude do cadastro; o Sim/Não começa em branco (sem resposta
   * não vira "Não").
   */
  memorial?: boolean;
}

/** Tipo que tem o nome ao lado do código. */
export const hasName = (field: Pick<RegistrationField, "type">) =>
  field.type === "code" ||
  field.type === "lookup" ||
  field.type === "multi" ||
  field.type === "partner";

/** Fora da TGFPRO: sub-aba, volume alternativo ou só no portal. */
export const outsideProduct = (field: RegistrationField) =>
  !!field.portalOnly || field.type === "multi" || field.target !== undefined;

/** Os códigos de um campo "multi" (só números, sem repetir). */
export function multiCodes(raw: string | undefined): string[] {
  return [
    ...new Set(
      (raw ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter((x) => /^\d{1,9}$/.test(x)),
    ),
  ];
}

/** Separador dos nomes de um campo "multi" (só para mostrar). */
export const MULTI_NAME_SEPARATOR = " | ";

const f = (
  id: string,
  section: RegistrationSection,
  type: RegistrationFieldType,
  labels: readonly string[],
  extra: Partial<RegistrationField> = {},
): RegistrationField => ({ id, section, type, labels, ...extra });

const yes = (
  id: string,
  section: RegistrationSection,
  labels: readonly string[],
  initial: "S" | "N" = "N",
  extra: Partial<RegistrationField> = {},
) => f(id, section, "yesno", labels, { initial, ...extra });

/**
 * As perguntas do memorial de certificação feitas no cadastro (dono,
 * 06/12/2026): o id do campo, o tipo e o nome (o da planilha da
 * certificadora). O memorial lê o mesmo id.
 */
export const MEMORIAL_QUESTIONS: ReadonlyArray<
  readonly [string, "yesno" | "text", string]
> = [
  ["cmAgeRestriction", "text", "Restrição Faixa Etária"],
  ["cmEva", "yesno", "Possui EVA"],
  ["cmPowder", "yesno", "Possui Pó, Pasta, Líquido ou Gel"],
  ["cmCord", "yesno", "Possui cordão"],
  ["cmMagnet", "yesno", "Possui imã"],
  ["cmBatteryIncluded", "yesno", "Pilha/Bateria inclusa no brinquedo"],
  ["cmLaser", "yesno", "Apresenta Laser"],
  ["cmStaple", "yesno", "Possui grampo"],
  ["cmPlasticBag", "yesno", "Possui saco plástico"],
  ["cmMetalClasp", "yesno", "Possui fecho metálico"],
  ["cmPlushExterior", "text", "Material Exterior (Pelúcia)"],
  ["cmFilling", "text", "Tipo de Enchimento"],
  ["cmSeam", "text", "Modo de Costura"],
  ["cmFixing", "text", "Método de fixação de componentes"],
];

/**
 * Os campos, na ordem da tela: os da tela do Sankhya (aba Compras) e os da
 * planilha de cadastro (CADASTRO, colunas A a BT). Cada coluna da planilha
 * tem o seu campo; os dois nomes ficam em `labels`.
 */
export const REGISTRATION_FIELDS: readonly RegistrationField[] = [
  // Identificação.
  f(
    "descrPt",
    "identity",
    "text",
    ["Descrição", "Descrição do Produto", "DESCRIÇÃO PORTUGUÊS"],
    { column: "DESCRPROD", required: "portal", max: 100 },
  ),
  f("descrEn", "identity", "text", ["Descrição Inglês", "DESCRIÇÃO INGLÊS"], {
    column: "AD_DESCRPRODINGLES",
    max: 100,
  }),
  // Descrição complementar: o campo "Características" (COMPLDESC é do
  // Sankhya, que grava nele o código Wellmix).
  f(
    "descrSale",
    "identity",
    "longtext",
    ["Características", "Descrição Venda", "DESCRIÇÃO VENDA"],
    { column: "CARACTERISTICAS", max: 2000 },
  ),
  // Marca nativa: vai só o nome, em MARCA; o Sankhya liga o CODMARCA.
  f("brand", "identity", "lookup", ["Marca", "NOME DA MARCA"], {
    column: "MARCA",
    sendName: true,
    lookup: "brand",
    required: "sankhya",
    max: 60,
  }),
  f("brandWellmix", "identity", "lookup", ["Marca Wellmix"], {
    column: "AD_CODMARCAWELL",
    lookup: "brandWellmix",
    max: 12,
  }),
  f(
    "productManager",
    "identity",
    "text",
    ["Gerente de Produto", "GERENTE DE PRODUTO"],
    // Obrigatório (dono, 29/11/2026): todo produto tem um GP da lista do
    // Sankhya; o de quem cuida da solicitação vem escolhido pelo nome.
    // No cabeçalho, sem edição (dono, 30/11/2026): o GP de quem travou o
    // book ou o do produto que já existe.
    {
      column: "AD_GP_RESPONSAVEL",
      max: 120,
      required: "sankhya",
      header: true,
    },
  ),
  f(
    "seasonality",
    "identity",
    "multi",
    ["Sazonalidade", "SAZONALIDADE (PREENCHER: NATAL,CRIANÇAS)"],
    { lookup: "seasonality", subEntity: "AD_SAZONALIDADEPROD" },
  ),
  yes("hotsell", "identity", ["Hotsell", "HOTSELL (S/N)"], "N", {
    column: "AD_HOTSELL",
  }),
  yes("combat", "identity", ["Combate", "COMBATE (S/N)"], "N", {
    column: "AD_COMBATE",
  }),
  // Grupo e linha (dono, 27/11/2026): só o Grupo e o Cód. Linha, escolhidos
  // nas listas do Sankhya; Sub grupo, Coleção e Categoria vêm do Grupo.
  f("group", "identity", "lookup", ["Grupo", "CÓDIGO DO GRUPO"], {
    column: "CODGRUPOPROD",
    lookup: "group",
    required: "portal",
    max: 64,
  }),
  f(
    "productLine",
    "identity",
    "lookup",
    ["Cód.Linha", "Cód. Linha", "Código da Linha", "Linha", "NOME DA LINHA"],
    { column: "AD_CODLINHA", lookup: "line", max: 12, fromBook: true },
  ),
  // Supplier e Factory (técnico do Sankhya, 28/11/2026): os dois vão pelo
  // código do parceiro (CODPARC): o Supplier em CODPARCFORN e a fábrica em
  // CODFAB (Cód. Fabricante). O código do item na fábrica, em AD_FACTORYCODE.
  f(
    "supplierCode",
    "supplier",
    "partner",
    [
      "Parceiro Fornecedor preferencial",
      "Parceiro Fornecedor",
      "CÓDIGO PARCEIRO FORNECEDOR PREFERENCIAL",
    ],
    { column: "CODPARCFORN", max: 12 },
  ),
  f("factory", "supplier", "partner", ["Cód. Fabricante", "Fábrica"], {
    column: "CODFAB",
    max: 12,
  }),
  f(
    "factoryCode",
    "identity",
    "text",
    ["Factory Code", "CÓDIGO FABRICA (PRODUTO)", "CÓDIGO FABRICANTE"],
    { column: "AD_FACTORYCODE", max: 100 },
  ),
  // O REFFORN é o código Wellmix: vai "0" na inclusão e o Sankhya troca
  // pelo código (inicial do grupo + número; técnico, 28/11/2026). Só leitura.
  f("supplierRef", "identity", "text", ["Referência do Fornecedor"], {
    column: "REFFORN",
    generated: true,
    max: 60,
  }),
  // Código Sankhya (CODPROD; dono, 30/11/2026): só mostrado, depois da
  // inclusão; nunca vai no cadastro (o Sankhya gera).
  f("sankhyaCode", "identity", "text", ["Código Sankhya", "CODPROD"], {
    column: "CODPROD",
    generated: true,
    max: 20,
  }),
  f("country", "supplier", "lookup", ["País de origem", "País"], {
    column: "CODPAIS",
    lookup: "country",
    max: 12,
  }),
  f(
    "port",
    "supplier",
    "lookup",
    ["Porto de embarque", "Porto Preferencial", "PORTO DE EMBARQUE"],
    { column: "AD_IDPORTO", lookup: "port", max: 12 },
  ),
  f(
    "leadTime",
    "supplier",
    "int",
    ["Lead time de compra", "LEAD TIME DE COMPRA (EX: 90)", "Lead Time"],
    { column: "LEADTIME", unit: "days" },
  ),
  // Unidades e situação.
  f("unit", "status", "lookup", ["Unidade padrão", "Unidade"], {
    column: "CODVOL",
    lookup: "unit",
    required: "sankhya",
    initial: "UN",
    fixed: "UN",
    max: 6,
  }),
  f("purchaseUnit", "status", "lookup", ["Unid. Compra", "Unidade de Compra"], {
    column: "CODVOLCOMPRA",
    lookup: "unit",
    initial: "UN",
    fixed: "UN",
    max: 6,
  }),
  yes("discontinued", "status", ["Descontinuado"], "N", {
    column: "AD_DESCONTINUADO",
  }),
  f("discontinuedReason", "status", "text", ["Motivo Descontinuado"], {
    column: "AD_MOTIVODESCONTINUADO",
    max: 100,
  }),
  f("discontinuedAt", "status", "date", ["Data Descontinuado"], {
    column: "AD_DHDESCONTINUADO",
  }),
  yes(
    "requestsPurchase",
    "status",
    ["Solicita compra?", "Solicita compra"],
    "S",
    { column: "SOLCOMPRA" },
  ),
  yes(
    "canTrade",
    "status",
    [
      "Permite comprar/vender este produto?",
      "Permite comprar/vender este produto",
    ],
    "S",
    { column: "PERMCOMPPROD" },
  ),
  yes("catalog", "status", ["Catálogo Produto", "Catálogo"], "S", {
    column: "AD_CATALOGO",
  }),
  yes("usesMfgDate", "status", ["Utiliza data de Fabricação"], "N", {
    column: "USALOTEDTFAB",
  }),
  yes("usesExpiry", "status", ["Utiliza data de Validade"], "N", {
    column: "USALOTEDTVAL",
  }),
  yes("mapa", "status", ["Obrigatório MAPA"], "N", { column: "AD_MAPA" }),
  yes("dumping", "status", ["Dumping"], "N", { column: "AD_DUMPING" }),
  // Certificações.
  yes("anatel", "certs", ["Obrig. Certific. ANATEL", "ANATEL (S/N)"], "N", {
    column: "AD_OBRIGACERT",
  }),
  yes("inmetro", "certs", ["Obrig. Certific. INMETRO", "INMETRO (S/N)"], "N", {
    column: "AD_OBRIGACERTINM",
  }),
  yes("anvisa", "certs", ["Obrig. Certific. ANVISA", "ANVISA (S/N)"], "N", {
    column: "AD_OBRIGACERTANV",
  }),
  // Perguntas do memorial de certificação (dono, 06/12/2026): o que a
  // certificadora pede e o Sankhya não tem. Só no portal; o memorial do
  // pedido (src/lib/cert-memorial.ts) já nasce com estas respostas.
  ...MEMORIAL_QUESTIONS.map(([id, type, label]) =>
    f(id, "certs", type, [label], {
      portalOnly: true,
      memorial: true,
      ...(type === "text" ? { max: 160 } : {}),
    }),
  ),
  // Características do produto.
  yes("sound", "features", ["Produto tem SOM", "PRODUTO TEM SOM (S/N)"], "N", {
    column: "AD_SOM",
  }),
  yes("light", "features", ["Produto tem LUZ", "PRODUTO TEM LUZ (S/N)"], "N", {
    column: "AD_LUZ",
  }),
  yes(
    "movement",
    "features",
    ["Produto tem MOVIMENTO", "PRODUTO TEM MOVIMENTO (S/N)"],
    "N",
    { column: "AD_MOVIMENTO" },
  ),
  yes("freeWheel", "features", ["Roda livre", "RODA LIVRE (S/N)"], "N", {
    column: "AD_RODALIVRE",
  }),
  yes("friction", "features", ["A fricção", "A FRICÇÃO (S/N)"], "N", {
    column: "AD_FRICCAO",
  }),
  yes("windUp", "features", ["A corda", "A CORDA (S/N)"], "N", {
    column: "AD_A_CORDA",
  }),
  yes("bumpAndGo", "features", ["Bate e volta", "BATE E VOLTA (S/N)"], "N", {
    column: "AD_BATEVOLTA",
  }),
  yes(
    "remote",
    "features",
    ["Controle Remoto", "COM CONTROLE REMOTO (S/N)"],
    "N",
    { column: "AD_C_REMOTO" },
  ),
  f("ageRange", "features", "int", ["Faixa Etária", "FAIXA ETÁRIA (NÚMERO)"], {
    column: "AD_FAIXAETARIA",
  }),
  // Composição, cores solicitadas e Pantone: listas do Sankhya, vários por
  // produto, gravados nas sub-abas do produto depois da inclusão (técnico,
  // 28/11/2026). O Sankhya monta sozinho os textos AD_COMPOSICAOT,
  // AD_CORESDISP e AD_PANTONE.
  f("composition", "features", "multi", ["Composição", "COMPOSIÇÃO"], {
    lookup: "composition",
    subEntity: "AD_COMPOSICAOPROD",
  }),
  f(
    "requestedColor",
    "features",
    "multi",
    ["Cores solicitadas", "COR SOLICITADA (TEXTO)"],
    { lookup: "color", subEntity: "AD_CORPROD" },
  ),
  // Pantone em texto aberto (dono, 11/12/2026): é o código da cor, não uma
  // escolha; a lista AD_PANTONES só sugere e ganha o que não tiver.
  f("pantone", "features", "multi", ["Pantone", "PANTONE"], {
    lookup: "pantone",
    subEntity: "AD_PANTONEPROD",
    freeText: true,
  }),
  f("assortmentQty", "features", "int", ["Sortimento", "QTD SORTIMENTO"], {
    column: "AD_SORT",
  }),
  yes(
    "assortmentColor",
    "features",
    ["Sortimento Cor", "SORTIMENTO COR (S/N)"],
    "N",
    { column: "AD_SORT_COR" },
  ),
  yes(
    "assortmentModel",
    "features",
    ["Sortimento Modelo", "SORTIMENTO MODELO (S/N)"],
    "N",
    { column: "AD_SORT_MODELO" },
  ),
  // Texto com a unidade, como os produtos recentes ("450ML", "1,8L").
  f(
    "capacity",
    "features",
    "text",
    ["Capacidade Volumétrica", "CAPACIDADE (ML/KG)"],
    { column: "AD_CAPACIDADEVOL", max: 60 },
  ),
  yes(
    "dishwasher",
    "features",
    ["Vai a lava Louças", "LAVA-LOUÇAS (S/N)"],
    "N",
    { column: "AD_LAVALOUCAS" },
  ),
  yes("oven", "features", ["Vai ao forno", "FORNO (S/N)"], "N", {
    column: "AD_FORNO",
  }),
  yes(
    "microwave",
    "features",
    ["Vai ao Micro Ondas", "MICROONDAS (S/N)"],
    "N",
    { column: "AD_MICROONDAS" },
  ),
  // Alimentação: pilhas e baterias (listas do dicionário: vai o número).
  f(
    "powerType",
    "power",
    "text",
    ["Tipo Alimentação Produto", "TIPO ALIMENTAÇÃO PRODUTO"],
    { column: "AD_TIPOALIMENTACAO", max: 120 },
  ),
  f(
    "batteryType",
    "power",
    "text",
    ["Tipo Pilha/Bateria Produto", "TIPO PILHA/ BATERIA PRODUTO"],
    { column: "AD_TIPOPILHA", max: 120 },
  ),
  f(
    "batteryQty",
    "power",
    "int",
    ["Qtd Pilha Bateria Produto", "QTD PILHA BATERIA PRODUTO"],
    { column: "AD_QTDEPILHA" },
  ),
  f(
    "accessoryPowerType",
    "power",
    "text",
    ["Tipo Alimentação Acessório", "TIPO ALIMENTAÇÃO ACESSÓRIO"],
    { column: "AD_TIPOALIMENTACAOACES", max: 120 },
  ),
  f(
    "accessoryBatteryType",
    "power",
    "text",
    ["Tipo Pilha/Bateria Acessório", "TIPO PILHA/ BATERIA ACESSÓRIO"],
    { column: "AD_TIPOPILHAACES", max: 120 },
  ),
  f(
    "accessoryBatteryQty",
    "power",
    "int",
    ["Qtd Pilha/Bateria Acessório", "QTD PILHA/ BATERIA ACESSÓRIO"],
    { column: "AD_QTDEBATERIA" },
  ),
  // Embalagem: a situação, o layout e o tipo são obrigatórios para enviar
  // ao Sankhya (dono, 30/12/2026).
  f("packageStatus", "packing", "text", ["Situação Embalagem"], {
    column: "AD_SITUACAOEMB",
    required: "sankhya",
    max: 120,
  }),
  // Layout da embalagem (API do Sankhya, 01/12/2026): o código do layout
  // cadastrado em AD_LAYOUTS vai em AD_CODLAYOUT (antes, texto em
  // AD_LAYOUTEMB; o texto antigo do rascunho fica só como nome).
  f("packageLayout", "packing", "lookup", ["Layout da Embalagem"], {
    column: "AD_CODLAYOUT",
    lookup: "layout",
    required: "sankhya",
    max: 12,
  }),
  f(
    "packageType",
    "packing",
    "lookup",
    ["Cód. Tipo Embalagem", "TIPO DE EMBALAGEM"],
    {
      column: "AD_CODTIPOEMB",
      lookup: "packageType",
      required: "sankhya",
      max: 12,
    },
  ),
  f(
    "piecesPerPackage",
    "packing",
    "int",
    ["Qtde de Peças na Embalagem", "QUANTIDADE DE PEÇAS NA EMBALAGEM"],
    { column: "AD_QTDEPECASEMB", unit: "pcs" },
  ),
  f(
    "piecesPerDisplay",
    "packing",
    "int",
    ["Qtde de peças no Display", "QUANTIDADE DE PEÇAS NO DISPLAY"],
    { column: "AD_QTDEEMBDISP", unit: "pcs" },
  ),
  // A embalagem individual vai em ALTURA/LARGURA/ESPESSURA; a peça sem
  // embalagem, em AD_EMB* (técnico, 28/11/2026; antes ia trocado). Desde
  // 15/12/2026 (dono), a embalagem só vem do Relatório de inspeção.
  f(
    "packHeight",
    "packing",
    "number",
    ["Altura", "ALTURA DA EMBALAGEM INDIVIDUAL (M)"],
    { column: "ALTURA", unit: "m", inspectionOnly: true },
  ),
  f(
    "packWidth",
    "packing",
    "number",
    ["Largura", "LARGURA DA EMBALAGEM INDIVIDUAL (M)"],
    { column: "LARGURA", unit: "m", inspectionOnly: true },
  ),
  f(
    "packDepth",
    "packing",
    "number",
    ["Espessura/Profundidade", "PROFUNDIDADE  DA EMBALAGEM INDIVIDUAL (M)"],
    { column: "ESPESSURA", unit: "m", inspectionOnly: true },
  ),
  // DUN-14 das caixas (dono, 06/12/2026; docs/ORDER_SIGNATURE.md, 2e): o
  // código de barras da caixa master e da inner, que a folha do pedido
  // mostra. Não é digitado (dono, 11/12/2026): o Sankhya gera no cadastro e
  // o portal guarda depois; aqui só mostrado, o do produto.
  f("dunMaster", "packing", "text", ["DUN-14 da caixa master"], {
    portalOnly: true,
    readFrom: "EAN_CX",
    generated: true,
    max: 14,
  }),
  f("dunInner", "packing", "text", ["DUN-14 da caixa inner"], {
    portalOnly: true,
    readFrom: "EAN_IN / EAN_C1",
    generated: true,
    max: 14,
  }),
  // A peça: medidas e pesos. As três medidas são obrigatórias (dono,
  // 15/12/2026): o portal calcula delas o M3 que o Sankhya exige.
  f(
    "height",
    "measures",
    "number",
    ["Altura Produto sem Embalagem (m)", "ALTURA DA PEÇA (M)"],
    { column: "AD_EMBALTURA", unit: "m", required: "sankhya" },
  ),
  f(
    "width",
    "measures",
    "number",
    ["Largura Produto sem Embalagem (m)", "LARGURA DA PEÇA (M)"],
    { column: "AD_EMBLARGURA", unit: "m", required: "sankhya" },
  ),
  f(
    "depth",
    "measures",
    "number",
    ["Profundidade Produto sem Embalagem (m)", "PROFUNDIDADE DA PEÇA (M)"],
    { column: "AD_EMBESPESSURA", unit: "m", required: "sankhya" },
  ),
  f("netWeight", "measures", "number", ["Peso Líquido", "PESO LÍQUIDO (KG)"], {
    column: "PESOLIQ",
    unit: "kg",
  }),
  f("grossWeight", "measures", "number", ["Peso Bruto", "PESO BRUTO (KG)"], {
    column: "PESOBRUTO",
    required: "sankhya",
    unit: "kg",
  }),
  // Caixa master e inner: volumes alternativos do produto (TGFVOA; CX e
  // IN), gravados depois da inclusão. O CBM o Sankhya calcula das medidas.
  f(
    "masterQty",
    "measures",
    "int",
    ["Qtde de Peças na Caixa Master", "QUANTIDADE DE PEÇAS  - CAIXA MASTER"],
    { unit: "pcs", target: "TGFVOA.QUANTIDADE (CX)", required: "sankhya" },
  ),
  f(
    "masterHeight",
    "measures",
    "number",
    ["Altura da Master", "ALTURA DA MASTER (M)"],
    {
      unit: "m",
      target: "TGFVOA.AD_ALTURA (CX)",
      inspectionOnly: true,
    },
  ),
  f(
    "masterWidth",
    "measures",
    "number",
    ["Largura da Master", "LARGURA DA MASTER (M)"],
    {
      unit: "m",
      target: "TGFVOA.AD_LARGURA (CX)",
      inspectionOnly: true,
    },
  ),
  f(
    "masterDepth",
    "measures",
    "number",
    ["Profundidade da Master", "PROFUNDIDADE DA MASTER (M)"],
    {
      unit: "m",
      target: "TGFVOA.AD_ESPESSURA (CX)",
      inspectionOnly: true,
    },
  ),
  f(
    "innerQty",
    "measures",
    "int",
    ["Qtde de Peças na Caixa Inner", "QUANTIDADE DE PEÇAS  - CAIXA INNER"],
    { unit: "pcs", target: "TGFVOA.QUANTIDADE (IN)" },
  ),
  f(
    "innerHeight",
    "measures",
    "number",
    ["Altura da Inner", "ALTURA DA INNER (M)"],
    {
      unit: "m",
      target: "TGFVOA.AD_ALTURA (IN)",
      inspectionOnly: true,
    },
  ),
  f(
    "innerWidth",
    "measures",
    "number",
    ["Largura da Inner", "LARGURA DA INNER (M)"],
    {
      unit: "m",
      target: "TGFVOA.AD_LARGURA (IN)",
      inspectionOnly: true,
    },
  ),
  f(
    "innerDepth",
    "measures",
    "number",
    ["Profundidade da Inner", "PROFUNDIDADE DA INNER (M)"],
    {
      unit: "m",
      target: "TGFVOA.AD_ESPESSURA (IN)",
      inspectionOnly: true,
    },
  ),
  // Fiscal.
  f("ncm", "fiscal", "text", ["NCM"], {
    column: "NCM",
    required: "sankhya",
    max: 10,
  }),
  // Informações adicionais.
  f("obsInfo", "other", "longtext", ["Observação Wellmix", "Observações"], {
    column: "AD_OBSWELLMIX",
    max: 2000,
  }),
  f(
    "specificationInfo",
    "other",
    "longtext",
    ["Comments and Specifications", "INFORMAÇÕES ADICIONAIS"],
    { column: "AD_OBS_GP_COMPRAS", max: 4000 },
  ),
];

const BY_ID = new Map(REGISTRATION_FIELDS.map((x) => [x.id, x]));
export const registrationField = (id: string) => BY_ID.get(id);

/** Os valores do formulário: o que foi digitado, por campo (e "<id>:name" no código). */
export type RegistrationValues = Record<string, string>;

/** Chave do nome mostrado ao lado do código (não vai ao Sankhya). */
export const nameKey = (id: string) => `${id}:name`;

/** Os valores de partida dos campos com padrão (S/N e unidade). */
export function registrationDefaults(): RegistrationValues {
  const out: RegistrationValues = {};
  for (const field of REGISTRATION_FIELDS)
    if (field.initial) out[field.id] = field.initial;
  return out;
}

/** Nome do valor fixo (a unidade "UN - UNIDADE"). */
const FIXED_NAMES: Record<string, string> = { UN: "UNIDADE" };
export const fixedName = (value: string) => FIXED_NAMES[value] ?? value;

/**
 * O que é só do filho, no cadastro pelo produto pai (dono, 30/12/2026):
 * guardado à parte dos campos do pai. Em branco, a descrição sai sozinha (a
 * do pai com a variação) e a B2C é a do pai; o modelo é o Sortimento modelo
 * do Sankhya (S ou N).
 */
export const CHILD_FIELDS = {
  childDescr: { of: "descrPt", max: 100 },
  childDescrSale: { of: "descrSale", max: 2000 },
  childModel: { of: "assortmentModel", max: 1 },
} as const;
export type ChildField = keyof typeof CHILD_FIELDS;
const CHILD_KEYS = Object.keys(CHILD_FIELDS) as ChildField[];

function cleanChild(id: ChildField, raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  if (id === "childModel") return raw === "S" || raw === "N" ? raw : undefined;
  const text =
    id === "childDescrSale" ? raw.trim() : raw.replace(/\s+/g, " ").trim();
  return text.slice(0, CHILD_FIELDS[id].max).trim() || undefined;
}

/** Só as chaves do catálogo, aparadas e no tamanho máximo. */
export function cleanValues(raw: Record<string, unknown>): RegistrationValues {
  const out: RegistrationValues = {};
  for (const id of CHILD_KEYS) {
    const own = cleanChild(id, raw[id]);
    if (own) out[id] = own;
  }
  for (const field of REGISTRATION_FIELDS) {
    // O gerado (SKU, DUN-14) não é guardado no rascunho: vem do produto. O
    // do Relatório de inspeção (medidas da master) também não.
    if (field.generated || field.inspectionOnly) continue;
    // Fixo (unidades): sempre o mesmo, digite-se o que for.
    if (field.fixed) {
      out[field.id] = field.fixed;
      out[nameKey(field.id)] = FIXED_NAMES[field.fixed] ?? field.fixed;
      continue;
    }
    for (const key of hasName(field)
      ? [field.id, nameKey(field.id)]
      : [field.id]) {
      const v = raw[key];
      if (typeof v !== "string") continue;
      if (field.type === "multi") {
        // Só os códigos da lista; o nome é a conferência de quem lê.
        const text =
          key === field.id
            ? multiCodes(v).slice(0, 40).join(",")
            : v.replace(/\s+/g, " ").trim().slice(0, 1500);
        if (text) out[key] = text;
        continue;
      }
      // O Layout antigo era texto: inteiro até virar o nome (abaixo).
      const max =
        key !== field.id || field.lookup === "layout"
          ? 120
          : (field.max ?? 120);
      const text =
        field.type === "longtext"
          ? v.trim().slice(0, max)
          : v.replace(/\s+/g, " ").trim().slice(0, max);
      if (text) out[key] = text;
    }
  }
  return layoutCodeOnly(out);
}

/**
 * O Layout da embalagem era texto livre até 01/12/2026: o que não é código
 * (só números) fica como o nome, para quem cadastra escolher na lista, e
 * nunca vai ao Sankhya como código.
 */
export function layoutCodeOnly(values: RegistrationValues): RegistrationValues {
  const raw = values.packageLayout;
  if (!raw || /^\d{1,12}$/.test(raw)) return values;
  const out = { ...values };
  delete out.packageLayout;
  out[nameKey("packageLayout")] ||= raw;
  return out;
}

/* ------------------------------------------------------------------------ */
/* Dicionário do Sankhya e de-para                                           */
/* ------------------------------------------------------------------------ */

export interface DictionaryField {
  /** Nome da coluna (NOMECAMPO). */
  column: string;
  /** Descrição (DESCRCAMPO), o nome na tela do Sankhya. */
  label: string;
  /** Tipo (TIPCAMPO): S texto, I inteiro, F decimal, D/H data… */
  type: string | null;
}

export interface DictionaryOption {
  value: string;
  label: string;
}

/** Os campos da TGFPRO lidos do dicionário do Sankhya (guardados no portal). */
export interface ProductDictionary {
  loadedAt: string;
  fields: DictionaryField[];
  /** Opções dos campos de lista (TDDOPC), por coluna. */
  options: Record<string, DictionaryOption[]>;
}

/** Nome comparável: sem acento, maiúsculas, só letras e números. */
export function labelKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\(S\/N\)|\(M\)|\(KG\)|\(M³\)|\(M3\)/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * Chave do Pantone para comparar (dono, 11/12/2026): sem acento, espaço,
 * pontuação e o prefixo "PANTONE": "Pantone 286 C" = "286C" = "286 c".
 */
export function pantoneKey(value: string): string {
  return labelKey(value).replace(/^PANTONE/, "");
}

/** Maior texto de um Pantone gravado na lista do Sankhya. */
export const FREE_TEXT_NAME_MAX = 100;

/**
 * Os nomes digitados num campo de texto aberto (o Pantone): vários
 * separados por vírgula, ponto e vírgula ou "|", em maiúsculas como a
 * lista do Sankhya, sem repetir. "+" e "/" ficam (um Pantone composto,
 * "231C+4975C", é um registro só na lista).
 */
export function freeTextNames(text: string | undefined): string[] {
  const out = new Map<string, string>();
  for (const part of (text ?? "").split(/[|,;]/)) {
    const name = part
      .replace(/\s+/g, " ")
      .trim()
      .toUpperCase()
      .slice(0, FREE_TEXT_NAME_MAX)
      .trim();
    const key = pantoneKey(name);
    if (key && !out.has(key)) out.set(key, name);
  }
  return [...out.values()];
}

/** Coluna válida da TGFPRO (letras, números e "_"). */
export const isColumnName = (value: string) =>
  /^[A-Z][A-Z0-9_]{0,39}$/.test(value);

/** De onde veio a coluna do campo. */
export type ColumnSource =
  /** Coluna padrão conhecida (ou AD_ que a carga já lê). */
  | "known"
  /** Achada no dicionário pelo nome do campo. */
  | "dictionary"
  /** Escolhida pelo administrador. */
  | "override"
  /** Não achada: o campo fica só no portal. */
  | "none"
  /** O administrador marcou para não enviar. */
  | "off";

export interface ColumnResolution {
  column: string | null;
  source: ColumnSource;
  /** Opções da lista do Sankhya, quando o campo é de lista. */
  options: DictionaryOption[];
  /** A coluna conhecida ou escolhida não existe no dicionário lido. */
  absent?: boolean;
}

/** "-" no de-para do administrador: não enviar o campo. */
export const OFF = "-";

/**
 * Coluna de cada campo: a escolhida pelo administrador, a conhecida ou a
 * achada no dicionário pelo nome. Com o dicionário lido, coluna que não
 * existe nele não é enviada (o Sankhya recusaria o cadastro inteiro). Duas
 * vezes a mesma coluna: fica com o primeiro campo.
 */
export function resolveColumns(
  dictionary: ProductDictionary | null,
  overrides: Record<string, string> = {},
): Record<string, ColumnResolution> {
  const byColumn = new Map(
    (dictionary?.fields ?? []).map((x) => [x.column.toUpperCase(), x]),
  );
  const byLabel = new Map<string, DictionaryField[]>();
  for (const x of dictionary?.fields ?? []) {
    const key = labelKey(x.label);
    if (!key) continue;
    byLabel.set(key, [...(byLabel.get(key) ?? []), x]);
  }
  // As colunas do nome (MARCA) não são achadas pelo rótulo de outro campo.
  const used = new Set<string>(
    REGISTRATION_FIELDS.flatMap((x) => (x.nameColumn ? [x.nameColumn] : [])),
  );
  const out: Record<string, ColumnResolution> = {};
  const optionsOf = (column: string | null) =>
    (column && dictionary?.options[column]) || [];
  for (const field of REGISTRATION_FIELDS) {
    const override = overrides[field.id]?.trim().toUpperCase();
    if (outsideProduct(field) && !override) {
      out[field.id] = { column: null, source: "none", options: [] };
      continue;
    }
    if (override === OFF) {
      out[field.id] = { column: null, source: "off", options: [] };
      continue;
    }
    let column: string | null = null;
    let source: ColumnSource = "none";
    if (override && isColumnName(override)) {
      column = override;
      source = "override";
    } else if (field.column) {
      column = field.column;
      source = "known";
    } else if (dictionary) {
      for (const label of field.labels) {
        const found = (byLabel.get(labelKey(label)) ?? []).filter(
          (x) => !used.has(x.column.toUpperCase()),
        );
        // Mais de um com o mesmo nome: o personalizado (AD_) primeiro.
        const pick =
          found.find((x) => x.column.toUpperCase().startsWith("AD_")) ??
          found[0];
        if (pick) {
          column = pick.column.toUpperCase();
          source = "dictionary";
          break;
        }
      }
    }
    if (column && used.has(column)) {
      out[field.id] = { column: null, source: "none", options: [] };
      continue;
    }
    if (column) used.add(column);
    if (column && dictionary && !byColumn.has(column)) {
      out[field.id] = {
        column: null,
        source: "none",
        options: [],
        absent: true,
      };
      continue;
    }
    out[field.id] = { column, source, options: optionsOf(column) };
  }
  return out;
}

/* ------------------------------------------------------------------------ */
/* Conferência e valores para o Sankhya                                      */
/* ------------------------------------------------------------------------ */

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Número digitado (vírgula ou ponto); vazio = nulo; ilegível = NaN. */
export function registrationNumber(
  field: RegistrationField,
  raw: string | undefined,
): number | null {
  if (!raw?.trim()) return null;
  return parseNumberInput(raw, { int: field.type === "int" });
}

/** Campos com valor que não dá para ler (número, data). */
export function invalidFields(values: RegistrationValues): string[] {
  const out: string[] = [];
  for (const field of REGISTRATION_FIELDS) {
    const raw = values[field.id];
    if (!raw) continue;
    if (field.type === "number" || field.type === "int") {
      const n = registrationNumber(field, raw);
      if (n !== null && (!Number.isFinite(n) || n < 0)) out.push(field.id);
      else if (field.type === "int" && n !== null && !Number.isInteger(n))
        out.push(field.id);
    } else if (field.type === "date" && !DATE.test(raw)) out.push(field.id);
    else if (field.type === "yesno" && raw !== "S" && raw !== "N")
      out.push(field.id);
  }
  return out;
}

/** Obrigatórios sem valor, para gravar no portal ou para enviar ao Sankhya. */
/**
 * Obrigatório conforme o que foi preenchido (dono, 29/11/2026): as medidas
 * da caixa só com as peças da caixa, a pilha só com o tipo de alimentação, o
 * motivo só no descontinuado.
 */
export const REQUIRED_IF: Readonly<
  Record<string, { field: string; equals?: string }>
> = {
  batteryType: { field: "powerType" },
  batteryQty: { field: "powerType" },
  accessoryBatteryType: { field: "accessoryPowerType" },
  accessoryBatteryQty: { field: "accessoryPowerType" },
  discontinuedReason: { field: "discontinued", equals: "S" },
};

/** A condição do obrigatório condicional vale com estes valores. */
export function requiredIfActive(
  id: string,
  values: RegistrationValues,
): boolean {
  const rule = REQUIRED_IF[id];
  if (!rule) return false;
  const other = values[rule.field]?.trim() ?? "";
  return rule.equals ? other === rule.equals : other !== "";
}

export function missingRequired(
  values: RegistrationValues,
  level: "portal" | "sankhya",
): string[] {
  return REGISTRATION_FIELDS.filter(
    (x) =>
      (x.required === "portal" ||
        (level === "sankhya" &&
          (x.required === "sankhya" || requiredIfActive(x.id, values)))) &&
      !values[x.id]?.trim() &&
      // Da lista só com o nome (a marca vinda do semelhante): vale.
      !(x.sendName && values[nameKey(x.id)]?.trim()),
  ).map((x) => x.id);
}

/** Opção da lista do Sankhya pelo valor ou pelo texto (sem acento). */
export function matchOption(
  options: DictionaryOption[],
  raw: string,
): string | null {
  const key = labelKey(raw);
  const hit =
    options.find((o) => o.value === raw) ??
    options.find((o) => labelKey(o.value) === key) ??
    options.find((o) => labelKey(o.label) === key);
  if (hit) return hit.value;
  // O começo do nome, quando só uma opção começa assim ("Well" → WELLINGTON
  // RODRIGUES): o gerente de produto do portal é o apelido.
  const starts =
    key.length >= 3
      ? options.filter((o) => labelKey(o.label).startsWith(key))
      : [];
  return starts.length === 1 ? starts[0].value : null;
}

/**
 * Campos com opções fixas do Sankhya (gerente de produto, tipo de
 * alimentação...): o valor vira o código da opção; o que não é opção sai
 * (dono, 29/11/2026: "Well" e "N" apareciam na lista e não eram gravados).
 */
export function normalizeOptions(
  values: RegistrationValues,
  columns: Record<string, ColumnResolution>,
): RegistrationValues {
  const out = { ...values };
  for (const field of REGISTRATION_FIELDS) {
    const options = columns[field.id]?.options ?? [];
    if (!options.length || field.type === "yesno" || field.lookup) continue;
    const raw = out[field.id];
    if (!raw) continue;
    const hit = matchOption(options, raw);
    if (hit) out[field.id] = hit;
    else delete out[field.id];
  }
  return out;
}

const plain = (n: number) =>
  // Sem notação científica e sem o ruído do ponto flutuante.
  String(Math.round(n * 1e6) / 1e6);

export interface SankhyaPayload {
  values: Record<string, string>;
  /** Campos com valor que não foram (sem coluna ou fora da lista). */
  skipped: Array<{ id: string; reason: "no_column" | "off" | "option" }>;
}

/**
 * Valores da TGFPRO a partir do formulário: só os campos com coluna e com
 * valor (vazio não vai: o Sankhya fica com o padrão dele). Números com
 * ponto, S/N, datas DD/MM/AAAA, NCM só com os dígitos e a lista pelo valor
 * da opção. `groupCode` é o CODGRUPOPROD do Grupo escolhido (o código do
 * Sankhya ou o da linha do portal escolhida sem a lista do Sankhya).
 * `hasColumn` diz se a coluna existe no Sankhya (sem o dicionário, todas).
 */
export function sankhyaPayload(
  values: RegistrationValues,
  columns: Record<string, ColumnResolution>,
  groupCode: string | null,
  hasColumn: (column: string) => boolean = () => true,
): SankhyaPayload {
  const out: Record<string, string> = {};
  const skipped: SankhyaPayload["skipped"] = [];
  for (const field of REGISTRATION_FIELDS) {
    const raw = values[field.id]?.trim();
    const resolution = columns[field.id];
    let value: string | null = null;
    if (outsideProduct(field) || field.generated) continue;
    if (field.id === "group") value = groupCode;
    // O nome escolhido na lista (a marca), não o código.
    else if (field.sendName)
      value = values[nameKey(field.id)]?.trim() || raw || null;
    else if (!raw) value = null;
    else if (field.type === "number" || field.type === "int") {
      const n = registrationNumber(field, raw);
      value = n === null || !Number.isFinite(n) ? null : plain(n);
    } else if (field.type === "date") {
      const m = DATE.exec(raw);
      value = m ? `${m[3]}/${m[2]}/${m[1]}` : null;
    } else if (field.id === "ncm") value = raw.replace(/\D/g, "") || null;
    else value = raw;
    if (value === null) continue;
    if (!resolution?.column) {
      skipped.push({
        id: field.id,
        reason: resolution?.source === "off" ? "off" : "no_column",
      });
      continue;
    }
    if (
      resolution.options.length &&
      field.type !== "yesno" &&
      !field.sendName
    ) {
      const option = matchOption(resolution.options, value);
      if (option === null) {
        skipped.push({ id: field.id, reason: "option" });
        continue;
      }
      value = option;
    }
    out[resolution.column] = value;
    // O nome escolhido na lista, na coluna dele (a marca: CODMARCA + MARCA).
    const name = values[nameKey(field.id)]?.trim();
    if (field.nameColumn && name && hasColumn(field.nameColumn))
      out[field.nameColumn] = name;
  }
  return { values: out, skipped };
}

/* ------------------------------------------------------------------------ */
/* Pré-preenchimento                                                         */
/* ------------------------------------------------------------------------ */

/** O que o processo juntou para o item (book, seleção, negociação e amostra). */
export interface RegistrationSource {
  name: string | null;
  description: string | null;
  factoryCode: string | null;
  material: string | null;
  colors: string | null;
  variation: string | null;
  /** Pantone da variação digitado na Seleção (dono, 11/12/2026). */
  pantone?: string | null;
  capacityMl: number | null;
  powerDetail: string | null;
  packageType: string | null;
  piecesPerPackage: number | null;
  /** Peças no display, da Seleção (dono, 11/12/2026). */
  piecesPerDisplay?: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  netWeightKg: number | null;
  grossWeightKg: number | null;
  masterQty: number | null;
  masterCbm: number | null;
  innerQty: number | null;
  ncm: string | null;
  leadTimeDays: number | null;
  /** Supplier do book (o que vai ao Sankhya): nome e código do parceiro. */
  supplierName: string | null;
  supplierCode: string | null;
  /** Factory do book: nome e código do parceiro no Sankhya (CODFAB). */
  factoryName: string | null;
  factoryCode_: string | null;
  /** País e porto dos outros produtos do mesmo fornecedor no Sankhya. */
  countryCode: string | null;
  countryName: string | null;
  portCode: string | null;
  productManager: string | null;
  notes: string | null;
  /** Certificações exigidas pela linha da família do book (INMETRO, ANATEL, ANVISA). */
  certifications: string[];
}

/** Número para o campo, com vírgula decimal (o portal lê vírgula ou ponto). */
const shown = (n: number | null | undefined, digits = 6) =>
  n === null || n === undefined || !Number.isFinite(n)
    ? undefined
    : String(Math.round(n * 10 ** digits) / 10 ** digits).replace(".", ",");

const meters = (cm: number | null | undefined) =>
  cm === null || cm === undefined ? null : cm / 100;

/**
 * Valores de partida do formulário: os padrões (S/N, unidade) e o que o
 * processo já tem. Nada é inventado: o que não se sabe fica em branco.
 */
export function prefillValues(source: RegistrationSource): RegistrationValues {
  const raw: Record<string, string | undefined> = {
    ...registrationDefaults(),
    descrPt: source.name ?? source.description ?? undefined,
    descrEn: source.description ?? source.name ?? undefined,
    productManager: source.productManager ?? undefined,
    supplierCode: source.supplierCode ?? undefined,
    [nameKey("supplierCode")]: source.supplierName ?? undefined,
    factory: source.factoryCode_ ?? undefined,
    [nameKey("factory")]: source.factoryName ?? undefined,
    factoryCode: source.factoryCode ?? undefined,
    country: source.countryCode ?? undefined,
    [nameKey("country")]: source.countryName ?? undefined,
    port: source.portCode ?? undefined,
    leadTime: shown(source.leadTimeDays, 0),
    // Listas do Sankhya: o nome do processo; o código, a lista acha por ele.
    [nameKey("composition")]: source.material ?? undefined,
    [nameKey("requestedColor")]: source.variation ?? source.colors ?? undefined,
    [nameKey("pantone")]: source.pantone ?? undefined,
    capacity:
      source.capacityMl === null || source.capacityMl === undefined
        ? undefined
        : `${shown(source.capacityMl)}ML`,
    // "N/A", "Não"... no book: sem energia, não é tipo de alimentação.
    powerType: isNoPowerDetail(source.powerDetail)
      ? undefined
      : (source.powerDetail ?? undefined),
    [nameKey("packageType")]: source.packageType ?? undefined,
    piecesPerPackage: shown(source.piecesPerPackage, 0),
    piecesPerDisplay: shown(source.piecesPerDisplay ?? null, 0),
    height: shown(meters(source.heightCm)),
    width: shown(meters(source.widthCm)),
    depth: shown(meters(source.lengthCm)),
    netWeight: shown(source.netWeightKg),
    grossWeight: shown(source.grossWeightKg),
    masterQty: shown(source.masterQty, 0),
    innerQty: shown(source.innerQty, 0),
    ncm: source.ncm ?? undefined,
    specificationInfo: source.notes ?? undefined,
  };
  const certs = new Set(source.certifications.map((c) => labelKey(c)));
  for (const id of ["inmetro", "anatel", "anvisa"] as const)
    if (certs.has(id.toUpperCase())) raw[id] = "S";
  return cleanValues(raw);
}

/**
 * O que foi gravado por cima dos valores de partida: o rascunho manda; o
 * campo que o rascunho não tem (novo no catálogo) vem do pré-preenchimento.
 */
export function mergeValues(
  prefill: RegistrationValues,
  saved: RegistrationValues | null | undefined,
): RegistrationValues {
  if (!saved) return prefill;
  const draft = { ...saved };
  // Rascunho de antes de 29/11/2026: as informações adicionais mudaram de
  // campo, e composição, cores e Pantone eram texto (agora, códigos).
  if (draft.additionalInfo && !draft.specificationInfo)
    draft.specificationInfo = draft.additionalInfo;
  for (const field of REGISTRATION_FIELDS) {
    if (field.type !== "multi" || !draft[field.id]) continue;
    if (multiCodes(draft[field.id]).length) continue;
    if (!draft[nameKey(field.id)]) draft[nameKey(field.id)] = draft[field.id];
    delete draft[field.id];
  }
  // Com rascunho gravado, vale só ele: o campo que a pessoa esvaziou (a inner
  // que veio do book e não existe) não volta com o valor do processo.
  const kept = cleanValues(draft);
  return Object.keys(kept).length ? kept : prefill;
}

/**
 * Campos "multi" que só têm o nome (o material do book, a variação da
 * Seleção, um rascunho antigo em texto): acha na lista do Sankhya os códigos
 * pelos nomes (separados por "|", ",", ";", "/" ou "+"). O que não está na
 * lista continua só como nome, à vista de quem cadastra.
 */
export function matchMultiNames(
  values: RegistrationValues,
  lists: Partial<
    Record<string, { options: ReadonlyArray<{ code: string; name: string }> }>
  >,
): RegistrationValues {
  const out = { ...values };
  for (const field of REGISTRATION_FIELDS) {
    if (field.type !== "multi" || !field.lookup) continue;
    const name = out[nameKey(field.id)];
    if (out[field.id] || !name) continue;
    const options = lists[field.lookup]?.options ?? [];
    if (!options.length) continue;
    const byName = new Map(options.map((o) => [labelKey(o.name), o]));
    // Pantone digitado na Seleção sem a palavra "Pantone" ("286 C") acha
    // "PANTONE 286 C" na lista, e o contrário também (dono, 11/12/2026).
    if (field.lookup === "pantone")
      for (const o of options) {
        const bare = pantoneKey(o.name);
        if (bare && !byName.has(bare)) byName.set(bare, o);
      }
    const lookupKey = (text: string) =>
      field.lookup === "pantone" ? pantoneKey(text) : labelKey(text);
    const whole = byName.get(lookupKey(name)) ?? byName.get(labelKey(name));
    const hits = whole
      ? [whole]
      : name
          .split(/[|,;/+]/)
          .map((part) => byName.get(lookupKey(part)))
          .filter((o): o is { code: string; name: string } => !!o);
    if (!hits.length) continue;
    const unique = [...new Map(hits.map((o) => [o.code, o])).values()];
    out[field.id] = unique.map((o) => o.code).join(",");
    // O texto aberto (Pantone) fica como foi digitado.
    if (!field.freeText)
      out[nameKey(field.id)] = unique
        .map((o) => o.name)
        .join(MULTI_NAME_SEPARATOR);
  }
  return out;
}

/* ------------------------------------------------------------------------ */
/* Inclusão: valores fixos, M3, caixas e sub-abas (técnico, 28/11/2026)      */
/* ------------------------------------------------------------------------ */

/**
 * O que vai na inclusão sem campo na tela (provado pelo técnico em
 * 28/11/2026): REFFORN "0" (o Sankhya troca pelo código Wellmix), a marca
 * de cadastro vindo do portal, produto de revenda com WMS e local, origem
 * estrangeira (importação direta), ICMS e as casas decimais. Os valores
 * fixos das Configurações e os fiscais do NCM vêm por cima.
 */
export const CREATE_DEFAULTS: Readonly<Record<string, string>> = {
  REFFORN: "0",
  AD_BELGOS: "S",
  USOPROD: "R",
  UTILIZAWMS: "S",
  USALOCAL: "S",
  ORIGPROD: "1",
  TEMICMS: "S",
  DECVLR: "3",
  DECQTD: "4",
};

/** Colunas que o Sankhya preenche sozinho: nunca vão. */
export const NEVER_SEND: readonly string[] = [
  "CODMARCA",
  "AD_COMPOSICAOT",
  "AD_CORESDISP",
  "AD_PANTONE",
  "AD_TIPOEMBALAGEM",
  "COMPLDESC",
];

const numberOf = (values: RegistrationValues, id: string): number | null => {
  const field = registrationField(id);
  if (!field) return null;
  const n = registrationNumber(field, values[id]);
  return n !== null && Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * M3 de uma peça (TGFPRO.M3, obrigatório com o peso bruto): altura ×
 * largura × profundidade da peça (dono, 15/12/2026: o portal calcula; as
 * medidas da embalagem e das caixas só vêm do Relatório de inspeção). O CBM
 * não é digitado (dono, 29/11/2026): o Sankhya calcula o da caixa.
 */
export function productM3(values: RegistrationValues): number | null {
  const n = (id: string) => numberOf(values, id);
  const [h, w, d] = [n("height"), n("width"), n("depth")];
  return h && w && d ? Math.round(h * w * d * 1e6) / 1e6 : null;
}

export interface VolumePayload {
  /** IN = caixa inner; CX = caixa master. */
  unit: "IN" | "CX";
  values: Record<string, string>;
}

/**
 * As caixas do produto como volumes alternativos (TGFVOA): a inner primeiro
 * e a master por último (o Sankhya grava no produto o M3 da última). Caixa
 * sem as três medidas não vai (nasce pela inspeção; `incomplete` fica vazio). O M3 da
 * caixa o Sankhya calcula.
 */
export function volumePayloads(values: RegistrationValues): {
  volumes: VolumePayload[];
  incomplete: string[];
} {
  const volumes: VolumePayload[] = [];
  const incomplete: string[] = [];
  for (const [unit, prefix] of [
    ["IN", "inner"],
    ["CX", "master"],
  ] as const) {
    const qty = numberOf(values, `${prefix}Qty`);
    if (!qty) continue;
    const dims = ["Height", "Width", "Depth"].map((x) =>
      numberOf(values, `${prefix}${x}`),
    );
    // As caixas nascem no Sankhya pelo Relatório de inspeção (a master desde
    // 11/12/2026 e a inner desde 15/12/2026, dono: as medidas delas só
    // existem lá; syncProductCartons).
    if (dims.some((x) => !x)) continue;
    volumes.push({
      unit,
      values: {
        CODVOL: unit,
        DIVIDEMULTIPLICA: "M",
        QUANTIDADE: plain(qty),
        AD_ALTURA: plain(dims[0]!),
        AD_LARGURA: plain(dims[1]!),
        AD_ESPESSURA: plain(dims[2]!),
        ATIVO: "S",
        // Vol Guarani: a master entra nos preços dos canais de venda.
        AD_VOLGUARANI: unit === "CX" ? "S" : "N",
      },
    });
  }
  return { volumes, incomplete };
}

/** As sub-abas do produto: entidade → códigos escolhidos no formulário. */
export function subTabCodes(
  values: RegistrationValues,
): Array<{ id: string; entity: string; codes: string[] }> {
  return REGISTRATION_FIELDS.filter(
    (x) => x.type === "multi" && x.subEntity,
  ).map((x) => ({
    id: x.id,
    entity: x.subEntity!,
    codes: multiCodes(values[x.id]),
  }));
}

/** O que mudar numa sub-aba: incluir o que falta e tirar o que saiu. */
export function subTabDiff(
  wanted: readonly string[],
  existing: readonly string[],
): { add: string[]; remove: string[] } {
  const have = new Set(existing);
  const want = new Set(wanted);
  return {
    add: wanted.filter((c) => !have.has(c)),
    remove: existing.filter((c) => !want.has(c)),
  };
}

/* ------------------------------------------------------------------------ */
/* O produto do portal                                                       */
/* ------------------------------------------------------------------------ */

/** Colunas do produto do portal que o formulário preenche. */
export interface RegistrationProductPatch {
  name?: string;
  sku?: string;
  supplierSku?: string;
  brand?: string;
  material?: string;
  color?: string;
  pantone?: string;
  ncm?: string;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  netWeightKg?: number;
  grossWeightKg?: number;
  masterBoxQty?: number;
  innerBoxQty?: number;
  boxLengthCm?: number;
  boxWidthCm?: number;
  boxHeightCm?: number;
  cbm?: number;
  packHeightCm?: number;
  packWidthCm?: number;
  packLengthCm?: number;
  dun14Master?: string;
  dun14Inner?: string;
}

/**
 * O que vai para o cadastro do produto no portal (a mesma informação que vai
 * ao Sankhya, nas colunas do portal). Só o que tem valor: campo vazio não
 * apaga o que o produto já tem.
 */
export function productPatch(
  values: RegistrationValues,
): RegistrationProductPatch {
  const out: RegistrationProductPatch = {};
  const text = (id: string, max: number) => {
    const v = values[id]?.trim();
    return v ? v.slice(0, max) : undefined;
  };
  const num = (id: string, factor = 1) => {
    const field = registrationField(id);
    if (!field) return undefined;
    const n = registrationNumber(field, values[id]);
    return n === null || !Number.isFinite(n) || n < 0
      ? undefined
      : Math.round(n * factor * 10000) / 10000;
  };
  const set = <K extends keyof RegistrationProductPatch>(
    key: K,
    value: RegistrationProductPatch[K] | undefined,
  ) => {
    if (value !== undefined) out[key] = value;
  };
  set("name", text("descrPt", 100));
  // O SKU (REFFORN) vem do Sankhya depois da inclusão, nunca do formulário.
  set("supplierSku", text("factoryCode", 60));
  // A marca do portal é o nome (TGFPRO.MARCA); sem a lista, o código digitado.
  set("brand", text(nameKey("brand"), 60) ?? text("brand", 60));
  // Composição, cores e Pantone: os nomes escolhidos nas listas.
  set("material", text(nameKey("composition"), 120));
  set("color", text(nameKey("requestedColor"), 120));
  set("pantone", text(nameKey("pantone"), 120));
  set("ncm", text("ncm", 10));
  // Medidas da planilha em metros; no portal, centímetros.
  set("heightCm", num("height", 100));
  set("widthCm", num("width", 100));
  set("lengthCm", num("depth", 100));
  set("netWeightKg", num("netWeight"));
  set("grossWeightKg", num("grossWeight"));
  set("masterBoxQty", num("masterQty"));
  set("innerBoxQty", num("innerQty"));
  set("boxHeightCm", num("masterHeight", 100));
  set("boxWidthCm", num("masterWidth", 100));
  set("boxLengthCm", num("masterDepth", 100));
  // Embalagem individual da peça (a folha do pedido, "Product packing").
  set("packHeightCm", num("packHeight", 100));
  set("packWidthCm", num("packWidth", 100));
  set("packLengthCm", num("packDepth", 100));
  const digits = (id: string) => {
    const v = values[id]?.replace(/\D/g, "");
    return v ? v.slice(0, 14) : undefined;
  };
  set("dun14Master", digits("dunMaster"));
  set("dun14Inner", digits("dunInner"));
  // CBM da caixa master: das três medidas (não é mais digitado).
  const [bh, bw, bd] = [
    num("masterHeight"),
    num("masterWidth"),
    num("masterDepth"),
  ];
  if (bh && bw && bd) set("cbm", Math.round(bh * bw * bd * 1e6) / 1e6);
  return out;
}

/* ------------------------------------------------------------------------ */
/* Situação                                                                  */
/* ------------------------------------------------------------------------ */

export type RegistrationState =
  /**
   * Amostra ainda não aprovada. Não acontece mais (dono, 10/12/2026: o
   * cadastro não espera a amostra); fica no tipo pelas telas e rótulos.
   */
  | "waiting_sample"
  /** Pronto para cadastrar (sem produto ainda). */
  | "to_register"
  /** Produto gravado no portal, ainda sem o código do Sankhya. */
  | "to_send"
  /** Com o CODPROD do Sankhya. */
  | "done";

/**
 * A situação do cadastro. Desde 10/12/2026 (dono) a aprovação da Wellmix já
 * leva ao "Cadastrar o produto", com ou sem a amostra: a amostra trava só o
 * pedido de compra (`samplingApproved` em docs/INQUIRY_ORDER.md).
 */
export function registrationState(input: {
  productId: string | null;
  sankhyaCode: string | null;
}): RegistrationState {
  if (input.productId) return input.sankhyaCode ? "done" : "to_send";
  return "to_register";
}

/* ------------------------------------------------------------------------ */
/* Árvore de grupos do Sankhya (Grupo → Sub grupo → Coleção → Categoria)     */
/* ------------------------------------------------------------------------ */

export interface GroupNode {
  code: string;
  name: string;
}

/** O grupo escolhido e os níveis acima dele, como na tela do Sankhya. */
export interface GroupPath {
  group: GroupNode;
  subgroup: GroupNode | null;
  collection: GroupNode | null;
  /** O topo da árvore (GRAU 1): a Categoria do grupo, a família do portal. */
  category: GroupNode | null;
}

type GroupTree = ReadonlyMap<string, { name: string; parent: string | null }>;

/**
 * Do grupo ao topo: Sub grupo é o pai, Coleção o avô e Categoria o topo (ex.:
 * 10902001 BONECAS FASHION → 10902000 FASHION → 10900000 BONECAS →
 * 10000000 BRINQUEDO). Árvore mais rasa: o que faltar fica nulo.
 */
export function groupPath(code: string, tree: GroupTree): GroupPath | null {
  const own = tree.get(code);
  if (!own) return null;
  const chain: GroupNode[] = [{ code, name: own.name }];
  const seen = new Set([code]);
  let parent = own.parent;
  while (parent && !seen.has(parent) && chain.length < 10) {
    seen.add(parent);
    const node = tree.get(parent);
    if (!node) break;
    chain.push({ code: parent, name: node.name });
    parent = node.parent;
  }
  const category = chain.length > 1 ? chain[chain.length - 1] : null;
  const pick = (i: number) =>
    chain[i] && chain[i] !== category ? chain[i] : null;
  return { group: chain[0], subgroup: pick(1), collection: pick(2), category };
}

/** Os grupos que se escolhem no cadastro: os do último nível (sem filhos). */
export function leafGroups(tree: GroupTree): string[] {
  const parents = new Set<string>();
  for (const node of tree.values()) if (node.parent) parents.add(node.parent);
  return [...tree.keys()].filter((c) => !parents.has(c) && tree.get(c)?.parent);
}

/* ------------------------------------------------------------------------ */
/* Produto semelhante do catálogo                                            */
/* ------------------------------------------------------------------------ */

/** "dd/MM/yyyy[ HH:mm:ss]" ou ISO → "yyyy-mm-dd" (o campo de data). */
export function isoDate(raw: string): string | null {
  const br = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(raw);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  // O Explorador de banco do Sankhya devolve "31122027 00:00:00".
  const glued = /^(\d{2})(\d{2})(\d{4})(?:\s|$)/.exec(raw);
  if (glued) return `${glued[3]}-${glued[2]}-${glued[1]}`;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
}

/**
 * Os valores do formulário a partir do cadastro de um produto no Sankhya
 * (a linha da TGFPRO), pelo mesmo de-para do envio, ao contrário. Os nomes
 * das listas (marca, país...) vêm de `nameOf`.
 */
export function valuesFromSankhyaRow(
  row: Record<string, unknown>,
  columns: Record<string, ColumnResolution>,
  nameOf: (field: RegistrationField, code: string) => string | null = () =>
    null,
): RegistrationValues {
  const upper = new Map(
    Object.entries(row).map(([k, v]) => [k.toUpperCase(), v]),
  );
  const raw: Record<string, string> = {};
  for (const field of REGISTRATION_FIELDS) {
    const column = columns[field.id]?.column;
    if (!column || outsideProduct(field) || field.generated) continue;
    const v = upper.get(column);
    if (v === null || v === undefined || String(v).trim() === "") continue;
    const text = String(v).trim();
    if (field.sendName) {
      // Só o nome: a lista acha o código por ele.
      raw[nameKey(field.id)] = text;
    } else if (field.type === "yesno") {
      if (text === "S" || text === "N") raw[field.id] = text;
    } else if (field.type === "date") {
      const d = isoDate(text);
      if (d) raw[field.id] = d;
    } else if (field.type === "number" || field.type === "int") {
      const n = Number(text);
      if (Number.isFinite(n))
        raw[field.id] = String(Math.round(n * 1e6) / 1e6).replace(".", ",");
    } else {
      raw[field.id] = text;
      if (hasName(field)) {
        const name =
          (field.nameColumn
            ? String(upper.get(field.nameColumn) ?? "").trim()
            : "") || nameOf(field, text);
        if (name) raw[nameKey(field.id)] = name;
      }
    }
  }
  return cleanValues(raw);
}

/**
 * O que o produto semelhante pode trazer (dono, 27/11/2026): só os campos que
 * o processo não preencheu (book, seleção, negociação e fornecedor) e que o
 * semelhante tem. Os padrões (S/N, unidade) contam como não preenchidos.
 */
export function similarCandidates(
  prefill: RegistrationValues,
  similar: RegistrationValues,
): string[] {
  const defaults = registrationDefaults();
  return REGISTRATION_FIELDS.filter((field) => {
    if (field.generated || field.inspectionOnly) return false;
    // O que o processo trouxe só pelo nome (o material do book) também conta.
    const own =
      prefill[field.id] ||
      (hasName(field) ? prefill[nameKey(field.id)] : undefined);
    const fromProcess = !!own && own !== defaults[field.id];
    // Da lista sem o código (só o nome, do cadastro do portal): também vale.
    const has =
      !!similar[field.id] || (hasName(field) && !!similar[nameKey(field.id)]);
    return !fromProcess && has;
  }).map((field) => field.id);
}

/** Traz do semelhante só os campos escolhidos (com o nome ao lado, quando há). */
export function applySimilar(
  values: RegistrationValues,
  similar: RegistrationValues,
  fields: readonly string[],
): RegistrationValues {
  const out = { ...values };
  for (const id of fields) {
    const field = registrationField(id);
    if (!field) continue;
    const name = hasName(field) ? similar[nameKey(id)] : undefined;
    if (!similar[id] && !name) continue;
    // Só o nome (sem o código): a lista do Sankhya acha o código pelo nome.
    if (similar[id]) out[id] = similar[id];
    else delete out[id];
    if (hasName(field)) {
      if (name) out[nameKey(id)] = name;
      else delete out[nameKey(id)];
    }
  }
  return out;
}

/* ------------------------------------------------------------------------ */
/* Completude (lista Cadastrar produto; dono, 27/11/2026)                    */
/* ------------------------------------------------------------------------ */

export interface RegistrationCompleteness {
  /** Campos com valor, sem os Sim/Não (já nascem respondidos). */
  filled: number;
  total: number;
  /** 0 a 100, para baixo (100 só com tudo preenchido). */
  percent: number;
  /** Obrigatórios sem valor (para o portal e para o Sankhya). */
  missingRequired: string[];
  /** Todos os campos sem valor, na ordem da tela. */
  missing: string[];
}

/**
 * Quanto do cadastro já está preenchido (o que o processo trouxe e o
 * rascunho): os campos do catálogo sem os Sim/Não, que já nascem com "Não"
 * e não dizem se alguém olhou. Os obrigatórios faltando vêm à parte.
 */
export function registrationCompleteness(
  values: RegistrationValues,
): RegistrationCompleteness {
  const counted = REGISTRATION_FIELDS.filter(
    (x) =>
      x.type !== "yesno" && !x.generated && !x.memorial && !x.inspectionOnly,
  );
  const missing = counted.filter((x) => !values[x.id]?.trim()).map((x) => x.id);
  const total = counted.length;
  const filled = total - missing.length;
  return {
    filled,
    total,
    percent: total ? Math.floor((filled / total) * 100) : 0,
    missingRequired: missingRequired(values, "sankhya"),
    missing,
  };
}

/* ------------------------------------------------------------------------ */
/* Produto pai e produtos filhos (variações; dono, 11/12/2026)               */
/* ------------------------------------------------------------------------ */

/**
 * Os campos de cada variação no cadastro pelo produto pai: o resto do
 * formulário é um só (o do pai) e vai igual para todos os filhos.
 */
export const VARIANT_FIELDS = ["requestedColor", "pantone"] as const;

/** Fora do formulário do pai: o que se preenche em cada variação. */
export const FAMILY_HIDDEN_FIELDS = [
  ...VARIANT_FIELDS,
  "assortmentModel",
] as const;

/** O nome do campo de uma variação no formulário (`f.var.<id>.<campo>`). */
export const variantFieldId = (requestId: string, fieldId: string) =>
  `var.${requestId}.${fieldId}`;

/**
 * A descrição do filho: a do pai com a variação no fim ("CANECA - AZUL"),
 * a menos que já a tenha.
 */
export function variationDescription(
  description: string | null | undefined,
  variation: string | null | undefined,
  max = 100,
): string | undefined {
  const base = description?.trim();
  const v = variation?.trim();
  if (!base) return base || undefined;
  if (!v || labelKey(base).includes(labelKey(v))) return base.slice(0, max);
  const tail = ` - ${v}`;
  return `${base.slice(0, Math.max(1, max - tail.length)).trim()}${tail}`;
}

/** A descrição do pai: sem a variação do filho por onde se abriu, no fim. */
export function parentDescription(
  description: string | null | undefined,
  variation: string | null | undefined,
): string | undefined {
  const base = description?.trim();
  const v = variation?.trim();
  if (!base || !v) return base || undefined;
  for (const sep of [" - ", " · ", " "]) {
    const tail = `${sep}${v}`;
    if (
      base.length > tail.length &&
      base.slice(-tail.length).toLocaleLowerCase("pt-BR") ===
        tail.toLocaleLowerCase("pt-BR")
    )
      return base.slice(0, -tail.length).trim();
  }
  return base;
}

/**
 * O que vai do filho para o portal e o Sankhya: o que é só dele no lugar do
 * que veio do pai. Com a variação, a descrição em branco sai sozinha.
 */
export function childSentValues(
  values: RegistrationValues,
  variation?: string | null,
  max = 100,
): RegistrationValues {
  const out = { ...values };
  for (const id of CHILD_KEYS) {
    if (values[id]) out[CHILD_FIELDS[id].of] = values[id];
    delete out[id];
  }
  if (!values.childDescr) {
    const descr = variationDescription(values.descrPt, variation, max);
    if (descr) out.descrPt = descr;
  }
  return out;
}

/**
 * Os valores de um filho: os do pai (o formulário), com a cor solicitada e o
 * Pantone da variação (`var.<id>.<campo>` e `var.<id>.<campo>:name`) e o que
 * é só dele (`CHILD_FIELDS`).
 */
export function childValues(
  base: RegistrationValues,
  raw: Record<string, string>,
  requestId: string,
): RegistrationValues {
  const out: Record<string, string> = { ...base };
  for (const id of VARIANT_FIELDS) {
    delete out[id];
    delete out[nameKey(id)];
    const key = variantFieldId(requestId, id);
    if (typeof raw[key] === "string") out[id] = raw[key];
    if (typeof raw[nameKey(key)] === "string")
      out[nameKey(id)] = raw[nameKey(key)];
  }
  for (const id of CHILD_KEYS) {
    const own = raw[variantFieldId(requestId, id)];
    if (typeof own === "string") out[id] = own;
    else delete out[id];
  }
  return cleanValues(out);
}
