# Fornecedor · Módulo 16 · Compra EXW
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · A resposta em EXW'
C2 = '2 · Transporte na origem'
FORM = "form:has([data-supplier-answer-submit]) "
K = "#container-origin-step-"
ABRIR_1 = abrir_na_linha("Solicitação nº 1")
VAI_PRODUTO = {"url": "view=item", "rede": True}
NA_SOLICITACAO = {"url": "/app/supplier-requests/", "rede": True}


def enviar(chave: str) -> str:
    return f'{K}{chave} [data-import-submit="{chave}"]'


def feito(chave: str) -> dict:
    return {"seletor": f'{K}{chave}[data-import-status="submitted"]', "rede": True}


cenas = [
    abertura("m16-a0-abertura", "Fornecedor", 'Compra EXW', 16, [
        'Na compra EXW, o transporte da fábrica até o porto fica fora do seu preço. Aqui você aprende a responder a Pre-order nessa modalidade e a registrar o transporte na origem.',
        'A Pre-order já está no portal. O transporte na origem abre numa próxima fase do go-live: quando abrir para você, funciona como mostramos aqui.',
    ]),

    # ------------------------------------------------------------- 1 · A resposta em EXW
    capitulo("m16-c1-cartao", C1, 1, 2, "A resposta em EXW", "A modalidade escolhida na resposta da solicitação",
             "Primeiro: a modalidade EXW na resposta."),
    tela("m16-c1-modalidade", C1, "f2-exw-solicitacao", tarefa="Responder a uma solicitação na modalidade EXW", passos=[
        mostrar("p1", 'O exemplo aqui é outro pedido, de um copo. Na modalidade EXW, o transporte da fábrica até o porto fica fora do seu preço. Ela é combinada logo na resposta da solicitação.',
                linha("Solicitação nº 1")),
        clicar("p2", 'Na linha da solicitação, clique no ícone de abrir, à direita.', ABRIR_1, alvo_visual=linha("Solicitação nº 1"), 
               resumo='Em Pendências, clique no ícone de abrir na linha da solicitação', espera=NA_SOLICITACAO),
        clicar("p3", 'Para responder com todos os dados, use o ícone "Abrir produto".', "[data-supplier-table-open]", rotulo="Abrir produto",
               rotulo_lado="acima", resumo='Clique no ícone "Abrir produto"', espera=VAI_PRODUTO, zoom=1.4),
        escolher("p4", 'Na pergunta "Faz o que foi pedido?", a resposta é "Sim, faço".', "[data-supplier-answer-cando]", "Sim, faço", rotulo="Faz o que foi pedido?",
                 rotulo_lado="esquerda", resumo='Em "Faz o que foi pedido?", escolha "Sim, faço"'),
        escolher("p8", 'Antes do preço, o campo que muda: em "Incoterm", escolha "EXW".', "[data-supplier-answer-incoterm]", "EXW",
                 rotulo="Incoterm", rotulo_lado="esquerda", resumo='Em "Incoterm", escolha "EXW"'),
        digitar("p5", 'Agora digite o preço por peça, já sem o transporte até o porto.', "[data-supplier-answer-price]", "1,18", rotulo="Preço/peça",
                rotulo_lado="esquerda", resumo="Digite o preço por peça, sem o transporte até o porto"),
        {**digitar("p6", 'Depois, o pedido mínimo.', FORM + 'input[name="moq"]', "1000", rotulo="Mínimo (peças)", rotulo_lado="esquerda", resumo="Digite o pedido mínimo, em peças"), "sim": False},
        {**digitar("p7", 'E o prazo de produção, em dias.', FORM + 'input[name="leadTimeDays"]', "30", rotulo="Produção (dias)", rotulo_lado="abaixo", resumo="Digite o prazo de produção, em dias"), "sim": False},
        clicar("p9", 'Confira tudo e clique em "Enviar resposta".', "[data-supplier-answer-submit]", rotulo="Enviar resposta", rotulo_lado="direita",
               resumo='Clique em "Enviar resposta"', espera={"url": "answered=1", "rede": True}),
        mostrar("p10", 'A resposta foi registrada com a modalidade EXW. Até a reserva no navio, o caminho é o mesmo que você já viu.',
                texto("Resposta registrada."), pausa=0.6),
    ]),
    sua_vez("m16-c1-suavez", C1, "Responder em EXW", [
        'Em Pendências, abra a solicitação e clique no ícone "Abrir produto"',
        'Em "Faz o que foi pedido?", escolha "Sim, faço"',
        'Em "Incoterm", escolha "EXW"',
        'Digite o preço por peça, sem o transporte até o porto, e envie a resposta',
    ], "Agora é com você: pause o vídeo e responda a uma solicitação em EXW."),

    # ------------------------------------------------------------- 2 · Transporte na origem
    capitulo("m16-c2-cartao", C2, 2, 2, "Transporte na origem", "A transportadora, a previsão do container e os custos",
             "Agora: o transporte na origem."),
    tela("m16-c2-origem", C2, "f2-exw-base", salvar="f2-m11-s1", tarefa="Registrar o transporte na origem (EXW)", passos=[
        mostrar("p1", 'Depois da reserva no navio, a compra EXW traz uma pendência que a outra modalidade não tem: a transportadora na origem.',
                linha("Transportadora na origem (EXW)")),
        clicar("p2", 'Na linha dela, clique no ícone de abrir, à direita.', abrir_na_linha("Transportadora na origem (EXW)"), alvo_visual=linha("Transportadora na origem (EXW)"),
               resumo='Em Pendências, clique no ícone de abrir na linha "Transportadora na origem (EXW)"',
               espera={"url": "/app/orders/", "seletor": K + "origin_carrier", "rede": True}),
        mostrar("p3", 'No cartão "Container na origem", a compra EXW tem oito passos. Os três primeiros são do transporte da fábrica até o porto.',
                "tbody[data-import-flow]:has(#container-origin-step-origin_carrier)", foco=False),
        digitar("p4", 'No primeiro, escreva o nome da transportadora contratada. É a empresa que leva o container da fábrica até o porto.', K + 'origin_carrier input[name="value"]', "Shenzhen Port Trucking",
                rotulo="Nome da transportadora", rotulo_lado="esquerda", resumo="Escreva o nome da transportadora", acao_em={"apos": "contratada."}),
        clicar("p5", 'E clique em "Enviar".', enviar("origin_carrier"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha da transportadora', espera=feito("origin_carrier")),
        data("p6", 'No segundo, informe a data prevista para o container vazio chegar à fábrica.', K + 'origin_carrier_eta input[name="value"]', 2,
             rotulo="Previsão do container (data)", rotulo_lado="esquerda", resumo="Informe a previsão de chegada do container"),
        clicar("p7", 'Depois, o botão "Enviar" dessa linha.', enviar("origin_carrier_eta"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha da previsão', espera=feito("origin_carrier_eta")),
        mostrar("p8", 'No terceiro, vão os custos desse transporte. Antes de digitar, confira a moeda, logo acima do valor. O texto de fundo do valor fala em reais, mas vale a moeda escolhida aqui.',
                K + 'origin_costs select[name="currency"]', rotulo="Moeda", rotulo_lado="abaixo"),
        digitar("p9", 'Agora, digite o valor.', K + 'origin_costs input[name="amount"]', "380",
                rotulo="Valor", rotulo_lado="esquerda", resumo="Confira a moeda e digite o valor do transporte na origem"),
        anexar("p10", 'Escolha o comprovante: o recibo da transportadora.', K + "origin_costs input[type=file]", "recibo-transporte-na-origem.pdf",
               rotulo="Escolher arquivo", rotulo_lado="esquerda", resumo="Escolha o comprovante do transporte", acao_em="fim"),
        clicar("p11", 'E clique em "Enviar".', enviar("origin_costs"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha dos custos', espera=feito("origin_costs")),
        mostrar("p12", 'Os custos ficam como "Enviado, aguardando validação". Quem valida é a Wellmix. Só depois disso abre o passo do container vazio, e o caminho segue como você já viu.',
                K + "origin_costs", pausa=0.6),
    ], cuidados=[
        {"erro": "O passo do container vazio não abre depois dos custos enviados.",
         "solucao": "Os custos do transporte na origem esperam a validação da Wellmix. O container vazio só abre depois dela."},
    ]),
    sua_vez("m16-c2-suavez", C2, "Transporte na origem", [
        'Em Pendências, abra "Transportadora na origem (EXW)"',
        "Informe a transportadora e a previsão do container",
        "Informe o valor do transporte, confira a moeda e escolha o comprovante",
        "Espere a Wellmix validar os custos",
    ], "Sua vez. Pause o vídeo e registre o transporte na origem de um pedido EXW."),

    encerramento("m16-z9-resumo", 'Compra EXW', 'A modalidade na resposta e o transporte na origem.', [
        'Resumindo: na compra EXW, você escolhe EXW na resposta e, depois da reserva no navio, informa a transportadora, a previsão do container e os custos do transporte na origem.',
        'Agora responda ao quiz deste módulo. No próximo, a compra programada.',
    ]),
]

perguntas = [
    cenario("q1", "O que muda no preço EXW", ("m16-c1-modalidade", "p1"),
            'Na compra EXW, o que o seu preço por peça NÃO inclui?',
            ['A embalagem do produto', 'O transporte da fábrica até o porto', 'A amostra em impressora 3D', 'A caixa com a marca'], 1,
            'Na modalidade EXW, o transporte da fábrica até o porto fica fora do preço e é registrado à parte, com o custo.'),
    clique("q2", "Onde se informa a modalidade", ("m16-c1-modalidade", "p8"),
           'Você vai responder a uma solicitação, e a entrega combinada é EXW. Clique no campo que informa isso.',
           'A modalidade vai no campo "Incoterm", no quadro "Responder" da tela do produto.'),
    cenario("q3", "Passos do container na compra EXW", ("m16-c2-origem", "p3"),
            "Na compra EXW, qual é o primeiro passo a mais do cartão \"Container na origem\"?",
            ["Transportadora contratada na origem", "Custos do transporte na origem, com comprovante", "Container vazio na fábrica", "Previsão do container na fábrica"],
            0,
            'Primeiro a transportadora, depois a previsão, depois os custos. O container vazio só vem depois dos custos validados.'),
    cenario("q4", "Custos enviados, container travado", ("m16-c2-origem", "p12"),
            'Você enviou os custos do transporte na origem, mas o passo do container vazio não abriu. Por quê?',
            ['O comprovante não é aceito em PDF', 'A Wellmix ainda precisa validar os custos', 'Falta assinar o contrato de novo', 'O pedido voltou para a inspeção'], 1,
            'Os custos ficam como "Enviado, aguardando validação". O container vazio só abre depois que a Wellmix valida.'),
    clique("q5", "Valor do transporte", ("m16-c2-origem", "p9"),
           'Você recebeu o recibo da transportadora. Clique no campo onde vai o valor do transporte.',
           'O valor vai no passo dos custos do transporte na origem, junto com a moeda e o comprovante.'),
    cenario("q6", "Quando chega a transportadora na origem", ("m16-c2-origem", "p1"),
            'Num pedido EXW, quando aparece a pendência "Transportadora na origem (EXW)"?',
            ['Logo na resposta da solicitação', 'Depois da reserva no navio', 'Antes da Embalagem', 'Só depois da invoice'], 1,
            'Até a reserva no navio, o caminho é o mesmo de sempre. Depois dela, a compra EXW traz o transporte da fábrica até o porto.'),
    cenario("q7", "Moeda dos custos", ("m16-c2-origem", "p8"),
            'Você vai registrar os custos do transporte na origem, pagos em RMB. O que conferir antes de digitar o valor?',
            ['Nada: o valor é sempre em reais', 'A moeda escolhida no passo dos custos', 'O ETD do pedido', 'O número do container'], 1,
            'O valor vale na moeda escolhida no próprio passo. Confira a moeda antes de digitar.'),
]

MODULO = {"modulo": {"id": 16, "titulo": 'Compra EXW'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
