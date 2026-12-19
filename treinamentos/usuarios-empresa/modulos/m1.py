# Usuários da empresa · Módulo 1 · Os acessos do seu time
# Só para o usuário master de cada empresa parceira (o primeiro login do cadastro): criar os
# outros logins da empresa e cuidar deles (desativar, reativar, trocar o login e dar uma senha
# provisória nova). Pedido do dono (19/12/2026): "atualizar os vídeos de treinamento das equipes
# externas, para saberem como criar os acessos do time"; "este módulo só quem precisa ter acesso
# é o usuário master da empresa" (docs/EQUIPE_ACESSOS.md, seção 15; docs/TRAINING.md, 7.13).
# Conta: despachante@comex.com, o master de uma empresa do Brasil (o portal em português; a
# empresa da China vê o portal em chinês: curso usuarios-empresa-zh, com supplier.a@china.com).
# Dados: `_demo/preparar-usuarios-empresa.mjs` (ponto ue-base: a carga de demonstração).
from roteiro_util import *  # noqa: F401,F403

C0 = "Boas-vindas"
C1 = "1 · O usuário master"
C2 = "2 · Criar um usuário"
C3 = "3 · Cuidar dos acessos"

NOME = "Marina Souza"
LOGIN = "marina.souza@comex.com"

CONTA = "aside [data-user-menu]"
ITEM = "[data-company-users-link]"
FORM = "[data-company-user-form]"
PRONTO = "[data-company-user-done]"
LINHA = sel("tr[data-company-user]", LOGIN)
SENHA_NOVA = "[data-company-user-reset]"


def lista(id: str, nome: str, parte: int, total: int, titulo: str, itens: list[str], falas: list[str]) -> dict:
    """Cartão com os pontos da parte; cada fala fica por cima do mesmo cartão."""
    return {"id": id, "tipo": "cartao", "capitulo": nome,
            "cartao": {"tipo": "lista", "sobretitulo": f"Parte {parte} de {total}", "titulo": titulo, "itens": itens},
            "passos": [{"id": f"f{i + 1}", "fala": f} for i, f in enumerate(falas)]}


cenas = [
    {"id": "m1-a0-abertura", "tipo": "cartao", "capitulo": C0,
     "cartao": {"tipo": "abertura", "sobretitulo": "Treinamento do Portal Wellmix · Usuário master", "titulo": "Usuários da empresa",
                "subtitulo": "Crie e cuide dos acessos do seu time"},
     "passos": [
         {"id": "f1", "fala": 'Olá! Você é o usuário master da sua empresa no Portal Wellmix. Este vídeo é só para você.'},
         {"id": "f2", "fala": 'Em poucos minutos, você aprende a criar os acessos do seu time e a cuidar deles.'},
     ]},

    # ------------------------------------------------------------ 1 · O usuário master
    lista("m1-c1-master", C1, 1, 3, "O usuário master", [
        'O primeiro login da empresa no portal',
        'Cria os usuários do time',
        'O time vê as mesmas telas e os mesmos dados',
        'Só o master cria e gerencia usuários',
    ], [
        'O usuário master é o primeiro login da sua empresa no portal. Foi a Wellmix quem criou esse login.',
        'É o master quem cria os usuários do time: uma pessoa, um login.',
        'Cada usuário que você cria entra com os mesmos acessos que você: as mesmas telas e os mesmos dados da empresa.',
        'A diferença é uma só: criar e gerenciar usuários é só do master.',
    ]),

    # ------------------------------------------------------------ 2 · Criar um usuário
    capitulo("m1-c2-cartao", C2, 2, 3, "Criar um usuário", "O menu da sua conta e o quadro Novo usuário",
             "Vamos criar um usuário. Os dados são de demonstração."),
    tela("m1-c2-criar", C2, "ue-base", inicio="/app", salvar="ue-time", tarefa="Criar um usuário do time", passos=[
        clicar("p1", 'Os acessos do time ficam no menu da sua conta. Clique no seu nome, aqui no pé do menu.', CONTA,
               rotulo="Sua conta", rotulo_lado="direita", resumo="Clique no seu nome, no pé do menu", destaque_em={"em": "nome"},
               espera={"seletor": ITEM}),
        clicar("p2", 'Ao lado de "Trocar senha", clique em "Usuários da empresa".', ITEM,
               rotulo="Usuários da empresa", rotulo_lado="direita", resumo='Clique em "Usuários da empresa"',
               espera={"url": "/app/company-users", "rede": True}),
        mostrar("p3", 'Esta é a tela "Usuários da empresa". No alto, o quadro "Novo usuário". Embaixo, a lista dos logins da empresa.',
                {"papel": "heading", "nome": "Usuários da empresa"}, foco=False),
        mostrar("p4", 'Por enquanto, a lista só tem você, com o tipo "Master".', "main table tbody tr", rotulo="Você",
                destaque_em={"em": "Master"}),
        digitar("p5", 'No campo "Nome", digite o nome da pessoa.', f"{FORM} input[name='name']", NOME,
                rotulo="Nome", resumo="Digite o nome da pessoa", acao_em={"apos": "digite"}, pausa=0.5),
        digitar("p6", 'Em "Login", o e-mail dela ou um nome de usuário. É com esse login que ela entra.', f"{FORM} input[name='login']", LOGIN,
                rotulo="Login", resumo="Digite o e-mail ou o nome de usuário", acao_em={"apos": "usuário"}, pausa=0.5),
        mostrar("p7", 'A senha provisória já vem sugerida. Se quiser, troque por outra, com pelo menos oito caracteres.',
                f"{FORM} input[name='password']", rotulo="Senha provisória", destaque_em={"em": "senha"}),
        clicar("p8", 'Depois, clique em "Criar usuário".', "[data-company-user-submit]", rotulo="Criar usuário",
               resumo='Clique em "Criar usuário"', espera={"seletor": PRONTO}),
        mostrar("p9", 'Pronto, o usuário está criado. A tela mostra o login e a senha provisória. Passe os dois à pessoa.',
                PRONTO, rotulo="Login e senha", rotulo_lado="direita", pausa=0.6),
        mostrar("p10", 'O botão "Copiar login e senha" copia tudo, com o endereço do portal, para você colar numa mensagem.',
                f"{PRONTO} button", rotulo="Copiar", rotulo_lado="direita", destaque_em={"em": "Copiar"}),
        mostrar("p11", 'No primeiro acesso, o portal convida a pessoa a escolher uma senha só dela.', PRONTO, foco=False, cursor=False),
        mostrar("p12", 'Para criar mais um, use "Criar outro usuário".', "[data-company-user-another]",
                rotulo="Criar outro usuário", rotulo_lado="direita", pausa=0.5),
    ]),
    sua_vez("m1-c2-suavez", C2, "Criar um usuário", [
        'Clique no seu nome, no pé do menu',
        'Abra "Usuários da empresa"',
        'Digite o nome e o login da pessoa',
        'Clique em "Criar usuário"',
        'Passe o login e a senha provisória à pessoa',
    ], "Sua vez. Pause o vídeo, abra a tela e crie o acesso de uma pessoa do seu time."),

    # ------------------------------------------------------------ 3 · Cuidar dos acessos
    capitulo("m1-c3-cartao", C3, 3, 3, "Cuidar dos acessos", "Desativar, reativar, trocar o login e dar uma senha nova",
             "Agora, como cuidar dos acessos que você criou."),
    tela("m1-c3-gerenciar", C3, "ue-time", inicio="/app/company-users", tarefa="Cuidar dos acessos do time", passos=[
        mostrar("p1", 'O usuário novo aparece na lista. Na coluna "Situação", ele está ativo, ainda com a senha provisória.',
                LINHA, foco=False),
        mostrar("p2", 'Na coluna "Gerenciar", ficam as três ações de cada usuário.', sel("[data-company-user-toggle]", dentro=LINHA),
                rotulo="Gerenciar", rotulo_lado="esquerda", destaque_em={"em": "Gerenciar"}),
        clicar("p3", 'A pessoa saiu da empresa? Clique em "Desativar" e confirme. Ela deixa de entrar na hora.',
               sel("[data-company-user-toggle='off']", dentro=LINHA), rotulo="Desativar", rotulo_lado="esquerda",
               resumo='Clique em "Desativar" e confirme', acao_em={"apos": "confirme"},
               espera={"seletor": "[data-company-user-toggle='on']", "rede": True}),
        mostrar("p4", 'O aviso confirma, e a situação passa a "Desativado". Nada é apagado: o que a pessoa fez continua no histórico.',
                "[data-company-users-saved]", rotulo="Login desativado", rotulo_lado="direita"),
        clicar("p5", 'Para devolver o acesso, clique em "Reativar".', sel("[data-company-user-toggle='on']", dentro=LINHA),
               rotulo="Reativar", rotulo_lado="esquerda", resumo='Clique em "Reativar"',
               espera={"seletor": "[data-company-user-toggle='off']", "rede": True}),
        clicar("p6", 'O e-mail da pessoa mudou? Clique em "Trocar login" e digite o novo. A senha continua a mesma.',
               sel("[data-company-user-email] summary", dentro=LINHA), rotulo="Trocar login", rotulo_lado="esquerda",
               resumo='Clique em "Trocar login"', acao_em={"apos": "Trocar login"},
               espera={"seletor": "[data-company-user-email] input[name='login']"}),
        clicar("p7", 'E, se ela esqueceu a senha, clique em "Nova senha".', sel(f"{SENHA_NOVA} summary", dentro=LINHA),
               rotulo="Nova senha", rotulo_lado="esquerda", resumo='Clique em "Nova senha"',
               espera={"seletor": f"{SENHA_NOVA} input[name='password']"}),
        mostrar("p8", 'A senha nova já vem sugerida, como na criação.', sel(f"{SENHA_NOVA} input[name='password']", dentro=LINHA),
                rotulo="Senha provisória", rotulo_lado="esquerda"),
        clicar("p9", 'Clique em "Gravar a senha nova" e confirme.', sel(f"{SENHA_NOVA} button", dentro=LINHA),
               rotulo="Gravar a senha nova", rotulo_lado="esquerda", resumo='Clique em "Gravar a senha nova" e confirme',
               espera={"seletor": "[data-company-user-reset-done]"}),
        mostrar("p10", 'A tela mostra o login e a senha nova. A senha antiga deixa de valer, e a pessoa escolhe a dela no próximo acesso.',
                "[data-company-user-reset-done]", rotulo="Senha nova", rotulo_lado="esquerda", pausa=0.6),
        mostrar("p11", 'Na sua própria linha não há ações. A sua senha você troca em "Trocar senha", no menu da sua conta. O seu login, só a Wellmix muda.',
                sel("tr[data-company-user]", "Master"), foco=False, cursor=False),
    ]),
    sua_vez("m1-c3-suavez", C3, "Cuidar dos acessos", [
        'Ache um usuário do time na lista',
        'Veja a situação dele',
        'Ache "Desativar", "Trocar login" e "Nova senha"',
        'Dê uma senha nova e passe à pessoa',
    ], "Sua vez. Pause o vídeo e ache as ações de cada usuário do seu time."),

    encerramento("m1-z9-resumo", "O time com acesso", "Uma pessoa, um login. E só você cria e gerencia.", [
        'Resumindo: no menu da sua conta, em "Usuários da empresa", você cria o login de cada pessoa do time e passa a ela o login e a senha provisória.',
        'E, na coluna "Gerenciar", você desativa, reativa, troca o login e dá uma senha nova. Agora, responda ao quiz.',
    ]),
]

M, C, G = "m1-c1-master", "m1-c2-criar", "m1-c3-gerenciar"
perguntas = [
    cenario("q1", "Quem é o master", (M, "f1"),
            'Quem é o usuário master de uma empresa no portal?',
            ['Qualquer pessoa da empresa', 'O primeiro login da empresa, criado pela Wellmix', 'O login mais novo', 'Um login da equipe da Wellmix'], 1,
            'O master é o primeiro login da empresa no portal. É ele quem cria e gerencia os usuários do time.'),
    cenario("q2", "O que o usuário criado vê", (M, "f3"),
            'Você criou o login de um colega. O que ele vê no portal?',
            ['Só as mensagens', 'As mesmas telas e os mesmos dados da empresa que você, menos criar e gerenciar usuários', 'Os dados de todas as empresas', 'Nada, até a Wellmix liberar'], 1,
            'O usuário criado entra com os mesmos acessos do master. Só criar e gerenciar usuários fica com o master.'),
    clique("q3", "Onde ficam os acessos do time", (C, "p1"),
           'Você quer criar o login de um colega. Clique onde começa o caminho.',
           'O menu da sua conta abre pelo seu nome, no pé do menu. Ali está "Usuários da empresa".'),
    cenario("q4", "Depois de criar", (C, "p9"),
            'O usuário foi criado e a tela mostrou o login e a senha provisória. O que você faz?',
            ['Nada: o portal avisa a pessoa sozinho', 'Passa o login e a senha provisória à pessoa', 'Pede à Wellmix para liberar', 'Cria de novo para conferir'], 1,
            'É você quem passa o login e a senha provisória à pessoa. O botão "Copiar login e senha" ajuda.'),
    cenario("q5", "A senha provisória", (C, "p11"),
            'O que acontece com a senha provisória no primeiro acesso da pessoa?',
            ['Vale para sempre, sem troca', 'O portal convida a pessoa a escolher uma senha só dela', 'O master precisa trocar por ela', 'A conta é apagada'], 1,
            'No primeiro acesso, o portal convida a pessoa a trocar a senha provisória por uma só dela.'),
    clique("q6", "A pessoa saiu da empresa", (G, "p3"),
           'Uma pessoa do time saiu da empresa. Clique na ação certa.',
           '"Desativar" tira o acesso na hora. Nada é apagado, e "Reativar" devolve o acesso.'),
    cenario("q7", "Esqueceu a senha", (G, "p7"),
            'Um colega esqueceu a senha. O que você pode fazer?',
            ['Criar outro login para ele', 'Em "Gerenciar", dar uma "Nova senha" e passar a ele', 'Desativar o login', 'Nada: só a Wellmix resolve'], 1,
            '"Nova senha" grava uma senha provisória nova. A antiga deixa de valer e ele escolhe a dele no próximo acesso.'),
    cenario("q8", "A sua própria linha", (G, "p11"),
            'Como o master troca a própria senha?',
            ['Em "Gerenciar", na própria linha', 'Em "Trocar senha", no menu da conta', 'Criando outro login', 'Não troca'], 1,
            'A sua linha não tem ações. A sua senha você troca em "Trocar senha", no menu da sua conta.'),
]

MODULO = {"modulo": {"id": 1, "titulo": "Os acessos do seu time"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
