import "server-only";

import {
  DEFAULT_DESTINATION_PORTS,
  DEFAULT_ORIGIN_PORTS,
} from "@/lib/port-lists";
import { getStore } from "@/lib/db";
import {
  AI_CREDENTIALS_KEY,
  attachAiCredential,
} from "@/lib/integrations/ai-credential-ref";
import { DEFAULT_BROKER_TERMS } from "@/lib/inquiry-order-fixed";
import {
  MILESTONE_KEYS,
  milestoneDueDaysFromStages,
  type MilestoneKey,
} from "@/lib/milestones";

/**
 * Decisões em aberto parametrizadas (docs/OPEN_DECISIONS.md).
 * Valores padrão aqui; sobrescritos pela tabela `settings` (tela de configurações).
 * Saíram em 21/12/2026, por não terem efeito (decisão D10 do dono,
 * docs/LIMPEZA_GO_LIVE.md): `complianceGateEnabled`, `radarGateEnabled`,
 * `reviewOnZeroPrice`, `inspectionExtendedChecks`, `sankhyaMode` e
 * `wellmixCanCreateRequest`. A linha antiga delas na tabela é ignorada
 * (`getSettings` só lê as chaves daqui).
 */
export const DEFAULT_SETTINGS = {
  customerCanCreateRequest: true,
  /**
   * Venda TS sem parcelas (dono, 22/12/2026): ligada, a condição de pagamento
   * pode ser marcada "Venda TS" e oferecida sem as parcelas (sem a previsão e
   * sem os boletos por parcela). Desligada, exige as parcelas somando 100%.
   */
  paymentTermsOptional: true,
  /**
   * Sourcing (visitas, itens encontrados, sourcing sob demanda). Em espera
   * por decisão do dono (10/11/2026): os produtos chegam pela
   * ficha técnica do Booking. Em espera, o pedido de produto fora do
   * catálogo vira só a solicitação (sem item de Sourcing nem pendência). As
   * telas e os dados ficam; volta ao ligar na tela Pedidos → Sourcing.
   */
  sourcingEnabled: false,
  /**
   * Reposição automática pelo estoque (mapa B10; dono, 15/11/2026): desligada
   * e sem efeito. O estoque ainda não é controlado no portal; a reposição é
   * aberta à mão pelo Planner ou vem do pós-venda. Só marca o lugar.
   */
  autoReplenishmentByStock: false,
  /** CUSTOMER | WELLMIX | BOTH: quem confirma o recebimento da entrega. */
  deliveryConfirmationMode: "BOTH" as "CUSTOMER" | "WELLMIX" | "BOTH",
  /** Tolerância de divergência de peso entre preparação e inspeção (%). */
  weightTolerancePercent: 3,
  paymentMode: "MANUAL" as const,
  /**
   * Enviar avisos por e-mail (dono, 21/12/2026; D11 de docs/LIMPEZA_GO_LIVE.md,
   * docs/SETTINGS.md, "E-mail dos avisos"): nasce desligada. Ligada (só com o
   * provedor completo), cada aviso do sino também vai ao e-mail do login de
   * quem recebe, no modelo do tipo do aviso. O provedor (com a senha cifrada)
   * e os modelos ficam nas linhas `email.provider` e `email.templates`, fora
   * daqui. Saíram os modos fixos `whatsappMode` e `emailMode` ("MOCK"), que só
   * apareciam na tela.
   */
  emailEnabled: false,
  /** SLA de resposta da encomenda: dias úteis para a Wellmix responder uma solicitação (a chave ficou com o nome antigo). */
  quoteSlaBusinessDays: 5,
  /**
   * SLA da negociação com o fornecedor, em minutos: da abertura da
   * solicitação ao fornecedor até a decisão da Wellmix. Estourado, a
   * solicitação fica "Atrasada" e a Wellmix e o fornecedor são avisados
   * (docs/SUPPLIER_REQUESTS.md, "SLA da negociação").
   */
  supplierRequestSlaMinutes: 30,
  /**
   * SLA do convite para booking concorrente, em dias corridos: do convite ao
   * prazo para o parceiro subir o booking (docs/historico/BOOKING_INVITES.md).
   */
  bookingInviteSlaDays: 1,
  /**
   * Prazo do analista com um book travado, em horas, contado de quando ele
   * travou (dono, 23/11/2026; docs/BOOKING.md, "Travar books"): 3 h por book.
   */
  bookingLockSlaHours: 3,
  /**
   * Prazo de cada produto da Pre-order travada no Cadastrar produto, em
   * horas (dono, 16/12/2026; docs/PRODUCT_REGISTRATION.md, "Trava da
   * Pre-order no cadastro"): contado da trava ou de quando o produto ficou
   * pronto para cadastro, o que vier depois.
   */
  registrationLockSlaHours: 4,
  /**
   * Prazo da agência com um pedido travado, em dias corridos, contado de
   * quando o login dela iniciou o trabalho (dono, 18/12/2026;
   * docs/AGENCY_POOL.md). No fim do prazo o pedido volta ao bolsão.
   */
  agencyLockSlaDays: 5,
  /**
   * Itens por importação de book (dono, 05/12/2026; docs/BOOKING.md,
   * "Itens por importação"): o total das planilhas de uma importação. Era
   * fixo em 80 por planilha; o padrão passou a 200.
   */
  bookingMaxItems: 200,
  /**
   * Trabalhar o book na tela do book (dono, 24/11/2026): "Selecionar os
   * marcados" e "Recusar os marcados" na tabela dos itens. Desligada, a
   * seleção é só pela tela Seleção de itens; travar e liberar continuam.
   */
  bookingWorkOnLot: true,
  /**
   * Peso máximo da caixa master na Seleção de itens, em kg (dono,
   * 09/12/2026; docs/SUPPLIER_REQUESTS.md, "Peso da caixa na Seleção"): nasce
   * sem valor, e por isso sem limite. Com o limite, a caixa mais pesada fica
   * em vermelho (alerta) ou a escolha não é gravada (impedimento), conforme
   * `cartonWeightLimitMode`.
   */
  cartonWeightLimitKg: null as number | null,
  /**
   * Vídeo obrigatório em cada item do book (dono, 10/12/2026; docs/BOOKING.md,
   * "Vídeo do item"): ligada, o parceiro não envia e a Wellmix não fecha o
   * book sem o vídeo de todos os itens. Vale só para os books que sobem
   * depois de ligada (`bookVideoRequiredSince`, gravado pelo sistema ao
   * ligar; desligada, nenhum book exige).
   */
  bookVideoRequired: false,
  bookVideoRequiredSince: null as string | null,
  /**
   * Vídeo do item no Cadastrar produto (dono, 11/12/2026;
   * docs/PRODUCT_REGISTRATION.md, "Vídeo do item"): segundos que o vídeo pode
   * ficar pausado (ou sem sinal) antes de voltar ao início, e que a janela
   * pode ficar aberta depois do fim sem desfazer o "assistido".
   */
  videoWatchIdleSeconds: 30,
  cartonWeightLimitMode: "alert" as "alert" | "block",
  /**
   * Cotação de compra (mapa B13; dono, 15/11/2026): horas corridas que cada
   * fornecedor tem para responder (padrão 24).
   */
  purchaseQuoteHours: 24,
  /**
   * Encomenda vira cotação sozinha (dono, 22/11/2026; docs/PURCHASE_DEMAND.md,
   * "Encomenda vira cotação na hora"): a encomenda aberta pelo cliente e a
   * venda confirmada por ele viram cotação na hora para o fornecedor da
   * última compra e os parceiros da família, sem a etapa da Estratégia de
   * compra. Desligada, a encomenda espera na Estratégia, como antes.
   */
  autoQuoteOrders: true,
  /**
   * Login do Supplier criado sozinho (dono, 04/12/2026;
   * docs/SUPPLIER_PRIMACY.md): o book só fecha e a consulta só sai com o
   * Supplier com login. Ligada, o portal cria o login nessa hora pelo e-mail
   * do cadastro e manda o e-mail de definir a senha. Desligada (padrão), só
   * trava, e o administrador cria o login.
   */
  autoSupplierLogin: false,
  /**
   * Conta corrente no menu do parceiro externo (dono, 27/11/2026): o item
   * fica fora dos grupos, logo abaixo das Pendências, e oculto por padrão.
   * Ligada, aparece para quem abre a tela (o fornecedor). A tela segue
   * abrindo pelo endereço.
   */
  partnerAccountInMenu: false,
  /*
   * Financeiro com a Wellmix para os parceiros (dono, 30/12/2026;
   * docs/PARTNER_DASHBOARDS.md): desligado, só a Wellmix vê os números do
   * Sankhya. Nasce desligado: o dono liga quando os vencidos forem conferidos.
   */
  partnerFinanceOpen: false,
  /**
   * SLA da amostragem, em dias corridos: da aprovação da solicitação (ou da
   * reprovação da amostra) até o responsável enviar as fotos e vídeos
   * (docs/SUPPLIER_SAMPLING.md). Decisão do dono (12/11/2026): 1 dia.
   */
  samplingSlaDays: 1,
  /**
   * Prazo de atendimento ao cliente, em dias corridos, o mesmo para todos os
   * clientes (dono, 18/11/2026; docs/TRADE_COMERCIAL.md): passou dele sem
   * atendimento confirmado pelos dois lados, o cliente acompanhado fica
   * atrasado e o responsável recebe a pendência. Só o administrador muda.
   */
  attendanceSlaDays: 30,
  /* ---- Pedido de compra das solicitações ao fornecedor (docs/PURCHASE_ORDER.md) ---- */
  /** Dias da agência de arte para enviar a arte de cada produto, desde o pedido. */
  purchaseArtSlaDays: 5,
  /** Dias da Wellmix para validar a arte (aprovar ou devolver), desde o envio. */
  purchaseArtReviewSlaDays: 2,
  /*
   * Prazos dos outros passos do pedido de compra (mapa do processo), em dias
   * corridos, cada um contado da liberação do passo (o anterior concluído).
   */
  /** Fornecedor: faca, foto em alta, MOQ e prazo de produção, desde o pedido. */
  purchaseDieCutSlaDays: 7,
  /** Certificadora: certificado do produto, desde o pedido. */
  purchaseCertSlaDays: 15,
  /** Quem faz a arte: arte final com o selo, desde a arte validada e o certificado. */
  purchaseArtFinalSlaDays: 3,
  /** Cadastro e fiscal: NCM validado e ficha mestre completa, desde o pedido. */
  purchaseRegistrationSlaDays: 3,
  /** Cada assinatura do contrato (Wellmix, depois o fornecedor). */
  purchaseSignatureSlaDays: 2,
  /** Financeiro: sinal pago ao fornecedor, desde as duas assinaturas. */
  purchaseDownPaymentSlaDays: 3,
  /** Fornecedor: fotos, vídeo e declaração de conformidade, desde o início da produção (mapa R3). */
  purchaseInspectionMediaSlaDays: 7,
  /** Wellmix: aprovar os SKUs, desde a declaração do fornecedor. */
  purchaseInspectionReviewSlaDays: 2,
  /**
   * Tentativas de aprovação na inspeção (mapa R10): até aqui, cada
   * reprovação soma 1 dia ao ETD e volta à produção; na seguinte, a Wellmix
   * confirma o cancelamento do pedido (dono, 13/11/2026).
   */
  purchaseInspectionMaxAttempts: 3,
  /**
   * Prazos por etapa, em dias (legado das 10 etapas, fase 5e): só o
   * registro das etapas e o padrão dos marcos sem prazo gravado
   * (`milestoneDueDaysOf`) leem. Sem editor; sai na fase 5g.
   */
  stageDueDays: {
    ORDER_CREATED: 1,
    PREPARATION: 15,
    SUPPLIER_PAYMENT: 5,
    PACKAGING: 7,
    INSPECTION: 5,
    SHIPPING: 10,
    CUSTOMS: 15,
    TRANSPORT: 7,
    DELIVERED: 3,
    CLOSED: 0,
  } as Record<string, number>,
  /**
   * Prazo por marco, em dias (fase 5, docs/MILESTONES.md "Fase 5"). Nulo
   * (padrão): sai do prazo das etapas (`milestoneDueDaysOf`). Editor em
   * Configurações (fase 5e): um campo por marco; vazio volta ao padrão.
   */
  milestoneDueDays: null as Record<string, number> | null,
  /**
   * Prazo de cada atividade e pendência sem prazo próprio, em dias (dono,
   * 24/12/2026; docs/SLA_PANEL.md): por chave de `ACTIVITY_DUES`
   * (src/lib/activity-due.ts), na aba do assunto; vazio volta ao padrão.
   */
  activityDueDays: null as Record<string, number> | null,
  /**
   * Início da produção: dias depois do contrato assinado (documento do pedido
   * com as duas assinaturas). A data entra sozinha na programação de compra
   * e no acompanhamento da produção; ninguém digita.
   */
  productionStartDays: 0,
  /**
   * LPCO (mapa E5; dono, 14/11/2026): prefixos de NCM que exigem a licença
   * (separados por vírgula ou espaço). O passo LPCO aparece só no pedido com
   * produto de NCM que começa por um deles; vazio, em nenhum.
   */
  lpcoNcmPrefixes: "",
  /**
   * O mesmo prazo, por fornecedor (id do fornecedor → dias): quem tem valor
   * aqui usa o dele; os outros, o padrão acima. Só o administrador grava,
   * no cadastro do fornecedor.
   */
  productionStartDaysBySupplier: {} as Record<string, number>,
  /**
   * Fatura ativa (mapa R24): dias depois dos documentos do embarque
   * conferidos (BL bate com a invoice) para o faturamento vencer. Padrão
   * para fornecedor sem prazo próprio.
   */
  invoiceDays: 0,
  /** O mesmo prazo, por fornecedor (id → dias); só o administrador grava. */
  invoiceDaysBySupplier: {} as Record<string, number>,
  /**
   * Transportadora padrão pelo porto de chegada (mapa E12? a E14; dono,
   * 14/11/2026): Itapoá → West Log; os demais portos → Edual. O nome é o do
   * cadastro da transportadora; no pedido, "Contratar" a designa.
   */
  carrierItapoaName: "West Log",
  carrierDefaultName: "Edual",
  /**
   * TOP de venda no Sankhya (CODTIPOPER) da ordem de venda (mapa V7). Vazio:
   * a ordem fica "a lançar" e vendas informa o número do Sankhya à mão.
   */
  salesTop: null as number | null,
  /**
   * Frete de entrega padrão da previsão de preço ao cliente final (dono,
   * 16/11/2026): o total em R$ da entrega para a quantidade cotada, enviado
   * em @FRETE_ENTREGA_BRL à cotação de encomenda V2 do Sankhya. 0 = sem
   * custo; nulo = frete pendente (NULL).
   */
  deliveryFreightDefaultBrl: 8000 as number | null,
  /** Dias para lembrar antes do vencimento e depois. */
  reminderDaysBeforeDue: 1,
  /**
   * Lembrete de prazo dos pedidos que vieram do Sankhya (dono, 02/12/2026;
   * docs/REMINDERS.md, seção 4): desligado por padrão. Os pedidos da carga
   * do Sankhya (id `snk-…`) não geram lembrete; os que nascem no portal
   * seguem gerando. Ligado, entram no lembrete como qualquer outro.
   */
  sankhyaOrderReminders: false,
  /**
   * Reconferir no pedido o que o book e a consulta já resolveram (dono,
   * 15/12/2026; docs/PURCHASE_ORDER.md, "Reconferência no pedido"):
   * desligado por padrão. Desligado, o "NCM validado" do pedido fecha sozinho
   * com o NCM que o produto trouxe do book (Mesa do NCM), e o "MOQ
   * confirmado" e o "Prazo de produção confirmado" fecham sozinhos com o que
   * o fornecedor respondeu (e negociou) na consulta. Ligado, voltam a ser
   * conferidos no pedido: o NCM pela validação fiscal e o MOQ e o prazo pelo
   * fornecedor.
   */
  orderRecheckNcm: false,
  orderRecheckMoqLeadTime: false,
  /**
   * Amostras emergenciais (dono, 17/12/2026; docs/SAMPLE_ORDER.md, "Cinco
   * pedidos de amostra e as amostras emergenciais"): o ETD de cada uma é
   * hoje + estes dias.
   */
  urgentSampleEtdDays: 3,
  /**
   * Fechamento automático da Solicitação de Container (dono, 22/12/2026;
   * docs/FREIGHT_BOOKING.md): tempo de trânsito (ETD → ETA) e a folga X;
   * com 1 container, o valor (USD) que já libera, até quantos dias depois do
   * ETD vale pedir o adiantamento, o quanto o novo ETD anda e os dias para o
   * Supplier responder. Agente em branco: o único agente de carga ativo.
   */
  freightTransitDays: 45,
  /** Data estimada de prontidão = ETD + estes dias (dono, 28/12/2026). */
  freightReadyDays: 2,
  /**
   * Portos de destino, um por linha (dono, 28/12/2026): a lista de busca da
   * validação da Inspeção. Vazia: o porto segue digitado.
   */
  destinationPorts: DEFAULT_DESTINATION_PORTS,
  /**
   * Portos de embarque, um por linha com o país ("NINGBO, China"; dono,
   * 29/12/2026). O país fora da lista usa os portos do Sankhya.
   */
  originPorts: DEFAULT_ORIGIN_PORTS,
  /**
   * Prazo de entrega sem programação: a Pre-order + estes dias; e a margem
   * somada ao trânsito no ETA (dono, 22/12/2026; docs/PRODUCTION.md).
   */
  deliveryDeadlineDays: 120,
  etaMarginDays: 3,
  /**
   * Folga para contrato e sinal no início de cada entrega programada (dono,
   * 22/12/2026; docs/PURCHASE_SCHEDULE.md).
   */
  roundStartSlackDays: 10,
  freightSlackDays: 7,
  freightSingleValueUsd: 50000,
  freightAdvanceWindowDays: 15,
  freightAdvanceEtdDays: 7,
  freightAdvanceAnswerDays: 2,
  freightDefaultAgentId: "",
  /** Dias para o agente de carga responder a Solicitação de Container. */
  freightBookingAnswerDays: 2,
  /**
   * Despachante do pedido da consulta (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
   * seção 17): com um produto cujo nome tem um dos termos (um por linha, sem
   * acento nem caixa), o pedido vai com o despachante da regra; sem nenhum,
   * com o padrão. Códigos de parceiro do Sankhya.
   */
  inquiryBrokerTerms: DEFAULT_BROKER_TERMS,
  inquiryBrokerMatchCode: "55418",
  inquiryBrokerDefaultCode: "80",
  /**
   * Importador pelo despachante (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
   * seção 18.6): com o despachante da regra (o de vidro e espelho), o pedido
   * vai com a trading deste código de parceiro em AD_TRADECHINA (a Trust
   * Trade); com o padrão, a WELLMIX - SC (empresa do pedido), sem trading.
   */
  inquiryTradeChinaCode: "61139",
  /**
   * "Importado por" da embalagem, igual ao da ordem de serviço do marketing
   * (dono, 31/12/2026; docs/ARTWORK.md): vai à agência com os dados do produto.
   */
  importedByText:
    "Wellmix Import. de Utilidades Ltda. Rod. BR 470 Ingo Hering, 11089 - Galpão 01 Núcleo Hugo de Almeida Navegantes/SC CEP: 88370-888 - CNPJ: 09.517.464/0003-06 - SAC: sac@wellmix.com.br",
  /**
   * Lembretes ao cliente para confirmar a encomenda (dono, 22/11/2026;
   * docs/ORDER_TERMS.md, "Lembrete da confirmação"): um por dia, no job
   * diário, enquanto a encomenda espera o cliente; depois do último, o
   * vendedor é avisado uma vez. 0 = sem lembretes.
   */
  customerConfirmReminderMax: 3,
  /* ---- Evolução incremental (docs/historico/EVOLUTION_PLAN.md) ---- */
  /** Tolerância de dimensões (cm) entre snapshot da compra e inspeção (%). */
  dimensionTolerancePercent: 5,
  /** Tolerância de CBM e de peso bruto entre snapshot e inspeção (%). */
  cbmTolerancePercent: 5,
  /** Tolerância de quantidade por caixa (master/inner) entre snapshot e inspeção (%). 0 = exato. */
  quantityTolerancePercent: 0,
  /** Tipos de container e capacidade útil. Nada é fixo em código; ajuste aqui. */
  containerTypes: [
    { code: "20GP", capacityCbm: 28, maxWeightKg: 21700 },
    { code: "40GP", capacityCbm: 58, maxWeightKg: 26500 },
    { code: "40HC", capacityCbm: 68, maxWeightKg: 26500 },
  ] as Array<{ code: string; capacityCbm: number; maxWeightKg: number }>,
  /**
   * Consolidação: itens de clientes diferentes NÃO são juntados automaticamente no mesmo
   * container. Vários produtos do mesmo cliente podem compartilhar o container.
   * Só a Wellmix, manualmente, pode montar um container multi-cliente.
   */
  containerAllowMultiCustomer: false,
  /** Ocupação máxima recomendada do container (%): acima disso, aviso. */
  containerMaxOccupancyPercent: 95,
  /* ---- Segunda Onda ---- */
  /** Abre o pós-venda automaticamente quando o pedido é entregue. */
  afterSalesEnabled: true,
  /** Aviso de certificação a vencer (dias). */
  certificationExpiryWarningDays: 30,
  /**
   * Período do pedido (dias): a certificação do produto precisa valer até
   * lá para o pedido de compra não pedir outra à certificadora (mapa do
   * processo, P8; no quadro, cerca de 4 meses).
   */
  certificationHorizonDays: 120,
  /* ---- Visão de Produto ---- */
  /**
   * IA: AUTO usa a API quando há ANTHROPIC_API_KEY, senão modo manual (sem sugestão);
   * MOCK devolve um exemplo claramente rotulado (demonstração/testes); MANUAL desliga.
   */
  aiMode: "AUTO" as "AUTO" | "MOCK" | "MANUAL",
  /** Modelo usado na API (lido a cada chamada; nada fixo em componente). */
  aiModel: "claude-sonnet-5-5",
  /**
   * Modelo da tradução (tela e conversas; dono, 02/12/2026): o mais barato
   * que traduz bem. Haiku 5.5 custa 1/20 do Sonnet 5.5 por token.
   */
  aiTranslationModel: "claude-haiku-5-5",
  /**
   * Tradução automática da tela (dono, 02/12/2026; docs/TRANSLATION.md):
   * todo texto digitado no portal aparece no idioma de quem vê, pela IA (só
   * no modo api), com o original a um toque.
   */
  autoTranslateScreens: true,
  /**
   * Treinamento liberado para os usuários (dono, 15/12/2026;
   * docs/TRAINING.md, seção 7): cada login vê o curso do papel dele (e o que
   * os administradores liberarem a mais). Desligado, só os administradores e
   * o Well veem, em prévia.
   */
  trainingReleased: false,
  /*
   * Telas liberadas pelo treinamento (dono, 20/12/2026; docs/TRAINING.md,
   * seção 8): ligado (e com o treinamento liberado), quem não é
   * administrador só abre as telas do menu com o curso delas concluído.
   * Nasce desligado: nada muda até o dono ligar.
   */
  trainingGate: false,
  /*
   * Referências por IA na escolha do grupo (docs/SUPPLIER_REQUESTS.md,
   * "Referências por IA"): os três prompts padrão (editáveis em cada escolha)
   * e os modelos da OpenAI. Precisa de OPENAI_API_KEY; aiMode MOCK gera
   * exemplos rotulados e MANUAL desliga.
   */
  aiPromptProduct:
    "Foto de estúdio realista do produto como deve ficar ao final da produção: fundo branco, luz suave, vista de três quartos, mostrando forma, material, cores e acabamento. Sem texto, sem marca e sem logotipo que não estejam pedidos.",
  aiPromptDetail:
    "Imagem realista com os detalhes de acabamento e a embalagem do produto ao final da produção: close nas partes que o fornecedor precisa caprichar (encaixes, costuras, tampa, alça, cor) e o produto ao lado da embalagem individual. Fundo neutro, sem texto.",
  aiPromptSheet:
    "Escreva uma ficha de produção curta para o fornecedor, em inglês e depois em chinês simplificado: descrição do produto, material, cores, medidas e capacidade, acabamento, embalagem e o que a Wellmix precisa. Use tópicos. Não invente números: o que não estiver nos dados fica como 'to be confirmed'.",
  /** Modelo de imagem da OpenAI (gera as duas imagens aproximadas). */
  openaiImageModel: "gpt-image-1",
  /** Modelo de texto da OpenAI (escreve a ficha). */
  openaiTextModel: "gpt-5-mini",
  /** Marketing studio e kits de marketing (prévia → oferta → compra → liberação). */
  marketingEnabled: true,
  /** Preço padrão do kit de marketing por produto (editável por kit; nunca fixo em código). */
  marketingKitDefaultPrice: 200,
  marketingKitCurrency: "BRL",
  /* ---- Pagamento ao fornecedor ---- */
  /** E-mail do financeiro: destino do "pedir ao financeiro por e-mail". Vazio: escolhe na hora. */
  financeEmail: "",
  /** WhatsApp do financeiro com DDI (ex.: 5511999998888). Vazio: escolhe o contato na hora. */
  financeWhatsapp: "",
  /* ---- Preço ao cliente (custo importado + margem) ---- */
  /** Margem geral sobre o custo importado (%). Vale quando cliente e linha não têm margem própria. */
  marginPercent: 0,
  /** Margem por linha de produto (%), por id da linha. Facultativa. */
  marginByLine: {} as Record<string, number>,
  /** Margem por cliente (%), por id do parceiro. Facultativa; vence a da linha. */
  marginByCustomer: {} as Record<string, number>,
  /** Frete marítimo estimado por CBM (null = sem estimativa; o operador informa o da companhia marítima). */
  freightPerCbm: null as number | null,
  freightCurrency: "USD",
  /**
   * Destino do tarifário que dá o frete por m³ (NVT, ITJ...): o último que o
   * admin usou no tarifário. Vazio = Navegantes (ou o 1º destino). Gravado
   * pelo tarifário, não pelo formulário das Configurações.
   */
  freightTariffDestination: "",
  /** Última atualização automática do frete por m³ pelo tarifário. Gravada pelo sistema. */
  freightPerCbmAuto: null as FreightPerCbmAuto | null,
  /** Câmbio manual (R$ por unidade), usado se a PTAX nunca foi obtida. */
  fxManualRates: { USD: null, RMB: null, EUR: null } as Record<
    "USD" | "RMB" | "EUR",
    number | null
  >,
  /** Última PTAX obtida do Banco Central (gravada pelo sistema, 1x por dia). */
  fxPtax: null as FxSnapshot | null,
  /** Última tentativa de buscar a PTAX que falhou (evita repetir a cada página). */
  fxPtaxFailedAt: null as string | null,
  /** Motivo da última busca de câmbio que falhou (por fonte). */
  fxLastError: null as string | null,
  /* ---- Tributos da importação (custo importado) ---- */
  /** Seguro internacional (% do FOB); entra no valor aduaneiro. 0 = sem seguro. */
  insurancePercent: 0,
  /** PIS-importação e COFINS-importação: alíquotas gerais (Lei 10.865/2004, art. 8º). */
  pisImportPercent: 2.1,
  cofinsImportPercent: 9.65,
  /** ICMS da importação (% do estado do desembaraço). null = não configurado. */
  icmsPercent: null as number | null,
  /** Tabela fiscal carregada (TEC + TIPI): arquivo e situação de cada parte. Gravada pelo sistema. */
  fiscalTable: null as FiscalTableMeta | null,
  /** Links oficiais da planilha da TEC e da TIPI, para o robô mensal (vazio = só upload). */
  fiscalTecUrl: "",
  fiscalTipiUrl: "",
  /** Motivo da última atualização automática que falhou. Gravado pelo sistema. */
  fiscalLastError: null as string | null,
  /** Importadora dona da plataforma (preparação multi-importador; um só valor hoje). */
  importerName: "Wellmix",
};

/**
 * Faixa aceita para os itens por importação de book (`bookingMaxItems`): o
 * teto protege o tempo da requisição (cada item grava fotos e linha).
 */
export const BOOKING_MAX_ITEMS_MIN = 1;
export const BOOKING_MAX_ITEMS_MAX = 1000;

/**
 * Frete por m³ refeito a cada planilha de frete importada: aplicado, ou
 * segurado (variação grande demais) / sem cálculo, com o motivo.
 */
export interface FreightPerCbmAuto {
  at: string;
  status: "applied" | "held" | "skipped";
  /** Por que não aplicou: "jump" (variação acima do limite), "no_capacity", "no_rates". */
  reason: string | null;
  destination: string | null;
  /** Valor calculado (R$ por m³) e o que estava antes. */
  perCbm: number | null;
  previous: number | null;
  previousCurrency: string | null;
  /** Planilha que disparou a conta. */
  tariffId: string;
}

/** Uma parte da tabela fiscal (TEC ou TIPI): quando, quantos NCMs e de onde veio. */
export interface FiscalPartMeta {
  updatedAt: string;
  count: number;
  fileName: string;
  source: "upload" | "robot";
}

/** Tabela fiscal: arquivo JSON no armazenamento + situação da TEC e da TIPI. */
export interface FiscalTableMeta {
  fileKey: string;
  tec: FiscalPartMeta | null;
  tipi: FiscalPartMeta | null;
}

/** Câmbio do dia: R$ por unidade (PTAX venda) e a data de cada cotação. */
export interface FxSnapshot {
  /** Dia (Brasília, AAAA-MM-DD) em que a busca foi feita. */
  day: string;
  fetchedAt: string;
  rates: Partial<Record<"USD" | "RMB" | "EUR", number>>;
  quotedAt: Partial<Record<"USD" | "RMB" | "EUR", string>>;
  /** De onde veio: PTAX do Banco Central ou AwesomeAPI (reserva). */
  source?: "ptax" | "awesomeapi" | "ecb";
}

export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;

/** As chaves que `getSettings` usa (a tabela guarda também estados internos grandes). */
const SETTINGS_KEYS = [...Object.keys(DEFAULT_SETTINGS), AI_CREDENTIALS_KEY];

export async function getSettings(): Promise<Settings> {
  // Só as chaves das Configurações (desempenho, 05/12/2026): a tabela tem
  // ~500 kB de estados da carga e dicionários do Sankhya que nenhuma tela
  // usa daqui, e esta leitura roda em toda página (menu).
  const rows = await getStore().list("settings", {
    filter: { key: SETTINGS_KEYS },
  });
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in DEFAULT_SETTINGS) merged[row.key] = row.value;
    // Credencial da IA (cifrada): presa ao objeto, nunca como campo.
    else if (row.key === AI_CREDENTIALS_KEY)
      attachAiCredential(merged, row.value);
  }
  return merged as Settings;
}

export async function setSetting<K extends SettingKey>(
  key: K,
  value: Settings[K],
) {
  const store = getStore();
  const [existing] = await store.list("settings", {
    filter: { key },
    limit: 1,
  });
  if (existing) await store.update("settings", existing.id, { value });
  else await store.create("settings", { key, value });
}

/**
 * Valor guardado em `settings` fora das Configurações da tela (ex.: o marcador
 * dos resumos dos pedidos, docs/RESUMOS.md). `getSettings` ignora essas chaves.
 */
export async function setRawSetting(key: string, value: unknown) {
  const store = getStore();
  const [existing] = await store.list("settings", {
    filter: { key },
    limit: 1,
  });
  if (existing) await store.update("settings", existing.id, { value });
  else await store.create("settings", { key, value });
}

/**
 * Prazo de cada marco em dias (fase 5): o gravado em `milestoneDueDays`
 * (marco a marco; o que faltar sai das etapas) ou, sem nada gravado, o
 * tirado de `stageDueDays` (`milestoneDueDaysFromStages`). Nulo: sem prazo.
 */
export function milestoneDueDaysOf(
  settings: Pick<Settings, "stageDueDays" | "milestoneDueDays">,
): Record<MilestoneKey, number | null> {
  const derived = milestoneDueDaysFromStages(settings.stageDueDays ?? {});
  const stored = settings.milestoneDueDays;
  if (!stored || typeof stored !== "object") return derived;
  const out = { ...derived };
  for (const key of MILESTONE_KEYS) {
    const v = (stored as Record<string, unknown>)[key];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[key] = v;
  }
  return out;
}
