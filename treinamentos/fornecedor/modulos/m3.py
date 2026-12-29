# Fornecedor · Módulo 3 · Lançar o próprio book
# Para os parceiros que lançam o próprio book: Supplier/Trading, Factory e GP entram com o login de
# fornecedor e têm a tela "Importar book" (o botão do formulário também se chama "Importar book", #1223). Dados:
# `_demo/e2e/caminho-cotacao.spec.ts` (pontos f2-m12-base, f2-m12-enviado e f2-m12-factory;
# planilha `_demo/planilhas/book-ningbo-home-trading.xlsx`). Telas de 02/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Lançar o book"
C2 = "2 · Acompanhar o book enviado"

TRADING = {"email": "trading@ningbo.com", "idioma": "pt"}
FACTORY = {"email": "factory@foshan.com", "idioma": "pt"}
PLANILHA = "{DEMO}/planilhas/book-ningbo-home-trading.xlsx"
MENU_BOOKS = sel("aside button", "Meus books")
BOOKS = "aside a[href='/app/booking']"


def com(conta: dict, cena: dict) -> dict:
    """A cena roda com outro login (o Trading ou a Factory), não com o do papel."""
    return {**cena, "conta": conta}


cenas = [
    abertura("m3-a0-abertura", "Fornecedor", "Lançar o próprio book", 3, [
        'Se você é Supplier ou Trading, ou Factory, não precisa esperar a Wellmix: você mesmo lança o seu book no portal, quando quiser.',
        'Aqui você aprende a carregar a planilha, conferir os campos, completar o que faltou e enviar para a Wellmix.',
    ]),

    # ---------------------------------------------------------------- 1 · Lançar o book
    capitulo("m3-c1-cartao", C1, 1, 2, "Lançar o book", "Da planilha ao envio para a Wellmix",
             "Primeiro: lançar o book."),
    com(TRADING, tela("m3-c1-lancar", C1, "f2-m12-base", salvar="f2-m12-s1", tarefa="Lançar o próprio book", passos=[
        mostrar("p1", 'Este é o login de um Trading. O tipo aparece aqui embaixo, ao lado do nome: "Supplier/Trading". Para a Factory, a tela é a mesma. O GP tem uma tela mais curta, só com a planilha e a família, porque o book dele vai sem preço.',
                {"seletor": "[data-user-role]", "acima": 1}),
        clicar("p2", 'No menu, abra o grupo "Meus books".', MENU_BOOKS, resumo='No menu, abra "Meus books"', espera={"seletor": BOOKS}),
        clicar("p3", 'E clique em "Books".', BOOKS, rotulo="Books", rotulo_lado="direita", resumo='Clique em "Books"',
               espera={"url": "/app/booking$", "rede": True}),
        mostrar("p4", 'Ainda não há nenhum book da sua empresa. Para lançar o primeiro, use o botão "Importar book".',
                "main a[data-partner-booking-launch]", rotulo="Importar book", rotulo_lado="esquerda"),
        clicar("p5", 'Clique em "Importar book".', "main a[data-partner-booking-launch]", resumo='Clique em "Importar book"',
               espera={"url": "/app/booking/import", "rede": True}),
        apontar("p6", 'Não tem o modelo da planilha? Baixe em "Baixar o modelo de book". O portal lê as colunas desse modelo.',
                "main a[data-book-template]", rotulo="Baixar o modelo de book", rotulo_lado="abaixo",
                resumo='Se precisar, baixe o modelo em "Baixar o modelo de book"'),
        {**anexar("p7", 'Em "Arquivo", escolha a planilha do seu book. Dá para escolher várias de uma vez: elas formam um book só.',
                  "[data-partner-booking-launch-form] input[type=file]", "x", rotulo="Arquivo", rotulo_lado="acima",
                  resumo='Em "Arquivo", escolha a planilha do book'), "valor": PLANILHA},
        escolher("p8", 'Em "FOB ou EXW", escolha a condição de entrega. Ela vale para todos os itens do book.', "[data-book-incoterm]", "FOB",
                 rotulo="FOB ou EXW", rotulo_lado="acima", resumo='Em "FOB ou EXW", escolha a condição'),
        digitar("p9", 'Em "Nº da loja", o número da sua loja.', "[data-book-store-number]", "A 154678", rotulo="Nº da loja",
                rotulo_lado="acima", resumo='Digite o "Nº da loja"'),
        digitar("p10", 'Em "Tipo de item", o tipo dos produtos. Use o mesmo nome dos seus outros books do mesmo tipo.', "[data-book-item-type]",
                "Utilidades de vidro", rotulo="Tipo de item", rotulo_lado="acima", resumo='Digite o "Tipo de item"'),
        clicar("p11", 'E clique no botão "Importar book", embaixo do formulário.', "[data-partner-booking-launch-submit]", rotulo="Importar book", rotulo_lado="acima",
               resumo='Clique no botão "Importar book" do formulário', espera={"url": "created=1", "rede": True}),
        mostrar("p12", 'A planilha entrou. Tudo o que veio dela aparece na tela, para você conferir e corrigir. Cada campo grava sozinho quando você sai dele.',
                texto("Planilha carregada.")),
        mostrar("p13", 'O portal pinta de amarelo os campos obrigatórios em branco. Aqui, faltaram o pedido mínimo, o MOQ, e a função ou bateria, nas três linhas.',
                texto("em branco, destacado(s) em amarelo")),
        digitar("p14", 'Para preencher várias linhas de uma vez, use o campo acima da coluna. Digite o MOQ:', '[data-bulk-field="moq"]', "1200",
                rotulo="MOQ para várias linhas", rotulo_lado="acima", resumo='No campo acima da coluna "MOQ", digite o valor'),
        clicar("p15", 'e clique em "Carregar". Sem nenhuma linha marcada, o valor vai para todas. Com linhas marcadas, só para elas.',
               "[data-bulk-load]", rotulo="Carregar", rotulo_lado="direita", resumo='Clique em "Carregar"',
               espera={"seletor": '[data-bulk-status="ok"]', "rede": True}),
        mostrar("p16", 'Pronto: as três linhas receberam o MOQ.', '[data-bulk-status="ok"]'),
        mostrar("p16a", 'A coluna "Função / bateria / 110 / 220" também é obrigatória.',
                '[data-partner-item-field$=":powerDetail"]', rotulo="Função / bateria", rotulo_lado="abaixo"),
        clicar("p16b", 'Item sem energia, como estes de vidro: acima da coluna, clique em "N/A"',
               '[data-bulk-quick="N/A"]', rotulo="N/A", rotulo_lado="acima", resumo='Acima de "Função / bateria", clique em "N/A"'),
        clicar("p16c", 'e em "Carregar". Na linha de um item, o mesmo "N/A" fica ao lado da célula.', "[data-bulk-load]",
               rotulo="Carregar", rotulo_lado="direita", resumo='Clique em "Carregar"',
               espera={"seletor": '[data-bulk-status="ok"]', "rede": True}),
        clicar("p17", 'Tudo conferido? Clique em "Enviar para Wellmix Conferir".', '[data-partner-booking-send="top"]',
               rotulo="Enviar para Wellmix Conferir", rotulo_lado="abaixo", resumo='Clique em "Enviar para Wellmix Conferir"',
               espera={"url": "sent=1", "rede": True}),
        mostrar("p18", 'Book enviado. Agora a Wellmix confere e analisa, e você passa a só consultar.', "main", foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": 'Campos em amarelo depois de carregar a planilha',
         "solucao": 'São campos obrigatórios em branco. Preencha na linha, ou de uma vez no campo acima da coluna com "Carregar", antes de enviar.'},
    ])),
    sua_vez("m3-c1-suavez", C1, "Lançar o seu book", [
        'Em "Meus books", "Books", clique em "Importar book"',
        'Escolha a planilha, a condição FOB ou EXW, o nº da loja e o tipo de item',
        'Clique no botão "Importar book" do formulário e confira os campos',
        'Complete os campos em amarelo (pelo campo acima da coluna, se quiser)',
        'Clique em "Enviar para Wellmix Conferir"',
    ], "Sua vez. Pause o vídeo e lance o seu book."),

    # --------------------------------------------------------- 2 · Acompanhar o book enviado
    capitulo("m3-c2-cartao", C2, 2, 2, "Acompanhar o book enviado", "A conferência da Wellmix e o que vem depois",
             "Agora: acompanhar o book enviado."),
    com(TRADING, tela("m3-c2-acompanhar", C2, "f2-m12-enviado", tarefa="Acompanhar o book enviado", passos=[
        clicar("p1", 'Em "Meus books", "Books", o seu book aparece na lista.', MENU_BOOKS, resumo='No menu, abra "Meus books"',
               espera={"seletor": BOOKS}),
        clicar("p2", 'Clique em "Books".', BOOKS, resumo='Clique em "Books"', espera={"url": "/app/booking$", "rede": True}),
        mostrar("p3", 'Cada book numa linha, com o status. Aqui, "Em conferência na Wellmix".', texto("Em conferência na Wellmix")),
        mostrar("p3b", 'Com muitos books, use a busca: ela procura em qualquer coluna.', texto("Buscar em qualquer coluna"), foco=False),
        mostrar("p4", 'Se a Wellmix escolher itens do seu book, eles chegam como Pre-order, em "Pre-orders" e nas pendências: é o Módulo 4. O book do GP é diferente: vai sem preço, os Suppliers da família dão o aceite, como no Módulo 2, e o GP só valida a amostra e a inspeção dos itens dele.',
                "aside a[href='/app/supplier-requests']", rotulo="Pre-orders", rotulo_lado="direita"),
    ])),
    com(FACTORY, tela("m3-c2-factory", C2, "f2-m12-factory", tarefa="Ver o menu da Factory", passos=[
        mostrar("p1", 'Para a Factory, é igual. O tipo aparece embaixo do nome: "Factory".', {"seletor": "[data-user-role]", "acima": 1}),
        mostrar("p2", 'O menu é o mesmo: pendências, "Meus books", o pedido e a produção. Lançar o book é pelo mesmo "Importar book".', "aside nav", foco=False),
        mostrar("p3", 'Um cuidado: a Factory só responde a Pre-orders e amostras quando a Wellmix autoriza, no book ou no produto. Sem essa autorização, quem trata com a Wellmix é o Supplier ou a Trading.',
                "main", foco=False, pausa=0.6),
    ])),
    encerramento("m3-z9-resumo", "Book lançado", "Importar, conferir, completar e enviar.", [
        'Resumindo: em "Meus books", "Books", use "Importar book", escolha a planilha, confira e complete os campos em amarelo, e envie para a Wellmix conferir.',
        'Depois, os itens escolhidos chegam como Pre-order. Agora responda ao quiz deste módulo.',
    ]),
]

L = "m3-c1-lancar"
perguntas = [
    cenario("q1", "Quem lança o próprio book", (L, "p1"),
            'Você é um Trading que trabalha com a Wellmix. Precisa esperar a Wellmix pedir para mandar o seu book?',
            ['Sim, só quando ela pedir', 'Não: você lança em "Meus books", "Books", "Importar book"', 'Só por e-mail', 'Só a Wellmix pode carregar o book'], 1,
            'Supplier/Trading, Factory e GP lançam o book quando quiserem, em "Importar book".'),
    cenario("q2", "FOB ou EXW", (L, "p8"),
            'Você escolheu FOB na importação, mas a planilha traz EXW em um item. Qual vale?',
            ['O da planilha, item a item', 'O escolhido na importação, para todos os itens', 'Nenhum dos dois', 'A Wellmix decide'], 1,
            'O FOB ou EXW escolhido na importação vale para todos os itens do book.'),
    cenario("q3", "Campos em amarelo", (L, "p13"),
            'Depois de carregar a planilha, alguns campos ficaram em amarelo. O que isso quer dizer?',
            ['Que estão errados e serão apagados', 'Que são obrigatórios e estão em branco', 'Que a Wellmix já aprovou', 'Que são opcionais'], 1,
            'Amarelo é campo obrigatório em branco. Preencha antes de enviar.'),
    clique("q4", "Preencher várias linhas", (L, "p14"),
           'O MOQ é o mesmo nas três linhas. Clique onde você digita o valor uma vez só para todas.',
           'O campo acima da coluna preenche várias linhas de uma vez, com o botão "Carregar".'),
    cenario("q5", "Linhas marcadas", (L, "p15"),
            'Você marcou só a linha 2 e usou o campo acima da coluna com "Carregar". Quais linhas recebem o valor?',
            ['Todas', 'Só a linha 2', 'Nenhuma', 'Só a linha 1'], 1,
            'Com linhas marcadas, o valor vai só para elas. Sem nenhuma marcada, vai para todas.'),
    clique("q6", "Enviar o book", (L, "p17"),
           'O book está conferido. Clique no lugar certo para mandar para a Wellmix.',
           '"Enviar para Wellmix Conferir" manda o book. Antes disso, a Wellmix não recebe nada.'),
    cenario("q8", "O que a Factory pode fazer", ("m3-c2-factory", "p3"),
            'Você entra como Factory. Chegou uma Pre-order da Wellmix, mas a Wellmix não autorizou a sua fábrica naquele book. O que acontece?',
            ['Você responde normalmente', 'A resposta não é aceita: sem a autorização da Wellmix, quem responde é o Supplier ou a Trading',
             'A Pre-order vai sozinha para outro fornecedor', 'Você precisa lançar o book de novo'], 1,
            'A Factory só age (responde, negocia, envia amostra, recebe a Pre-order de compra) com a autorização da Wellmix no book, no item ou no produto.'),
    cenario("q7", "Ordem do lançamento", (L, "p5"),
            "Você importou a planilha do seu book. O que faz antes de \"Enviar para Wellmix Conferir\"?",
            ["Nada: envia na hora", "Confere e completa os campos em amarelo", "Importa a planilha de novo", "Apaga os itens sem foto"],
            1,
            'Importar, conferir e completar, e só então enviar.'),
    cenario("q9", "O que o GP faz no portal", ("m3-c2-acompanhar", "p4"),
            'Você entra no portal como GP (parceiro) e lançou o seu book, sem preço. O que acontece depois?',
            ['Você recebe a Pre-order de compra e o pedido', 'Os Suppliers da família dão o aceite com o preço; o de menor preço segue com a Wellmix, e você valida a amostra e a inspeção',
             'Você aprova os itens no lugar da Wellmix', 'Você precisa lançar o book de novo'], 1,
            'O book do GP vai sem preço. Os Suppliers da família dão o aceite, o menor preço vira o Supplier do book, e o GP valida a amostra e a inspeção dos itens dele.'),
]

MODULO = {"modulo": {"id": 3, "titulo": "Lançar o próprio book"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
