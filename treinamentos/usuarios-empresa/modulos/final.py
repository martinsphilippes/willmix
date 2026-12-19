# Usuários da empresa · Quiz final: cinco perguntas rápidas, para registrar que o master viu o vídeo.
from roteiro_util import *  # noqa: F401,F403

C, G = "m1-c2-criar", "m1-c3-gerenciar"
perguntas = [
    ordenar("f1", "Criar um usuário, do começo ao fim", (C, "p1"),
            'Ponha em ordem como você cria o acesso de uma pessoa do time.',
            ['Clicar no seu nome, no pé do menu', 'Abrir "Usuários da empresa"', 'Digitar o nome e o login da pessoa',
             'Clicar em "Criar usuário"', 'Passar o login e a senha provisória à pessoa'],
            'Do menu da conta à tela, do quadro "Novo usuário" ao login e à senha que você passa à pessoa.'),
    cenario("f2", "Quem cria usuários", ("m1-c1-master", "f4"),
            'Quem pode criar e gerenciar os usuários da sua empresa no portal?',
            ['Todos os usuários da empresa', 'Só o usuário master (e a Wellmix)', 'Só o usuário mais novo', 'Ninguém'], 1,
            'Criar e gerenciar usuários é só do master. Os outros usuários não veem essa tela.'),
    clique("f3", "Trocar o login", (G, "p6"),
           'O e-mail de um colega mudou. Clique na ação que muda o login com que ele entra.',
           '"Trocar login" muda o login; a senha continua a mesma.'),
    cenario("f4", "Desativar apaga?", (G, "p4"),
            'Você desativou o login de quem saiu da empresa. O que acontece com o que a pessoa fez no portal?',
            ['É apagado', 'Continua no histórico; só o acesso dela é tirado', 'Passa para o master', 'Vai para a Wellmix'], 1,
            'Desativar só tira o acesso. Nada é apagado, e "Reativar" devolve o acesso.'),
    cenario("f5", "Uma pessoa, um login", ("m1-c1-master", "f2"),
            'Três pessoas da sua empresa vão usar o portal. Como fazer?',
            ['As três usam o seu login', 'Criar um login para cada uma', 'Pedir três logins master', 'Só uma pode usar'], 1,
            'Uma pessoa, um login: assim o histórico mostra quem fez o quê.'),
]

FINAL = {"corte": 0.6, "perguntas": perguntas}
