# Cadastro · Módulo 1 · Entrar e a lista do Cadastrar produto
# Quem cadastra: o Analista ou o Assistente de compras (portal de 16/12/2026: quem inicia o cadastro da
# Pre-order fica com ela e cria o pedido). Telas de 18/12/2026:
# login, Pendências "Cadastrar o produto", a lista /app/product-registration (cartões, "O que
# mais falta", uma linha por Pre-order) e os produtos da Pre-order (docs/PRODUCT_REGISTRATION.md,
# "Lista rica" e "Uma linha por Pre-order"). Dados: ponto cad-livre, antes de alguém iniciar o cadastro (`_demo/e2e/caminho-cad.spec.ts`).
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))  # noqa: E702
from comum import *  # noqa: F401,F403,E402

T1 = "1 · Entrar e se localizar"
C1 = "2 · A lista de Pre-orders"
C2 = "3 · Os produtos da Pre-order"

MENU = "aside a[href='/app/product-registration']"
LINHA_CONSULTA = sel("main table tbody tr", "Shenzhen Supplier A")
LINHA_POTE = sel("main table tbody tr", POTE)

cenas = [
    abertura("m1-a0-abertura", "Cadastro", "Entrar e a lista do Cadastrar produto", 1, [
        'Olá! Este treinamento é para quem cadastra os produtos novos da Wellmix: o analista e o assistente de compras. Quem inicia o cadastro de uma Pre-order cadastra todos os produtos dela e, depois, cria o pedido.',
        'Neste primeiro módulo, você aprende a entrar e a ler a lista do que há para cadastrar.',
    ]),

    # ---------------------------------------------------- 1 · Entrar e se localizar
    capitulo("m1-t0-cartao", T1, 1, 3, "Entrar e se localizar", "O login e o menu",
             "Para começar: a entrada e o menu."),
    {**tela("m1-t1-entrar", T1, "cad-livre", inicio="/login?intro=off", tarefa="Entrar no portal", sim=False, passos=[
        mostrar("p1", 'Esta é a entrada do portal. O idioma se escolhe aqui no alto.',
                {"papel": "button", "nome": "Português", "acima": 1}, rotulo="Idioma", rotulo_lado="esquerda", destaque_em={"em": "idioma"}),
        digitar("p2", 'Em "Login ou e-mail", digite o seu login.', {"rotulo": "Login ou e-mail"}, "compras@wellmix.com",
                rotulo="Login ou e-mail", rotulo_lado="esquerda", resumo="Digite o seu login", acao_em={"apos": "digite"}, pausa=0.6),
        digitar("p3", 'Logo abaixo, a sua senha.', {"rotulo": "Senha"}, "wellmix123", rotulo="Senha", rotulo_lado="esquerda",
                resumo="Digite a sua senha", acao_em=1.0),
        clicar("p4", 'Depois, clique em "Entrar".', {"papel": "button", "nome": "Entrar"}, rotulo="Entrar",
               rotulo_lado="esquerda", resumo='Clique em "Entrar"', espera={"url": "/app", "rede": True}),
        mostrar("p5", 'O portal abre no Control Tower, o painel geral da Wellmix.', {"papel": "heading", "nome": "Control Tower"}, foco=False),
        mostrar("p6", 'O seu trabalho está no menu da esquerda. "Pendências" mostra o que espera por você.', "aside a[href='/app/tasks']",
                rotulo="Pendências", destaque_em={"em": "Pendências"}),
        clicar("p7a", 'O cadastro fica no grupo "Backlog". Abra o grupo.', sel("aside button", "Backlog"), rotulo="Backlog",
               resumo='Abra o grupo "Backlog"', espera={"seletor": MENU}),
        mostrar("p7", 'E "Cadastrar produto" é a sua tela principal neste curso. As outras telas do menu são do seu trabalho de compras.', MENU,
                rotulo="Cadastrar produto", destaque_em={"em": "Cadastrar"}),
        mostrar("p8", 'No alto, à direita, o sino mostra os avisos, como a resposta do gerente de produto a uma dúvida sua.',
                "header a[href='/app/notifications']", rotulo="Notificações", rotulo_lado="esquerda", destaque_em={"em": "sino"}, pausa=0.6),
    ]), "login": False},

    # ------------------------------------------------------ 2 · A lista de Pre-orders
    capitulo("m1-c1-cartao", C1, 2, 3, "A lista de Pre-orders", "O que há para cadastrar, e o que mais falta",
             "Agora: a lista do Cadastrar produto."),
    tela("m1-c1-lista", C1, "cad-livre", inicio="/app/tasks", antes=[pre("clicar", sel("aside button", "Backlog"), espera={"seletor": MENU})],
         tarefa="Ler a lista do Cadastrar produto", passos=[
        mostrar("p1",
                'Em Pendências, cada produto aprovado vira uma linha "Cadastrar o produto". O detalhe diz qual é o produto.',
                sel("main table tbody tr", "Cadastrar o produto"), foco=False),
        clicar("p2", 'Para trabalhar, abra "Cadastrar produto", no menu.', MENU, rotulo="Cadastrar produto",
               resumo='No menu, clique em "Cadastrar produto"', espera={"url": "/app/product-registration$", "rede": True}),
        mostrar("p3", 'Aqui estão os produtos aprovados na Pre-order, que vieram dos books. O que o processo já juntou vem preenchido: você confere e completa.',
                {"papel": "heading", "nome": "Cadastrar produto"}, foco=False),
        mostrar("p4", 'Os cartões do alto resumem o passo: quantos há a cadastrar, quantos faltam ir ao Sankhya, os atrasados, com prazo de três dias, e a completude média.',
                "[data-registration-kpis]", foco=False),
        mostrar("p5",
                'Logo abaixo, "O que mais falta": os campos em branco mais comuns, com quantos produtos estão sem eles.',
                texto("O que mais falta", exato=False), rotulo="O que mais falta"),
        mostrar("p6", 'A lista tem duas abas: "A cadastrar" e "Cadastrados", os que já estão no Sankhya.', "[data-registration-tab=open]",
                rotulo="Abas", destaques=[{"alvo": "[data-registration-tab=done]", "em": {"em": "Cadastrados"}}]),
        mostrar("p7", 'Cada linha é uma Pre-order: o fornecedor, o book de origem, quantos produtos, quantos já estão cadastrados, a completude e o que mais falta.',
                LINHA_CONSULTA, foco=False),
        mostrar("p8", 'No fim da linha, a próxima ação. Ela é um botão: "Completar o cadastro" abre o produto já no primeiro campo que falta. Depois, com quem está e o prazo.', sel("td", "Completar o cadastro", dentro=LINHA_CONSULTA),
                rotulo="Próxima ação", pausa=0.6),
    ]),

    # -------------------------------------------------- 3 · Os produtos da Pre-order
    capitulo("m1-c2-cartao", C2, 3, 3, "Os produtos da Pre-order", "Uma linha por produto, com o que falta",
             "Agora: os produtos de uma Pre-order."),
    tela("m1-c2-produtos", C2, "cad-livre", inicio=LISTA, tarefa="Abrir os produtos de uma Pre-order", passos=[
        clicar("p1", 'Clique no número da Pre-order.', "[data-registration-inquiry-open]", rotulo="Pre-order nº 1",
               resumo="Clique no número da Pre-order", espera={"url": "consulta=", "rede": True}),
        mostrar("p2", 'Agora a tabela mostra os três produtos da Pre-order número 1: o pote, o copo e a tigela.',
                sel("a[data-registration-product]", POTE), rotulo="Pote", rotulo_lado="direita",
                destaques=[{"alvo": sel("a[data-registration-product]", "Glass cup 350ml"), "rotulo": "Copo", "rotulo_lado": "direita", "em": {"em": "copo"}},
                           {"alvo": sel("a[data-registration-product]", "Glass bowl 500ml"), "rotulo": "Tigela", "rotulo_lado": "direita", "em": {"em": "tigela"}}]),
        mostrar("p2b", 'Logo depois da situação, a próxima ação: o botão "Completar o cadastro" abre o produto já no primeiro campo que falta.',
                sel("td", "Completar o cadastro", dentro=LINHA_POTE), rotulo="Próxima ação"),
        mostrar("p3", 'A completude mostra quanto do cadastro já está preenchido.', sel("td", "39%", dentro=LINHA_POTE), rotulo="Completude"),
        mostrar("p4", 'Em "O que falta", os campos obrigatórios que ainda faltam. Ao lado, "Faltam", quantos são, e "Em branco", quantos campos estão vazios.',
                sel("td", "Marca, Grupo", dentro=LINHA_POTE), rotulo="O que falta"),
        mostrar("p5", 'O responsável: antes de alguém iniciar o cadastro da Pre-order, é o gerente de produto do book, o GP. Depois, é quem iniciou, com o prazo de horas por produto.',
                sel("td", "Otávio Operador", dentro=LINHA_POTE), rotulo="Responsável"),
        clicar("p6", 'Para começar o cadastro, clique no nome do produto.', sel("a[data-registration-product]", POTE), rotulo=POTE,
               resumo="Clique no nome do produto", espera=NO_PRODUTO),
        mostrar("p7", 'Esta é a tela do cadastro do produto. Ela é o assunto dos próximos módulos.', {"papel": "heading", "nome": "Cadastrar produto · Pre-order nº 1"},
                foco=False, pausa=0.6),
    ]),
    sua_vez("m1-c2-suavez", C2, "A lista do Cadastrar produto", [
        'No menu, abra "Cadastrar produto"',
        'Leia os cartões e "O que mais falta"',
        'Clique no número de uma Pre-order',
        'Ache o que falta de um produto e abra o cadastro dele',
    ], "Agora é com você: pause o vídeo e abra o cadastro de um produto pela lista."),

    encerramento("m1-z9-resumo", "Você sabe onde está o trabalho", "Pendências, a lista por Pre-order e os produtos de cada Pre-order.", [
        'Resumindo: as pendências avisam, e a tela "Cadastrar produto" organiza o trabalho por Pre-order. Em cada Pre-order, você vê o que falta de cada produto e abre o cadastro.',
        'Responda ao quiz deste módulo. No próximo, você abre o produto e traz dados de um produto parecido do catálogo.',
    ]),
]

E, L, P = "m1-t1-entrar", "m1-c1-lista", "m1-c2-produtos"
perguntas = [
    clique("q1", "Sua tela principal", (E, "p7"),
           'Onde, no menu, fica a tela em que você cadastra os produtos novos?',
           '"Cadastrar produto" fica no menu da esquerda, com o número de produtos que esperam o cadastro.'),
    cenario("q2", "De onde vêm os produtos", (L, "p3"),
            'Quais produtos aparecem no Cadastrar produto?',
            ['Todos os produtos do catálogo', 'Os produtos aprovados na Pre-order, vindos dos books', 'Os pedidos embarcados', 'Os produtos que o cliente pediu'], 1,
            'Aprovado na Pre-order, o produto do book vai para o Cadastrar produto, já com o que o processo juntou.'),
    cenario("q3", "O que mais falta", (L, "p5"),
            'Para que serve a faixa "O que mais falta"?',
            ['Mostra os pedidos atrasados', 'Mostra os campos em branco mais comuns, com quantos produtos estão sem eles', 'Mostra os fornecedores', 'Mostra o preço'], 1,
            'A faixa aponta os campos que mais faltam, para você atacar primeiro.'),
    cenario("q4", "As abas", (L, "p6"),
            'Um produto já está no Sankhya. Em que aba ele aparece?',
            ['A cadastrar', 'Cadastrados', 'Nas duas', 'Em nenhuma'], 1,
            '"Cadastrados" mostra os que já estão no Sankhya. "A cadastrar" mostra os que ainda faltam.'),
    cenario("q5", "Uma linha por Pre-order", (L, "p7"),
            'O que é cada linha da lista do Cadastrar produto?',
            ['Um produto', 'Uma Pre-order, com os produtos dela', 'Um fornecedor', 'Um pedido'], 1,
            'A lista mostra uma linha por Pre-order. O número da Pre-order abre os produtos dela.'),
    clique("q6", "Abrir os produtos", (P, "p1"),
           'Você quer ver os produtos da Pre-order. Clique no lugar certo.',
           'O número da Pre-order abre a tabela com os produtos dela.'),
    cenario("q7", "O que falta", (P, "p4"),
            'Na lista dos produtos, o que mostra a coluna "O que falta"?',
            ['Erros do fornecedor', 'Os campos obrigatórios que ainda faltam preencher', 'Campos que não vão ao Sankhya', 'Campos opcionais'], 1,
            '"O que falta" lista os obrigatórios que faltam. Ao lado, "Faltam" diz quantos são e "Em branco", quantos campos estão vazios.'),
    cenario("q8", "Quem é o responsável", (P, "p5"),
            'Antes do primeiro rascunho, quem aparece como responsável pelo produto?',
            ['O fornecedor', 'O gerente de produto do book, o GP', 'O despachante', 'Ninguém'], 1,
            'Antes do primeiro rascunho, o responsável é o GP do book. Depois, quem gravou o último rascunho.'),
]

MODULO = {"modulo": {"id": 1, "titulo": "Entrar e a lista do Cadastrar produto"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
