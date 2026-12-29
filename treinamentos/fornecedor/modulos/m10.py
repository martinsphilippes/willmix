# Fornecedor · Módulo 10 · Produção e ETD
# Portal de 29/12/2026 (refeito): a Pré-produção é automática (docs/PRODUCTION.md, "Pré-produção
# automática"): com o sinal pago, o início da produção (sinal + 1), o ETD (início + prazo de
# produção da Embalagem) e o prazo da inspeção nascem sozinhos; o fornecedor só dá ciência na linha
# do pedido ("Ciente: a produção começou"). Mudar o ETD é um pedido no cartão "ETD do pedido", só com
# o pedido no passo Produção (depois da Inspeção e da Amostra), aprovado pela Diretoria de compras.
# Dados: `_demo/e2e/caminho-pedido.spec.ts`, pontos f2-m10-ciente e f2-m12-amostra (inspeção aprovada).
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · O início da produção'
C2 = '2 · Pedir a mudança do ETD'
LINHA_PRE = linha("Pré-produção do pedido #2")
ENTREGA = "tr:has([data-pre-production-ack])"
CELULA = lambda chave: sel(f'[data-pre-production="{chave}"]', dentro=sel(ENTREGA))  # noqa: E731
PEDIR = "[data-etd-request] "
NO_PASSO = {"url": "/app/flow/production/production/[^/?#]+", "seletor": "[data-etd-change]", "rede": True}
MOTIVO = "Atraso na entrega do vidro."

cenas = [
    abertura("m10-a0-abertura", "Fornecedor", 'Produção e ETD', 10, [
        'Sinal confirmado, a produção começa. O portal calcula sozinho o início da produção e a data de saída da carga, o ETD: você só dá ciência.',
        'Aqui você aprende a conferir essas datas, a dar ciência do início e a pedir uma mudança de ETD quando precisar.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ------------------------------------------------------ 1 · O início da produção
    capitulo("m10-c1-cartao", C1, 1, 2, "O início da produção", "As datas calculadas pelo portal e a sua ciência",
             "Para começar: o início da produção."),
    tela("m10-c1-producao", C1, "f2-m10-ciente", inicio="/app/tasks", salvar="f2-m10-s1", tarefa="Dar ciência do início da produção", passos=[
        mostrar("p1", 'Com o sinal pago, chega a pendência "Pré-produção do pedido número 2". Ninguém digita a produção: o portal já calculou tudo.',
                LINHA_PRE),
        clicar("p2", 'Na linha dela, clique no ícone de abrir, à direita.', abrir_na_linha("Pré-produção do pedido #2"), alvo_visual=LINHA_PRE,
               resumo='Em Pendências, clique no ícone de abrir na linha "Pré-produção"', espera={"url": "/app/flow/production/pre-production", "rede": True}),
        mostrar("p3", 'A tela "Pré-produção" mostra o Master control, o pedido pai, e embaixo dele a Entrega 1, com as datas que o portal calculou.',
                ENTREGA, foco=False),
        mostrar("p4", 'O pagamento do sinal: o dia em que a Wellmix pagou.', CELULA("paid"), rotulo="Pagamento do sinal", rotulo_lado="abaixo"),
        mostrar("p5", 'O início da produção: o dia seguinte ao pagamento do sinal.', CELULA("start"), rotulo="Início da produção", rotulo_lado="abaixo"),
        mostrar("p6", 'O ETD, a saída prevista da carga: o início mais o prazo de produção que você confirmou na Embalagem, aqui trinta e cinco dias.',
                CELULA("etd"), rotulo="ETD", rotulo_lado="abaixo"),
        mostrar("p7", 'O prazo da inspeção: até quando a Wellmix espera o seu relatório de inspeção.', CELULA("inspection"), rotulo="Prazo da inspeção",
                rotulo_lado="abaixo"),
        mostrar("p8", 'O prazo de entrega é a data prometida e não muda. E o ETA, a chegada prevista, acompanha o ETD.', CELULA("due"),
                rotulo="Prazo de entrega", rotulo_lado="abaixo"),
        clicar("p9", 'Confira as datas e clique em "Ciente: a produção começou".', CELULA("ack"), rotulo="Ciente: a produção começou", rotulo_lado="abaixo",
               resumo='Clique em "Ciente: a produção começou"', espera={"url": "saved=1", "rede": True}),
        mostrar("p10", 'Pronto: a ciência fica registrada e a pendência sai da lista. Mesmo com a ciência atrasada, o início não muda: a Wellmix vê as duas datas. Agora a inspeção abre para você, no próximo módulo.',
                "aside a[href='/app/flow/production/inspection']", rotulo="Inspeção", rotulo_lado="direita", pausa=0.6),
    ], cuidados=[
        {"erro": 'O ETD aparece em branco',
         "solucao": 'O ETD sai do prazo de produção que você confirmou na Embalagem. Sem esse prazo, fale com a Wellmix pela conversa do pedido.'},
        {"erro": 'Não acho a pendência da Pré-produção',
         "solucao": 'No menu, abra "Produção" e clique em "Pré-produção": o botão "Ciente" fica na linha do pedido.'},
    ]),
    sua_vez("m10-c1-suavez", C1, "Dar ciência do início da produção", [
        'Em Pendências, abra a linha "Pré-produção do pedido"',
        'Confira o início da produção, o ETD e o prazo da inspeção',
        'Clique em "Ciente: a produção começou"',
    ], "Agora é com você: pause o vídeo e dê ciência do início da produção de um pedido."),

    # ------------------------------------------------------ 2 · Pedir a mudança do ETD
    capitulo("m10-c2-cartao", C2, 2, 2, "Pedir a mudança do ETD", "Com o motivo, para a Diretoria de compras aprovar",
             "Agora: quando o ETD precisa mudar."),
    tela("m10-c2-mudar", C2, "f2-m12-amostra", tarefa="Pedir a mudança do ETD", passos=[
        mostrar("p0", 'O ETD só muda com o pedido no passo Produção, que vem depois da inspeção aprovada. Aqui, a Entrega 1 já passou da inspeção, que você aprende no próximo módulo.',
                "main", foco=False),
        clicar("p1", 'No menu, abra o grupo "Produção".', sel("aside button", "Produção"), rotulo="Produção", resumo='No menu, abra o grupo "Produção"',
               espera={"seletor": "aside a[href='/app/flow/production/production']"}),
        clicar("p2", 'E clique em "Produção".', "aside a[href='/app/flow/production/production']", rotulo="Produção", rotulo_lado="direita",
               resumo='Clique em "Produção"', espera={"seletor": "[data-children-toggle]", "rede": True}),
        mostrar("p3", 'Sem pendência, a tela abre em "Todos no passo": os seus pedidos em produção.', 'main a[data-flow-tab="all"]',
                rotulo="Todos no passo", rotulo_lado="abaixo"),
        clicar("p4", 'A linha é do Master control. Clique em "1 entrega no passo" para abrir a entrega embaixo dele.', "[data-children-toggle]",
               rotulo="1 entrega no passo", rotulo_lado="direita", resumo="Abra a entrega embaixo do Master control", espera={"seletor": "tr[data-child-row]"}),
        clicar("p5", 'Na linha da Entrega 1, clique no ícone de abrir.', "tr[data-child-row] a[data-flow-all-view]", rotulo="Abrir o pedido no passo",
               rotulo_lado="esquerda", resumo='Na linha da entrega, clique no ícone de abrir', espera=NO_PASSO),
        mostrar("p6", 'O cartão "ETD do pedido" mostra o ETD que vale para o pedido inteiro, com todas as inspeções. É por ele que vencem as suas parcelas.',
                "[data-etd-change]"),
        data("p7", 'Em "Novo ETD", escolha a nova data de saída.', PEDIR + 'input[name="etd"]', 40, rotulo="Novo ETD", rotulo_lado="acima",
             resumo='Em "Novo ETD", escolha a nova data'),
        digitar("p8", 'Em "Motivo da mudança", explique por que a data mudou. O motivo é obrigatório.', PEDIR + 'input[name="etdReason"]', MOTIVO,
                rotulo="Motivo da mudança", rotulo_lado="acima", resumo='Escreva o motivo em "Motivo da mudança"'),
        clicar("p9", 'E clique em "Pedir mudança do ETD".', PEDIR + "button[type=submit]", rotulo="Pedir mudança do ETD", rotulo_lado="direita",
               resumo='Clique em "Pedir mudança do ETD"', espera={"seletor": "[data-etd-pending]", "rede": True}),
        mostrar("p10", 'O pedido fica aguardando a Diretoria de compras. O ETD só muda quando ela aprovar, e vale para o pedido inteiro. Se ela recusar, o motivo aparece aqui. É um pedido de mudança por vez.',
                "[data-etd-pending]", pausa=0.6),
    ], cuidados=[
        {"erro": '"O ETD só muda com o pedido no passo Produção, depois da inspeção."',
         "solucao": 'Antes da inspeção aprovada, o ETD fica travado. Espere o pedido chegar ao passo Produção.'},
        {"erro": '"Já há uma mudança do ETD à espera da Diretoria de compras."',
         "solucao": 'Espere a resposta da Diretoria antes de pedir outra mudança.'},
    ]),
    sua_vez("m10-c2-suavez", C2, "Pedir a mudança do ETD", [
        'No menu, abra "Produção" e clique em "Produção"',
        'Em "Todos no passo", abra a entrega e clique no ícone de abrir',
        'No cartão "ETD do pedido", escolha o novo ETD e escreva o motivo',
        'Clique em "Pedir mudança do ETD"',
    ], "Sua vez. Pause o vídeo e peça a mudança do ETD de um pedido, com o motivo."),

    encerramento("m10-z9-resumo", 'Produção em dia', 'A ciência do início e o pedido de mudança do ETD.', [
        'Resumindo: com o sinal pago, o portal calcula o início, o ETD e o prazo da inspeção, e você dá ciência. Mudar o ETD é um pedido, com o motivo, no passo Produção, aprovado pela Diretoria de compras.',
        'Às vezes a Wellmix pergunta se você consegue adiantar a produção para completar um container. A pendência abre uma tela com Sim, e a nova data de inspeção, ou Não. Você tem dois dias para responder.',
        'Agora responda ao quiz deste módulo. No próximo, a inspeção.',
    ]),
]

P, M = "m10-c1-producao", "m10-c2-mudar"
perguntas = [
    cenario("q1", "Quem informa a produção", (P, "p1"),
            'O sinal do pedido foi pago. Quem informa o início da produção e o ETD?',
            ['Você, digitando as duas datas', 'O portal calcula sozinho; você só dá ciência', 'O despachante', 'A agência de arte'], 1,
            'Com o sinal pago, o portal calcula o início, o ETD e o prazo da inspeção. Você confere e clica em "Ciente".'),
    cenario("q2", "O início da produção", (P, "p5"),
            'O sinal foi pago no dia 10. Qual é o início da produção?',
            ['O dia do contrato assinado', 'O dia 11, o seguinte ao pagamento do sinal', 'O dia em que você der ciência', 'O dia da inspeção'], 1,
            'O início é o dia seguinte ao pagamento do sinal.'),
    cenario("q3", "De onde vem o ETD", (P, "p6"),
            'Como o portal calcula o ETD?',
            ['É sempre 30 dias depois do contrato', 'O início da produção mais o prazo de produção que você confirmou na Embalagem', 'A Wellmix digita', 'É a data da inspeção'], 1,
            'O ETD é o início mais o prazo de produção confirmado na Embalagem.'),
    clique("q4", "Dar ciência", (P, "p9"),
           'Você conferiu as datas. Clique no botão que registra que a produção começou.',
           '"Ciente: a produção começou" fica na linha do pedido, na tela Pré-produção.'),
    cenario("q5", "Ciência atrasada", (P, "p10"),
            'Você só deu ciência dois dias depois. O que acontece com o início da produção?',
            ['Passa a ser o dia da ciência', 'Não muda: a Wellmix vê as duas datas', 'O pedido é cancelado', 'O ETD é apagado'], 1,
            'A ciência não muda o início. A Wellmix vê o início e a data da sua ciência.'),
    cenario("q6", "Quando pedir a mudança do ETD", (M, "p0"),
            'A produção vai atrasar. Quando você pode pedir a mudança do ETD?',
            ['A qualquer momento, no cartão do contrato', 'Com o pedido no passo Produção, depois da inspeção aprovada', 'Só depois do embarque', 'Nunca'], 1,
            'O ETD fica travado antes da inspeção. A mudança se pede com o pedido no passo Produção.'),
    clique("q7", "O motivo da mudança", (M, "p8"),
           'Você já escolheu o novo ETD. Clique no campo onde vai o motivo.',
           'O motivo vai em "Motivo da mudança". Sem ele, o pedido não é enviado.'),
    cenario("q8", "Depois de pedir", (M, "p10"),
            'Você pediu a mudança do ETD. O ETD do pedido já mudou?',
            ['Sim, na hora', 'Não: muda só quando a Diretoria de compras aprovar', 'Só muda depois do embarque', 'Muda só na entrega que você abriu'], 1,
            'O pedido espera a Diretoria de compras. Aprovado, o novo ETD vale para o pedido inteiro.'),
]

MODULO = {"modulo": {"id": 10, "titulo": 'Produção e ETD'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
