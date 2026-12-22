# Cadastro · Módulo 5 · Conversa com o GP e "Cadastrar produto"
# A conversa com o GP na coluna da direita (supplier_requests.registrationChat, aviso só no
# portal; docs/PRODUCT_REGISTRATION.md, "Cabeçalho, conversa com o GP e ordem dos blocos",
# 30/11/2026), o obrigatório que falta e o "Cadastrar produto". No modo memória a execução no
# Sankhya fica desligada: a tela mostra "Não foi ao Sankhya" e a fala diz o que acontece em
# produção (inclusão na TGFPRO e o CODPROD devolvido). Dados: cad-base, cad-gp e cad-s3.
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))  # noqa: E702
from comum import *  # noqa: F401,F403,E402

C1 = "1 · Conversa com o GP"
C2 = "2 · Cadastrar o produto"

CONVERSA = "section:has([data-registration-chat])"
CORPO = "[data-registration-chat-body]"
ENVIAR = "[data-registration-chat-send]"
PERGUNTA = "A tampa do pote é de plástico ou de metal? Preciso para a composição."
RESPOSTA = "Tampa de plástico PP, na cor preta. O vidro é sodo-cálcico."
SINO = "header a[href='/app/notifications']"
AVISO = sel("main table tbody tr", "mensagem de Otávio Operador")

cenas = [
    abertura("m5-a0-abertura", "Cadastro", "Conversa com o GP e Cadastrar produto", 5, [
        'Neste módulo, você tira uma dúvida com o gerente de produto e, com tudo conferido, cadastra o produto.',
    ]),

    # ------------------------------------------------------ 1 · Conversa com o GP
    capitulo("m5-c1-cartao", C1, 1, 2, "Conversa com o GP", "Perguntar e ler a resposta",
             "Primeiro, como tirar uma dúvida com o GP."),
    tela("m5-c1-conversa", C1, "cad-base", inicio=PRODUTO, tarefa="Perguntar ao GP", passos=[
        mostrar("p1", 'Na coluna da direita, a Conversa com o GP. Ela fica sempre à vista, enquanto você preenche o cadastro.', CONVERSA,
                rotulo="Conversa com o GP", rotulo_lado="esquerda"),
        digitar("p2", 'Escreva a dúvida. Por exemplo: "A tampa do pote é de plástico ou de metal? Preciso para a composição."',
                CORPO, PERGUNTA, rotulo="Sua dúvida", rotulo_lado="esquerda", resumo="Escreva a dúvida", acao_em={"apos": "exemplo"}),
        clicar("p3", 'Clique em "Enviar".', ENVIAR, rotulo="Enviar", rotulo_lado="esquerda", resumo='Clique em "Enviar"',
               espera={"seletor": "[data-registration-chat-message=mine]", "rede": True}),
        mostrar("p4", 'A mensagem fica na conversa, com o seu nome, e o GP recebe um aviso no portal.', "[data-registration-chat-message=mine]",
                rotulo="Sua mensagem", rotulo_lado="esquerda", pausa=0.6),
    ]),
    tela("m5-c1-resposta", C1, "cad-gp", inicio="/app", tarefa="Ler a resposta do GP", passos=[
        mostrar("p1", 'Quando o GP responde, o aviso chega no sino.', SINO, rotulo="Notificações", rotulo_lado="esquerda", zoom=1.3),
        clicar("p2", 'Abra o sino.', SINO, rotulo="Notificações", rotulo_lado="esquerda", resumo="Clique no sino",
               espera={"url": "/app/notifications", "rede": True}, zoom=1.3),
        mostrar("p3", 'O aviso diz de que produto é a mensagem e quem escreveu: "Cadastrar produto número 1: mensagem de Otávio Operador".', AVISO,
                rotulo="Aviso"),
        clicar("p4", '"Resolver" abre o cadastro, direto na conversa.', sel("button[data-notification-open]", dentro=AVISO), rotulo="Resolver",
               rotulo_lado="esquerda", resumo='No aviso, clique em "Resolver"', espera=NO_PRODUTO),
        mostrar("p5", 'E aqui está a resposta: a tampa é de plástico PP, na cor preta. Agora você sabe o que pôr na composição.',
                "[data-registration-chat-message=other]", rotulo="Resposta do GP", rotulo_lado="esquerda", pausa=0.6),
    ]),
    sua_vez("m5-c1-suavez", C1, "Conversa com o GP", [
        'Na Conversa com o GP, escreva uma dúvida e clique em "Enviar"',
        'Quando o aviso chegar, abra o sino',
        'Clique em "Resolver" e leia a resposta na conversa',
    ], "Agora é com você: pause o vídeo e tire uma dúvida com o GP."),

    # ----------------------------------------------------- 2 · Cadastrar o produto
    capitulo("m5-c2-cartao", C2, 2, 2, "Cadastrar o produto", "O botão que cria o produto",
             "Por fim, o botão que cria o produto."),
    cuidado("m5-c2-cuidado", C2, "cad-base", inicio=PRODUTO, passos=[
        clicar("p1", 'Um ponto de atenção: o portal não cadastra sem os obrigatórios. Veja este produto, ainda sem o Grupo. Clique em "Cadastrar produto".',
               CADASTRAR, rotulo="Cadastrar produto", rotulo_lado="esquerda", espera={"url": "error=registration_required", "rede": True, "ms": 1500},
               acao_em={"apos": "Clique"}),
        mostrar("p2", 'O portal avisa: "Confira o valor de: Grupo." Nada foi enviado. Toque no item do aviso para ir até o campo, preencha e tente de novo.',
                AVISOS, pausa=0.6),
    ]),
    tela("m5-c2-cadastrar", C2, "cad-s3", inicio=PRODUTO, tarefa="Cadastrar o produto", passos=[
        mostrar("p1", 'Este é o pote, com o cadastro completo e o rascunho gravado.', "[data-registration-header]", foco=False),
        clicar("p2", 'Com tudo conferido, clique em "Cadastrar produto", na barra de baixo.', CADASTRAR, rotulo="Cadastrar produto",
               rotulo_lado="esquerda", resumo='Clique em "Cadastrar produto"', espera={"url": "product=created", "rede": True}),
        mostrar("p3", '"Produto cadastrado no portal." Em produção, este botão também envia o produto ao Sankhya, e o Sankhya devolve o código do produto, que aparece no cadastro.',
                sel(f"{AVISOS} > *", "Produto cadastrado no portal."), rotulo="Cadastrado"),
        mostrar("p4", 'Aqui, no ambiente de treino, a integração com o Sankhya está desligada. Por isso a tela avisa: "Não foi ao Sankhya". O cadastro ficou gravado no portal.',
                sel(f"{AVISOS} > *", "Não foi ao Sankhya"), rotulo="Não foi ao Sankhya"),
        mostrar("p5", 'No cabeçalho, a situação mudou para "Falta o Sankhya". E o produto fica fora da vitrine do cliente até ser liberado.',
                sel("[data-registration-header] span", "Falta o Sankhya"), rotulo="Falta o Sankhya",
                destaques=[{"alvo": texto("Fora da vitrine do cliente até ser liberado."), "rotulo": "Vitrine", "em": {"em": "vitrine"}}]),
        clicar("p6", 'Volte para a lista: no menu, "Cadastrar produto".', "aside a[href='/app/product-registration']", rotulo="Cadastrar produto",
               resumo='No menu, clique em "Cadastrar produto"', espera={"url": "/app/product-registration$", "rede": True}),
        mostrar("p7", 'O cartão "Falta o Sankhya" conta o produto cadastrado no portal que ainda não chegou ao Sankhya.',
                sel("[data-registration-kpis] > *", "Falta o Sankhya"), rotulo="Falta o Sankhya", pausa=0.6),
    ]),
    sua_vez("m5-c2-suavez", C2, "Cadastrar o produto", [
        'Confira os obrigatórios, marcados com asterisco',
        'Clique em "Cadastrar produto"',
        'Leia os avisos e a situação no cabeçalho',
        'Na lista, confira os cartões',
    ], "Agora é com você: pause o vídeo e cadastre um produto completo."),

    encerramento("m5-z9-resumo", "Produto cadastrado", "Conversa com o GP e o botão Cadastrar produto.", [
        'Resumindo: as dúvidas vão ao GP pela conversa, e a resposta chega no sino. Com os obrigatórios preenchidos, "Cadastrar produto" cria o produto, e em produção envia ao Sankhya.',
        'Responda ao quiz deste módulo e, depois, ao quiz final do treinamento.',
    ]),
]

V, R, K, X = "m5-c1-conversa", "m5-c1-resposta", "m5-c2-cuidado", "m5-c2-cadastrar"
perguntas = [
    cenario("q1", "Onde perguntar", (V, "p1"),
            'Você tem uma dúvida sobre o material do produto. Onde pergunta?',
            ['No chat do fornecedor', 'Na Conversa com o GP, na coluna da direita do cadastro', 'Por e-mail ao cliente', 'Nas Observações'], 1,
            'A Conversa com o GP fica no próprio cadastro, sempre à vista.'),
    clique("q2", "Enviar", (V, "p3"),
           'A dúvida está escrita. Clique no botão que envia.',
           '"Enviar" grava a mensagem na conversa e avisa o GP.'),
    cenario("q3", "A resposta", (R, "p1"),
            'Como você fica sabendo que o GP respondeu?',
            ['Por telefone', 'Pelo aviso no sino', 'Só abrindo o Sankhya', 'Não fica sabendo'], 1,
            'A resposta do GP chega como aviso no sino.'),
    clique("q4", "Resolver", (R, "p4"),
           'O aviso da resposta está na lista. Clique no botão que abre a conversa.',
           '"Resolver" abre o cadastro direto na conversa.'),
    cenario("q5", "Faltou o obrigatório", (K, "p2"),
            'O portal respondeu "Confira o valor de: Grupo." O que aconteceu?',
            ['O produto foi ao Sankhya', 'Nada foi enviado: falta preencher o Grupo', 'O GP recusou', 'O rascunho foi apagado'], 1,
            'Sem o obrigatório, nada é cadastrado. Preencha e tente de novo.'),
    cenario("q6", "Em produção", (X, "p3"),
            'Em produção, o que "Cadastrar produto" faz?',
            ['Só grava o rascunho', 'Cria o produto no portal, envia ao Sankhya e recebe o código do produto', 'Manda o produto ao cliente', 'Cria o pedido'], 1,
            'O botão cria o produto e o envia ao Sankhya, que devolve o código.'),
    cenario("q7", "Falta o Sankhya", (X, "p5"),
            'O cabeçalho mostra "Falta o Sankhya". O que isso quer dizer?',
            ['Que o produto foi recusado', 'Que o produto está cadastrado no portal, mas ainda não chegou ao Sankhya', 'Que falta o GP', 'Que falta a foto'], 1,
            '"Falta o Sankhya": o cadastro ficou no portal e ainda não foi ao Sankhya.'),
    cenario("q8", "Do rascunho ao produto", (X, "p2"),
            "Você clicou em \"Cadastrar produto\". O que faz em seguida?",
            ["Confere os avisos e a situação do produto", "Cadastra o mesmo produto de novo, por garantia", "Apaga o rascunho", "Fecha a Pre-order"],
            0,
            'Dúvidas, campos, cadastrar e conferir.'),
]

MODULO = {"modulo": {"id": 5, "titulo": "Conversa com o GP e Cadastrar produto"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
