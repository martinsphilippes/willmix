# Boas-vindas · Módulo 1 · O Portal Wellmix
# Para todos os logins (equipe da Wellmix e quem é de fora): o que é o portal, para que serve,
# o que a pessoa ganha e um passeio curto pelas telas de todo dia. Pedido do dono (15/12/2026):
# "explicando brevemente o sistema, objetivos e benefícios, sem infos secretas".
# Sem dado sensível: nada de preço, cliente ou fornecedor reais, nome do ERP ou regra interna;
# nada do que docs/videos/institucional/README.md, seção 1.3, diz que o portal não faz
# (e-mail ou WhatsApp, tempo real, conversa direta entre parceiros, pagamento on-line...).
# Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto eq-m9-base), com o login da equipe da demonstração.
from roteiro_util import *  # noqa: F401,F403

C0 = "Boas-vindas"
C1 = "1 · O que é o portal"
C2 = "2 · Para que serve"
C3 = "3 · O que você ganha"
C4 = "4 · Um passeio pelo portal"


def lista(id: str, nome: str, parte: int, total: int, titulo: str, itens: list[str], falas: list[str]) -> dict:
    """Cartão com os pontos da parte; cada fala fica por cima do mesmo cartão."""
    return {"id": id, "tipo": "cartao", "capitulo": nome,
            "cartao": {"tipo": "lista", "sobretitulo": f"Parte {parte} de {total}", "titulo": titulo, "itens": itens},
            "passos": [{"id": f"f{i + 1}", "fala": f} for i, f in enumerate(falas)]}


cenas = [
    {"id": "m1-a0-abertura", "tipo": "cartao", "capitulo": C0,
     "cartao": {"tipo": "abertura", "sobretitulo": "Treinamento do Portal Wellmix", "titulo": "Boas-vindas ao Portal Wellmix",
                "subtitulo": "O que é, para que serve e o que você ganha"},
     "passos": [
         {"id": "f1", "fala": 'Olá, e boas-vindas ao Portal Wellmix! Este vídeo é para todos que usam o portal: a equipe da Wellmix, os fornecedores, os parceiros de serviço e os clientes.'},
         {"id": "f2", "fala": 'Em poucos minutos, você vê o que é o portal, para que ele serve, o que você ganha com ele e como se localizar nas telas.'},
     ]},

    # ------------------------------------------------------------ 1 · O que é o portal
    lista("m1-c1-oque", C1, 1, 4, "O que é o portal", [
        'Toda a importação num só lugar, do book à entrega',
        'Wellmix, fornecedores, parceiros de serviço e clientes no mesmo fluxo',
        'Cada login vê só a sua parte',
    ], [
        'O Portal Wellmix reúne toda a operação de importação num só lugar: do book do fornecedor, passando pela negociação, pelo pedido e pela produção, até a entrega ao cliente.',
        'É um fluxo só, compartilhado pela Wellmix, pelos fornecedores, pelos parceiros de serviço, como despachantes, agências e certificadoras, e pelos clientes.',
        'E cada login vê só a sua parte: o fornecedor vê o que é dele, o despachante vê o trabalho dele, e assim por diante.',
    ]),

    # ------------------------------------------------------------ 2 · Para que serve
    lista("m1-c2-objetivos", C2, 2, 4, "Para que serve", [
        'Um fluxo só, etapa por etapa',
        'Cada etapa com responsável, prazo e situação',
        'Menos e-mails e planilhas espalhados',
        'A conversa com o responsável, no próprio portal',
    ], [
        'Para que serve? Primeiro, para todo mundo trabalhar no mesmo fluxo, etapa por etapa.',
        'Cada etapa tem um responsável, um prazo e uma situação. Assim, todos sabem de quem é a vez e o que falta.',
        'Os combinados deixam de ficar espalhados em e-mails e planilhas: as respostas, os documentos e as decisões ficam no portal, junto do processo.',
        'E, quando precisa conversar, você fala com o responsável pelo próprio portal.',
    ]),

    # ------------------------------------------------------------ 3 · O que você ganha
    lista("m1-c3-beneficios", C3, 3, 4, "O que você ganha", [
        'Pendências e avisos num lugar só',
        'Português, inglês e chinês',
        'No computador, no tablet e no celular',
        'O histórico de quem fez o quê, e quando',
    ], [
        'O que você ganha com isso? As suas pendências e os seus avisos ficam num lugar só, com o prazo de cada um.',
        'O portal funciona em português, inglês e chinês, e você escolhe o seu idioma.',
        'Ele abre no computador, no tablet e no celular, e pode ser instalado como aplicativo.',
        'E tudo o que é feito fica registrado: quem fez, o quê e quando.',
    ]),

    # ------------------------------------------------------------ 4 · Um passeio pelo portal
    capitulo("m1-c4-cartao", C4, 4, 4, "Um passeio pelo portal", "A entrada, as pendências, o menu, os avisos e as mensagens",
             "Agora, um passeio rápido pelas telas de todo dia. Os dados são de demonstração."),
    {**tela("m1-c4-entrar", C4, "eq-m9-base", inicio="/login?intro=off", tarefa="Entrar e se localizar", passos=[
        mostrar("p1", 'Esta é a entrada do portal. No alto, você escolhe o idioma: português, inglês ou chinês.',
                {"papel": "button", "nome": "Português", "acima": 1}, rotulo="Idioma", rotulo_lado="esquerda", destaque_em={"em": "idioma"}),
        digitar("p2", 'Digite o seu login ou e-mail,', {"rotulo": "Login ou e-mail"}, "operador@wellmix.com",
                rotulo="Login ou e-mail", rotulo_lado="esquerda", resumo="Digite o seu login", pausa=0.4),
        digitar("p3", 'a sua senha,', {"rotulo": "Senha"}, "wellmix123", rotulo="Senha", rotulo_lado="esquerda",
                resumo="Digite a sua senha", pausa=0.3),
        clicar("p4", 'e clique em "Entrar".', {"papel": "button", "nome": "Entrar"}, rotulo="Entrar", rotulo_lado="esquerda",
               resumo='Clique em "Entrar"', espera={"url": "/app", "rede": True}),
        mostrar("p5", 'O portal abre em "Minhas pendências": tudo o que espera por você. Comece o dia por aqui.',
                {"papel": "heading", "nome": "Minhas pendências"}, foco=False),
        mostrar("p6", 'À esquerda fica o menu, organizado pelos blocos do processo. Ele mostra só o que o seu papel usa: cada login vê um menu diferente.',
                "aside nav", foco=False, cursor=False),
        mostrar("p7", 'O número ao lado de um item do menu conta o que espera por você ali.', "aside a[href='/app/tasks']",
                rotulo="Pendências", rotulo_lado="direita"),
        mostrar("p8", 'E, no pé do menu, o seu nome e o seu papel no portal.', acima({"seletor": "[data-user-role]"}),
                rotulo="Você", rotulo_lado="direita", pausa=0.5),
    ]), "login": False, "sim": False},
    tela("m1-c4-avisos", C4, "eq-m9-base", inicio="/app/tasks", tarefa="Pendências, avisos e mensagens", passos=[
        mostrar("p1", 'Cada linha das pendências é uma tarefa, com a etapa, a situação e quanto tempo falta.',
                "main table tbody", foco=False),
        mostrar("p2", 'O ícone de abrir, no fim da linha, leva direto ao lugar de resolver.', "main table tbody tr a[data-open-link]",
                rotulo="Abrir", rotulo_lado="esquerda", destaque_em={"em": "ícone"}),
        clicar("p3", 'No alto, o sino mostra os avisos. O número diz quantos esperam por você.', "header a[href='/app/notifications']",
               rotulo="Avisos", rotulo_lado="esquerda", resumo="Clique no sino", destaque_em={"em": "sino"},
               espera={"url": "/app/notifications", "rede": True}),
        mostrar("p4", 'Cada aviso diz o que aconteceu e de quem é a vez. "Sua vez" quer dizer que agora depende de você.',
                "main table tbody", foco=False),
        clicar("p5", 'Ao lado do sino, o balão abre as mensagens.', "header a[href='/app/messages']",
               rotulo="Mensagens", rotulo_lado="esquerda", resumo="Clique no balão de mensagens", destaque_em={"em": "balão"},
               espera={"url": "/app/messages", "rede": True}),
        mostrar("p6", 'Cada conversa é só entre você e a outra pessoa. Quem é de fora conversa sempre com o responsável da Wellmix.',
                titulo("Mensagens"), foco=False),
        clicar("p7", 'E o capelo, no alto, abre o Treinamento do Portal, onde fica o seu curso.', "header a[href='/app/training']",
               rotulo="Treinamento", rotulo_lado="esquerda", resumo="Clique no capelo", destaque_em={"em": "capelo"},
               espera={"url": "/app/training", "rede": True}),
        mostrar("p8", 'A qualquer momento, você troca o idioma da tela aqui no alto.', "header [data-locale-switcher]",
                rotulo="Idioma", rotulo_lado="esquerda", pausa=0.6),
    ]),
    sua_vez("m1-c4-suavez", C4, "Se localizar no portal", [
        'Entre com o seu login e a sua senha',
        'Veja "Minhas pendências"',
        'Clique no sino e veja os avisos',
        'Abra o balão das mensagens',
        'Clique no capelo do Treinamento',
    ], "Sua vez. Pause o vídeo, entre no portal e ache as suas pendências, os avisos e as mensagens."),
    encerramento("m1-z9-resumo", "Agora, o seu curso", "O portal mostra o curso do seu papel: assista, pratique e faça o quiz.", [
        'Resumindo: o Portal Wellmix junta toda a importação num fluxo só. Cada etapa tem responsável, prazo e situação, e cada login vê a sua parte.',
        'Agora, responda às perguntas rápidas e abra o seu curso: o portal mostra o curso do seu papel. Assista aos vídeos, pratique na tela e faça o quiz. Bom trabalho!',
    ]),
]

A = "m1-c4-avisos"
perguntas = [
    cenario("q1", "Quem vê o quê", ("m1-c1-oque", "f3"),
            'O fornecedor e o despachante usam o mesmo portal. O que cada um vê?',
            ['Tudo de todos', 'Só a sua parte', 'Só as mensagens', 'Nada, até a Wellmix liberar cada tela'], 1,
            'Cada login vê só a sua parte do processo.'),
    cenario("q2", "Por onde começar", ("m1-c4-entrar", "p5"),
            'Você acabou de entrar no portal. Onde fica o que espera por você?',
            ['Em "Minhas pendências"', 'Num e-mail', 'Na página do Treinamento', 'Numa planilha'], 0,
            '"Minhas pendências" junta o que depende de você, com o prazo.'),
    clique("q3", "Os avisos", (A, "p3"),
           'Clique onde ficam os avisos.',
           'Os avisos ficam no sino, no alto da tela.'),
]

MODULO = {"modulo": {"id": 1, "titulo": "O Portal Wellmix"}, "cenas": cenas, "quiz": {"corte": 0.6, "perguntas": perguntas}}
