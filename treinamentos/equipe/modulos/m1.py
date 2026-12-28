# Equipe · Módulo 1 · Primeiros passos
# Para a equipe interna da fase 1 do go-live (o GP e o analista de compras): entrar, o menu da fase 1,
# as Pendências, os avisos, as mensagens, o Treinamento, o idioma e a troca de senha.
# Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto eq-m9-base: o fornecedor já respondeu três
# itens da Pre-order nº 1 e mandou uma mensagem). Telas de 16/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Entrar e se localizar"
C2 = "2 · Pendências e avisos"
C3 = "3 · A sua conta"

BACKLOG = sel("aside button", "Backlog")


cenas = [
    abertura("m1-a0-abertura", "Equipe Wellmix", "Primeiros passos", 1, [
        'Olá! Este treinamento é para a equipe da Wellmix que trabalha os books, faz a seleção dos itens e negocia com o fornecedor: o gerente de produto e o analista ou o assistente de compras.',
        'Neste primeiro módulo, você aprende a entrar no portal, a se localizar no menu e a achar o que depende de você.',
    ]),

    # ------------------------------------------------------------ 1 · Entrar e se localizar
    capitulo("m1-c1-cartao", C1, 1, 3, "Entrar e se localizar", "O login e o menu da fase 1",
             "Primeiro: entrar e se localizar."),
    {**tela("m1-c1-entrar", C1, "eq-m9-base", inicio="/login?intro=off", tarefa="Entrar no portal", passos=[
        mostrar("p1", 'Esta é a entrada do portal. O idioma da tela fica aqui no alto: português, inglês ou chinês.',
                {"papel": "button", "nome": "Português", "acima": 1}, rotulo="Idioma", rotulo_lado="esquerda", destaque_em={"em": "idioma"}),
        digitar("p2", 'Digite o seu e-mail da Wellmix em "Login ou e-mail".', {"rotulo": "Login ou e-mail"}, "operador@wellmix.com",
                rotulo="Login ou e-mail", rotulo_lado="esquerda", resumo="Digite o seu login", acao_em={"apos": "digite"}, pausa=0.6),
        digitar("p3", 'Em "Senha", a sua senha.', {"rotulo": "Senha"}, "wellmix123", rotulo="Senha", rotulo_lado="esquerda",
                resumo="Digite a sua senha", acao_em=1.0),
        clicar("p4", 'E clique em "Entrar".', {"papel": "button", "nome": "Entrar"}, rotulo="Entrar", rotulo_lado="esquerda",
               resumo='Clique em "Entrar"', espera={"url": "/app", "rede": True}),
        mostrar("p5", 'O portal abre em "Minhas pendências": tudo o que espera por você, com o prazo.',
                {"papel": "heading", "nome": "Minhas pendências"}, foco=False),
        mostrar("p6", 'À esquerda fica o menu. Ele mostra só as áreas liberadas nesta fase do portal.', "aside nav", foco=False, cursor=False),
        clicar("p7", 'Abra o grupo "Backlog". É nele que você trabalha.', BACKLOG, rotulo="Backlog", resumo='Abra o grupo "Backlog"',
               espera={"seletor": "aside a[href='/app/booking/selection']"}),
        mostrar("p8", 'Em "Overview", o andamento de tudo o que está no Backlog.', "aside a[href='/app/flow/new-product']",
                rotulo="Overview", rotulo_lado="direita"),
        mostrar("p9", '"Compras" traz os books: é por onde os itens chegam.', sel("aside button", "Compras"), rotulo="Compras", rotulo_lado="direita"),
        mostrar("p10", 'Em "Seleção de itens", você compara os itens e escolhe o que vai ser comprado. O número ao lado conta os itens à sua espera.',
                "aside a[href='/app/booking/selection']", rotulo="Seleção de itens", rotulo_lado="direita"),
        mostrar("p11", 'Em "Pre-order", a negociação com o fornecedor, item por item, até o pedido.',
                "aside a[href='/app/supplier-requests']", rotulo="Pre-order", rotulo_lado="direita"),
        mostrar("p12", 'E em "Cadastrar produto", o cadastro do produto aprovado. Quem cadastra são as compras e o time de cadastro; o gerente de produto só consulta.',
                "aside a[href='/app/product-registration']", rotulo="Cadastrar produto", rotulo_lado="direita", pausa=0.6),
    ]), "login": False},

    # ------------------------------------------------------------ 2 · Pendências e avisos
    capitulo("m1-c2-cartao", C2, 2, 3, "Pendências e avisos", "O que depende de você, os avisos e as mensagens",
             "Agora: as pendências e os avisos."),
    tela("m1-c2-pendencias", C2, "eq-m9-base", inicio="/app/tasks", tarefa="Achar o que depende de você", passos=[
        mostrar("p1", 'Toda linha é uma tarefa sua. Aqui, três itens da Pre-order número 1: o fornecedor respondeu e a Wellmix precisa decidir.',
                "main table tbody", foco=False),
        mostrar("p2", 'As tarefas vêm em ordem de prazo, as mais urgentes primeiro. Na coluna "Faltam", quanto tempo ainda resta.',
                sel("main table tbody td", "vence em"), zoom=1.3),
        mostrar("p3", 'Para ir direto ao lugar da tarefa, use o ícone de abrir, no fim da linha.', "main table tbody tr a[data-open-link]",
                rotulo="Abrir", rotulo_lado="esquerda", destaque_em={"em": "ícone"}),
        clicar("p4", 'Os avisos ficam no sino, no alto da tela. O número mostra quantos esperam por você.', "header a[href='/app/notifications']",
               rotulo="Avisos", rotulo_lado="esquerda", resumo="Clique no sino", destaque_em={"em": "sino"},
               espera={"url": "/app/notifications", "rede": True}),
        mostrar("p5", 'Cada aviso diz o que aconteceu: aqui, as respostas do fornecedor e uma mensagem dele na solicitação número 1.',
                "main table tbody", foco=False),
        mostrar("p6", '"Sua vez" quer dizer que agora é com a Wellmix. O ícone de abrir leva ao lugar do aviso.',
                sel("main table tbody tr", "Mensagem na solicitação"), zoom=1.2),
        clicar("p7", 'As conversas com as pessoas de fora ficam no balão de mensagens.', "header a[href='/app/messages']",
               rotulo="Mensagens", rotulo_lado="esquerda", resumo="Clique no balão de mensagens", destaque_em={"em": "balão"},
               espera={"url": "/app/messages", "rede": True}),
        mostrar("p8", 'Em "Nova conversa", você abre uma conversa com uma pessoa: digite o nome, o e-mail ou a empresa. A conversa de cada item da negociação fica dentro da própria Pre-order.',
                "[data-chat-target-input]", rotulo="Pessoa (nome, e-mail ou empresa)", rotulo_lado="abaixo"),
        clicar("p9", 'E o capelo, no alto, abre a página do Treinamento do Portal.', "header a[href='/app/training']",
               rotulo="Treinamento", rotulo_lado="esquerda", resumo="Clique no capelo", destaque_em={"em": "capelo"},
               espera={"url": "/app/training", "rede": True}),
    ]),

    # ------------------------------------------------------------ 3 · A sua conta
    capitulo("m1-c3-cartao", C3, 3, 3, "A sua conta", "Trocar a senha e sair",
             "Por último: a sua conta."),
    tela("m1-c3-conta", C3, "eq-m9-base", inicio="/app/tasks", tarefa="Trocar a senha", passos=[
        clicar("p1", 'O seu nome fica no pé do menu. Clique nele para abrir a sua conta.', "[data-user-menu]",
               rotulo="Minha conta", rotulo_lado="direita", resumo="Clique no seu nome, no pé do menu",
               espera={"texto": "Trocar senha"}),
        clicar("p2", 'Para trocar a senha, clique em "Trocar senha". Aqui também fica o "Sair".',
               sel("a", "Trocar senha"), rotulo="Trocar senha", rotulo_lado="direita", resumo='Clique em "Trocar senha"',
               espera={"url": "/app/password", "rede": True}),
        mostrar("p3", 'Informe a senha atual e duas vezes a senha nova, com pelo menos oito caracteres, diferente da atual. Depois, "Salvar senha nova".',
                "main form", foco=False),
        mostrar("p4", 'E, se precisar ver o portal em inglês ou chinês, troque o idioma aqui no alto. Volte para "PT" quando quiser.',
                "header [data-locale-switcher]", rotulo="Idioma", rotulo_lado="esquerda", pausa=0.6),
    ]),
    sua_vez("m1-c3-suavez", C3, "Entrar e se localizar", [
        'Entre com o seu e-mail e a sua senha',
        'Abra o grupo "Backlog" no menu',
        'Veja "Minhas pendências" e abra uma tarefa pelo ícone de abrir',
        'Clique no sino e veja os avisos',
        'No seu nome, no pé do menu, abra "Trocar senha"',
    ], "Sua vez. Pause o vídeo, entre no portal e veja as suas pendências."),
    encerramento("m1-z9-resumo", "Primeiros passos", "Login, menu, pendências, avisos e a sua conta.", [
        'Resumindo: as tarefas ficam em "Minhas pendências", com o prazo; os avisos, no sino; as conversas, no balão. O seu trabalho fica no grupo "Backlog" do menu.',
        'O texto que outra pessoa digitou em outro idioma aparece traduzido para o seu, quando a tradução automática está ligada. Agora responda ao quiz deste módulo.',
    ]),
]

E = "m1-c1-entrar"
P = "m1-c2-pendencias"
perguntas = [
    cenario("q1", "Por onde começar o dia", (P, "p1"),
            'Você entrou no portal de manhã. Como saber o que precisa fazer primeiro?',
            ['Abrir cada Pre-order e procurar', 'Olhar "Minhas pendências": as tarefas vêm em ordem de prazo', 'Esperar um e-mail', 'Abrir a Seleção de itens'], 1,
            '"Minhas pendências" lista tudo o que depende de você, com as mais urgentes primeiro.'),
    clique("q2", "Abrir a tarefa", (P, "p3"),
           'Clique onde você vai direto ao lugar da tarefa.',
           'O ícone de abrir, no fim da linha, leva ao lugar da tarefa.'),
    clique("q3", "Os avisos", (P, "p4"),
           'O fornecedor respondeu uma Pre-order. Clique onde ficam os avisos.',
           'Os avisos ficam no sino, no alto da tela.'),
    cenario("q4", "O que quer dizer \"Sua vez\"", (P, "p6"),
            'Um aviso aparece com "Sua vez". O que isso quer dizer?',
            ['Que o aviso já foi resolvido', 'Que agora é com a Wellmix agir', 'Que o fornecedor está atrasado', 'Que o aviso é só informativo'], 1,
            '"Sua vez" quer dizer que agora é com a Wellmix.'),
    cenario("q5", "Onde trabalhar os books", (E, "p7"),
            'Em que grupo do menu ficam os books, a Seleção de itens e a Pre-order?',
            ['Pendências', 'Backlog', 'Treinamento', 'Mensagens'], 1,
            'O grupo "Backlog" reúne o Overview, Compras com os books, a Seleção de itens, a Pre-order e o Cadastrar produto.'),
    cenario("q6", "Quem cadastra o produto", (E, "p12"),
            'O item foi aprovado na Pre-order. Quem faz o cadastro em "Cadastrar produto"?',
            ['Só o gerente de produto', 'Compras e o time de cadastro; o gerente de produto só consulta', 'O fornecedor', 'Ninguém: é automático'], 1,
            'O cadastro é de compras e do time de cadastro. O gerente de produto trabalha o book e só consulta o cadastro.'),
    ordenar("q7", "Trocar a senha", ("m1-c3-conta", "p1"),
            'Ponha em ordem os passos para trocar a senha.',
            ['Clicar no seu nome, no pé do menu', 'Clicar em "Trocar senha"', 'Informar a senha atual e duas vezes a nova', 'Clicar em "Salvar senha nova"'],
            'O seu nome, no pé do menu, abre a conta; "Trocar senha" pede a atual e duas vezes a nova.'),
]

MODULO = {"modulo": {"id": 1, "titulo": "Primeiros passos"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
