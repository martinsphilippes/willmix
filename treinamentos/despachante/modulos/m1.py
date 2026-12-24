# Despachante · Módulo 1 · Entrar, pendências e avisos
# Primeiros passos do despachante (conta despachante@comex.com) no portal de 10/12/2026:
# o login, o menu (grupo "Pedidos" com "NCM dos books"), as pendências "Classificar NCM"
# (uma por grupo de parecidos) e o aviso do sino que leva à Mesa do NCM (docs/BOOKING.md,
# "NCM do item"). Dados: ponto ncm-base (`_demo/e2e/caminho-ncm.spec.ts`).
from roteiro_util import *  # noqa: F401,F403

T1 = "1 · Entrar e se localizar"
C1 = "2 · Pendências e avisos"

SINO = "header a[href='/app/notifications']"
MESA_MENU = "aside a[href='/app/ncm-items']"
JARRA = "Classificar NCM: glass jar"
AVISO = sel("main table tbody tr", "classificar o NCM (5)")

cenas = [
    abertura("m1-a0-abertura", "Despachante", "Entrar, pendências e avisos", 1, [
        'Olá! Você é o despachante que classifica o NCM dos itens que a Wellmix recebe nos books dos fornecedores.',
        'Neste primeiro módulo, você aprende a entrar no portal e a achar o que espera por você.',
    ]),

    # ---------------------------------------------------- 1 · Entrar e se localizar
    capitulo("m1-t0-cartao", T1, 1, 2, "Entrar e se localizar", "O login e o menu do despachante",
             "Para começar: a entrada e o menu."),
    {**tela("m1-t1-entrar", T1, "ncm-base", inicio="/login?intro=off", tarefa="Entrar no portal", sim=False, passos=[
        mostrar("p1", 'Esta é a entrada do portal. O idioma se escolhe aqui no alto: português, inglês ou chinês.',
                {"papel": "button", "nome": "Português", "acima": 1}, rotulo="Idioma", rotulo_lado="esquerda", destaque_em={"em": "idioma"}),
        digitar("p2", 'Em "Login ou e-mail", digite o seu login.', {"rotulo": "Login ou e-mail"}, "despachante@comex.com",
                rotulo="Login ou e-mail", rotulo_lado="esquerda", resumo="Digite o seu login", acao_em={"apos": "digite"}, pausa=0.6),
        digitar("p3", 'Logo abaixo, a sua senha.', {"rotulo": "Senha"}, "wellmix123", rotulo="Senha", rotulo_lado="esquerda",
                resumo="Digite a sua senha", acao_em=1.0),
        clicar("p4", 'Depois, clique em "Entrar".', {"papel": "button", "nome": "Entrar"}, rotulo="Entrar",
               rotulo_lado="esquerda", resumo='Clique em "Entrar"', espera={"url": "/app", "rede": True}),
        mostrar("p5", 'Você cai direto em "Minhas pendências": tudo o que depende de você.', {"papel": "heading", "nome": "Minhas pendências"}, foco=False),
        mostrar("p6", 'No menu da esquerda, "Pendências" mostra quantas coisas esperam por você.', "aside a[href='/app']", rotulo="Pendências",
                destaque_em={"em": "menu"}),
        clicar("p7", 'O seu trabalho com o NCM fica no grupo "Pedidos". Abra o grupo.',
               sel("aside button", "Pedidos"), rotulo="Pedidos", resumo='Abra o grupo "Pedidos"', destaque_em={"em": "Pedidos"},
               acao_em={"apos": "Abra"}, espera={"seletor": MESA_MENU}),
        mostrar("p8", 'Ali está "NCM dos books". O número ao lado diz quantos grupos de itens esperam o NCM.', MESA_MENU, rotulo="NCM dos books"),
        mostrar("p9", 'No alto, à direita, o balão abre as mensagens, e o sino mostra os avisos.', "header a[href='/app/messages']",
                rotulo="Mensagens", rotulo_lado="esquerda", destaque_em={"em": "balão"},
                destaques=[{"alvo": {"seletor": SINO}, "rotulo": "Notificações", "rotulo_lado": "esquerda", "em": {"em": "sino"}}]),
        mostrar("p10", 'E aqui embaixo, o seu nome e o seu papel no portal: Despachante.', {"seletor": "[data-user-role]", "acima": 1},
                pausa=0.6, cursor=False),
    ]), "login": False},
    sua_vez("m1-t1-suavez", T1, "Entrar e se localizar", [
        'Entre com o seu login e a sua senha',
        'No menu, abra o grupo "Pedidos"',
        'Ache "NCM dos books" e o número ao lado',
        'Ache o sino dos avisos, no alto',
    ], "Agora é com você: pause o vídeo, entre no portal e ache o seu menu."),

    # ------------------------------------------------------- 2 · Pendências e avisos
    capitulo("m1-c1-cartao", C1, 2, 2, "Pendências e avisos", "De onde vem o seu trabalho",
             "Agora: as pendências e os avisos."),
    tela("m1-c1-pendencias", C1, "ncm-base", inicio="/app", tarefa="Achar os itens para classificar", passos=[
        mostrar("p1", 'Cada pendência "Classificar NCM" é um grupo de itens parecidos, que chegaram nos books sem um produto parecido no cadastro da Wellmix.',
                linha(JARRA), foco=False),
        mostrar("p2", 'O nome do grupo vem das palavras principais do item, como está na planilha do fornecedor, em inglês: aqui, "glass jar", pote de vidro.',
                sel("main table tbody tr a", JARRA), rotulo="Grupo de parecidos", destaque_em={"em": "glass"}),
        mostrar("p3", 'Na coluna "Detalhe", quantos itens do grupo estão sem NCM: quatro.',
                sel("main table tbody tr td", "Itens de book sem NCM: 4"), rotulo="Detalhe"),
        mostrar("p4", 'Essas pendências não têm prazo marcado. Mas a Wellmix só fecha o book quando todos os itens têm NCM, então quanto antes, melhor.',
                sel("main a[data-task-filter='due:none']"), rotulo="Sem prazo", cursor=False),
        clicar("p5", 'Os books novos também chegam como aviso. Abra o sino.', SINO, rotulo="Notificações", rotulo_lado="esquerda",
               resumo="Clique no sino", espera={"url": "/app/notifications", "rede": True}, zoom=1.3),
        mostrar("p6", 'Este aviso diz que chegaram cinco itens sem produto parecido no cadastro, em três grupos de parecidos.',
                AVISO, foco=False),
        clicar("p7", 'O botão "Resolver" leva direto ao trabalho.', sel("button[data-notification-open]", dentro=AVISO),
               rotulo="Resolver", rotulo_lado="esquerda", resumo='No aviso, clique em "Resolver"', espera={"url": "/app/ncm-items", "rede": True}),
        mostrar("p8", 'Esta é a tela "NCM dos itens de book", a Mesa do NCM. No menu, ela é "NCM dos books". É aqui que você trabalha.',
                {"papel": "heading", "nome": "NCM dos itens de book"}, pausa=0.6),
    ]),
    sua_vez("m1-c1-suavez", C1, "Pendências e avisos", [
        'Em "Minhas pendências", ache uma linha "Classificar NCM"',
        'Leia na coluna "Detalhe" quantos itens estão sem NCM',
        'Abra o sino e leia o aviso dos itens para classificar',
        'Clique em "Resolver" e chegue à Mesa do NCM',
    ], "Sua vez. Pause o vídeo e chegue à Mesa do NCM pelas pendências e pelo aviso."),

    encerramento("m1-z9-resumo", "Você sabe onde está o seu trabalho", "Entrar, ler as pendências e chegar à Mesa do NCM.", [
        'Resumindo: você entra com o seu login, olha as pendências "Classificar NCM", uma por grupo de parecidos, e chega à Mesa do NCM pelo menu, pela pendência ou pelo aviso.',
        'Agora responda ao quiz deste módulo. No próximo, você aprende a encontrar os itens na Mesa.',
    ]),
]

E, P = "m1-t1-entrar", "m1-c1-pendencias"
perguntas = [
    cenario("q1", "Onde fica a Mesa do NCM", (E, "p8"),
            'No menu do despachante, onde fica a tela em que você classifica o NCM dos itens?',
            ['Em "Documentos de carga"', 'No grupo "Pedidos", em "NCM dos books"', 'No sino', 'Em "Presença de carga"'], 1,
            'A Mesa do NCM fica no grupo "Pedidos" do menu, com o nome "NCM dos books". O número ao lado conta os grupos que esperam.'),
    clique("q2", "Abrir o grupo do menu", (E, "p7"),
           'Você quer chegar a "NCM dos books" pelo menu. Clique no lugar certo para abrir o grupo.',
           'O grupo "Pedidos" do menu abre e mostra "Pedidos" e "NCM dos books".'),
    cenario("q3", "O que é cada pendência", (P, "p1"),
            'Em "Minhas pendências" aparece "Classificar NCM: glass jar". O que é essa linha?',
            ['Um pedido atrasado', 'Um grupo de itens parecidos de book, sem produto parecido no cadastro, que esperam o NCM', 'Um aviso de embarque', 'Um produto já cadastrado'], 1,
            'Cada pendência "Classificar NCM" junta os itens parecidos que chegaram nos books sem um produto parecido no cadastro.'),
    cenario("q4", "O nome do grupo", (P, "p2"),
            'Por que o grupo se chama "glass jar", em inglês?',
            ['É um erro do portal', 'O nome vem das palavras principais do item, como estão na planilha do fornecedor', 'É o nome do fornecedor', 'É o NCM em inglês'], 1,
            'O grupo de parecidos usa as palavras principais do nome do item, do jeito que vieram na planilha do book.'),
    cenario("q5", "Quantos itens", (P, "p3"),
            'Onde você vê quantos itens do grupo ainda estão sem NCM?',
            ['Na coluna "Detalhe" da pendência', 'No nome do book', 'No rodapé', 'Só abrindo cada item'], 0,
            'A coluna "Detalhe" diz quantos itens de book do grupo estão sem NCM.'),
    cenario("q6", "Sem prazo, mas importante", (P, "p4"),
            'As pendências "Classificar NCM" aparecem como "Sem prazo". Por que não deixar para depois?',
            ['Porque o portal apaga a pendência em um dia', 'Porque a Wellmix só fecha o book quando todos os itens têm NCM', 'Porque o fornecedor vê o atraso', 'Não há motivo: pode esperar'], 1,
            'O NCM é obrigatório para fechar o book. Enquanto faltar, o book da Wellmix não anda.'),
    clique("q7", "Ir do aviso ao trabalho", (P, "p7"),
           'No aviso dos itens para classificar, clique no botão que leva direto ao trabalho.',
           '"Resolver" leva do aviso à Mesa do NCM.'),
    cenario("q8", "Três caminhos", (P, "p8"),
            'Por quais caminhos você chega à Mesa do NCM?',
            ['Só pelo sino', 'Pelo menu "NCM dos books", pela pendência "Classificar NCM" e pelo "Resolver" do aviso', 'Só pelas mensagens', 'Só pela tela de entrada'], 1,
            'O menu, a pendência e o aviso levam à mesma tela. A pendência já abre filtrada pelo grupo de parecidos.'),
]

MODULO = {"modulo": {"id": 1, "titulo": "Entrar, pendências e avisos"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
