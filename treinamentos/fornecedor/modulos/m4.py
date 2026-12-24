# Fornecedor · Módulo 4 · Responder a Pre-order
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Responder à solicitação'
C2 = '2 · Aprovar ou recusar pela tabela'
FORM = "form:has([data-supplier-answer-submit]) "
OBS = "Tampa preta e caixa com a marca: USD 2,25 por peça."
MSG = "Bom dia! A tampa preta é a deste modelo? Segue a foto de referência."
POTE_PEND = "Solicitação nº 1: Glass jar"
ABRIR_1 = abrir_na_linha(POTE_PEND)
ROW = lambda nome: f'[data-supplier-table-row]:has-text("{nome}") '  # noqa: E731
ABRIR_LISTA = "main a[data-supplier-request-open]"
VAI_PRODUTO = {"url": "view=item", "rede": True}

cenas = [
    abertura("m4-a0-abertura", "Fornecedor", 'Pre-order: responder à solicitação', 4, [
        'Quando a Wellmix escolhe itens do seu book, ela abre uma solicitação, que aparece em "Pre-orders" e nas suas pendências. Os itens do mesmo Supplier e da mesma família entram juntos, na mesma solicitação.',
        'Aqui você aprende a responder: pela tela do produto, com preço, pedido mínimo e prazo, ou pelos ícones da tabela, para aprovar ou recusar a oferta.',
    ]),

    # ------------------------------------------------ 1 · Responder à solicitação
    capitulo("m4-c1-cartao", C1, 1, 2, "Responder à solicitação", "Dizer se faz o item e em que condições",
             "Primeiro: responder à solicitação."),
    tela("m4-c1-responder", C1, "f2-m3-base", salvar="f2-m3-s1", tarefa="Responder a uma solicitação", passos=[
        mostrar("p1", 'Quando a Wellmix escolhe itens do seu book, ela abre uma solicitação. Aqui, a solicitação número 1 tem três produtos: o pote, o copo e a tigela. Nas pendências, cada produto aparece numa linha, com o mesmo número.',
                linha(POTE_PEND)),
        clicar("p2", 'Comece pelo pote. Na linha dele, clique no ícone de abrir, à direita.', ABRIR_1,
               alvo_visual=linha(POTE_PEND), 
               resumo='Em Pendências, clique no ícone de abrir na linha da solicitação', destaque_em={"em": "linha"},
               espera={"url": "/app/supplier-requests/", "rede": True}),
        mostrar("p3", 'Esta é a solicitação número 1. Cada linha é um produto: 1.1 é o pote, 1.2 o copo e 1.3 a tigela. Cada um tem a sua ficha, a programação e a sua própria resposta.',
                {"papel": "heading", "nome": "Produtos desta solicitação"}, foco=False),
        mostrar("p4", 'À direita, você vê a situação, que agora é "Aberta", e o prazo para responder.',
                "main table tbody td:has([data-supplier-table-sla-toggle])", rotulo="Situação e prazo", rotulo_lado="esquerda"),
        fora(clicar("p5", 'O sinal de mais mostra a data e a hora em que o prazo termina.', "[data-supplier-table-sla-toggle]", zoom=1.4)),
        mostrar("p6", 'Em "Ações", cada produto tem, na linha de baixo, três ícones: aprovar a oferta, renegociar e recusar. Eles ficam para daqui a pouco.',
acima(sel(ROW("Glass jar") + "[data-supplier-table-confirm]"), 1), rotulo="Aprovar · Renegociar · Recusar", rotulo_lado="abaixo", zoom=1.3),
        clicar("p7", 'Para responder o pote com todos os dados, use o ícone "Abrir produto" da linha dele.', ROW("Glass jar") + "[data-supplier-table-open]",
               rotulo="Abrir produto", rotulo_lado="acima", resumo='Clique no ícone "Abrir produto"', espera=VAI_PRODUTO, zoom=1.4),
        mostrar("p8", 'À esquerda está o que se negocia: o item, a quantidade, o preço do book e o pedido mínimo.',
                {"papel": "heading", "nome": "O que está sendo negociado"}, foco=False),
        mostrar("p9", 'Leia com atenção o que a Wellmix precisa no produto. Aqui, ela pede caixa com a marca e tampa na cor preta.',
                texto("Caixa com a marca Wellmix e tampa na cor preta.")),
        escolher("p10", 'À direita, no quadro "Responder", vem a pergunta: "Faz o que foi pedido?". Escolha "Sim, faço".',
                 "[data-supplier-answer-cando]", "Sim, faço", rotulo="Faz o que foi pedido?", rotulo_lado="esquerda",
                 resumo='Em "Faz o que foi pedido?", escolha "Sim, faço"', destaque_em={"em": "pergunta"}),
        mostrar("p15", 'Logo abaixo vem o "Incoterm", a modalidade de entrega. Ele já vem igual à do seu book: mude só se for outra.', "[data-supplier-answer-incoterm]",
                rotulo="Incoterm", rotulo_lado="esquerda"),
        mostrar("p12", 'Ao lado, a moeda. Confira antes de digitar o preço.', FORM + "select[name=currency]", rotulo="Moeda", rotulo_lado="acima"),
        digitar("p11", 'Depois, em "Preço/peça", digite o seu preço. Com a tampa preta, fica em dois dólares e vinte e cinco centavos.',
                "[data-supplier-answer-price]", "2,25", rotulo="Preço/peça", rotulo_lado="esquerda", resumo="Digite o preço por peça",
                acao_em={"apos": "preço."}),
        digitar("p13", 'Em "Mínimo (peças)", o menor número de peças que você aceita produzir.', FORM + 'input[name="moq"]', "1200",
                rotulo="Mínimo (peças)", rotulo_lado="esquerda", resumo="Digite o pedido mínimo, em peças"),
        digitar("p14", 'Em "Produção (dias)", o prazo de produção, em dias.', FORM + 'input[name="leadTimeDays"]', "35",
                rotulo="Produção (dias)", rotulo_lado="abaixo", resumo="Digite o prazo de produção, em dias"),
        digitar("p15b", 'Em "Seu código do produto", o Trading Code, informe o código deste produto no seu catálogo. Ele vai na folha do pedido.',
                "[data-supplier-answer-trading-code]", "SZ-JR15", rotulo="Seu código do produto (Trading Code)", rotulo_lado="esquerda",
                resumo="Digite o seu código do produto (Trading Code)"),
        {**digitar("p16", 'Em "Observação", explique o que mudou. Aqui, o novo preço vem da tampa preta e da caixa com a marca.', FORM + 'textarea[name="note"]', OBS, rotulo="Observação",
                   rotulo_lado="esquerda", resumo='Em "Observação", explique o que mudou', acao_em={"apos": "Observação"}, pausa=0.4), "sim": False},
        clicar("p17", 'Confira tudo e clique em "Enviar resposta".', "[data-supplier-answer-submit]", rotulo="Enviar resposta",
               rotulo_lado="direita", resumo='Clique em "Enviar resposta"', espera={"url": "answered=1", "rede": True}),
        mostrar("p18", 'Pronto: resposta registrada. A situação do pote mudou para "Respondida", e a pendência dele saiu da sua lista. O copo e a tigela continuam esperando.',
                texto("Resposta registrada.")),
        mostrar("p19", 'Errou algum valor? Ainda dá para corrigir: a resposta pode mudar enquanto a Wellmix não decide. E, se a Wellmix mudar o preço ou a variação do item, ele volta para você responder de novo.',
                texto("Você pode mudar a resposta até a Wellmix decidir."), pausa=0.6),
    ], cuidados=[
        {"erro": '"Informe o preço por peça para dizer que faz."',
         "solucao": 'Você escolheu "Sim, faço" e deixou o preço em branco. Nada foi gravado: escolha "Sim, faço" de novo, preencha o preço e envie.'},
    ]),
    cuidado("m4-c1-cuidado", C1, "f2-m3-base", antes=[
        pre("clicar", ABRIR_1, {"url": "/app/supplier-requests/", "rede": True}),
        pre("clicar", ROW("Glass jar") + "[data-supplier-table-open]", VAI_PRODUTO),
    ], passos=[
        mostrar("p1", 'Agora um cuidado. Voltei à solicitação, antes da resposta, para mostrar um erro comum: dizer que faz e não informar o preço.',
                texto("Responder", exato=True), foco=False),
        escolher("p2", 'Escolho "Sim, faço" e deixo o preço em branco.', "[data-supplier-answer-cando]", "Sim, faço",
                 rotulo="Faz o que foi pedido?", rotulo_lado="esquerda"),
        clicar("p3", 'E clico em "Enviar resposta".', "[data-supplier-answer-submit]",
               espera={"texto": "Informe o preço por peça para dizer que faz.", "rede": True}),
        mostrar("p4", 'O portal avisa que falta o preço por peça. Nada foi gravado. Marque de novo que faz o item, preencha o preço e envie.',
                texto("Informe o preço por peça para dizer que faz."), pausa=0.6),
    ]),
    sua_vez("m4-c1-suavez", C1, "Responder a uma solicitação", [
        'Em Pendências, clique no ícone de abrir na linha da solicitação',
        'Clique no ícone "Abrir produto"',
        'Escolha "Sim, faço" e preencha preço, pedido mínimo, prazo e o seu código do produto',
        'Clique em "Enviar resposta"',
    ], "Agora é com você: pause o vídeo e responda a uma solicitação."),

    # ------------------------------------------- 2 · Aprovar ou recusar pela tabela
    capitulo("m4-c2-cartao", C2, 2, 2, "Aprovar ou recusar pela tabela", "Os três ícones da coluna Ações",
             "Agora: os três ícones da tabela."),
    tela("m4-c2-icones", C2, "f2-m3-s1", salvar="f2-m3-s2", tarefa="Aprovar ou recusar a oferta pela tabela", passos=[
        clicar("p1", 'Você também chega às solicitações pelo menu. Abra o grupo "Meus books".', sel("aside button", "Meus books"),
               rotulo="Meus books", resumo='Abra o grupo "Meus books"', espera={"seletor": "aside a[href='/app/supplier-requests']"}),
        clicar("p2", 'E clique em "Pre-orders".', "aside a[href='/app/supplier-requests']",
               rotulo="Pre-orders", resumo='Clique em "Pre-orders"',
               espera={"url": "/app/supplier-requests$", "rede": True}),
        mostrar("p3", 'A lista junta tudo o que a Wellmix pediu a você: o convite de book e a solicitação número 1, com o pote e mais dois produtos. Quando a Wellmix aprova ou recusa todos os produtos, a solicitação passa para a aba "Encerradas".',
                "main table", foco=False),
        clicar("p4", 'Abra a solicitação número 1 pelo ícone de abrir, no fim da linha.', ABRIR_LISTA,
               alvo_visual=linha("Glass jar"), resumo="Abra a solicitação nº 1 pelo ícone de abrir",
               destaque_em={"em": "abrir"}, espera={"url": "/app/supplier-requests/[^/?]+$", "rede": True}),
        fora(clicar("p5", 'Agora o copo, na linha 1.2. Na coluna "Ações", o ícone do meio é o "Renegociar". Ele abre as condições em vigor, para você mudar e enviar uma contraproposta.',
                    ROW("Glass cup") + "[data-supplier-table-answer-open]", rotulo="Renegociar", rotulo_lado="abaixo", zoom=1.4,
                    destaque_em={"em": "meio"}, acao_em={"apos": "Renegociar"}, espera={"seletor": "dialog[open]"})),
        mostrar("p6", 'Dá para mudar o preço, a moeda, o pedido mínimo e a modalidade de entrega. O prazo de produção não aparece aqui: para informar o prazo, use a tela do produto.',
                "dialog[open]", foco=False),
        fora(clicar("p7", 'Fecho sem enviar, porque para o copo a oferta do book serve como está.',
                    "dialog[open] button[aria-label='Fechar']", espera={"some": "dialog[open]"})),
        clicar("p8", 'Para aceitar a oferta do copo do jeito que está no book, use o ícone verde, "Aprovar oferta", na linha dele.', ROW("Glass cup") + "[data-supplier-table-confirm]",
               rotulo="Aprovar oferta", rotulo_lado="abaixo", resumo='Clique no ícone verde, "Aprovar oferta"', zoom=1.4,
               espera={"seletor": "dialog[open]"}),
        mostrar("p9", 'O portal mostra o que você está aceitando: o produto, o preço, o pedido mínimo e a entrega. Confira antes de confirmar.',
                "dialog[open]", foco=False),
        clicar("p10", 'Só o botão verde "Aprovar oferta" envia. "Cancelar" fecha sem gravar nada.', "dialog[open] [data-supplier-table-confirm-submit]",
               rotulo="Aprovar oferta", rotulo_lado="direita", resumo='Confirme no botão verde "Aprovar oferta"',
               espera={"url": "offer=confirmed", "rede": True}),
        mostrar("p11", 'Oferta confirmada. A Wellmix é avisada na hora.', texto("Oferta confirmada.")),
        mostrar("p14", 'Agora a tigela, na linha 1.3. A tabela é larga: deslize para o lado até a coluna "A Wellmix precisa". Aqui ela pede tampa de bambu. Suponha que a sua fábrica não faz.',
                texto("Tigela com tampa de bambu."), rotulo="A Wellmix precisa", rotulo_lado="abaixo", zoom=1.3),
        clicar("p15", 'Quando você não faz o item, use o ícone vermelho, "Recusar oferta", na linha dele.', ROW("Glass bowl") + "[data-supplier-table-refuse]", rotulo="Recusar oferta",
               rotulo_lado="abaixo", resumo='Clique no ícone vermelho, "Recusar oferta"', zoom=1.4, espera={"seletor": "dialog[open]"}),
        clicar("p16", 'E confirme no botão "Recusar oferta".', "dialog[open] [data-supplier-table-refuse-submit]", rotulo="Recusar oferta",
               rotulo_lado="direita", resumo='Confirme no botão "Recusar oferta"', espera={"url": "offer=refused", "rede": True}),
        mostrar("p17", 'Oferta recusada. A Wellmix fica sabendo que você não faz a tigela e pode procurar outro fornecedor. O pote e o copo seguem na mesma solicitação.',
                texto("Oferta recusada."), pausa=0.6),
    ]),
    sua_vez("m4-c2-suavez", C2, "Aprovar a oferta pela tabela", [
        'Abra "Meus books" e clique em "Pre-orders"',
        'Abra a solicitação pelo ícone de abrir',
        'Na linha do produto, clique no ícone verde, "Aprovar oferta"',
        'Confira os valores e confirme em "Aprovar oferta"',
    ], "Sua vez. Pause o vídeo e aprove uma oferta pela tabela."),

    encerramento("m4-z9-resumo", 'Pre-order respondida', 'Pela tela do produto ou pelos ícones da tabela.', [
        'Resumindo: você responde com todos os dados pela tela do produto, ou aprova e recusa a oferta pelos ícones da tabela.',
        'Agora responda ao quiz deste módulo. No próximo, a conversa com a Wellmix e a contraproposta.',
    ]),
]

perguntas = [
    cenario("q1", "Onde responder com o prazo de produção", ("m4-c1-responder", "p7"),
            'A Wellmix abriu uma solicitação e você quer responder com preço, pedido mínimo e prazo de produção. Onde faz isso?',
            ['No ícone "Renegociar" da tabela', 'Na tela do produto, no quadro "Responder"', 'Em Mensagens, no alto da tela', 'Na "Conta corrente"'], 1,
            'O prazo de produção só aparece na tela do produto: ícone "Abrir produto", quadro "Responder". O "Renegociar" da tabela não tem esse campo.'),
    cenario("q3", "Responder sem preço", ("m4-c1-cuidado", "p4"),
            'Você escolheu "Sim, faço", clicou em "Enviar resposta" e o portal respondeu: "Informe o preço por peça para dizer que faz." O que aconteceu?',
            ['A resposta foi enviada sem preço', 'Nada foi gravado: falta o preço. Preencha e envie de novo', 'A solicitação foi cancelada', 'O prazo da solicitação venceu'], 1,
            'Quem diz que faz precisa informar o preço por peça. Enquanto o aviso aparece, nada foi gravado.'),
    cenario("q4", "Corrigir uma resposta já enviada", ("m4-c1-responder", "p19"),
            'Você enviou a resposta e percebeu que digitou o prazo errado. A Wellmix ainda não decidiu. O que dá para fazer?',
            ['Nada: a resposta não muda mais', 'Abrir o produto, corrigir o valor e enviar a resposta de novo', 'Pedir à Wellmix que cancele a solicitação', 'Recusar a oferta e esperar outra solicitação'], 1,
            'Você pode mudar a resposta até a Wellmix decidir.'),
    clique("q5", "Aprovar a oferta pela tabela", ("m4-c2-icones", "p8"),
           'Para aprovar a oferta do book do jeito que está, clique no ícone que aprova.',
           'O ícone verde, "Aprovar oferta", aceita a oferta em vigor: preço, moeda, pedido mínimo e entrega.'),
    cenario("q6", "O que envia a aprovação", ("m4-c2-icones", "p10"),
            'Você clicou no ícone verde e abriu a caixa "Aprovar oferta". O que envia a aprovação?',
            ['Fechar a caixa no X', 'O botão verde "Aprovar oferta"', 'O botão "Cancelar"', 'Clicar fora da caixa'], 1,
            'Só o botão verde "Aprovar oferta" envia. "Cancelar", o X ou clicar fora fecham sem gravar.'),
    cenario("q7", "Quando você não faz o item", ("m4-c2-icones", "p15"),
            'A Wellmix pede uma tigela com tampa de bambu e a sua fábrica não faz. O que você faz na solicitação?',
            ['Deixa sem resposta', 'Usa o ícone vermelho, "Recusar oferta", e confirma', 'Aprova a oferta e avisa depois', 'Envia o book de novo'], 1,
            'Recusar avisa a Wellmix de que você não faz o item. Sem resposta, a solicitação fica parada com o prazo correndo.'),
    cenario("q8", "Incoterm e moeda na resposta", ("m4-c1-responder", "p15"),
            'No quadro "Responder", antes de digitar o preço, o que você confere?',
            ['Só o prazo de produção', 'O Incoterm (FOB ou EXW) e a moeda, que vêm antes do preço', 'O número do container', 'A foto do produto'], 1,
            'O Incoterm já vem igual ao do seu book e a moeda fica ao lado. Confira os dois antes de digitar o preço por peça.'),
    cenario("q9", "Itens que entram juntos", ("m4-c1-responder", "p1"),
            'A Wellmix escolheu três itens do seu book, todos da mesma família. Como eles chegam a você?',
            ['Três solicitações separadas', 'Juntos, na mesma solicitação', 'Só por e-mail', 'Como três convites de book'], 1,
            'Os itens do mesmo Supplier e da mesma família entram juntos, na mesma solicitação.'),
]

MODULO = {"modulo": {"id": 4, "titulo": 'Pre-order: responder à solicitação'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
