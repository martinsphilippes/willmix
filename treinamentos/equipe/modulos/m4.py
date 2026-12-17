# Equipe · Módulo 4 · Trabalhar o book
# O book em rascunho: a linha de outra fábrica (Fábrica × Fabricante), cadastrar a fábrica da
# planilha, as células (gravam ao sair, setas entre as linhas), o preenchimento em massa (todas as
# linhas ou só as marcadas), o peso bruto pela fórmula =*1,07, o NCM e as fotos do item.
# Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto eq-m4-base: o book nº 2 recém-importado, com a
# linha FG-VS80 da loja B 208114, a fábrica sem cadastro, MOQ em branco, dois pesos brutos em
# branco e a tigela FG-BW50 sem foto). Telas de 16/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Fábrica e fabricante"
C2 = "2 · Preencher as células"
C3 = "3 · Fotos do item"

ABRIR_BOOK2 = [pre("clicar", sel("main table tbody tr:first-child td:first-child a"), espera={"url": "/app/booking/lots/", "rede": True})]


def linha_item(codigo: str) -> str:
    return f'main tr:has(input[value="{codigo}"])'


cenas = [
    abertura("m4-a0-abertura", "Equipe Wellmix", "Trabalhar o book", 4, [
        'O book importado nasce em rascunho. Antes de fechar, você confere a fábrica e completa o que a planilha não trouxe.',
        'Neste módulo, você aprende a resolver a linha de outra fábrica, a preencher as células, uma por vez ou várias juntas, e a cuidar das fotos.',
    ]),

    # ------------------------------------------------------------ 1 · Fábrica e fabricante
    capitulo("m4-c1-cartao", C1, 1, 3, "Fábrica e fabricante", "A linha de outra loja e a fábrica sem cadastro",
             "Primeiro: a fábrica e o fabricante."),
    tela("m4-c1-fabrica", C1, "eq-m4-base", inicio="/app/booking", antes=ABRIR_BOOK2, salvar="eq-m4-s1",
         tarefa="Resolver a fábrica do book", passos=[
        mostrar("p1", 'A linha do vaso está em vermelho na coluna "Fabricante": a loja que a planilha traz não é a loja do book.',
                sel(f'{linha_item("FG-VS80")} td', "Planilha: B 208114"), zoom=1.3),
        clicar("p2", 'Um book tem itens de um fabricante só. Como esse vaso é de outra fábrica, clique em "Remover a linha" e confirme.',
               f'{linha_item("FG-VS80")} [data-book-manufacturer-remove]', rotulo="Remover a linha", rotulo_lado="direita",
               resumo='Na linha de outra loja, clique em "Remover a linha"', espera={"some": linha_item("FG-VS80"), "rede": True}),
        mostrar("p3", 'A linha saiu, e o aviso vermelho sumiu. Se o item for de outra fábrica de propósito, a mesma coluna deixa confirmar.',
                {"texto": "Itens (5)", "exato": False}, foco=False),
        mostrar("p4", 'Falta a fábrica. Ela veio da planilha, mas ainda não está no cadastro: confira o nome, o número da loja, a cidade e o país.',
                {"papel": "heading", "nome": "Fábrica da planilha sem cadastro"},
                alvo_visual={"papel": "heading", "nome": "Fábrica da planilha sem cadastro", "acima": 2}),
        clicar("p5", 'E clique em "Cadastrar e usar neste book". Ela entra no cadastro, do tipo Factory e sem login, e passa a ser a fábrica deste book.',
               {"papel": "button", "nome": "Cadastrar e usar neste book"}, rotulo="Cadastrar e usar neste book", rotulo_lado="acima",
               resumo='Clique em "Cadastrar e usar neste book"', espera={"rede": True, "ms": 600}),
        mostrar("p6", 'Pronto: a fábrica do book agora é a que você cadastrou.', texto("Informações lançadas da Fábrica", exato=False),
                zoom=1.3, pausa=0.6),
    ], cuidados=[
        {"erro": 'Fechar e analisar continua cinza por causa da "conferência do fabricante"',
         "solucao": 'Há linha com outro nº de loja. Remova a linha ou confirme o fabricante na coluna "Fabricante".'},
    ]),

    # ------------------------------------------------------------ 2 · Preencher as células
    capitulo("m4-c2-cartao", C2, 2, 3, "Preencher as células", "Uma a uma, ou várias de uma vez",
             "Agora: preencher o que faltou."),
    tela("m4-c2-celulas", C2, "eq-m4-s1", inicio="/app/booking", antes=ABRIR_BOOK2, salvar="eq-m4-s2",
         tarefa="Completar os itens do book", passos=[
        mostrar("p1", 'Em "Fechar o book", o portal lista o que falta em cada item: aqui, o MOQ, o NCM, a função ou bateria e dois pesos brutos.',
                texto("Falta para fechar", exato=False), alvo_visual={"texto": "Falta para fechar", "exato": False, "acima": 1}, foco=False),
        digitar("p2", 'Cada célula da tabela é um campo. Digite e aperte Enter: o valor grava sozinho. Aqui, o MOQ do pote.',
                f'{linha_item("FG-JR15")} [data-booking-item-field$=":moq"]', "1000", enter=True, rotulo="MOQ", rotulo_lado="acima",
                resumo="Digite na célula e aperte Enter", espera={"rede": True, "ms": 500}),
        mostrar("p3", 'A seta para baixo leva à mesma coluna da linha de baixo, e a seta para cima, à de cima.',
                f'{linha_item("FG-JR15B")} [data-booking-item-field$=":moq"]', foco=False),
        digitar("p4", 'Para preencher várias linhas de uma vez, use o campo acima da coluna. Digite o MOQ:', '[data-bulk-field="moq"]', "1000",
                rotulo="MOQ para várias linhas", rotulo_lado="acima", resumo='No campo acima da coluna "MOQ", digite o valor'),
        clicar("p5", 'e clique em "Carregar". Sem nenhuma linha marcada, o valor vai para todas.', "[data-bulk-load]",
               rotulo="Carregar", rotulo_lado="direita", resumo='Clique em "Carregar"', espera={"rede": True, "ms": 1500}),
        marcar("p6", 'Agora, o peso bruto, que veio em branco em dois itens. Marque a linha do pote com tampa de bambu',
               f'{linha_item("FG-JR15B")} [data-bulk-check]', rotulo="Marcar a linha", rotulo_lado="direita", resumo="Marque as linhas"),
        marcar("p7", 'e a do copo com alça.', f'{linha_item("FG-CP30H")} [data-bulk-check]', resumo="Marque a linha do copo com alça"),
        mostrar("p7b", 'Esta é a coluna do peso bruto: nas duas linhas marcadas, ela está em branco.',
                f'{linha_item("FG-JR15B")} [data-booking-item-field$=":grossWeightPcKg"]', foco=False),
        digitar("p8", 'Acima dela, digite igual, asterisco, 1,07: o peso bruto fica o peso líquido do item vezes 1,07.',
                '[data-bulk-field="grossWeightPcKg"]', "=*1,07", rotulo="Peso bruto para várias linhas", rotulo_lado="acima",
                resumo='Acima de "Peso bruto", digite =*1,07'),
        clicar("p9", 'Clique em "Carregar". Com linhas marcadas, só elas recebem o valor. O peso bruto é sempre maior que o líquido.', "[data-bulk-load]",
               rotulo="Carregar", rotulo_lado="direita", resumo='Clique em "Carregar"', espera={"rede": True, "ms": 1500}),
        clicar("p10", 'Antes do próximo campo, tire a marca das duas linhas: marcadas, só elas receberiam o valor.',
               f'{linha_item("FG-JR15B")} [data-bulk-check]', rotulo="Desmarcar", rotulo_lado="direita", resumo="Desmarque as linhas"),
        clicar("p10b", 'Desmarque a outra também.', f'{linha_item("FG-CP30H")} [data-bulk-check]', resumo="Desmarque a outra linha"),
        mostrar("p10bb", 'Agora, o NCM, que falta em todos os itens. Esta é a coluna dele.',
                sel(f'{linha_item("FG-JR15")} td', "Com o despachante"), foco=False),
        digitar("p10c", 'Digite o NCM acima da coluna', '[data-bulk-field="ncm"]', "7013.37.00",
                rotulo="NCM para várias linhas", rotulo_lado="acima", resumo='Acima de "NCM", digite o NCM'),
        clicar("p11", 'e clique em "Carregar". Sem linha marcada, todos os itens recebem o NCM.', "[data-bulk-load]",
               rotulo="Carregar", rotulo_lado="direita", resumo='Clique em "Carregar"', espera={"rede": True, "ms": 1500}),
        mostrar("p11a", 'A coluna "Função / bateria / 110 / 220" também é obrigatória.',
                f'{linha_item("FG-JR15")} [data-booking-item-field$=":powerDetail"]', rotulo="Função / bateria", rotulo_lado="abaixo"),
        clicar("p11b", 'Item sem energia, como estes de vidro: acima da coluna, clique em "N/A"',
               '[data-bulk-quick="N/A"]', rotulo="N/A", rotulo_lado="acima", resumo='Acima de "Função / bateria", clique em "N/A"'),
        clicar("p11c", 'e em "Carregar". Na linha de um item, o mesmo "N/A" fica ao lado da célula.', "[data-bulk-load]",
               rotulo="Carregar", rotulo_lado="direita", resumo='Clique em "Carregar"', espera={"rede": True, "ms": 1500}),
        mostrar("p12", 'Pronto: a lista do que falta para fechar diminuiu. Ficou só o que é da capa do book.',
                texto("Falta para fechar", exato=False), zoom=1.2, pausa=0.6),
    ]),

    # ------------------------------------------------------------ 3 · Fotos do item
    capitulo("m4-c3-cartao", C3, 3, 3, "Fotos do item", "Pôr a foto que faltou e escolher a principal",
             "Por último: as fotos."),
    tela("m4-c3-fotos", C3, "eq-m4-s2", inicio="/app/booking", antes=ABRIR_BOOK2,
         tarefa="Cuidar das fotos do item", passos=[
        mostrar("p1", 'A tigela veio sem foto na planilha. Na coluna "Foto", o mais abre os arquivos do computador.',
                f'{linha_item("FG-BW50")} td:nth-child(2)', zoom=1.4),
        anexar("p2", 'Escolha a foto do item.', f'{linha_item("FG-BW50")} input[type=file][name="photo"]', "book-sz-bw50-tigela.jpg",
               resumo='Na coluna "Foto", clique no mais e escolha a foto', espera={"rede": True, "ms": 1500}),
        clicar("p3", 'A câmera mostra quantas fotos o item tem. Clique nela para abrir a galeria do item.',
               f'{linha_item("FG-JR15")} [data-booking-item-photos]', rotulo="Fotos do item", rotulo_lado="direita",
               resumo="Clique na câmera para abrir a galeria", espera={"seletor": "dialog[open]"}),
        mostrar("p4", 'Na galeria, a principal é a foto na balança: ela segue para a seleção e o produto, e o cliente nunca a vê. Com mais fotos, você escolhe a principal; "Tirar do item" tira a que não serve. São até doze fotos por item.', "dialog[open]", foco=False, pausa=0.6),
    ]),
    sua_vez("m4-c3-suavez", C3, "Trabalhar o book", [
        'Remova a linha de outra loja (ou confirme o fabricante)',
        'Cadastre a fábrica em "Cadastrar e usar neste book"',
        'Preencha uma célula e aperte Enter',
        'Use o campo acima da coluna com "Carregar", com e sem linhas marcadas',
        'Ponha a foto que faltou pelo mais da coluna "Foto"',
    ], "Sua vez. Pause o vídeo e trabalhe um book ainda em rascunho."),
    encerramento("m4-z9-resumo", "Book trabalhado", "Fabricante, células, preenchimento em massa e fotos.", [
        'Resumindo: um book tem uma fábrica só; a célula grava ao sair; o campo acima da coluna preenche todas as linhas, ou só as marcadas; e o peso bruto pode sair do líquido, vezes 1,07.',
        'No próximo módulo, você fecha o book. Agora responda ao quiz deste módulo.',
    ]),
]

F = "m4-c1-fabrica"
K = "m4-c2-celulas"
perguntas = [
    cenario("q1", "Linha de outra loja", (F, "p1"),
            'Na coluna "Fabricante", uma linha está em vermelho com "Planilha: B 208114", e o book é da loja A 154678. O que isso quer dizer?',
            ['Que o preço está errado', 'Que o item é de outra fábrica', 'Que falta a foto', 'Que o NCM está errado'], 1,
            'Cada book tem um fabricante só. A linha de outra loja é removida, ou confirmada se for de propósito.'),
    clique("q2", "Remover a linha", (F, "p2"),
           'O vaso é de outra fábrica. Clique onde ele sai do book.',
           '"Remover a linha" tira o item do book.'),
    cenario("q3", "Fábrica sem cadastro", (F, "p5"),
            'O que acontece quando você clica em "Cadastrar e usar neste book"?',
            ['A fábrica recebe um login', 'A fábrica entra no cadastro como Factory, sem login, e vira a fábrica do book', 'O book é fechado', 'O Supplier é trocado'], 1,
            'A fábrica entra como Factory, sem login, e passa a ser a fábrica do book.'),
    cenario("q4", "Linhas marcadas", (K, "p9"),
            'Você marcou duas linhas e usou o campo acima da coluna com "Carregar". Quais linhas recebem o valor?',
            ['Todas', 'Só as duas marcadas', 'Nenhuma', 'Só a primeira'], 1,
            'Com linhas marcadas, só elas. Sem nenhuma marcada, todas.'),
    cenario("q5", "A fórmula do peso bruto", (K, "p8"),
            'O que faz "=*1,07" no peso bruto?',
            ['Soma 1,07 kg ao peso', 'O peso bruto fica o peso líquido do item vezes 1,07', 'Apaga o peso', 'Copia o peso da linha de cima'], 1,
            '"=*1,07" multiplica o peso líquido de cada item por 1,07.'),
    clique("q6", "Preencher várias linhas", (K, "p4"),
           'O MOQ é o mesmo em todos os itens. Clique onde você digita uma vez só.',
           'O campo acima da coluna preenche várias linhas com "Carregar".'),
    cenario("q7", "Quando a célula grava", (K, "p2"),
            'Você digitou o MOQ numa célula. Quando ele é gravado?',
            ['Só ao fechar o book', 'Ao sair da célula, ou no Enter', 'Só com um botão "Salvar" no pé da página', 'Nunca: é só uma prévia'], 1,
            'Cada célula grava sozinha ao sair dela, ou no Enter.'),
    cenario("q8", "Item sem energia", (K, "p11b"),
            'A coluna "Função / bateria / 110 / 220" é obrigatória. O item é um pote de vidro, sem energia. O que você faz?',
            ['Deixa em branco', 'Clica em "N/A": ele grava "N/A" e o item conta como preenchido', 'Digita "não tem"', 'Remove o item do book'], 1,
            'O "N/A" grava o valor certo num clique, na célula ou no campo acima da coluna, e o book pode fechar.'),
]

MODULO = {"modulo": {"id": 4, "titulo": "Trabalhar o book"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
