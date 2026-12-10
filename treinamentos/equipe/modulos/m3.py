# Equipe · Módulo 3 · Importar um book
# A Wellmix sobe a planilha do book do Supplier: "Book" → "Importar book", com o arquivo, FOB ou EXW,
# o nº da loja (o fabricante de todas as linhas), o Supplier e o tipo de item. Depois, o que o
# portal leu: os avisos do NCM, da loja diferente e da fábrica sem cadastro.
# Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto eq-m3-base: o book nº 1 da Guangzhou já fechado;
# a planilha `_demo/arquivos/book-foshan-a154678.xlsx`, gerada pelo caminho). Telas de 10/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Subir a planilha"
C2 = "2 · O que o portal leu"

BACKLOG = sel("aside button", "Backlog")
ENTRADA = sel("aside button", "Entrada")
BOOKS = "aside a[href='/app/booking']"
FORM = "[data-booking-import-form]"


cenas = [
    abertura("m3-a0-abertura", "Equipe Wellmix", "Importar um book", 3, [
        'O book é a planilha de produtos que o fornecedor manda. Cada book é de um Supplier, que é quem negocia com a Wellmix, e de uma fábrica só.',
        'Neste módulo, você aprende a subir a planilha do book e a conferir o que o portal leu dela.',
    ]),

    # ------------------------------------------------------------------ 1 · Subir a planilha
    capitulo("m3-c1-cartao", C1, 1, 2, "Subir a planilha", "Arquivo, FOB ou EXW, nº da loja, Supplier e tipo de item",
             "Primeiro: subir a planilha."),
    tela("m3-c1-importar", C1, "eq-m3-base", inicio="/app/tasks", salvar="eq-m3-s1", tarefa="Importar um book", passos=[
        clicar("p1", 'No menu, abra "Backlog".', BACKLOG, rotulo="Backlog", resumo='Abra o grupo "Backlog"', espera={"seletor": "aside a[href='/app/booking/selection']"}),
        clicar("p2", 'Depois, "Entrada".', ENTRADA, rotulo="Entrada", rotulo_lado="direita", resumo='Abra "Entrada"', espera={"seletor": BOOKS}),
        clicar("p3", 'E clique no item "Book".', BOOKS, rotulo="Book", rotulo_lado="direita", resumo='Clique em "Book"', espera={"url": "/app/booking$", "rede": True}),
        mostrar("p4", 'Esta é a lista dos books. Ela já tem o book número 1, fechado.', "main table", foco=False),
        clicar("p5", 'Para subir um book novo, clique em "Importar book".', sel("main a[href='/app/booking/import']", "Importar book"),
               rotulo="Importar book", rotulo_lado="abaixo", resumo='Clique em "Importar book"', espera={"url": "/app/booking/import", "rede": True}),
        apontar("p6", 'Se o fornecedor ainda não tem o modelo da planilha, baixe aqui, em "Baixar o modelo de book", e mande para ele.',
                "main a[data-book-template]", rotulo="Baixar o modelo de book", rotulo_lado="abaixo",
                resumo='Se precisar, baixe o modelo em "Baixar o modelo de book"'),
        anexar("p7", 'Em "Arquivo", escolha a planilha do book. Dá para escolher várias planilhas: elas formam um book só.',
               f"{FORM} input[type=file]", "book-foshan-a154678.xlsx", rotulo="Arquivo", rotulo_lado="acima",
               resumo='Em "Arquivo", escolha a planilha', espera={"rede": True, "ms": 800}),
        escolher("p8", 'Escolha a condição de entrega, EXW ou FOB; aqui, FOB. Ela vale para todos os itens, mesmo que a planilha traga outra.',
                 "[data-book-incoterm]", "FOB", rotulo="FOB ou EXW", rotulo_lado="acima", resumo='Escolha "FOB ou EXW"'),
        digitar("p9", 'Em "Nº da loja", o número da loja da fábrica. Ele é o fabricante de todas as linhas do book.',
                "[data-book-store-number]", "A 154678", rotulo="Nº da loja", rotulo_lado="acima", resumo='Digite o "Nº da loja"'),
        digitar("p10", 'Em "Supplier", o fornecedor que negocia com a Wellmix. Ao digitar, o portal sugere os nomes do cadastro.',
                "[data-book-supplier-name]", "Shenzhen Supplier A", rotulo="Supplier", rotulo_lado="acima", resumo='Digite o "Supplier"'),
        digitar("p11", 'Em "Tipo de item", o tipo dos produtos. Use o mesmo nome dos outros books do mesmo tipo: a lista sugere os que já existem.',
                "[data-book-item-type]", "Utilidades de vidro", rotulo="Tipo de item", rotulo_lado="acima", resumo='Digite o "Tipo de item"'),
        clicar("p12", 'Clique em "Importar book".', "[data-booking-import-submit]", rotulo="Importar book", rotulo_lado="acima",
               resumo='Clique em "Importar book"', espera={"url": "created=1", "rede": True}),
        mostrar("p13", 'O book número 2 nasceu em rascunho, com os seis itens da planilha, cada um com a foto da linha dele. Só a tigela veio sem foto.',
                {"papel": "heading", "nome": "Book nº 2"}, alvo_visual={"papel": "heading", "nome": "Book nº 2", "acima": 2}, foco=False, pausa=0.6),
    ]),

    # ------------------------------------------------------------------ 2 · O que o portal leu
    capitulo("m3-c2-cartao", C2, 2, 2, "O que o portal leu", "Os avisos do book recém-importado",
             "Agora: conferir o que o portal leu."),
    tela("m3-c2-conferir", C2, "eq-m3-s1", inicio="/app/booking", antes=[
        pre("clicar", sel("main table tbody tr:first-child td:first-child a"), espera={"url": "/app/booking/lots/", "rede": True}),
    ], tarefa="Conferir o book importado", passos=[
        mostrar("p1", 'Logo abaixo do nome, os avisos do que o portal achou na planilha.', texto("Dados do book"), foco=False, cursor=False,
                alvo_visual={"texto": "itens sem NCM", "exato": False, "acima": 2}),
        mostrar("p2", 'Este diz que os itens sem produto parecido no cadastro foram para o despachante classificar o NCM. O book só fecha com o NCM de todos os itens.',
                texto("foram para o despachante", exato=False), zoom=1.2),
        mostrar("p3", 'Este, em vermelho, diz que uma linha traz outro número de loja: um item de outra fábrica. Você vê como resolver no próximo módulo.',
                texto("trazem outro nº de loja", exato=False), zoom=1.2),
        mostrar("p4", 'Em "Dados do book", o Supplier: as consultas dos itens vão para ele. E a fábrica, que veio da planilha.',
                {"papel": "heading", "nome": "Dados do book"}, alvo_visual={"papel": "heading", "nome": "Dados do book", "acima": 2}, foco=False),
        mostrar("p5", 'A fábrica da planilha ainda não está no cadastro. O portal mostra o que leu dela, para você conferir e cadastrar.',
                {"papel": "heading", "nome": "Fábrica da planilha sem cadastro"},
                alvo_visual={"papel": "heading", "nome": "Fábrica da planilha sem cadastro", "acima": 2}),
        mostrar("p6", 'E em "Fechar o book", tudo o que falta para fechar. É o assunto do próximo módulo.',
                texto("Falta para fechar", exato=False), zoom=1.2, pausa=0.6),
    ], cuidados=[
        {"erro": 'A planilha era de outra fábrica, ou o nº da loja foi digitado errado',
         "solucao": 'Use "Cancelar a importação para refazer", no aviso vermelho, e importe de novo com o nº da loja certo.'},
    ]),
    sua_vez("m3-c2-suavez", C2, "Importar um book", [
        'Em "Backlog", "Entrada", "Book", clique em "Importar book"',
        'Escolha a planilha em "Arquivo"',
        'Preencha "FOB ou EXW", "Nº da loja", "Supplier" e "Tipo de item"',
        'Clique em "Importar book"',
        'Leia os avisos no alto do book',
    ], "Sua vez. Pause o vídeo e importe um book."),
    encerramento("m3-z9-resumo", "Book importado", "Planilha, condição, loja, Supplier e tipo de item.", [
        'Resumindo: o book entra por "Importar book", com a planilha, a condição EXW ou FOB, o número da loja da fábrica, o Supplier e o tipo de item, e nasce em rascunho.',
        'Os avisos no alto dizem o que conferir. Agora responda ao quiz deste módulo.',
    ]),
]

I = "m3-c1-importar"
K = "m3-c2-conferir"
perguntas = [
    cenario("q1", "FOB ou EXW", (I, "p8"),
            'Você escolheu FOB na importação, mas a planilha traz EXW num item. Qual vale?',
            ['O da planilha, item a item', 'O escolhido na importação, para todos os itens', 'Nenhum dos dois', 'O fornecedor decide'], 1,
            'O FOB ou EXW da importação vale para todos os itens do book.'),
    cenario("q2", "O nº da loja", (I, "p9"),
            'Para que serve o "Nº da loja" na importação?',
            ['Para o endereço de entrega', 'É o fabricante de todas as linhas do book', 'É o número do pedido', 'É opcional e não muda nada'], 1,
            'O nº da loja é o fabricante do book. Linha com outro nº de loja é de outra fábrica.'),
    cenario("q3", "Quem é o Supplier", (I, "p10"),
            'No book, quem é o Supplier?',
            ['A fábrica que produz', 'O fornecedor que negocia com a Wellmix: as consultas dos itens vão para ele', 'O despachante', 'O cliente final'], 1,
            'O Supplier é quem negocia com a Wellmix. A fábrica só age com a autorização da Wellmix.'),
    clique("q4", "Importar", (I, "p12"),
           'Os campos estão preenchidos. Clique onde o book é criado.',
           '"Importar book" cria o book em rascunho, com os itens da planilha.'),
    cenario("q5", "Itens sem NCM", (K, "p2"),
            'O aviso diz que os itens foram para o despachante classificar o NCM. O que isso muda?',
            ['Nada: o NCM é opcional', 'O book só fecha com o NCM de todos os itens', 'O book é cancelado', 'O fornecedor precisa mandar o NCM'], 1,
            'Sem o NCM de todos os itens, o book não fecha.'),
    cenario("q6", "Loja errada na importação", (K, "p3"),
            'Você percebeu que digitou o nº da loja errado e todas as linhas ficaram em vermelho. O que fazer?',
            ['Fechar o book assim mesmo', 'Cancelar a importação pelo aviso vermelho e importar de novo', 'Apagar o book da lista', 'Mandar um e-mail ao fornecedor'], 1,
            '"Cancelar a importação para refazer" desfaz o book; importe de novo com o nº certo.'),
    ordenar("q7", "Ordem da importação", (I, "p5"),
            'Ponha em ordem os passos para importar um book.',
            ['Clicar em "Importar book" na lista dos books', 'Escolher a planilha em "Arquivo"', 'Preencher FOB ou EXW, nº da loja, Supplier e tipo de item',
             'Clicar em "Importar book" no formulário', 'Conferir os avisos do book'],
            'Planilha, campos, importar e conferir.'),
]

MODULO = {"modulo": {"id": 3, "titulo": "Importar um book"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
