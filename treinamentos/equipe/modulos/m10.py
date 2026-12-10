# Equipe · Módulo 10 · Pedido da consulta
# O quadro "Pedido da consulta" (itens decididos e cadastrados), a página de conferência
# `/app/supplier-requests/<id>/order` (Fornecedor e condições, Dados do pedido, Datas das entregas,
# Itens do pedido, Composição de containers), a trava dos 98% por container, "Salvar rascunho",
# "Criar pedido" (pedido pai e um filho por entrega; o envio ao Sankhya é do portal) e a aba
# Encerradas. Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto eq-m10-base: os três itens da
# consulta nº 1 aprovados e cadastrados). Sankhya desligado neste ambiente. Telas de 10/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Pronta para o pedido"
C2 = "2 · Conferir e criar o pedido"
C3 = "3 · Depois do pedido"

POTE = "01f29703-9c36-46ef-9822-18c03912faa8"
URL = f"/app/supplier-requests/{POTE}"


cenas = [
    abertura("m10-a0-abertura", "Equipe Wellmix", "Pedido da consulta", 10, [
        'Com todos os itens decididos e os aprovados cadastrados, a consulta vira pedido de compra.',
        'Neste módulo: quando a consulta está pronta, a conferência do pedido, a regra dos 98% por container, o rascunho e o "Criar pedido".',
    ]),

    # ---------------------------------------------------------------- 1 · Pronta para o pedido
    capitulo("m10-c1-cartao", C1, 1, 3, "Pronta para o pedido", "Decididos e cadastrados",
             "Primeiro: quando a consulta pode virar pedido."),
    tela("m10-c1-pronta", C1, "eq-m10-base", inicio="/app/supplier-requests", tarefa="Ver se a consulta está pronta", passos=[
        clicar("p1", 'Em "Consulta", quando todos os itens estão decididos, a consulta passa para "Encerradas". Abra essa aba.',
               "[data-supplier-request-tab='closed']", rotulo="Encerradas", rotulo_lado="abaixo", resumo='Abra "Encerradas"',
               espera={"url": "tab=closed", "rede": True}),
        mostrar("p2", 'Na linha dela, o botão "Criar pedido". Com um rascunho salvo, ele vira "Abrir rascunho do pedido".',
                f"[data-request-to-order='{POTE}']", rotulo="Criar pedido", rotulo_lado="abaixo", zoom=1.3),
        clicar("p3", 'Antes, abra a consulta pelo ícone.', f"[data-supplier-request-open='{POTE}']", rotulo="Abrir", rotulo_lado="esquerda",
               resumo="Abra a consulta", espera={"url": POTE, "rede": True}),
        mostrar("p4", 'Na linha do tempo, o quadro "Pedido da consulta": 3 itens, 3 aprovados, 3 cadastrados.',
                {"texto": "Pedido da consulta", "exato": True, "acima": 1}, zoom=1.4),
        mostrar("p5", 'O pedido só sai com a decisão de todos os itens tomada e os aprovados cadastrados. O cadastro é do time de Cadastro e do Comprador, em "Cadastrar produto"; o gerente de produto só consulta.',
                "aside a[href='/app/product-registration']", rotulo="Cadastrar produto", rotulo_lado="direita"),
        clicar("p6", 'Tudo pronto: clique em "Criar pedido".', "[data-inquiry-order-open]", rotulo="Criar pedido", rotulo_lado="direita",
               resumo='Clique em "Criar pedido"', espera={"url": "/order", "rede": True}),
        mostrar("p7", 'Abre a página de conferência. Nada é criado ainda.', texto("Confirmar o pedido da consulta nº 1", exato=True),
                zoom=1.3, foco=False),
    ]),

    # ---------------------------------------------------------------- 2 · Conferir e criar o pedido
    capitulo("m10-c2-cartao", C2, 2, 3, "Conferir e criar o pedido", "Dados, datas, itens e containers",
             "Agora: conferir e criar o pedido."),
    tela("m10-c2-criar", C2, "eq-m10-base", inicio=f"{URL}/order", tarefa="Conferir e criar o pedido", salvar="eq-m10-s1", passos=[
        mostrar("p1", 'Em "Fornecedor e condições", o Supplier, o Incoterm, a moeda e a TOP do pedido de compra, 1101.',
                {"texto": "Fornecedor e condições", "exato": True, "acima": 2}, foco=False),
        mostrar("p2", 'Em "Dados do pedido", o que o pedido de importação leva ao Sankhya além dos itens: comprador, tipo de negociação, despachante, porto, moeda e taxas, reposição e tipo de importação.',
                {"texto": "Dados do pedido", "exato": True, "acima": 2}, foco=False),
        mostrar("p3", 'Em "Datas das entregas", o embarque, a chegada e a previsão na Wellmix de cada entrega. Cada entrega vira um pedido filho.',
                "main table:has(input[name=d_etd_1])", foco=False),
        mostrar("p4", 'Em "Itens do pedido", o que foi combinado na consulta. Desmarque o item que fica para outro pedido; a quantidade de cada entrega ainda pode ser ajustada.',
                {"texto": "Itens do pedido", "exato": True, "acima": 2}, foco=False),
        mostrar("p5", 'E a Composição de containers: cada container está com 28%.', texto("Composição de containers"),
                alvo_visual={"texto": "Composição de containers", "acima": 2}, foco=False),
        clicar("p6", 'Veja o que acontece ao clicar em "Criar pedido" assim.', "[data-inquiry-order-submit]", rotulo="Criar pedido",
               rotulo_lado="direita", resumo='Clique em "Criar pedido"', espera={"url": "error=container_occupancy", "rede": True}),
        mostrar("p7", 'O pedido não foi criado: cada container de cada entrega precisa ter no mínimo 98%.',
                texto("O pedido não foi criado", exato=False), zoom=1.3),
        digitar("p8", 'Ajuste as quantidades. O pote vai a 9.480 peças na entrega 1', f"[data-inquiry-order-round='{POTE}:1']", "9480",
                rotulo="Entrega 1", rotulo_lado="esquerda", resumo="Digite a quantidade da entrega 1"),
        digitar("p9", 'e 9.480 na entrega 2.', f"[data-inquiry-order-round='{POTE}:2']", "9480",
                rotulo="Entrega 2", rotulo_lado="esquerda", resumo="Digite a quantidade da entrega 2"),
        mostrar("p10", 'Caixas, CBM e valor acompanham, e cada container chega a 98%.', texto("Composição de containers"),
                alvo_visual={"texto": "Composição de containers", "acima": 2}, foco=False),
        clicar("p11", 'Para continuar depois, "Salvar rascunho": o rascunho fica na consulta até o pedido ser criado.',
               "[data-inquiry-order-save-draft]", rotulo="Salvar rascunho", rotulo_lado="direita", resumo='Clique em "Salvar rascunho"',
               espera={"url": "draft=saved", "rede": True}),
        mostrar("p12", 'Rascunho salvo.', texto("Rascunho do pedido salvo.", exato=False), zoom=1.3),
        clicar("p13", 'Agora, "Criar pedido".', "[data-inquiry-order-submit]", rotulo="Criar pedido", rotulo_lado="direita",
               resumo='Clique em "Criar pedido"', espera={"url": "created=", "rede": True}),
        mostrar("p14", 'Pedido de compra número 1 criado. Neste ambiente, o Sankhya está desligado; com ele ligado, o portal inclui o pedido no Sankhya sozinho.',
                texto("Pedido de compra #1 criado", exato=False), zoom=1.3),
        mostrar("p15", 'Em "Pedidos desta consulta", o pedido pai e um pedido filho por entrega, em espera até a Preparação do pai e o dia da entrega.',
                {"texto": "Pedidos desta consulta", "exato": True, "acima": 2}, foco=False),
    ], cuidados=[
        {"erro": '"Criar pedido" recusado pelos 98%',
         "solucao": 'Ajuste as quantidades das entregas ou ponha mais itens do mesmo Supplier e família na consulta, até cada container chegar a 98%.'},
        {"erro": 'Item de fora por ter outra programação',
         "solucao": 'O pedido só junta itens com as mesmas datas. Acerte a data da 1ª programação e o intervalo de todos os itens antes.'},
    ]),

    # ---------------------------------------------------------------- 3 · Depois do pedido
    capitulo("m10-c3-cartao", C3, 3, 3, "Depois do pedido", "A consulta encerrada",
             "Por fim: onde a consulta fica depois do pedido."),
    tela("m10-c3-encerradas", C3, "eq-m10-s1", inicio="/app/supplier-requests", tarefa="Achar a consulta encerrada", passos=[
        clicar("p1", 'Depois do pedido, a consulta continua em "Encerradas".', "[data-supplier-request-tab='closed']",
               rotulo="Encerradas", rotulo_lado="abaixo", resumo='Abra "Encerradas"', espera={"url": "tab=closed", "rede": True}),
        mostrar("p2", 'O "Criar pedido" da linha virou "Ver o pedido de compra".', sel("main a", "Ver o pedido de compra"),
                rotulo="Ver o pedido de compra", rotulo_lado="abaixo", zoom=1.3),
    ]),
    sua_vez("m10-c3-suavez", C3, "Pedido da consulta", [
        'Na consulta, confira o quadro "Pedido da consulta"',
        'Clique em "Criar pedido" e confira os dados, as datas e os itens',
        'Ajuste as quantidades até cada container chegar a 98%',
        'Salve o rascunho, se for continuar depois',
        'Clique em "Criar pedido"',
    ], "Sua vez. Pause o vídeo e crie o pedido de uma consulta pronta."),
    encerramento("m10-z9-resumo", "Pedido criado", "Da consulta ao pedido de compra.", [
        'Resumindo: com todos os itens decididos e os aprovados cadastrados, "Criar pedido" abre a conferência; cada container precisa de 98%; e o pedido nasce com um filho por entrega.',
        'Agora responda ao quiz deste módulo e, depois, à prova final.',
    ]),
]

P = "m10-c1-pronta"
K = "m10-c2-criar"
perguntas = [
    cenario("q1", "Quando o pedido sai", (P, "p5"),
            'A consulta tem 3 itens: 2 aprovados e cadastrados, 1 sem decisão. Dá para criar o pedido?',
            ['Sim, com os 2 prontos', 'Não: todos precisam estar decididos e os aprovados cadastrados', 'Sim, o portal decide o terceiro', 'Só o administrador'], 1,
            'O pedido só sai com a decisão de todos os itens tomada e os aprovados cadastrados.'),
    cenario("q2", "Quem cadastra", (P, "p5"),
            'Quem cadastra o produto aprovado em "Cadastrar produto"?',
            ['O gerente de produto', 'O time de Cadastro e o Comprador', 'O fornecedor', 'O despachante'], 1,
            'O cadastro é do time de Cadastro e do Comprador; o gerente de produto só consulta.'),
    cenario("q3", "Os 98%", (K, "p7"),
            'Cada container está com 28%. O que acontece no "Criar pedido"?',
            ['O pedido é criado', 'O pedido não é criado: cada container precisa de no mínimo 98%', 'O portal completa sozinho', 'Vai para o fornecedor'], 1,
            'Cada container de cada entrega precisa ter no mínimo 98%.'),
    clique("q4", "Salvar para depois", (K, "p11"),
           'Você precisa parar e continuar amanhã. Clique onde guarda o que já preencheu.',
           '"Salvar rascunho" guarda o pedido na consulta até ele ser criado.'),
    cenario("q5", "As entregas", (K, "p15"),
            'A consulta tem duas entregas. Como o pedido nasce?',
            ['Um pedido só, sem divisão', 'Um pedido pai e um pedido filho por entrega', 'Dois pedidos sem ligação', 'Um pedido por produto'], 1,
            'O pedido pai e um filho por entrega, cada um com as datas dele.'),
    cenario("q6", "O Sankhya", (K, "p14"),
            'Com o Sankhya ligado, quem inclui o pedido no Sankhya?',
            ['Você, digitando no Sankhya', 'O portal, sozinho, ao criar o pedido', 'O fornecedor', 'Ninguém'], 1,
            'O portal inclui o pedido no Sankhya; se falhar, a falha fica no pedido com "Enviar ao Sankhya de novo".'),
]

MODULO = {"modulo": {"id": 10, "titulo": "Pedido da consulta"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
