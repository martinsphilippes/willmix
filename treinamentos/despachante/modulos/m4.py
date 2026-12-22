# Despachante · Módulo 4 · Conferir, corrigir e o que vem depois
# Os dois últimos itens pela sugestão, a situação "Com NCM" (NCM, quem gravou, quando e a LI),
# a correção (marcar, digitar e aplicar de novo) e o que o NCM e a LI fazem depois
# (docs/BOOKING.md, "NCM do item": obrigatório para fechar o book, previsão de preço, o produto
# herda o NCM; a LI vai ao produto e à folha do pedido). Dados: ncm-s2 → ncm-s3.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Conferir e corrigir"
C2 = "2 · Completar a LI"

def item_ncm(codigo: str) -> dict:
    return sel("[data-ncm-row]", codigo)

def produto(codigo: str, nome: str) -> dict:
    return sel(f'span.font-medium:text-is("{nome}")', dentro=item_ncm(codigo))

BW50 = item_ncm("SZ-BW50")
CP35 = item_ncm("SZ-CP35")
JR15 = item_ncm("SZ-JR15")
MG35 = item_ncm("GZ-MG35")
OK = {"seletor": "[data-ncm-message=ok]"}

cenas = [
    abertura("m4-a0-abertura", "Despachante", "Conferir, corrigir e o que vem depois", 4, [
        'Neste último módulo, você termina a lista, confere o que já foi classificado, corrige um NCM, completa a LI e entende para onde vai o seu trabalho.',
    ]),

    capitulo("m4-c1-cartao", C1, 1, 2, "Conferir e corrigir", "A situação Com NCM",
             "Vamos lá: terminar, conferir e corrigir."),
    tela("m4-c1-conferir", C1, "ncm-s2", inicio="/app/ncm-items", salvar="ncm-s3", tarefa="Conferir e corrigir o NCM", passos=[
        mostrar("p1", 'Faltam dois itens: a tigela e o copo de vidro, cada um com a sua sugestão.', "main table tbody", foco=False),
        clicar("p2", 'Tocar na sugestão já marca o item. Toque na sugestão da tigela...', sel("[data-ncm-suggestion]", dentro=BW50),
               rotulo="Sugestão", rotulo_lado="esquerda", resumo="Toque na sugestão do primeiro item", acao_em={"apos": "tigela"}),
        clicar("p3", '...e na do copo.', sel("[data-ncm-suggestion]", dentro=CP35), rotulo="Sugestão", rotulo_lado="esquerda",
               resumo="Toque na sugestão do segundo item", acao_em={"apos": "copo"}),
        clicar("p4", '"Marcados: 2". Clique em "Aplicar aos marcados".', "[data-ncm-apply]", rotulo="Aplicar aos marcados",
               resumo='Clique em "Aplicar aos marcados"', espera=OK),
        escolher("p5", 'A lista "Sem NCM" ficou vazia, e o número sumiu do menu. Para conferir o que foi feito, escolha "Com NCM" em "Situação".',
                 "[data-ncm-filter=status]", "Com NCM", rotulo="Situação", resumo='Em "Situação", escolha "Com NCM"', acao_em={"apos": "escolha"}),
        mostrar("p6", 'Cada item mostra o NCM, quem gravou e quando, e a LI.', sel("td", "7013.49.00", dentro=JR15), rotulo="NCM"),
        clicar("p7", 'Digamos que, revendo, você conclua que o copo leva outro NCM. Marque a linha do copo.', produto("SZ-CP35", "Glass cup 350ml"),
               alvo_visual=CP35, resumo="Marque a linha do item a corrigir", acao_em={"apos": "Marque"}),
        digitar("p8", 'Digite o NCM certo no alto. Neste exemplo, 7013.37.00.', "[data-ncm-input]", "7013.37.00",
                rotulo="NCM a aplicar", resumo="Digite o NCM certo", acao_em={"apos": "alto"}),
        clicar("p9", 'E aplique de novo.', "[data-ncm-apply]", rotulo="Aplicar aos marcados", resumo='Clique em "Aplicar aos marcados"', espera=OK),
        mostrar("p10", 'O copo agora mostra o NCM novo, 7013.37.00.',
                sel("td", "7013.37.00", dentro=CP35), rotulo="NCM corrigido", pausa=0.6),
    ]),
    sua_vez("m4-c1-suavez", C1, "Conferir e corrigir", [
        'Classifique os últimos itens pela sugestão',
        'Em "Situação", escolha "Com NCM"',
        'Marque o item a corrigir e digite o NCM certo',
        'Clique em "Aplicar aos marcados" e confira a linha',
    ], "Agora é com você: pause o vídeo, confira os itens e corrija um NCM."),

    # ------------------------------------------------------- 2 · Completar a LI
    capitulo("m4-c2-cartao", C2, 2, 2, "Completar a LI", "A LI que ficou para depois",
             "Agora: completar a LI que ficou para depois."),
    tela("m4-c2-li", C2, "ncm-s3", inicio="/app/ncm-items", salvar="ncm-s4", tarefa="Completar a LI", passos=[
        escolher("p1", 'As canecas ficaram sem a LI, lembra? Quando você souber, é só completar. Em "Situação", escolha "Com NCM".',
                 "[data-ncm-filter=status]", "Com NCM", rotulo="Situação", resumo='Em "Situação", escolha "Com NCM"', acao_em={"apos": "escolha"}),
        escolher("p2", 'Em "Parecidos", escolha "ceramic mug".', "[data-ncm-filter=group]", "ceramic mug",
                 rotulo="Parecidos", resumo='Em "Parecidos", escolha o grupo', acao_em={"apos": "escolha"}),
        mostrar("p3", 'As duas canecas têm o NCM 6912.00.00, mas nenhuma linha de LI.', sel("td", "6912.00.00", dentro=MG35), rotulo="NCM"),
        clicar("p4", 'Marque as duas com "Marcar os filtrados".', "[data-ncm-select-filtered]",
               rotulo="Marcar os filtrados", resumo='Clique em "Marcar os filtrados"', acao_em={"apos": "Marque"}),
        digitar("p5", 'Depois de cada aplicação, o NCM no alto fica em branco, e o portal só aplica com um NCM. Digite de novo o das canecas: 6912.00.00.',
                "[data-ncm-input]", "6912.00.00", rotulo="NCM a aplicar", resumo="Digite de novo o NCM dos itens", acao_em={"apos": "canecas"}),
        escolher("p6", 'Em "LI", escolha a resposta. Neste exemplo, "Sim, antes do embarque".', "[data-ncm-li]", "Sim, antes do embarque",
                 rotulo="LI (licença de importação)", resumo='Em "LI", escolha a opção', acao_em={"apos": "exemplo"}),
        clicar("p7", 'Clique em "Aplicar aos marcados".', "[data-ncm-apply]", rotulo="Aplicar aos marcados",
               resumo='Clique em "Aplicar aos marcados"', espera=OK),
        mostrar("p8", 'Agora a linha de cada caneca mostra a LI: "Sim, antes do embarque".', sel("[data-ncm-row-li]", dentro=MG35), rotulo="LI", pausa=0.6),
    ]),
    sua_vez("m4-c2-suavez", C2, "Completar a LI", [
        'Em "Situação", escolha "Com NCM"',
        'Marque os itens que estão sem a LI',
        'Digite de novo o NCM dos itens',
        'Escolha a LI e clique em "Aplicar aos marcados"',
    ], "Sua vez. Pause o vídeo e complete a LI de um item."),

    encerramento("m4-z9-resumo", "Para onde vai o seu NCM", "O book fecha, o produto nasce com o NCM e a LI segue até o pedido.", [
        'Com o NCM em todos os itens, a Wellmix pode fechar o book. O NCM segue com o item: vai para a previsão de preço do Sankhya, que calcula os impostos pelo NCM, e para o produto que nasce dele.',
        'A LI vai para o cadastro do produto e aparece na folha do pedido. Por isso vale conferir em "Com NCM" antes de dar o trabalho por encerrado. Responda ao quiz deste módulo e, depois, ao quiz final.',
    ]),
]

C = "m4-c1-conferir"
perguntas = [
    cenario("q1", "Dois itens de grupos diferentes", (C, "p3"),
            'A tigela e o copo são de grupos diferentes, mas você tocou na sugestão dos dois. O que acontece ao aplicar?',
            ['Só o primeiro recebe o NCM', 'Os dois itens marcados recebem o NCM que está no alto', 'Nenhum: grupos diferentes não se misturam', 'O portal pede confirmação do fornecedor'], 1,
            'O NCM do alto vai para todos os itens marcados, de qualquer grupo. Confira o contador "Marcados" antes de aplicar.'),
    clique("q2", "Conferir o que foi feito", (C, "p5"),
           'Você quer ver os itens já classificados. Clique no filtro certo.',
           'Em "Situação", "Com NCM" mostra os itens classificados, para conferir e corrigir.'),
    cenario("q3", "O que a linha mostra", (C, "p6"),
            'Na situação "Com NCM", o que cada item mostra na coluna NCM?',
            ['Só o código', 'O NCM, quem gravou e quando, e a LI', 'O preço do item', 'O nome do fornecedor'], 1,
            'A coluna NCM traz o código, quem gravou, a data e a LI.'),
    cenario("q4", "Corrigir um NCM", (C, "p7"),
            "Para corrigir o NCM de um item já classificado, por onde você começa?",
            ["Em \"Situação\", escolher \"Com NCM\"", "Pedir à Wellmix para apagar o item", "Importar o book outra vez", "Esperar uma pendência nova"],
            0,
            'A correção é o mesmo caminho da classificação, a partir de "Com NCM".'),
    cenario("q5", "Para onde vai o NCM", ("m4-z9-resumo", "f1"),
            'Depois que você aplica o NCM, o que ele permite?',
            ['Nada: fica só na Mesa', 'A Wellmix fecha o book; o NCM vai para a previsão de preço e para o produto que nasce do item', 'O fornecedor paga os impostos', 'O pedido embarca na hora'], 1,
            'O NCM é obrigatório para fechar o book, entra na previsão de preço do Sankhya e passa para o produto.'),
    cenario("q6", "Para onde vai a LI", ("m4-z9-resumo", "f2"),
            'E a LI que você informa, para onde vai?',
            ['Para o cadastro do produto e para a folha do pedido', 'Só para o seu e-mail', 'Para o fornecedor decidir', 'Para lugar nenhum'], 0,
            'A LI do item vai para o produto quando ele é cadastrado e sai na folha do pedido.'),
    cenario("q7", "Completar só a LI", ("m4-c2-li", "p5"),
            'Você quer só completar a LI de itens que já têm NCM. O que precisa estar no alto da tela para aplicar?',
            ['Só a LI', 'O NCM dos itens, digitado de novo, e a LI', 'Nada: a LI grava sozinha', 'O nome do fornecedor'], 1,
            'O portal só aplica com um NCM no alto, e ele fica em branco depois de cada aplicação. Digite de novo o NCM dos itens e escolha a LI.'),
    clique("q8", "Onde informar a LI", ("m4-c2-li", "p6"),
           'Clique onde você informa a LI dos itens marcados.',
           'A escolha "LI (licença de importação)" fica no alto, ao lado do NCM a aplicar.'),
]

MODULO = {"modulo": {"id": 4, "titulo": "Conferir, corrigir e o que vem depois"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
