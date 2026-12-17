# Equipe · Módulo 8 · Pre-order conjunta e containers
# A Pre-order (e depois o pedido) é do Supplier e da família do book: o item escolhido na Seleção
# entra na Pre-order aberta deles até ela virar pedido, com a Composição de containers. Na aba
# "Com Solicitação Aberta", as escolhas de cada Pre-order e as datas de todos os itens de uma vez.
# Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto eq-m8-base: a Pre-order nº 1 com o pote; ponto
# eq-m9-base: a Pre-order nº 1 com o pote e os dois copos, respondidos). Telas de 16/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · O item entra na Pre-order conjunta"
C2 = "2 · As datas de todos os itens"

GERADOR = "[data-rounds-generator]"


cenas = [
    abertura("m8-a0-abertura", "Equipe Wellmix", "Pre-order conjunta e containers", 8, [
        'A Pre-order, que depois vira o pedido, é do Supplier e da família do book. Todo item escolhido do mesmo Supplier e da mesma família entra nela, até ela virar pedido.',
        'Neste módulo, você vê o item entrar na Pre-order conjunta, a composição dos containers e como mudar as datas de todos os itens de uma vez.',
    ]),

    # ------------------------------------------------------- 1 · O item entra na Pre-order conjunta
    capitulo("m8-c1-cartao", C1, 1, 2, "O item entra na Pre-order conjunta", "Um Supplier, uma família, uma Pre-order",
             "Primeiro: o item que entra na Pre-order já aberta."),
    tela("m8-c1-conjunta", C1, "eq-m8-base", inicio="/app/booking/selection?q=FG-CP35", antes=[
        pre("marcar", "input[data-basket-all]"),
        pre("clicar", "[data-selection-group]", espera={"url": "tab=selection", "rede": True}),
    ], tarefa="Pôr um item na Pre-order conjunta", passos=[
        clicar("p1", 'O copo de 350 mililitros, da mesma Shenzhen e da mesma família do pote, já está na Seleção. Agora, clique em "Escolher".',
               "[data-selection-choose-button]", rotulo="Escolher", rotulo_lado="direita", resumo='Clique em "Escolher"',
               espera={"seletor": "[data-joint-consulta]"}),
        mostrar("p2", 'Agora o quadro do pé mostra a "Pre-order conjunta número 1": ao gravar, o copo entra nela, junto com o pote.',
                "[data-joint-consulta]", alvo_visual={"seletor": "[data-joint-consulta]"}, foco=False),
        mostrar("p3", 'Ao lado, a "Composição de containers": quanto cada programação ocupa do container, somando todos os produtos da Pre-order.',
                texto("Composição de containers"), alvo_visual={"texto": "Composição de containers", "acima": 1}),
        digitar("p4", 'Na programação de compra, o total: 100 caixas', f"{GERADOR} [data-generate-total]", "100", rotulo="Total de caixas", rotulo_lado="acima",
                resumo="Digite o total de caixas"),
        clicar("p5", 'em duas programações. Clique em "Gerar programação".', f"{GERADOR} [data-generate-submit]", rotulo="Gerar programação",
               rotulo_lado="direita", resumo='Clique em "Gerar programação"', espera={"seletor": '[data-request-schedule="on"]'}),
        clicar("p6", 'Agora as datas, as mesmas do pote: a cada 30 dias', '[data-request-schedule="on"] [data-schedule-interval="30"]',
               rotulo="30 dias", rotulo_lado="acima", resumo="Escolha o mesmo intervalo"),
        data("p7", 'e a mesma data da 1ª programação. Assim os containers saem juntos.', '[data-request-schedule="on"] input[type="date"]', 60,
             rotulo="Data da 1ª programação", rotulo_lado="acima", resumo="Escolha a mesma data da 1ª programação"),
        digitar("p8", 'Escreva o que a Wellmix precisa no produto: cor, embalagem, logo. O fornecedor lê este texto.', "[data-selection-needs]", "Copo liso, em caixa colorida com a marca Wellmix.",
                rotulo="O que a Wellmix precisa no produto", rotulo_lado="acima", resumo="Escreva o que a Wellmix precisa",
                acao_em={"apos": "produto"}),
        clicar("p9", 'E clique em "Salvar".', "[data-selection-submit]", rotulo="Salvar", rotulo_lado="direita", resumo='Clique em "Salvar"',
               espera={"url": "created=1", "rede": True}),
        mostrar("p10", 'O copo entrou na mesma Pre-order número 1, como o segundo item. Não nasceu outra Pre-order.',
                {"papel": "heading", "nome": "Pre-order nº 1"}, foco=False, pausa=0.6),
    ]),

    # ------------------------------------------------------- 2 · As datas de todos os itens
    capitulo("m8-c2-cartao", C2, 2, 2, "As datas de todos os itens", "A aba \"Com Solicitação Aberta\"",
             "Agora: acompanhar as escolhas e acertar as datas."),
    tela("m8-c2-datas", C2, "eq-m9-base", inicio="/app/booking/selection", tarefa="Mudar as datas de todos os itens da Pre-order", passos=[
        clicar("p1", 'Na Seleção de itens, abra a aba "Com Solicitação Aberta".', "[data-selection-tab='requested']", rotulo="Com Solicitação Aberta",
               rotulo_lado="abaixo", resumo='Abra a aba "Com Solicitação Aberta"', espera={"url": "tab=requested", "rede": True}),
        mostrar("p2", 'Uma linha por escolha já mandada ao fornecedor: o item escolhido, a Pre-order, a data da 1ª programação, as programações, as caixas, o CBM e os containers.',
                {"texto": "Escolha uma Pre-order no filtro", "exato": False, "acima": 1}, foco=False),
        escolher("p3", 'No filtro "Pre-order", escolha a Pre-order número 1.', "[data-requested-consulta-filter]", "Pre-order nº 1", rotulo="Pre-order",
                 rotulo_lado="acima", resumo="Escolha a Pre-order no filtro", espera={"url": "consulta=", "rede": True}),
        mostrar("p4", 'O resumo da Pre-order: três produtos, 400 caixas, 38 metros cúbicos, pouco mais de meio container 40HC.',
                texto("3 produto(s)", exato=False), zoom=1.3),
        data("p5", 'Para mudar a data da 1ª programação de todos os itens, escolha a nova data', "main input[name=firstDate]", 75,
             rotulo="Data da 1ª programação (todos os itens)", rotulo_lado="acima", resumo="Escolha a nova data da 1ª programação"),
        clicar("p6", 'e clique em "Aplicar". Só as datas mudam: as quantidades, a resposta e a aprovação de cada item continuam, e o fornecedor é avisado.',
               sel("main form:has(input[name=firstDate]) button[type=submit]"), rotulo="Aplicar", rotulo_lado="direita",
               resumo='Clique em "Aplicar"', espera={"rede": True, "ms": 800}),
        mostrar("p7", 'O intervalo entre as programações muda do mesmo jeito, aqui ao lado.', "main input[name=intervalDays]",
                rotulo="Intervalo entre programações (todos os itens)", rotulo_lado="acima"),
        mostrar("p8", 'O botão "Rever a escolha" reabre a escolha na Seleção: o que você gravar de novo vai para a mesma Pre-order.',
                sel("[data-selection-block-open]", "Rever a escolha"), rotulo="Rever a escolha", rotulo_lado="esquerda", pausa=0.6),
    ], cuidados=[
        {"erro": 'Itens da mesma Pre-order com datas diferentes',
         "solucao": 'O pedido só junta itens com a mesma programação. Acerte a data e o intervalo de todos de uma vez, na aba "Com Solicitação Aberta" ou no "Containers e programações" da Pre-order.'},
    ]),
    sua_vez("m8-c2-suavez", C2, "Pre-order conjunta", [
        'Escolha na Seleção um item do mesmo Supplier e família de uma Pre-order aberta',
        'Confira o quadro "Pre-order conjunta" e a "Composição de containers"',
        'Use as mesmas datas e clique em "Salvar"',
        'Na aba "Com Solicitação Aberta", filtre a Pre-order',
        'Mude a data da 1ª programação de todos os itens com "Aplicar"',
    ], "Sua vez. Pause o vídeo e ponha um item na Pre-order conjunta."),
    encerramento("m8-z9-resumo", "Uma Pre-order por Supplier e família", "Pre-order conjunta, containers e datas.", [
        'Resumindo: o item do mesmo Supplier e família entra na Pre-order aberta deles; a Composição de containers soma todos os produtos; e as datas de todos os itens mudam de uma vez na aba "Com Solicitação Aberta".',
        'Agora responda ao quiz deste módulo.',
    ]),
]

J = "m8-c1-conjunta"
D = "m8-c2-datas"
perguntas = [
    cenario("q1", "De quem é a Pre-order", (J, "p2"),
            'De quem é a Pre-order, que depois vira o pedido?',
            ['De cada item, separado', 'Do Supplier e da família do book', 'Do cliente', 'Da fábrica'], 1,
            'A Pre-order é do Supplier e da família do book. O item escolhido entra nela até ela virar pedido.'),
    cenario("q2", "Um segundo item", (J, "p10"),
            'Já há uma Pre-order aberta da Shenzhen para Utilidades Domésticas. Você escolhe outro item da Shenzhen, da mesma família. O que acontece no "Salvar"?',
            ['Nasce outra Pre-order', 'O item entra na mesma Pre-order aberta', 'Dá erro', 'O item vai para a fila de novo'], 1,
            'O item entra na Pre-order conjunta aberta do Supplier e da família.'),
    clique("q3", "A composição", (J, "p3"),
           'Clique onde você vê quanto cada programação ocupa do container.',
           'A "Composição de containers" soma todos os produtos da Pre-order.'),
    cenario("q4", "Mudar as datas de todos", (D, "p6"),
            'Você muda a data da 1ª programação de todos os itens e clica em "Aplicar". O que muda?',
            ['Tudo volta para o fornecedor responder de novo', 'Só as datas: quantidades, resposta e aprovação continuam, e o fornecedor é avisado', 'As quantidades', 'Nada'], 1,
            'Só as datas mudam. O fornecedor é avisado, mas a resposta e a aprovação de cada item continuam.'),
    cenario("q5", "Por que as mesmas datas", (D, "p5"),
            'Por que os itens de uma Pre-order devem ter as mesmas datas de programação?',
            ['Por nada', 'Porque o pedido só junta itens com a mesma programação, e os containers saem juntos', 'Porque o fornecedor exige', 'Para o preço baixar'], 1,
            'O pedido junta itens com a mesma programação, para os containers saírem juntos.'),
    cenario("q6", "Rever a escolha", (D, "p8"),
            'Você quer trocar a variação de um item que já está na Pre-order. Por onde?',
            ['Criar outra seleção do zero', '"Rever a escolha", na aba "Com Solicitação Aberta": grava de novo na mesma Pre-order', 'Pedir ao fornecedor', 'Não dá'], 1,
            '"Rever a escolha" reabre a escolha; o que você grava de novo vai para a mesma Pre-order.'),
]

MODULO = {"modulo": {"id": 8, "titulo": "Pre-order conjunta e containers"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
