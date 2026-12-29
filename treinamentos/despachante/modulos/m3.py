# Despachante · Módulo 3 · Aplicar o NCM
# Na Mesa do NCM: marcar os itens (todos os filtrados, ou linha a linha), usar a sugestão ou
# digitar o NCM, escolher a LI e "Aplicar aos marcados" (docs/BOOKING.md, Mesa do NCM e LI de
# 06/12/2026). Dados: ncm-base → ncm-s1 (potes) → ncm-s2 (canecas).
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Aplicar a um grupo"
C2 = "2 · Item sem sugestão"

def item_ncm(codigo: str) -> dict:
    return sel("[data-ncm-row]", codigo)

def produto(codigo: str, nome: str) -> dict:
    return sel(f'span.font-medium:text-is("{nome}")', dentro=item_ncm(codigo))

JARRA = "Classificar NCM: glass jar"
JR15 = item_ncm("SZ-JR15")
MG35 = item_ncm("GZ-MG35")
OK = {"seletor": "[data-ncm-message=ok]"}

cenas = [
    abertura("m3-a0-abertura", "Despachante", "Aplicar o NCM", 3, [
        'Agora, o centro do seu trabalho: aplicar o NCM. Você marca os itens que levam o mesmo NCM, confere o código, informa a LI e aplica a todos de uma vez.',
    ]),

    # --------------------------------------------------------- 1 · Aplicar a um grupo
    capitulo("m3-c1-cartao", C1, 1, 2, "Aplicar a um grupo", "Marcar, conferir e aplicar de uma vez",
             "Para começar: um grupo inteiro de uma vez."),
    tela("m3-c1-grupo", C1, "ncm-base", inicio="/app", salvar="ncm-s1", tarefa="Aplicar o NCM a um grupo de parecidos", passos=[
        clicar("p1", 'Comece pelas pendências. Na linha "Classificar NCM: glass jar", clique no ícone de abrir.', abrir_na_linha(JARRA),
               alvo_visual=linha(JARRA), resumo="Em Pendências, abra a linha do grupo", espera={"url": "group=glass", "rede": True}),
        mostrar("p2", 'A Mesa abre filtrada pelo grupo: os quatro potes de vidro.', "main table tbody", foco=False),
        clicar("p3", 'Os quatro levam o mesmo NCM. Então clique em "Marcar os filtrados".', "[data-ncm-select-filtered]",
               rotulo="Marcar os filtrados", resumo='Clique em "Marcar os filtrados"', acao_em={"apos": "Marcar"}),
        mostrar("p4", 'O contador mostra "Marcados: 4", e as linhas marcadas ficam coloridas. Para tirar um item, é só clicar na linha dele.',
                "[data-ncm-picked]", rotulo="Marcados"),
        clicar("p5", 'Agora o código. Toque na sugestão do primeiro pote: ela preenche o NCM a aplicar.',
               sel("[data-ncm-suggestion]", dentro=JR15), rotulo="Sugestão", rotulo_lado="esquerda", resumo="Toque na sugestão de NCM",
               acao_em={"apos": "sugestão"}),
        mostrar("p6", 'Confira o NCM aqui, no alto: 7013.49.00. Se a sua análise der outro, apague e digite o certo, com os oito dígitos.',
                "[data-ncm-input]", rotulo="NCM a aplicar"),
        escolher("p7", 'Ao lado fica a LI, a licença de importação: diga se o item exige a licença, e se antes ou depois do embarque. Neste exemplo, "Não exige".',
                 "[data-ncm-li]", "Não exige", rotulo="LI (licença de importação)", resumo='Em "LI", escolha a opção', acao_em={"apos": "exemplo"}),
        mostrar("p7b", 'E o "Preço/kg", em dólares, se você souber: ele vale para todos os produtos do NCM e entra no valor da invoice do container. Se não souber agora, deixe em branco: o portal cria a pendência "Informar o Preço/kg" e a tabela "NCM sem Preço/kg", no fim da Mesa.',
                "[data-ncm-price-kg]", rotulo="Preço/kg (USD)", rotulo_lado="abaixo"),
        clicar("p8", 'Por fim, clique em "Aplicar aos marcados".', "[data-ncm-apply]", rotulo="Aplicar aos marcados",
               resumo='Clique em "Aplicar aos marcados"', espera=OK),
        mostrar("p9", 'Pronto: "NCM gravado em 4 item(ns)". Os quatro potes saíram da lista "Sem NCM". Quando a Wellmix trabalha com mais de um despachante, antes de marcar você clica em "Iniciar trabalho" no book, para ele ficar com você.', "[data-ncm-message=ok]", pausa=0.6),
    ]),
    cuidado("m3-c1-cuidado", C1, "ncm-base", inicio="/app/ncm-items?group=glass%20jar", passos=[
        digitar("p1", 'Um ponto de atenção: o NCM só vai para os itens marcados. Veja: o código está digitado, mas nenhum item foi marcado.',
                "[data-ncm-input]", "7013.49.00", acao_em=1.0),
        clicar("p2", 'Clique em "Aplicar aos marcados" assim mesmo.', "[data-ncm-apply]", espera={"seletor": "[data-ncm-message=error]"}),
        mostrar("p3", 'O portal avisa: "Marque ao menos um item." Nada foi gravado. Marque os itens e aplique de novo.',
                "[data-ncm-message=error]", pausa=0.6),
    ]),
    sua_vez("m3-c1-suavez", C1, "Aplicar a um grupo", [
        'Em Pendências, abra uma linha "Classificar NCM"',
        'Clique em "Marcar os filtrados"',
        'Toque numa sugestão ou digite o NCM, e confira o código',
        'Escolha a LI e clique em "Aplicar aos marcados"',
    ], "Agora é com você: pause o vídeo e aplique o NCM a um grupo de parecidos."),

    # ------------------------------------------------------- 2 · Item sem sugestão
    capitulo("m3-c2-cartao", C2, 2, 2, "Item sem sugestão", "Marcar linha a linha e digitar o NCM",
             "Agora: quando não há sugestão."),
    tela("m3-c2-canecas", C2, "ncm-s1", inicio="/app/ncm-items", salvar="ncm-s2", tarefa="Digitar o NCM sem sugestão", passos=[
        mostrar("p1", 'As canecas de cerâmica não têm sugestão: nenhum produto do cadastro se parece com elas.',
                sel("td:last-child", dentro=MG35), rotulo="Sem sugestão", rotulo_lado="esquerda"),
        escolher("p2", 'Primeiro, filtre o grupo: em "Parecidos", escolha "ceramic mug".', "[data-ncm-filter=group]", "ceramic mug",
                 rotulo="Parecidos", resumo='Em "Parecidos", escolha o grupo', acao_em={"apos": "escolha"}),
        clicar("p3", 'Desta vez, marque clicando nas linhas. A caneca de 350 mililitros...', produto("GZ-MG35", "Ceramic mug 350ml"),
               alvo_visual=MG35, resumo="Clique na linha do item para marcar", acao_em={"apos": "350"}),
        clicar("p4", '...e a de 450 mililitros, com tampa.', produto("GZ-MG45", "Ceramic mug 450ml with lid"),
               alvo_visual=item_ncm("GZ-MG45"), resumo="Clique na outra linha", acao_em={"apos": "450"}),
        digitar("p5", 'Sem sugestão, você digita o NCM no alto, com os oito dígitos. Neste exemplo, 6912.00.00.', "[data-ncm-input]", "6912.00.00",
                rotulo="NCM a aplicar", resumo="Digite o NCM", acao_em={"apos": "dígitos"}),
        mostrar("p6", 'Se você ainda não sabe a LI, deixe "Não mudar".', "[data-ncm-li]", rotulo="LI (licença de importação)"),
        clicar("p7", 'E clique em "Aplicar aos marcados".', "[data-ncm-apply]", rotulo="Aplicar aos marcados",
               resumo='Clique em "Aplicar aos marcados"', espera=OK),
        mostrar("p8", '"NCM gravado em 2 item(ns)". As canecas estão classificadas.', "[data-ncm-message=ok]", pausa=0.6),
    ]),
    sua_vez("m3-c2-suavez", C2, "Item sem sugestão", [
        'Filtre o grupo em "Parecidos"',
        'Clique nas linhas dos itens para marcar',
        'Digite o NCM no alto, com os oito dígitos',
        'Clique em "Aplicar aos marcados"',
    ], "Sua vez. Pause o vídeo e classifique itens que não têm sugestão."),

    encerramento("m3-z9-resumo", "O NCM está aplicado", "Marcar os itens, conferir o código, escolher a LI e aplicar.", [
        'Resumindo: marque os itens que levam o mesmo NCM, pelo "Marcar os filtrados" ou clicando nas linhas. Use a sugestão ou digite o código, confira, escolha a LI e clique em "Aplicar aos marcados".',
        'Responda ao quiz. No próximo módulo, você confere, corrige e vê o que acontece depois.',
    ]),
]

G, CU, S = "m3-c1-grupo", "m3-c1-cuidado", "m3-c2-canecas"
perguntas = [
    clique("q1", "Marcar todos de uma vez", (G, "p3"),
           'Os quatro potes do grupo levam o mesmo NCM. Clique no botão que marca todos de uma vez.',
           '"Marcar os filtrados" marca todos os itens que a lista está mostrando.'),
    cenario("q2", "Tirar um item", (G, "p4"),
            'Você marcou os filtrados, mas um dos itens leva outro NCM. O que fazer?',
            ['Aplicar assim mesmo e corrigir depois', 'Clicar na linha desse item para desmarcar, antes de aplicar', 'Limpar filtros', 'Fechar a tela'], 1,
            'Clicar na linha marca ou desmarca o item. O contador "Marcados" mostra quantos vão receber o NCM.'),
    cenario("q3", "O que a sugestão faz", (G, "p5"),
            'O que acontece quando você toca numa sugestão de NCM?',
            ['O NCM é gravado na hora', 'Ela preenche o NCM a aplicar e marca o item; nada é gravado até você aplicar', 'Ela apaga o item', 'Ela avisa o fornecedor'], 1,
            'A sugestão preenche o campo do NCM no alto e marca o item. Só "Aplicar aos marcados" grava.'),
    clique("q4", "Conferir o código", (G, "p6"),
           'Antes de aplicar, onde você confere o NCM que vai ser gravado?',
           'O NCM a aplicar fica no alto da tela, ao lado da LI. Confira os oito dígitos.'),
    cenario("q5", "A LI", (G, "p7"),
            'Para que serve a escolha "LI (licença de importação)"?',
            ['Para escolher o fornecedor', 'Para dizer se o item exige a licença de importação, e se antes ou depois do embarque', 'Para mudar o NCM', 'Para aprovar o book'], 1,
            'A LI diz se o item exige a licença e quando. "Não mudar" mantém o que já estava gravado.'),
    cenario("q6", "Marque ao menos um item", (CU, "p3"),
            'Você digitou o NCM e clicou em "Aplicar aos marcados", mas o portal disse "Marque ao menos um item." O que houve?',
            ['O NCM está errado', 'Nenhum item estava marcado; nada foi gravado', 'O book foi fechado', 'Faltou escolher a LI'], 1,
            'O NCM só vai para os itens marcados. Marque os itens e aplique de novo.'),
    cenario("q7", "Sem sugestão", (S, "p5"),
            'As canecas não têm sugestão de NCM. Como classificar?',
            ['Esperar a sugestão aparecer', 'Marcar as linhas e digitar o NCM no alto, com os oito dígitos', 'Pedir ao fornecedor', 'Deixar sem NCM'], 1,
            'Sem sugestão, você digita o código no campo "NCM a aplicar" e aplica aos marcados.'),
    cenario("q8", "A ordem do trabalho", (G, "p1"),
            "Você abriu a pendência \"Classificar NCM\" do grupo. O que faz antes de aplicar o NCM?",
            ["Clica em \"Aplicar aos marcados\" sem marcar nada", "Marca os itens que levam o mesmo NCM, confere o NCM no alto e escolhe a LI", "Fecha a pendência e classifica depois", "Pede à Wellmix para classificar"],
            1,
            'Encontre os itens, marque, confira o código e a LI, e aplique de uma vez.'),
]

MODULO = {"modulo": {"id": 3, "titulo": "Aplicar o NCM"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
