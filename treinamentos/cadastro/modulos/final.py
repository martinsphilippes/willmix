# Cadastro · Quiz final do papel
from roteiro_util import *  # noqa: F401,F403

perguntas = [
    ordenar("f1", "O trabalho do começo ao fim", ("m1-c2-produtos", "p6"),
            'Ponha em ordem o cadastro de um produto.',
            ['Abrir "Cadastrar produto" e a Pre-order', 'Abrir o produto e trazer o que serve do semelhante', 'Completar os blocos e gravar o rascunho',
             'Tirar as dúvidas com o GP', 'Clicar em "Cadastrar produto"'],
            'Da lista ao produto, do semelhante aos blocos, das dúvidas ao cadastro.'),
    cenario("f2", "De onde vêm os produtos", ("m1-c1-lista", "p3"),
            'Quais produtos aparecem em "Cadastrar produto"?',
            ['Todos os produtos do Sankhya', 'Os produtos aprovados na Pre-order, vindos do book', 'Os pedidos de venda', 'Os produtos do cliente'], 1,
            'A tela lista os produtos aprovados na Pre-order, para cadastrar no Sankhya.'),
    cenario("f3", "O que já vem preenchido", ("m2-c1-cabecalho", "p5"),
            'Ao abrir o cadastro, vários campos já estão preenchidos. Por quê?',
            ['O fornecedor preencheu no Sankhya', 'O processo (book, seleção, negociação, amostra e fornecedor) já tinha esses dados', 'São valores de exemplo', 'O GP digitou'], 1,
            'O que o processo já tem vem preenchido: confira e complete.'),
    cenario("f4", "O semelhante", ("m2-c2-semelhante", "p6"),
            'O que o produto semelhante do catálogo traz?',
            ['Tudo, por cima do que já está', 'Só os campos marcados, entre os que o processo não preencheu', 'Só a foto', 'O NCM'], 1,
            'O semelhante só oferece o que falta, e só vem o que estiver marcado.'),
    cenario("f5", "Lista do Sankhya", ("m4-c1-caracteristicas", "p2"),
            'Um campo mostra: Do processo: "BLACK LID", fora da lista do Sankhya. O que fazer?',
            ['Ignorar', 'Buscar e escolher o item certo da lista', 'Escrever nas Observações', 'Pedir ao fornecedor para mudar'], 1,
            'O que veio fora da lista precisa ser trocado pelo item da lista do Sankhya.'),
    cenario("f6", "Só no portal", ("m4-c2-certificacoes", "p2"),
            'As perguntas do memorial de certificação vão ao Sankhya?',
            ['Sim, todas', 'Não: ficam só no portal e vão para o memorial da certificadora', 'Só as que têm Sim', 'Vão ao cliente'], 1,
            'Elas aparecem como "Só no portal" e alimentam o memorial de certificação.'),
    clique("f7", "Cadastrar", ("m5-c2-cadastrar", "p2"),
           'Tudo conferido. Clique no botão que cria o produto.',
           '"Cadastrar produto" cria o produto e, em produção, envia ao Sankhya.'),
    cenario("f8", "Não foi ao Sankhya", ("m5-c2-cadastrar", "p4"),
            'Depois de cadastrar, a tela avisa "Não foi ao Sankhya". O que isso quer dizer?',
            ['O cadastro foi perdido', 'O produto ficou gravado no portal, mas ainda não chegou ao Sankhya', 'O GP recusou', 'Falta a foto'], 1,
            'O cadastro ficou no portal, e a situação mostra "Falta o Sankhya" até o envio.'),
]

FINAL = {"corte": 0.8, "perguntas": perguntas}
