# Fornecedor · Módulo 9 · Pedido de compra: contrato e sinal
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Assinar o contrato'
C2 = '2 · Confirmar o recebimento do sinal'
FACA = '[data-die-cut-item="dieline"] '
FOTO = '[data-die-cut-item="hd"] '
TERMOS = '[data-die-cut-item="terms"] '
ABRIR_DIECUT = abrir_na_linha("Die Cut:")
LINHA_AMOSTRAS = sel('main table tbody tr:has(a[data-open-link]:not([href*="purchase-order"]))', "Pedido #1: Assinar o pedido")
LINHA_CONTRATO = sel('main table tbody tr:has(a[data-open-link][href$="/purchase-order"])', "Pedido #1: Assinar o pedido")
ABRIR_AMOSTRAS = sel("a[data-open-link]", dentro=LINHA_AMOSTRAS)
ABRIR_CONTRATO = sel("a[data-open-link]", dentro=LINHA_CONTRATO)
ABRIR_RECEBIMENTO = abrir_na_linha("Confirmar recebimento: pedido #1")
ACEITE = "form[data-sample-order-accept] "
ASSINAR = "[data-order-sign-file] "

cenas = [
    abertura("m9-a0-abertura", "Fornecedor", 'Pedido de compra: contrato e sinal', 9, [
        'Com o Die Cut feito e as amostras aceitas, falta fechar o pedido. Aqui você assina o contrato, sempre depois da Wellmix, e confirma o recebimento do sinal.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ----------------------------------------------------- 1 · Assinar o contrato
    capitulo("m9-c1-cartao", C1, 1, 2, "Assinar o contrato", "Baixar, assinar, carimbar e enviar o arquivo",
             "Agora: a assinatura do contrato."),
    tela("m9-c1-contrato", C1, "f2-m6-s2", salvar="f2-m6-s3", tarefa="Assinar o contrato do pedido", passos=[
        mostrar("p1", 'A outra pendência é a assinatura. A Wellmix assina primeiro e você assina em seguida. O pedido só segue com as duas assinaturas.',
                LINHA_CONTRATO),
        clicar("p2", 'Na linha "Assinar o pedido", clique no ícone de abrir, à direita.', ABRIR_CONTRATO, alvo_visual=LINHA_CONTRATO, 
               resumo='Em Pendências, clique no ícone de abrir na linha "Assinar o pedido"', espera={"url": "/purchase-order", "rede": True}),
        mostrar("p3", 'Este é o documento do pedido. O selo mostra que ele foi enviado a você e espera a sua assinatura.', "[data-order-document-status]"),
        mostrar("p4", 'Confira o que foi combinado: o produto, a quantidade, o preço por unidade, o total e a condição de pagamento. Hoje, o pedido mínimo e o prazo aparecem em branco nesta tela: os números são os que você confirmou no Die Cut.',
                "section[data-order-document]", rotulo="O que foi combinado", rotulo_lado="acima"),
        apontar("p5", 'No quadro "Sua vez de assinar", que hoje mostra só a "Opção 2", baixe o documento em PDF. Imprima, assine e carimbe.', "[data-order-pdf-step]",
                rotulo="Baixar o documento em PDF", rotulo_lado="direita", resumo='Baixe o documento em PDF, imprima, assine e carimbe',
                destaque_em={"em": "baixe"}),
        mostrar("p6", 'De volta ao portal, confira o nome de quem assinou.', ASSINAR + "input[name=name]", rotulo="Nome de quem assinou", rotulo_lado="acima"),
        anexar("p7", 'Depois, use o botão "Enviar o documento assinado" e escolha o arquivo: o PDF ou uma foto do contrato assinado e carimbado. Atenção: escolher o arquivo já registra a assinatura.',
               ASSINAR + "input[type=file]", "contrato-assinado-e-carimbado.pdf", alvo_visual=ASSINAR + "[data-file-button]",
               rotulo="Enviar o documento assinado (PDF ou foto)", rotulo_lado="acima", resumo='Clique em "Enviar o documento assinado" e escolha o arquivo',
               destaque_em={"em": "botão"}, acao_em="fim", espera={"url": "signed=1", "rede": True}),
        mostrar("p8", 'Assinatura registrada. O selo agora mostra o contrato assinado pelos dois, e a Wellmix é avisada. O resto do texto do selo é um passo interno dela.', "[data-order-document-status]", pausa=0.6),
    ], cuidados=[
        {"erro": '"A Wellmix ainda não assinou. Você assina depois dela."',
         "solucao": "O contrato ainda está com a Wellmix. Espere a pendência \"Assinar o pedido\" chegar: o campo de envio só aparece na sua vez."},
        {"erro": '"O arquivo assinado precisa ser PDF ou foto (JPG, PNG ou WebP)."',
         "solucao": "Envie o contrato assinado em PDF ou como foto, com até 50 MB."},
    ]),
    cuidado("m9-c1-cuidado", C1, "f2-m6-s1", passos=[
        mostrar("p1", 'Agora um cuidado. Você só assina depois da Wellmix. Voltei no tempo, para logo depois do Die Cut.', "main", foco=False),
        clicar("p2", 'Pelo menu, abro "Pedido".', sel("aside button", "Pedido"), espera={"seletor": "aside a[href='/app/flow/order/orders']"}),
        clicar("p3", 'Depois "Pedidos".', "aside a[href='/app/flow/order/orders']", espera={"url": "/app/flow/order/orders", "rede": True}),
        clicar("p3b", 'E "Lista de todos os pedidos".', "main a[data-flow-orders-list]", espera={"url": "/app/orders$", "rede": True}),
        clicar("p4", 'O número do pedido abre o documento.', sel("main table tbody tr a", n=0), alvo_visual=linha("#1"), rotulo="Nº do pedido", rotulo_lado="acima", espera={"url": "/purchase-order", "rede": True}),
        mostrar("p5", 'O portal avisa que a Wellmix ainda não assinou, e o campo de envio não aparece. É só esperar: quando for a sua vez, a pendência chega.',
                texto("A Wellmix ainda não assinou"), pausa=0.6),
    ]),
    sua_vez("m9-c1-suavez", C1, "Assinar o contrato", [
        'Em Pendências, clique no ícone de abrir na linha "Assinar o pedido"',
        "Confira o documento e baixe o PDF",
        "Imprima, assine e carimbe",
        'Use "Enviar o documento assinado" para subir o arquivo',
    ], "Agora você. Pause o vídeo e assine o contrato de um pedido."),

    # -------------------------------------- 2 · Confirmar o recebimento do sinal
    capitulo("m9-c2-cartao", C2, 2, 2, "Confirmar o recebimento do sinal", "A Conta corrente e a primeira parcela",
             "Por fim: o sinal."),
    tela("m9-c2-sinal", C2, "f2-m6-pagamento", salvar="f2-m6-s4", tarefa="Confirmar o recebimento de um pagamento", passos=[
        mostrar("p1", 'Com o contrato assinado, a Wellmix paga o sinal, que é a primeira parcela. Quando ela registra o pagamento, chega a pendência "Confirmar recebimento".',
                linha("Confirmar recebimento: pedido #1")),
        clicar("p2", 'Na linha dela, clique no ícone de abrir, à direita.', ABRIR_RECEBIMENTO, alvo_visual=linha("Confirmar recebimento: pedido #1"), 
               resumo='Em Pendências, clique no ícone de abrir na linha "Confirmar recebimento"', espera={"url": "/app/account", "rede": True}),
        mostrar("p3", 'Esta é a Conta corrente. No alto, o total dos pedidos, o que você já recebeu e o saldo.', 'div:has(> div > div:text-is("Total")):has(> div > div:text-is("Saldo"))', foco=False),
        mostrar("p4", 'A previsão mostra as parcelas pela condição combinada. Aqui, trinta por cento na data do pedido. O restante, noventa dias após a entrega ao cliente.',
                "section:has(#forecast)"),
        mostrar("p5", 'Mais abaixo fica o pagamento que a Wellmix registrou, ainda pendente. Antes de confirmar, confira no seu banco se o dinheiro chegou.',
                sel("main tr", "Confirmar recebimento")),
        clicar("p6", 'Se chegou, use o botão "Confirmar recebimento".', {"papel": "button", "nome": "Confirmar recebimento"}, rotulo="Confirmar recebimento",
               rotulo_lado="esquerda", resumo='Confira no banco e clique em "Confirmar recebimento"', espera={"some": "main button:has-text('Confirmar recebimento')", "rede": True}),
        mostrar("p7", 'Recebimento confirmado. Com o sinal quitado, a produção está liberada, e a inspeção abre para você.',
                'div:has(> div:text-is("Recebido"))', rotulo="Recebido", rotulo_lado="abaixo", pausa=0.6),
    ]),
    sua_vez("m9-c2-suavez", C2, "Confirmar um recebimento", [
        'Em Pendências, clique no ícone de abrir na linha "Confirmar recebimento"',
        "Confira a parcela na Conta corrente",
        "Confira no seu banco se o dinheiro chegou",
        'Clique em "Confirmar recebimento"',
    ], "Sua vez. Pause o vídeo e confirme o recebimento de um pagamento."),

    encerramento("m9-z9-resumo", 'Pedido pronto para produzir', 'Contrato assinado pelos dois e sinal confirmado.', [
        'Resumindo: você assina o contrato depois da Wellmix e confirma o recebimento do sinal, depois de conferir no banco.',
        'Agora responda ao quiz deste módulo. No próximo, a produção e o ETD.',
    ]),
]

perguntas = [
    cenario("q7", "Quem assina primeiro", ("m9-c1-cuidado", "p5"),
            'Você abriu o documento do pedido e leu: "A Wellmix ainda não assinou. Você assina depois dela." O que fazer?',
            ['Enviar o contrato assinado por mensagem', 'Esperar: quando for a sua vez, chega a pendência "Assinar o pedido"', 'Assinar outro pedido no lugar', 'Refazer o Die Cut'], 1,
            'A Wellmix assina primeiro. O campo de envio só aparece quando é a sua vez, e a pendência avisa.'),
    ordenar("q8", "Passos para assinar o contrato", ("m9-c1-contrato", "p2"),
            'Ponha em ordem os passos para assinar o contrato.',
            ['Abrir a pendência "Assinar o pedido"', 'Conferir o documento e baixar o PDF', 'Imprimir, assinar e carimbar',
             'Subir o arquivo em "Enviar o documento assinado"'],
            'Confira antes de baixar; assine e carimbe no papel; e só então suba o arquivo.'),
    cenario("q9", "O que registra a assinatura", ("m9-c1-contrato", "p7"),
            'No documento do pedido, o que registra a sua assinatura?',
            ['Clicar em "Baixar o documento em PDF"', 'Escolher o arquivo assinado em "Enviar o documento assinado"', 'Digitar o nome de quem assinou', 'Abrir a pendência'], 1,
            'Escolher o arquivo já registra a assinatura, com o arquivo guardado no pedido. Confira o arquivo antes de escolher.'),
    clique("q10", "Subir o contrato assinado", ("m9-c1-contrato", "p7"),
           'O contrato está assinado e carimbado, salvo em PDF. Clique no lugar por onde ele sobe.',
           '"Enviar o documento assinado (PDF ou foto)" abre a escolha do arquivo e registra a assinatura.'),
    cenario("q11", "Quando confirmar o recebimento", ("m9-c2-sinal", "p5"),
            'Apareceu a pendência "Confirmar recebimento: pedido #1". Quando você clica em "Confirmar recebimento"?',
            ['Assim que a pendência aparece', 'Depois de conferir no banco que o dinheiro chegou', 'Só depois do embarque', 'Nunca: quem confirma é a Wellmix'], 1,
            'A confirmação é um registro seu de que o dinheiro chegou. Confira no banco antes.'),
    cenario("q12", "O que o sinal libera", ("m9-c2-sinal", "p7"),
            'Você confirmou o recebimento do sinal. O que acontece no pedido?',
            ['O pedido é encerrado', 'A produção é liberada e a inspeção abre para você', 'O contrato precisa ser assinado de novo', 'O Die Cut volta a pendente'], 1,
            'Com o sinal quitado, a produção está liberada e a etapa de inspeção abre para o fornecedor.'),
]

MODULO = {"modulo": {"id": 9, "titulo": 'Pedido de compra: contrato e sinal'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
