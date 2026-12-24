# Fornecedor · Módulo 10 · Produção e ETD
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Produção e ETD'
C2 = '2 · Mudar o ETD'
PLANO = "[data-production-plan] "
ABRIR_PEDIDO = abrir_na_linha("Pedido #2: Inspeção")
ABRIR_RELATORIO = abrir_na_linha("Preencher o relatório de inspeção")
ABRIR_CORRIGIR = abrir_na_linha("Corrigir o relatório de inspeção")
NO_PEDIDO = {"url": "/app/orders/[^/?#]+", "rede": True}
NA_INSPECAO = {"url": "/app/flow/production/inspection/", "rede": True}
AVISO_PRODUCAO = sel("[data-notification-open]", "produção liberada")
ABA_OPERACAO = 'button[data-tab="order-tab-operation"]'
PELA_LISTA = [pre("clicar", sel("aside button", "Pedido"), {"seletor": "aside a[href='/app/flow/order/orders']"}),
              pre("clicar", "aside a[href='/app/flow/order/orders']", {"url": "/app/flow/order/orders", "rede": True}),
              pre("clicar", "main a[data-flow-orders-list]", {"url": "/app/orders$", "rede": True}),
              pre("clicar", sel("main table tbody tr a", n=0), {"url": "/purchase-order", "rede": True}),
              pre("clicar", sel("main a", "Etapas e pendências do pedido"), NO_PEDIDO),
              pre("clicar", 'button[data-tab="order-tab-operation"]', {"seletor": "[data-production-plan]"})]
ATE_O_CARTAO = [pre("clicar", "header a[href='/app/notifications']", {"url": "/app/notifications", "rede": True}),
                pre("clicar", AVISO_PRODUCAO, NO_PEDIDO), pre("clicar", ABA_OPERACAO, {"seletor": "[data-production-plan]"})]
LINHA = "[data-inspection-sheet-row] "
VIDEO = 'li[data-flow-order-requirement="production_video"] '
DECLARACAO = sel("li[data-flow-order-requirement]", "Produto conforme o pedido")
NO_PASSO = {"url": "/app/flow/production/production/[^/?#]+", "seletor": "main [data-production-etd]", "rede": True}
MOTIVO = "Atraso na entrega do vidro."


def foto(id, fala, slot, arquivo, rotulo, **kw):
    """Uma foto do relatório: o "+" do grupo; o envio é na hora e a miniatura aparece."""
    return anexar(id, fala, f'{LINHA}[data-inspection-add="{slot}"] input[type=file]', arquivo,
                  alvo_visual=f'{LINHA}[data-inspection-add="{slot}"]', rotulo=rotulo, rotulo_lado="acima", acao_em="fim",
                  espera={"seletor": f'{LINHA}[data-inspection-slot="{slot}"] [data-inspection-photo]', "rede": True}, **kw)


def campo(nome):
    return f'{LINHA}input[name^="{nome}_"]'

cenas = [
    abertura("m10-a0-abertura", "Fornecedor", 'Produção e ETD', 10, [
        'Sinal confirmado, a produção começa. Aqui você aprende a informar a produção e a data de saída da carga, o ETD, e a mantê-la em dia.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ---------------------------------------------------------- 1 · Produção e ETD
    capitulo("m10-c1-cartao", C1, 1, 2, "Produção e ETD", "A data prevista de saída da carga",
             "Para começar: a produção e a data de saída."),
    tela("m10-c1-producao", C1, "f2-m7-base", salvar="f2-m7-s1", tarefa="Informar a produção e o ETD", passos=[
        mostrar("p1", 'Com o sinal confirmado, a produção começa. O primeiro passo é seu: informar os dados da produção e a data de saída, o ETD. Hoje esse passo ainda não aparece nas Pendências: o caminho é o aviso do sino.',
                "main", foco=False),
        clicar("p2", 'Clique no sino, no alto.', "header a[href='/app/notifications']", rotulo="Avisos", rotulo_lado="esquerda",
               resumo="Clique no sino", espera={"url": "/app/notifications", "rede": True}),
        mostrar("p2b", 'O aviso "Pedido de compra número 2: produção liberada" diz que o sinal foi pago e a produção pode começar.',
                sel("main tr", "produção liberada")),
        clicar("p2c", 'Na linha dele, clique em "Resolver".', AVISO_PRODUCAO, rotulo="Resolver", rotulo_lado="esquerda",
               resumo='No aviso "produção liberada", clique em "Resolver"', espera=NO_PEDIDO),
        clicar("p3", 'O pedido abre. As abas organizam o pedido: o cartão "Produção" fica em "Operação".', ABA_OPERACAO, rotulo="Operação",
               rotulo_lado="abaixo", resumo='Clique na aba "Operação"', espera={"seletor": PLANO.strip()}),
        mostrar("p4", 'Aqui fica o cartão "Produção". É nele que você informa a data prevista de saída da carga, o ETD.', PLANO.strip(), foco=False),
        escolher("p5", 'Em "Fornecedor é", diga se você é a fábrica ou uma revenda. Sendo revenda, informe também a fábrica e o endereço dela, porque a inspeção acontece lá.',
                 PLANO + 'select[name="mode"]', "Fábrica", rotulo="Fornecedor é", rotulo_lado="acima", resumo='Em "Fornecedor é", escolha "Fábrica" ou "Trade (revenda)"',
                 acao_em={"apos": "revenda."}),
        mostrar("p6", 'O início da produção entra sozinho: é o dia do contrato assinado.', PLANO + 'input[name="productionStartAt"]',
                rotulo="Início da produção", rotulo_lado="acima"),
        data("p7", 'No campo do ETD, informe a saída prevista.', PLANO + "[data-production-etd]", 35, rotulo="ETD (saída prevista)", rotulo_lado="acima",
             resumo="Informe o ETD, a saída prevista da carga"),
        clicar("p8", 'E clique em "Salvar produção".', PLANO + "[data-production-save]", rotulo="Salvar produção", rotulo_lado="acima",
               resumo='Clique em "Salvar produção"', espera={"url": "production=saved", "rede": True}),
        mostrar("p9", 'Produção salva. Mantenha essa data em dia: se o ETD mudar, corrija a data com o motivo, como você vê no próximo capítulo.',
                PLANO + "[data-production-etd]", rotulo="ETD (saída prevista)", rotulo_lado="acima", pausa=0.6),
    ], cuidados=[
        {"erro": '"Informe o motivo da mudança do ETD."',
         "solucao": 'Toda mudança de data pede o motivo. Preencha "Motivo da mudança do ETD" e salve de novo.'},
    ]),
    sua_vez("m10-c1-suavez", C1, "Informar o ETD", [
        'No sino, ache o aviso "produção liberada" e clique em "Resolver"',
        'No pedido, abra a aba "Operação" e ache o cartão "Produção"',
        'Escolha "Fábrica" ou "Trade" e informe o ETD',
        'Clique em "Salvar produção"',
    ], "Agora é com você: pause o vídeo e informe o ETD de um pedido."),

    # ---------------------------------------------------------- 2 · Mudar o ETD
    capitulo("m10-c2-cartao", C2, 2, 2, "Mudar o ETD", "A nova data, sempre com o motivo",
             "Agora: quando o ETD muda."),
    tela("m10-c2-mudar", C2, "f2-m7-s1", tarefa="Mudar o ETD com o motivo", passos=[
        clicar("p1", 'A produção atrasou e a carga vai sair depois. Volte ao cartão "Produção" pelo menu: abra o grupo "Produção".', sel("aside button", "Produção"),
               resumo='No menu, abra o grupo "Produção"', espera={"seletor": "aside a[href='/app/flow/production/production']"}),
        clicar("p2", 'E clique em "Produção".', "aside a[href='/app/flow/production/production']", rotulo="Produção", rotulo_lado="direita",
               resumo='Clique em "Produção"', espera={"url": "/app/flow/production/production$", "rede": True}),
        clicar("p3", 'Sem pendência, a lista começa vazia. Clique em "Todos no passo": ali estão os seus pedidos em produção.', 'main a[data-flow-tab="all"]',
               rotulo="Todos no passo", rotulo_lado="abaixo", resumo='Clique em "Todos no passo"', espera={"url": "tab=all", "rede": True}),
        clicar("p4a", 'A linha é do Master control, o pedido pai. Clique em "1 entrega no passo" para abrir a entrega embaixo dele.', "[data-children-toggle]",
               rotulo="1 entrega no passo", rotulo_lado="direita", resumo="Abra a entrega embaixo do Master control", espera={"seletor": "tr[data-child-row]"}),
        clicar("p4", 'Na linha da Entrega 1, clique no ícone de abrir.', "tr[data-child-row] a[data-flow-all-view]", rotulo="Abrir o pedido no passo", rotulo_lado="esquerda",
               resumo='Na linha da entrega, clique no ícone de abrir', espera=NO_PASSO),
        mostrar("p5", 'É o mesmo formulário do cartão "Produção", com o ETD que está valendo.', "main [data-production-etd]", rotulo="ETD (saída prevista)", rotulo_lado="acima"),
        data("p6", 'Informe a nova data de saída.', "main [data-production-etd]", 40, rotulo="ETD (saída prevista)", rotulo_lado="acima",
             resumo="Informe o novo ETD"),
        digitar("p7", 'Em "Motivo da mudança do ETD", escreva por que a data mudou. Ele é obrigatório sempre que o ETD muda.', 'main input[name="etdReason"]', MOTIVO,
                rotulo="Motivo da mudança do ETD", rotulo_lado="abaixo", resumo='Escreva o motivo em "Motivo da mudança do ETD"'),
        clicar("p8", 'E clique em "Salvar produção".', "main [data-production-save]", rotulo="Salvar produção", rotulo_lado="acima",
               resumo='Clique em "Salvar produção"', espera={"texto": "Mudanças do ETD (2)", "rede": True}),
        mostrar("p9", 'Salvo. A mudança fica registrada em "Mudanças do ETD", e a Wellmix é avisada a cada mudança.', texto("Mudanças do ETD (2)"), pausa=0.6),
    ], cuidados=[
        {"erro": '"Informe o motivo da mudança do ETD."',
         "solucao": 'Toda mudança de data pede o motivo. Preencha "Motivo da mudança do ETD" e salve de novo.'},
    ]),
    cuidado("m10-c2-cuidado", C2, "f2-m7-s1", inicio="/app/flow/production/production?tab=all", antes=[pre("clicar", "[data-children-toggle]", {"seletor": "tr[data-child-row]"}), pre("clicar", "tr[data-child-row] a[data-flow-all-view]", NO_PASSO)], passos=[
        mostrar("p1", 'Agora um cuidado. Voltei para antes da mudança, para mostrar o que acontece sem o motivo.', "main [data-production-etd]", foco=False),
        data("p2", 'Veja: mudo o ETD para cinco dias depois.', "main " + "[data-production-etd]", 40, rotulo="ETD (saída prevista)", rotulo_lado="acima"),
        clicar("p3", 'E salvo sem escrever o motivo.', "main " + "[data-production-save]", espera={"url": "error=etd_reason_required", "rede": True}),
        mostrar("p4", 'Repare: o ETD voltou para a data anterior. Sem o motivo, nada foi gravado.', "main " + "[data-production-etd]",
                rotulo="ETD (saída prevista)", rotulo_lado="acima"),
        mostrar("p4b", 'E "Mudanças do ETD" continua com uma mudança só.', sel("main summary", "Mudanças do ETD"), rotulo="Mudanças do ETD", rotulo_lado="acima"),
        mostrar("p5", 'O motivo vai no campo "Motivo da mudança do ETD", logo abaixo da data. Informe a data de novo, escreva o motivo e salve.',
                "main " + 'input[name="etdReason"]', rotulo="Motivo da mudança do ETD", rotulo_lado="abaixo", pausa=0.6),
    ]),
    sua_vez("m10-c2-suavez", C2, "Mudar o ETD", [
        'No menu, abra "Produção" e clique em "Produção"',
        'Clique em "Todos no passo", abra a entrega embaixo do Master control e clique no ícone de abrir',
        'Informe o novo ETD e escreva o motivo',
        'Clique em "Salvar produção"',
    ], "Sua vez. Pause o vídeo e mude o ETD de um pedido, com o motivo."),

    encerramento("m10-z9-resumo", 'ETD em dia', 'Informar a produção, o ETD e cada mudança com o motivo.', [
        'Resumindo: você informa a produção e o ETD no cartão "Produção", e toda mudança da data vai com o motivo.',
        'Agora responda ao quiz deste módulo. No próximo, o relatório de inspeção.',
    ]),
]

perguntas = [
    cenario("q1", "O que é o ETD", ("m10-c1-producao", "p4"),
            'No cartão "Produção", o que você informa no campo ETD?',
            ['A data em que o contrato foi assinado', 'A data prevista de saída da carga', 'A data do pagamento do sinal', 'A data da inspeção da Wellmix'], 1,
            'ETD é a saída prevista da carga. A Wellmix acompanha a produção por essa data.'),
    cenario("q2", "Fábrica ou revenda", ("m10-c1-producao", "p5"),
            'A sua empresa revende e o produto é feito em outra fábrica. O que muda no cartão "Produção"?',
            ['Nada', 'Você escolhe "Trade (revenda)" e informa a fábrica e o endereço dela', 'Você não preenche o ETD', 'A inspeção deixa de existir'], 1,
            'A inspeção acontece onde o produto é feito. Sendo revenda, a fábrica e o endereço precisam estar no cartão.'),
    cenario("q12", "Mudar o ETD", ("m10-c2-cuidado", "p4"),
            'Você mudou o ETD, salvou sem o motivo, e o ETD voltou para a data anterior. O que fazer?',
            ['Deixar assim: a data nova foi gravada', 'Informar a data de novo, escrever o motivo em "Motivo da mudança do ETD" e salvar', 'Mandar o motivo só por mensagem', 'Esperar a Wellmix mudar a data'], 1,
            'Toda mudança do ETD pede o motivo. Sem ele, nada é gravado e a data volta para a anterior.'),
    cenario("q13", "Voltar ao cartão Produção", ("m10-c2-mudar", "p4"),
            "O ETD mudou e não há pendência. Como você acha o pedido para atualizar a produção?",
            ["No menu, \"Produção\" → \"Produção\" → \"Todos no passo\" e abrir a entrega", "Esperar aparecer uma pendência", "Pedir à Wellmix por e-mail", "Abrir o contrato do pedido"],
            0,
            'Sem pendência, a lista do passo começa vazia: "Todos no passo" mostra os seus pedidos em produção.'),
    clique("q14", "Onde vai o motivo", ("m10-c2-mudar", "p7"),
           'Você já informou o novo ETD. Clique no campo onde vai o motivo da mudança.',
           'O motivo vai em "Motivo da mudança do ETD", logo abaixo da data. Sem ele, nada é gravado.'),
    cenario("q15", "Quem fica sabendo", ("m10-c2-mudar", "p9"),
            'Você salvou um ETD novo, com o motivo. O que acontece?',
            ['Nada: a Wellmix só vê no embarque', 'A mudança fica registrada em "Mudanças do ETD" e a Wellmix é avisada', 'O pedido volta para o contrato', 'O sinal é devolvido'], 1,
            'Cada mudança fica no histórico do pedido, e a Wellmix é avisada.'),
]

MODULO = {"modulo": {"id": 10, "titulo": 'Produção e ETD'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
