# Despachante · Módulo 2 · A Mesa do NCM: encontrar os itens
# A Mesa do NCM (`/app/ncm-items`, docs/BOOKING.md, "NCM do item", Mesa do NCM de 04/12/2026):
# o quadro "Como trabalhar nesta tela", as colunas do item, a foto que amplia, as sugestões,
# a busca em todas as colunas, os filtros e o filtro pelos parecidos. Dados: ponto ncm-base.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · A tela e as colunas"
C2 = "2 · Buscar e filtrar"

def item_ncm(codigo: str) -> dict:
    return sel("[data-ncm-row]", codigo)

JR15 = item_ncm("SZ-JR15")
J150 = item_ncm("GZ-J150")
BOOK_J150 = sel("td:nth-child(3)", dentro=J150)
BUSCA = "[data-ncm-search]"
F = lambda nome: f"[data-ncm-filter={nome}]"

cenas = [
    abertura("m2-a0-abertura", "Despachante", "A Mesa do NCM: encontrar os itens", 2, [
        'Neste módulo, você conhece a Mesa do NCM: o que cada coluna mostra, e como achar depressa os itens que levam o mesmo NCM.',
    ]),

    # ------------------------------------------------------ 1 · A tela e as colunas
    capitulo("m2-c1-cartao", C1, 1, 2, "A tela e as colunas", "Tudo o que o book diz sobre o item",
             "Para começar: a tela e as colunas."),
    tela("m2-c1-tela", C1, "ncm-base", inicio="/app/ncm-items", tarefa="Ler um item na Mesa do NCM", passos=[
        mostrar("p1", 'Esta é a Mesa do NCM. Aqui estão os itens de book sem um produto parecido no cadastro.',
                {"papel": "heading", "nome": "NCM dos itens de book"}, foco=False),
        mostrar("p2", 'O quadro azul resume o trabalho em três passos: encontrar os itens, marcar os que levam o mesmo NCM e aplicar o NCM de uma vez.',
                "[data-ncm-how]"),
        mostrar("p3", 'Abaixo, a tabela: uma linha por item de book.', JR15, foco=False),
        apontar("p4", 'Passe o mouse na foto para ampliar. As fotos vêm do book do fornecedor.', sel("[data-ncm-photo]", dentro=JR15),
                rotulo="Foto", rotulo_lado="direita", resumo="Passe o mouse na foto para ampliar", manter_mouse=True, pausa=1.6),
        fora({"id": "p4b", "acao": "tecla", "valor": "Shift", "pausa": 0.2}),
        fora(apontar("p5", 'Depois vêm o número do book, o código da fábrica e o nome do produto, como o fornecedor escreveu.',
                sel('span.font-medium:text-is("Glass jar 1.5L with lid")', dentro=JR15), rotulo="Produto")),
        mostrar("p6", 'E o que ajuda a classificar: material, embalagem, quantidade por caixa, capacidade, medidas, pesos e cores.',
                {"texto": "glass", "exato": True, "dentro": JR15}, rotulo="Material",
                destaques=[{"alvo": sel("td", "12 × 12 × 25", dentro=JR15), "rotulo": "Medidas", "em": {"em": "medidas"}}]),
        mostrar("p7", 'Em "Parecidos", o grupo do item. Os itens do mesmo grupo costumam levar o mesmo NCM.',
                sel("[data-ncm-group-filter]", dentro=JR15), rotulo="Parecidos"),
        mostrar("p8", 'Na última coluna, as sugestões de NCM, com a semelhança em porcentagem. Elas vêm dos produtos parecidos do cadastro da Wellmix. É só uma sugestão: nada é gravado sozinho.',
                sel("[data-ncm-suggestion]", dentro=JR15), rotulo="Sugestão de NCM", rotulo_lado="esquerda"),
        mostrar("p9", 'No pé da tabela, quantos itens a lista tem, e quantas linhas você quer ver por página.',
                "[data-pager-size]", rotulo="Linhas por página", rotulo_lado="esquerda", pausa=0.6),
    ]),
    sua_vez("m2-c1-suavez", C1, "A tela e as colunas", [
        'Abra "NCM dos books" no menu',
        'Passe o mouse na foto de um item',
        'Ache o material, as medidas e o grupo de parecidos',
        'Ache as sugestões de NCM, na última coluna',
    ], "Agora é com você: pause o vídeo e leia um item na Mesa do NCM."),

    # ---------------------------------------------------------- 2 · Buscar e filtrar
    capitulo("m2-c2-cartao", C2, 2, 2, "Buscar e filtrar", "Achar os itens que levam o mesmo NCM",
             "Agora: buscar e filtrar."),
    tela("m2-c2-filtros", C2, "ncm-base", inicio="/app/ncm-items", tarefa="Buscar e filtrar os itens", passos=[
        digitar("p1", 'A busca procura em todas as colunas, enquanto você digita. Por exemplo, "bamboo", a tampa de bambu.', BUSCA, "bamboo",
                rotulo="Buscar em todas as colunas", resumo='Digite na busca', acao_em={"apos": "exemplo"}),
        mostrar("p2", 'Ficaram só os dois potes com tampa de bambu. Este aqui veio do book 2.', BOOK_J150, rotulo="Book", foco=False),
        clicar("p3", 'Para voltar à lista inteira, use "Limpar filtros".', "[data-ncm-clear]", rotulo="Limpar filtros", rotulo_lado="esquerda",
               resumo='Clique em "Limpar filtros"'),
        mostrar("p4", 'Os filtros ficam ao lado da busca. "Situação" começa em "Sem NCM", o que falta fazer. "Com NCM" serve para conferir e corrigir.',
                F("status"), rotulo="Situação"),
        escolher("p5", 'Os outros filtram por book, tipo de item, família, material, embalagem e parecidos. Escolha o material "ceramic", cerâmica.',
                 F("material"), "ceramic", rotulo="Material", resumo='Em "Material", escolha "ceramic"', acao_em={"apos": "ceramic"}),
        mostrar("p6", 'Agora só as duas canecas de cerâmica.', "main table tbody", foco=False),
        clicar("p7", 'Limpe de novo.', "[data-ncm-clear]", rotulo="Limpar filtros", rotulo_lado="esquerda", resumo='Clique em "Limpar filtros"'),
        clicar("p8", 'E um atalho: clicar no nome do grupo, em "Parecidos", mostra só os itens daquele grupo.',
               sel("[data-ncm-group-filter]", dentro=JR15), rotulo="glass jar", resumo='Clique no grupo, na coluna "Parecidos"',
               acao_em={"apos": "Parecidos"}),
        mostrar("p9", 'São os quatro potes de vidro. Três vieram do book 1, e este, do book 2. Itens parecidos de books diferentes ficam juntos, para você classificar de uma vez.',
                BOOK_J150, rotulo="Book", destaque_em={"em": "este"}),
        mostrar("p10", 'O filtro "Parecidos" mostra o grupo escolhido. É assim que a tela abre quando você vem pela pendência.', F("group"),
                rotulo="Parecidos", pausa=0.6),
    ]),
    sua_vez("m2-c2-suavez", C2, "Buscar e filtrar", [
        'Digite uma palavra na busca e veja a lista mudar',
        'Use "Limpar filtros"',
        'Filtre pelo material',
        'Clique no nome de um grupo, em "Parecidos"',
    ], "Sua vez. Pause o vídeo e encontre os itens de um grupo."),

    encerramento("m2-z9-resumo", "Você encontra os itens", "Ler as colunas, buscar, filtrar e juntar os parecidos.", [
        'Resumindo: cada linha é um item de book, com foto, medidas, material e sugestões. A busca e os filtros acham os itens, e o grupo de parecidos junta os que costumam levar o mesmo NCM.',
        'Responda ao quiz deste módulo. No próximo, você aplica o NCM.',
    ]),
]

T, B = "m2-c1-tela", "m2-c2-filtros"
perguntas = [
    cenario("q1", "Para que serve a Mesa", (T, "p1"),
            'Quais itens aparecem na Mesa do NCM?',
            ['Todos os produtos do cadastro', 'Os itens de book sem um produto parecido no cadastro, que esperam o NCM', 'Só os pedidos embarcados', 'Os itens que o fornecedor recusou'], 1,
            'A Mesa mostra os itens de book que não acharam um produto parecido no cadastro. Eles esperam o NCM do despachante.'),
    clique("q2", "Ver a foto maior", (T, "p4"),
           'Você quer ver a foto do pote maior. Aponte o lugar certo.',
           'Passar o mouse na foto amplia a imagem.'),
    cenario("q3", "O que ajuda a classificar", (T, "p6"),
            'Além do nome, o que a tabela mostra para ajudar a classificar?',
            ['Preço e fornecedor', 'Material, embalagem, quantidade por caixa, capacidade, medidas, pesos e cores', 'Só o código da fábrica', 'O frete'], 1,
            'As colunas trazem o que o book diz sobre o item: material, embalagem, caixa, capacidade, medidas, pesos e cores.'),
    cenario("q4", "As sugestões", (T, "p8"),
            'Uma sugestão "7013.49.00 67%" aparece na linha. O que isso quer dizer?',
            ['O NCM já foi gravado', 'É uma sugestão vinda de produtos parecidos do cadastro, com 67% de semelhança; nada é gravado sozinho', 'O imposto é 67%', 'O fornecedor escolheu esse NCM'], 1,
            'As sugestões vêm dos produtos parecidos do cadastro, com a semelhança. Você confere e decide.'),
    clique("q5", "Buscar", (B, "p1"),
           'Você quer achar todos os itens com tampa de bambu. Clique no lugar certo para buscar.',
           'A busca procura em todas as colunas enquanto você digita.'),
    cenario("q6", "Situação", (B, "p4"),
            'Você quer conferir os itens que já receberam NCM. O que fazer?',
            ['Nada: eles somem para sempre', 'No filtro "Situação", escolher "Com NCM"', 'Abrir o sino', 'Limpar filtros'], 1,
            '"Sem NCM" é o padrão. "Com NCM" mostra os já classificados, para conferir e corrigir. "Todos" mostra os dois.'),
    clique("q7", "Atalho dos parecidos", (B, "p8"),
           'Você quer ver só os itens do grupo "glass jar". Clique no atalho na linha.',
           'Clicar no nome do grupo, na coluna "Parecidos", filtra a lista por ele.'),
    cenario("q8", "Parecidos de books diferentes", (B, "p9"),
            'O grupo "glass jar" mostra itens do book 1 e do book 2. Isso é um problema?',
            ['Sim: é preciso separar por book', 'Não: os parecidos ficam juntos, mesmo de books diferentes, para você classificar de uma vez', 'Sim: um deles está errado', 'Não importa, o NCM vem sozinho'], 1,
            'A Mesa junta os parecidos de todos os books. Assim você aplica o NCM a todos de uma vez.'),
]

MODULO = {"modulo": {"id": 2, "titulo": "A Mesa do NCM: encontrar os itens"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
