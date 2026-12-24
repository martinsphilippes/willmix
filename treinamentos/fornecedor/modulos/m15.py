# Fornecedor · Módulo 15 · Acompanhar pedidos e certificações
# Tarefas T15 (acompanhar pedidos e documentos) e T19 (certificações da fábrica).
# Dados: ponto f2-fim (pedido com tudo do fornecedor feito até o embarque).
from roteiro_util import *  # noqa: F401,F403

PARTES = 2
C1 = "1 · Acompanhar os pedidos"
C2 = "2 · Certificações da fábrica"

CERT = "form:has(input[name=kind]) "
MENU_PEDIDO = sel("aside button", "Pedido")
PEDIDOS = "aside a[href='/app/flow/order/orders']"

cenas = [
    abertura("m15-a0-abertura", "Fornecedor", "Acompanhar pedidos e certificações", 15, [
        'Você já sabe fazer cada tarefa do pedido. Aqui você aprende a acompanhar um pedido inteiro, mesmo quando não há pendência.',
        'E a registrar as certificações da sua fábrica.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ---------------------------------------------------- 1 · Acompanhar os pedidos
    capitulo("m15-c1-cartao", C1, 1, PARTES, "Acompanhar os pedidos", "A lista de pedidos e a tela do pedido",
             "Primeiro: acompanhar os pedidos."),
    tela("m15-c1-pedidos", C1, "f2-fim", tarefa="Acompanhar um pedido", passos=[
        mostrar("p1", 'Quando tudo o que dependia de você está feito, a lista de pendências fica vazia. Mas o pedido continua andando, e você pode acompanhar.',
                texto("Nenhuma pendência agora"), foco=False),
        clicar("p2", 'No menu, abra o grupo "Pedido".', MENU_PEDIDO, rotulo="Pedido", resumo='Abra o grupo "Pedido"',
               espera={"seletor": PEDIDOS}),
        clicar("p3", 'E clique em "Pedidos".', PEDIDOS, rotulo="Pedidos", resumo='Clique em "Pedidos"',
               espera={"url": "/app/flow/order/orders", "rede": True}),
        clicar("p3b", 'Para ver todos os seus pedidos, abra a aba "Todos os pedidos".', "[data-flow-tab='list']", rotulo="Todos os pedidos",
               rotulo_lado="abaixo", resumo='Abra a aba "Todos os pedidos"', espera={"url": "tab=list", "rede": True}),
        mostrar("p4", 'A lista mostra todos os seus pedidos, em andamento, concluídos e cancelados. Cada linha é um Master control, o pedido pai, com o marco atual, a situação e o prazo.',
                "main table tbody tr", foco=False),
        mostrar("p5", 'Com muitos pedidos, busque pelo número ou pelo produto, e filtre pelo marco, por com quem está e pela situação.',
                "main form", rotulo="Busca e filtros", rotulo_lado="abaixo", foco=False),
        clicar("p6", 'Os pedidos filhos abrem embaixo do pai: clique no número de entregas.', "[data-children-toggle]", rotulo="Pedidos filhos", rotulo_lado="direita",
               resumo="Abra os pedidos filhos do pai", espera={"seletor": "tr[data-child-row]"}),
        clicar("p7", 'Abra a Entrega 1 pelo ícone no fim da linha dela.', sel("a[data-all-orders-view]", dentro=sel("tr[data-child-row]", "Entrega 1")),
               alvo_visual=sel("tr[data-child-row]", "Entrega 1"), rotulo="Abrir", rotulo_lado="esquerda", resumo="Abra a entrega pelo ícone da linha",
               espera={"url": "/purchase-order", "rede": True}),
        mostrar("p7b", 'O ícone abre o documento do pedido, que é o contrato.', {"papel": "heading", "nome": "Documento do pedido #2"}),
        clicar("p8", 'Para ver o pedido inteiro, use o link "Etapas e pendências do pedido".', sel("main a", "Etapas e pendências do pedido"),
               rotulo="Etapas e pendências do pedido", rotulo_lado="abaixo", resumo='Clique em "Etapas e pendências do pedido"',
               espera={"url": "/app/orders/[^/?#]+$", "rede": True}),
        clicar("p9", 'O pedido abre em abas: Resumo, Produtos, Marcos, Documentos, Operação e Financeiro. Clique em "Marcos".',
               'button[data-tab="order-tab-milestones"]', rotulo="Marcos", rotulo_lado="abaixo", resumo='Clique na aba "Marcos"',
               espera={"seletor": "[data-milestone]"}),
        mostrar("p9b", 'A tabela mostra cada marco em que você atua ou acompanha, em dois blocos, Pedido e Produção: a situação, o andamento, o prazo e com quem está. Aqui, a inspeção já está concluída, e o embarque segue em andamento, com a companhia marítima.',
                sel("[data-milestone]", "Embarque")),
        mostrar("p10", 'A página do pedido só acompanha. A ação se faz na tela do passo: o ícone no fim da linha leva até ela.',
                "a[data-milestone-step-href]", rotulo="Abrir o passo", rotulo_lado="esquerda"),
        mostrar("p10b", 'Logo abaixo ficam as partes do pedido com tela própria, cada uma com "Abrir": a Ficha de compra, o documento do pedido e a produção.',
                '[data-order-part-open="sheet"]', rotulo="Abrir", rotulo_lado="esquerda"),
        clicar("p11", 'Os arquivos do pedido ficam na aba "Documentos".', 'button[data-tab="order-tab-documents"]', rotulo="Documentos",
               rotulo_lado="abaixo", resumo='Clique na aba "Documentos"', espera={"seletor": "main a[href^='/api/files/']"}),
        mostrar("p11b", 'A lista mostra os arquivos do pedido, com a data de envio e se já foram vistos e confirmados.', sel("main table", "packing-list")),
        mostrar("p12", 'E para falar sobre este pedido, use "Conversar com a Wellmix", no alto da página.', '[data-chat-target="own"]',
                rotulo="Conversar com a Wellmix", rotulo_lado="abaixo", pausa=0.6),
    ]),
    sua_vez("m15-c1-suavez", C1, "Acompanhar um pedido", [
        'No menu, abra "Pedido" e clique em "Pedidos"',
        'Abra a aba "Todos os pedidos"',
        'Abra os pedidos filhos e a entrega pelo ícone da linha',
        'Clique em "Etapas e pendências do pedido"',
        'Veja a aba "Marcos" e a aba "Documentos"',
    ], "Agora é com você: pause o vídeo e acompanhe um pedido pelo menu."),

    # ------------------------------------------------- 2 · Certificações da fábrica
    capitulo("m15-c2-cartao", C2, 2, PARTES, "Certificações da fábrica", "Registrar um certificado para a Wellmix validar",
             "Agora: as certificações da fábrica."),
    tela("m15-c2-certificacao", C2, "f2-fim", salvar="f2-m10-s1", inicio="/app/account", tarefa="Registrar uma certificação da fábrica", passos=[
        mostrar("p1", 'As certificações da fábrica ficam na Conta corrente, a mesma tela em que você confirma o sinal. Ela abre pela pendência do sinal, como no módulo 9.',
                {"papel": "heading", "nome": "Conta corrente"}, foco=False),
        mostrar("p3", 'No fim da página fica o quadro "Certificações do fornecedor": as certificações da fábrica, como a ISO e as auditorias.',
                {"papel": "heading", "nome": "Certificações do fornecedor"}),
        digitar("p4", 'Para registrar uma, comece pelo tipo, que é obrigatório: a norma, como ISO 9001.', CERT + "input[name=kind]", "ISO 9001", rotulo="Tipo", rotulo_lado="acima",
                resumo='Em "Tipo", escreva a norma, como ISO 9001'),
        {**digitar("p5", 'Depois, o título do certificado, como está no documento. Neste exemplo, um sistema de gestão da qualidade.', CERT + "input[name=name]", "Sistema de gestão da qualidade", rotulo="Nome / título", rotulo_lado="acima", resumo="Escreva o nome ou título", acao_em={"apos": "documento."}), "sim": False},
        digitar("p6", 'O órgão emissor: a entidade que emitiu o certificado.', CERT + "input[name=issuer]", "SGS", rotulo="Órgão emissor", rotulo_lado="acima", resumo="Informe o órgão emissor"),
        {**digitar("p7", 'O número do certificado, igual ao do documento.', CERT + "input[name=number]", "QMS-2026-04471", rotulo="Número", rotulo_lado="acima", resumo="Digite o número do certificado"), "sim": False},
        data_fixa("p8", 'E a data de validade.', CERT + "input[name=validUntil]", "2028-06-30", rotulo="Validade", rotulo_lado="acima", resumo="Informe a validade"),
        anexar("p9", 'Escolha o documento: o PDF ou uma imagem do certificado.', CERT + "input[name=document]", "certificado-iso-9001.pdf", rotulo="Documento",
               rotulo_lado="esquerda", resumo="Escolha o arquivo do certificado", acao_em="fim"),
        clicar("p10", 'E clique em "+ Registrar certificação".', CERT + "button[type=submit]", rotulo="+ Registrar certificação", rotulo_lado="direita",
               resumo='Clique em "+ Registrar certificação"', espera={"texto": "QMS-2026-04471", "rede": True}),
        mostrar("p11", 'A certificação aparece na lista como "Pendente". Quem valida é a Wellmix: depois da conferência, a situação muda.',
                texto("QMS-2026-04471"), pausa=0.6),
    ]),
    sua_vez("m15-c2-suavez", C2, "Registrar uma certificação", [
        'Abra a Conta corrente (pela pendência do sinal)',
        'Desça até "Certificações do fornecedor"',
        "Preencha o tipo, o órgão emissor, o número e a validade",
        'Escolha o documento e clique em "+ Registrar certificação"',
    ], "Sua vez. Pause o vídeo e registre uma certificação da fábrica."),

    encerramento("m15-z9-resumo", "Pedidos e certificações em dia", "Acompanhar pelo menu e registrar na Conta corrente.", [
        'Resumindo: pelo menu "Pedido", "Pedidos", você acompanha qualquer pedido, etapa por etapa, e registra as certificações da fábrica na Conta corrente.',
        'Com isso, você viu o caminho do book ao embarque. Responda ao quiz deste módulo. Os próximos mostram dois casos especiais: a compra EXW e a compra programada.',
    ]),
]

PD, CT = "m15-c1-pedidos", "m15-c2-certificacao"
perguntas = [
    cenario("q1", "Acompanhar sem pendência", (PD, "p1"),
            'A sua lista de pendências está vazia, mas você quer saber em que etapa está o pedido #2. Por onde vai?',
            ['Não dá: sem pendência, o pedido some', 'Pelo menu "Pedido", em "Pedidos"', 'Pelo sino de avisos', 'Pela tela de login'], 1,
            'Pendências mostra só o que depende de você. Em "Pedido", "Pedidos", a aba "Todos os pedidos" mostra todos, com o marco e o prazo.'),
    clique("q2", "Abrir a lista de pedidos", (PD, "p3"),
           'Você quer ver os seus pedidos. Clique no item certo do menu.',
           'Em "Pedido", "Pedidos" leva aos pedidos; de lá, a aba "Todos os pedidos" mostra todos.'),
    cenario("q3", "Pai e filhos na lista", (PD, "p6"),
            'Na aba "Todos os pedidos", você só vê o Master control. Onde estão as entregas e as amostras?',
            ['Sumiram', 'Embaixo do pai: o botão com o número de entregas abre os pedidos filhos', 'Na Conta corrente', 'Em outra aba'], 1,
            'Os filhos abrem embaixo do pai. Cada um abre pelo ícone no fim da linha.'),
    clique("q4", "Ver o pedido inteiro", (PD, "p8"),
           'Você está no documento do pedido e quer ver todas as etapas. Clique no lugar certo.',
           '"Etapas e pendências do pedido" abre o pedido, com as abas Marcos, Documentos, Operação e as outras.'),
    cenario("q5", "Onde se faz a ação", (PD, "p10"),
            'Você está na aba "Marcos" do pedido e quer fazer uma ação do embarque. Onde ela é feita?',
            ['Na própria aba "Marcos"', 'Na tela do passo: o ícone no fim da linha do marco leva até ela', 'Na Conta corrente', 'No sino'], 1,
            'A página do pedido só acompanha. As ações ficam na tela de cada passo, aberta pelo ícone no fim da linha.'),
    cenario("q6", "Onde ficam as certificações", (CT, "p3"),
            'Sua fábrica renovou a ISO 9001. Onde você registra o novo certificado?',
            ['Na solicitação ao fornecedor', 'Na Conta corrente, no quadro "Certificações do fornecedor"', 'Na Embalagem', 'Nos documentos do embarque'], 1,
            'As certificações da fábrica ficam no fim da Conta corrente, separadas das certificações de cada produto.'),
    cenario("q7", "Depois de registrar a certificação", (CT, "p11"),
            'Você registrou a certificação e ela apareceu como "Pendente". O que falta?',
            ['Registrar de novo', 'A Wellmix conferir e validar', 'Assinar o contrato', 'Enviar a amostragem'], 1,
            'A certificação registrada pelo fornecedor fica pendente até a Wellmix validar.'),
    clique("q8", "Campo obrigatório da certificação", (CT, "p4"),
           'Ao registrar uma certificação, um campo é obrigatório: o nome dela. Clique nesse campo.',
           'O campo "Tipo" recebe o nome da certificação, por exemplo ISO 9001. Sem ele, o registro não é aceito.'),
]

MODULO = {"modulo": {"id": 15, "titulo": "Acompanhar pedidos e certificações"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
