# Equipe · Módulo 6 · Importar vários books
# `/app/booking/batch`: a carga de muitos books de uma vez, por um .zip (ou pela pasta do Google
# Drive compartilhada com o link), com as regras escolhidas a cada carga (molde do nome, juntar as
# partes, o que forma o mesmo book, Supplier, FOB ou EXW, moeda), o plano antes de gravar e o
# acompanhamento da carga, que roda no servidor. Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto
# eq-m7-base; o arquivo `_demo/arquivos/carga-books-yiwu.zip`, gerado pelo caminho com a data do
# dia: duas partes do book de POTES da loja C3-7683, o book de COPOS da loja D1-2210 e um LEIA-ME).
# Telas de 10/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · As regras da carga"
C2 = "2 · O plano e a carga"


cenas = [
    abertura("m6-a0-abertura", "Equipe Wellmix", "Importar vários books", 6, [
        'Quando chegam muitos books de uma vez, por exemplo depois de uma feira, você não precisa importar um por um.',
        'Neste módulo, você aprende a subir uma pasta inteira de planilhas, a dizer como elas formam os books e a acompanhar a carga.',
    ]),

    # ---------------------------------------------------------------- 1 · As regras da carga
    capitulo("m6-c1-cartao", C1, 1, 2, "As regras da carga", "A origem, o nome dos arquivos e o que forma um book",
             "Primeiro: a origem e as regras."),
    tela("m6-c1-regras", C1, "eq-m7-base", inicio="/app/booking", salvar="eq-m6-s1", tarefa="Montar o plano da carga", passos=[
        clicar("p1", 'Na lista dos books, clique em "Importar vários books".', sel("main a[href='/app/booking/batch']", "Importar vários books"),
               rotulo="Importar vários books", rotulo_lado="abaixo", resumo='Clique em "Importar vários books"',
               espera={"url": "/app/booking/batch", "rede": True}),
        mostrar("p2", 'A origem pode ser o link de uma pasta do Google Drive, compartilhada como "Qualquer pessoa com o link". As subpastas entram também.',
                "[data-batch-drive-url]", rotulo="Link da pasta do Google Drive", rotulo_lado="acima"),
        anexar("p3", 'Ou um arquivo .zip com as planilhas, de até 50 megabytes. Aqui, um .zip com três planilhas.',
               "[data-batch-zip-file]", "carga-books-yiwu.zip", rotulo="Ou um arquivo .zip", rotulo_lado="acima",
               resumo="Escolha o .zip (ou cole o link da pasta do Drive)"),
        mostrar("p4", 'O "Molde do nome do arquivo" diz o que cada pedaço do nome quer dizer: a cidade, o dia e o mês, o número da loja e o tipo de item, separados por sublinhado.',
                "[data-batch-template]", rotulo="Molde do nome do arquivo", rotulo_lado="acima", zoom=1.2),
        mostrar("p5", '"Juntar as partes" já vem marcado: as partes de uma mesma planilha formam um book só.',
                "[data-batch-rule=joinParts]", rotulo="Juntar as partes", rotulo_lado="direita"),
        mostrar("p6", 'E aqui você diz quando duas planilhas são o mesmo book: com a mesma loja, o mesmo dia e o mesmo tipo de item. Desmarque o que não vale para esta carga. Sem nada marcado, cada planilha vira um book.',
                "[data-batch-rule=groupByStore]", alvo_visual={"seletor": "[data-batch-rule=groupByStore]", "acima": 2}),
        mostrar("p9", 'Em "Supplier", o mesmo Supplier para todos os books da carga. Em branco, o nome de dentro da planilha vai para a fábrica, e a Wellmix escolhe o Supplier depois.',
                "[data-batch-supplier]", rotulo="Supplier", rotulo_lado="acima"),
        escolher("p10", 'A condição de entrega vale para todos os itens. O padrão é EXW; aqui, FOB.', "[data-book-incoterm]", "FOB",
                 rotulo="FOB ou EXW", rotulo_lado="acima", resumo='Escolha "FOB ou EXW"'),
        mostrar("p11", 'E a "Moeda padrão" dos preços: aqui, RMB.', "[data-batch-currency]", rotulo="Moeda padrão", rotulo_lado="acima"),
        clicar("p12", 'Clique em "Ler a origem e montar o plano". Nada é gravado ainda: primeiro, você confere o plano.',
               "[data-booking-batch-submit]", rotulo="Ler a origem e montar o plano", rotulo_lado="acima",
               resumo='Clique em "Ler a origem e montar o plano"', espera={"url": "/app/booking/batch/", "rede": True}),
    ]),

    # ---------------------------------------------------------------- 2 · O plano e a carga
    capitulo("m6-c2-cartao", C2, 2, 2, "O plano e a carga", "Conferir o plano, começar e acompanhar",
             "Agora: conferir o plano e começar a carga."),
    tela("m6-c2-carga", C2, "eq-m6-s1", inicio="/app/booking/batch", antes=[
        pre("clicar", "main a[href^='/app/booking/batch/']", espera={"url": "/app/booking/batch/", "rede": True}),
    ], tarefa="Conferir o plano e acompanhar a carga", passos=[
        mostrar("p1", 'O plano mostra as regras escolhidas, quantos arquivos o portal achou e quantos books vão nascer: quatro arquivos, dois books.',
                texto("Plano pronto"), alvo_visual={"texto": "Plano pronto", "acima": 3}, foco=False),
        mostrar("p2", 'Uma linha por book: o número da loja, o dia, o tipo de item e as planilhas. As duas partes dos potes ficaram juntas, no mesmo book.',
                "main table tbody", zoom=1.2),
        mostrar("p3", 'O que não é planilha de book, como um arquivo de texto, fica em "Arquivos fora do plano".',
                sel("summary", "Arquivos fora do plano")),
        mostrar("p4", 'Se o plano não ficou como você queria, "Mudar as regras" monta de novo, sem gravar nada.', sel("summary", "Mudar as regras")),
        clicar("p5", 'Plano conferido? Clique em "Começar a carga". A carga roda no servidor, um book por vez, e você pode até fechar a tela. Cada linha passa de "Na fila" para "Criado", com o número do book.', "[data-batch-start]", rotulo="Começar a carga", rotulo_lado="direita",
               resumo='Clique em "Começar a carga"', espera={"texto": "Concluída"}, acao_em={"apos": "Começar a carga"}),
        mostrar("p6", 'Carga concluída: dois books criados, cinco itens importados.',
                texto("Concluída"), alvo_visual={"texto": "Concluída", "acima": 3}, foco=False),
        mostrar("p7", 'Cada book nasce em rascunho, pela mesma importação do "Importar book". Daí em diante, é trabalhar, fechar e travar, como nos módulos anteriores.',
                "main table tbody", zoom=1.2, pausa=0.6),
    ], cuidados=[
        {"erro": 'A carga caiu no meio, ou você rodou a mesma pasta de novo',
         "solucao": 'O portal não duplica: o book que já está no portal, com as mesmas planilhas, a loja e o tipo, é ligado, e o que caiu no meio é importado de novo.'},
    ]),
    sua_vez("m6-c2-suavez", C2, "Importar vários books", [
        'Em "Book", clique em "Importar vários books"',
        'Cole o link da pasta do Drive ou escolha o .zip',
        'Confira o molde do nome e as regras do mesmo book',
        'Escolha o Supplier (ou deixe em branco), FOB ou EXW e a moeda',
        'Clique em "Ler a origem e montar o plano", confira e clique em "Começar a carga"',
    ], "Sua vez. Pause o vídeo e monte uma carga."),
    encerramento("m6-z9-resumo", "Vários books de uma vez", "Origem, regras, plano e carga.", [
        'Resumindo: escolha a origem, diga pelo molde o que é cada pedaço do nome, marque o que forma o mesmo book, confira o plano e comece a carga. Ela roda no servidor, mesmo com a tela fechada.',
        'Agora responda ao quiz deste módulo.',
    ]),
]

R = "m6-c1-regras"
K = "m6-c2-carga"
perguntas = [
    cenario("q1", "A origem da carga", (R, "p2"),
            'De onde a carga de vários books pode vir?',
            ['Só de e-mail', 'De uma pasta do Google Drive compartilhada com o link, ou de um .zip de até 50 MB', 'Só de um arquivo por vez', 'Do Sankhya'], 1,
            'A origem é a pasta do Drive, com o link, ou um .zip de até 50 MB.'),
    cenario("q2", "Partes do mesmo book", (R, "p5"),
            'O fornecedor mandou o book de potes em duas planilhas, "part1" e "part2". Como fazer as duas virarem um book só?',
            ['Importar cada uma separada', 'Marcar "Juntar as partes"', 'Renomear os arquivos', 'Não dá'], 1,
            '"Juntar as partes" junta as planilhas terminadas em "part1", "part2" no mesmo book.'),
    cenario("q3", "Nada marcado", (R, "p6"),
            'Você não marcou nenhuma das regras de "mesmo book". O que acontece?',
            ['Nada é importado', 'Cada planilha vira um book', 'Todas viram um book só', 'O portal escolhe sozinho'], 1,
            'Sem nada marcado, cada planilha vira um book.'),
    cenario("q4", "Supplier em branco", (R, "p9"),
            'Você deixou o "Supplier" em branco na carga. O que acontece com os books?',
            ['A carga não começa', 'O nome de dentro da planilha vai para a fábrica, e a Wellmix escolhe o Supplier depois', 'O Supplier fica sendo a fábrica', 'Os books nascem fechados'], 1,
            'Sem o Supplier, o book nasce só com a fábrica, e a Wellmix escolhe o Supplier depois.'),
    clique("q5", "Montar o plano", (R, "p12"),
           'Regras escolhidas. Clique onde o portal lê os arquivos e monta o plano.',
           '"Ler a origem e montar o plano" não grava nada: só mostra o plano para conferir.'),
    cenario("q6", "Fechar a tela", (K, "p5"),
            'A carga começou e você precisa sair. Pode fechar a tela?',
            ['Não: a carga para', 'Sim: a carga roda no servidor, um book por vez', 'Só depois do primeiro book', 'Só com o gestor'], 1,
            'A carga roda no servidor. Pode fechar a tela.'),
    ordenar("q7", "Ordem da carga", (R, "p1"),
            'Ponha em ordem os passos da carga de vários books.',
            ['Clicar em "Importar vários books"', 'Escolher a origem (pasta do Drive ou .zip)', 'Conferir o molde e as regras',
             'Clicar em "Ler a origem e montar o plano"', 'Conferir o plano e clicar em "Começar a carga"'],
            'Origem, regras, plano e, por último, a carga.'),
]

MODULO = {"modulo": {"id": 6, "titulo": "Importar vários books"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
