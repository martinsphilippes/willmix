# Equipe · Módulo 5 · Fechar e travar o book
# A Família e a Linha de produto na capa (obrigatórias), o card "Fechar o book" com o que falta, "Fechar e
# analisar" (a previsão de preço do Sankhya), a trava do book ou do tipo de item com o prazo de 3 h
# e a autorização da Factory. Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto eq-m5-base: o book
# nº 2 trabalhado, sem a família e a linha; o book nº 1 da Guangzhou já fechado). Telas de 18/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Fechar o book"
C2 = "2 · Travar e autorizar"

LINHA_BUSCA = '[data-book-line] input[data-registration-lookup-input]'
ABRIR_BOOK2 = [pre("clicar", sel("main table tbody tr:first-child td:first-child a"), espera={"url": "/app/booking/lots/", "rede": True})]


cenas = [
    abertura("m5-a0-abertura", "Equipe Wellmix", "Fechar e travar o book", 5, [
        'Com o book trabalhado, falta fechar. Fechado, ele não muda mais, e os itens vão para a Seleção.',
        'Aqui, você aprende a fechar o book, a travar os books com que vai trabalhar e a autorizar a fábrica, quando for preciso.',
    ]),

    # ------------------------------------------------------------------ 1 · Fechar o book
    capitulo("m5-c1-cartao", C1, 1, 2, "Fechar o book", "Família, linha e o \"Fechar e analisar\"",
             "Primeiro: fechar o book."),
    tela("m5-c1-fechar", C1, "eq-m5-base", inicio="/app/booking", antes=ABRIR_BOOK2, salvar="eq-m5-s1",
         tarefa="Fechar o book", passos=[
        mostrar("p1", 'O botão "Fechar e analisar" está cinza, e o card diz o que falta: a Família do produto e a Linha de produto, as duas na capa do book.',
                texto("Falta para fechar", exato=False), alvo_visual={"texto": "Falta para fechar", "exato": False, "acima": 1}, zoom=1.2),
        escolher("p2", 'Em "Família do produto", escolha a família dos itens. Ela é obrigatória para fechar, e a Pre-order dos itens é do Supplier e da família.',
                 "select[data-book-family]", "20000000", rotulo="Família do produto", rotulo_lado="acima", resumo='Escolha a "Família do produto"'),
        digitar("p2b", 'Ao lado, a Linha de produto: é o Cód. Linha do Sankhya, também obrigatório, e o Cadastrar produto usa esta. Digite o começo do nome...',
                LINHA_BUSCA, "vid", rotulo="Linha de produto", rotulo_lado="acima", resumo='Busque a "Linha de produto"'),
        clicar("p2c", '... e escolha "104 - VIDROS". Se a linha ainda não existe, o fim da lista tem "Criar novo".', sel("[role=option]", "104 - VIDROS"),
               rotulo="104 - VIDROS", rotulo_lado="direita", resumo="Escolha a linha na lista"),
        clicar("p3", 'Depois, clique no botão "Gravar família e linha".', "[data-book-family-save]", rotulo="Gravar família e linha", rotulo_lado="direita",
               resumo='Clique em "Gravar família e linha"', espera={"url": "family=1", "rede": True}),
        mostrar("p4", 'Agora o card diz: "Tudo preenchido: o book pode ser fechado."', texto("Tudo preenchido", exato=False), zoom=1.2),
        clicar("p5", 'Agora, clique em "Fechar e analisar". Cada item vai à previsão de preço do Sankhya, e o book deixa de ser editável.',
               "[data-booking-lot-close-submit]", rotulo="Fechar e analisar", rotulo_lado="acima", resumo='Clique em "Fechar e analisar"',
               espera={"url": "closed=1", "rede": True}),
        mostrar("p6", 'Book fechado. O Sankhya calcula a previsão de preço de cada item; o que ficar sem previsão, o portal completa sozinho, de hora em hora.',
                {"papel": "heading", "nome": "Previsão de preço"}, alvo_visual={"papel": "heading", "nome": "Previsão de preço", "acima": 2}, pausa=0.6),
    ], cuidados=[
        {"erro": '"Fechar e analisar" está cinza',
         "solucao": 'Leia o card "Fechar o book": ele lista o que falta. Toque no nome do campo para ir direto à célula.'},
    ]),

    # ------------------------------------------------------------------ 2 · Travar e autorizar
    capitulo("m5-c2-cartao", C2, 2, 2, "Travar e autorizar", "A trava, o prazo e a autorização da Factory",
             "Agora: travar os books com que você vai trabalhar."),
    tela("m5-c2-travar", C2, "eq-m5-s1", inicio="/app/booking", salvar="eq-m5-s2", tarefa="Travar os books de um tipo", passos=[
        mostrar("p1", 'Com o book fechado, trave os que você vai trabalhar. O que você trava some da lista dos outros analistas.',
                {"papel": "heading", "nome": "Travar books"}, alvo_visual={"papel": "heading", "nome": "Travar books", "acima": 2}),
        escolher("p2", 'Dá para travar um book, na linha dele, ou todos os books de um tipo de item. Escolha o tipo:',
                 "[data-booking-lock-type-form] select", "Utilidades de vidro", rotulo="Travar todos os books do tipo de item", rotulo_lado="acima",
                 resumo="Escolha o tipo de item"),
        clicar("p3", 'e clique em "Travar o tipo".', "[data-booking-lock-type]", rotulo="Travar o tipo", rotulo_lado="direita",
               resumo='Clique em "Travar o tipo"', espera={"url": "locked=", "rede": True}),
        mostrar("p4", 'Os dois books de vidro ficaram com você. Na coluna "Prazo", quanto falta: são três horas por book.',
                sel("main table tbody td", "Faltam"), zoom=1.3),
        mostrar("p5", 'Quem libera a trava é o seu gestor. E ela sai sozinha quando todos os itens do book estiverem trabalhados, na Seleção: a coluna "Completude" mostra quanto já foi.',
                sel("main table thead th", "Completude"), foco=False),
        clicar("p6", 'Abra o book número 2.', "main table tbody tr:first-child td:first-child a", rotulo="Book nº 2", rotulo_lado="direita",
               resumo="Abra o book", espera={"url": "/app/booking/lots/", "rede": True}),
        mostrar("p7", 'Quem age do lado do fornecedor é o Supplier. A fábrica, mesmo com login, só consulta, a menos que a Wellmix a autorize aqui.',
                {"papel": "heading", "nome": "Autorização da Factory"},
                alvo_visual={"papel": "heading", "nome": "Autorização da Factory", "acima": 2}),
        mostrar("p8", 'Quem pode autorizar é o administrador e o analista que travou o book: agora, você. Só autorize quando a Wellmix combinou tratar direto com a fábrica.',
                "[data-factory-authorization-toggle]", rotulo="Autorizar", rotulo_lado="direita", pausa=0.6),
    ]),
    sua_vez("m5-c2-suavez", C2, "Fechar e travar", [
        'No book, escolha a "Família do produto" e a "Linha de produto"',
        'Clique em "Gravar família e linha"',
        'Confira o card "Fechar o book" e clique em "Fechar e analisar"',
        'Na lista dos books, trave o book ou o tipo de item',
    ], "Sua vez. Pause o vídeo, feche e trave um book."),
    encerramento("m5-z9-resumo", "Book fechado e travado", "Família, linha, fechar, travar e autorizar.", [
        'Resumindo: o book só fecha com a Família, a Linha de produto e tudo preenchido; fechado, vai para a previsão de preço e para a Seleção. A trava deixa o book com você, com três horas de prazo.',
        'A fábrica só age com a autorização da Wellmix. Agora responda ao quiz deste módulo.',
    ]),
]

F = "m5-c1-fechar"
T = "m5-c2-travar"
perguntas = [
    cenario("q1", "Família e linha obrigatórias", (F, "p1"),
            '"Fechar e analisar" está cinza, e o card diz "a Família do produto" e "a Linha de produto (na capa do book)". O que fazer?',
            ['Fechar pelo "Mudar status"', 'Escolher a família e a linha e clicar em "Gravar família e linha"', 'Pedir ao fornecedor', 'Importar o book de novo'], 1,
            'A Família e a Linha de produto são obrigatórias para fechar.'),
    clique("q2", "Fechar o book", (F, "p5"),
           'Tudo preenchido. Clique onde o book é fechado.',
           '"Fechar e analisar" fecha o book e pede a previsão de preço.'),
    cenario("q3", "Depois de fechar", (F, "p6"),
            'O que acontece quando o book é fechado?',
            ['Nada muda', 'Cada item vai à previsão de preço do Sankhya, e o book deixa de ser editável', 'O pedido é criado', 'O fornecedor recebe o pedido de compra'], 1,
            'Fechado, o book não muda mais e cada item ganha a previsão de preço.'),
    cenario("q4", "Quando dá para travar", (T, "p1"),
            'Você quer travar um book que ainda está em rascunho. Dá?',
            ['Sim, a qualquer momento', 'Não: o book só é travado depois de fechado', 'Só o fornecedor trava', 'Só o administrador trava'], 1,
            'A trava começa com o book fechado, quando começa a seleção dos itens.'),
    cenario("q5", "Quem libera a trava", (T, "p5"),
            'Você travou um book e precisa liberar. Quem libera?',
            ['Qualquer analista', 'O seu gestor; e a trava sai sozinha com todos os itens trabalhados', 'O fornecedor', 'Ninguém'], 1,
            'A trava é liberada pelo gestor de quem travou, ou sozinha com o book todo trabalhado.'),
    cenario("q6", "O prazo da trava", (T, "p4"),
            'Qual é o prazo de cada book travado?',
            ['Um dia', 'Três horas por book', 'Uma semana', 'Não tem prazo'], 1,
            'O prazo é de três horas por book, e aparece na coluna "Prazo".'),
    cenario("q7", "A Factory", (T, "p7"),
            'A fábrica do book tem login. Ela pode responder a Pre-order?',
            ['Sim, sempre', 'Só com a autorização da Wellmix no book, no item ou no produto', 'Só por e-mail', 'Nunca'], 1,
            'Quem age é o Supplier. A Factory só age com a autorização da Wellmix.'),
]

MODULO = {"modulo": {"id": 5, "titulo": "Fechar e travar o book"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
