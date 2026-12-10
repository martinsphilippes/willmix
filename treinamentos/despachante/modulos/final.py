# Despachante · Quiz final do papel
from roteiro_util import *  # noqa: F401,F403

perguntas = [
    ordenar("f1", "O trabalho do começo ao fim", ("m3-c1-grupo", "p1"),
            'Ponha em ordem o trabalho do despachante com um grupo de itens.',
            ['Abrir a pendência "Classificar NCM" ou o aviso', 'Marcar os itens que levam o mesmo NCM', 'Conferir o NCM e escolher a LI',
             'Aplicar aos marcados', 'Conferir em "Com NCM" e corrigir, se preciso'],
            'Da pendência à Mesa, marcar, conferir, aplicar e, por fim, conferir em "Com NCM".'),
    cenario("f2", "De onde vêm os itens", ("m1-c1-pendencias", "p1"),
            'Por que um item de book vai para a Mesa do NCM?',
            ['Porque o fornecedor pediu', 'Porque não achou um produto parecido no cadastro da Wellmix', 'Porque o pedido atrasou', 'Porque não tem foto'], 1,
            'O portal tenta achar o NCM pelos produtos parecidos do cadastro. O que não acha vai para o despachante.'),
    cenario("f3", "A pendência abre filtrada", ("m3-c1-grupo", "p2"),
            'Você abriu a pendência "Classificar NCM: glass jar". Como a Mesa aparece?',
            ['Com todos os itens de todos os books', 'Já filtrada pelo grupo "glass jar", em "Parecidos"', 'Vazia', 'Na situação "Com NCM"'], 1,
            'A pendência abre a Mesa já filtrada pelo grupo de parecidos.'),
    cenario("f4", "Sugestão não é decisão", ("m2-c1-tela", "p8"),
            'Uma sugestão mostra 50% de semelhança. O que fazer?',
            ['Aplicar sem olhar', 'Conferir o item (foto, material, medidas) e decidir: usar a sugestão ou digitar outro NCM', 'Ignorar o item', 'Esperar 100%'], 1,
            'A sugestão é um ponto de partida. A decisão do NCM é sua.'),
    clique("f5", "Aplicar", ("m3-c1-grupo", "p8"),
           'Itens marcados, NCM conferido e LI escolhida. Clique no botão que grava.',
           '"Aplicar aos marcados" grava o NCM e a LI em todos os itens marcados.'),
    cenario("f6", "Nada foi gravado", ("m3-c1-cuidado", "p3"),
            'O portal respondeu "Marque ao menos um item." O que você faz?',
            ['Digita o NCM de novo', 'Marca os itens e aplica de novo', 'Chama a Wellmix', 'Muda a LI'], 1,
            'Sem item marcado, nada é gravado. Marque e aplique.'),
    cenario("f7", "Corrigir depois", ("m4-c1-conferir", "p7"),
            'Você aplicou um NCM e depois percebeu que estava errado. Ainda dá para corrigir?',
            ['Não: o NCM fica para sempre', 'Sim: em "Com NCM", marque o item, digite o NCM certo e aplique de novo', 'Só o fornecedor corrige', 'Só apagando o book'], 1,
            'Em "Com NCM" você confere e corrige do mesmo jeito que classifica.'),
    cenario("f8", "Por que não deixar para depois", ("m1-c1-pendencias", "p4"),
            'As pendências do NCM aparecem sem prazo. Por que tratar logo?',
            ['Porque o book só fecha com o NCM de todos os itens, e o NCM segue para a previsão de preço e para o produto', 'Porque somem em uma hora', 'Porque o sino para de tocar', 'Não há motivo'], 0,
            'O NCM é obrigatório para fechar o book, e o trabalho da Wellmix depende dele.'),
]

FINAL = {"corte": 0.8, "perguntas": perguntas}
