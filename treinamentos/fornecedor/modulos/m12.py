# Fornecedor · Módulo 12 · Amostras do pedido
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Amostras do pedido'
C2 = '2 · Validar a devolução da amostra'
A = "#samples-flow-step-"      # linhas do cartão Amostras
K = "#container-origin-step-"  # linhas do cartão Container na origem


def campo(linha: str) -> str:
    return linha + ' input[name="value"]'


def arquivo(linha: str) -> str:
    return linha + " input[type=file]"


def enviar(chave: str) -> str:
    return f'[data-import-submit="{chave}"]'


def feito(linha: str) -> dict:
    return {"seletor": linha + '[data-import-status="submitted"]', "rede": True}


def abre(texto_da_linha: str, linha_do_cartao: str) -> dict:
    return dict(alvo_visual=linha(texto_da_linha),
                espera={"url": "/app/orders/", "seletor": linha_do_cartao, "rede": True})

cenas = [
    abertura("m12-a0-abertura", "Fornecedor", 'Amostras do pedido', 12, [
        'Inspeção aprovada, chegam as amostras do pedido: as peças dos pedidos de amostra, que nasceram com o pedido.',
        'Aqui você registra a retirada e os dois envios, ao Brasil e à China, e valida a devolução da amostra que volta da agência.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # -------------------------------------------------------- 1 · Amostras do pedido
    capitulo("m12-c1-cartao", C1, 1, 2, "Amostras do pedido", "Retirada, envio ao Brasil e envio à China",
             "Primeiro: as amostras do pedido."),
    tela("m12-c1-amostras", C1, "f2-m8-amostras", salvar="f2-m8-s1", tarefa="Registrar a retirada e os envios das amostras", passos=[
        mostrar("p1", 'Com a inspeção aprovada, é hora das amostras do pedido: as peças dos pedidos de amostra, cujos contratos você assinou no começo do pedido.',
                linha("Retirada das amostras")),
        clicar("p2", 'Na linha "Retirada das amostras", clique no ícone de abrir, à direita.', abrir_na_linha("Retirada das amostras"),
               resumo='Em Pendências, clique no ícone de abrir na linha "Retirada das amostras"', **abre("Retirada das amostras", A + "samples_picked")),
        mostrar("p3", 'O cartão "Amostras" mostra a divisão por produto: quantas peças vão para o show room no Brasil e quantas para a agência de marketing na China.',
                sel("main table", "Agência (China)")),
        data("p4", 'Na tabela de passos, comece pela retirada: informe a data em que as amostras foram separadas.', campo(A + "samples_picked"), 0,
             rotulo="Retirada das amostras (data)", rotulo_lado="esquerda", resumo="Informe a data da retirada das amostras", acao_em={"apos": "retirada:"}),
        clicar("p5", 'E clique em "Enviar".', A + "samples_picked " + enviar("samples_picked"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha da retirada', espera=feito(A + "samples_picked")),
        digitar("p6", 'Com a retirada registrada, os dois envios abrem. Comece pelo envio ao show room no Brasil: digite o rastreio.', campo(A + "samples_brazil"), "784-5521 9034",
                rotulo="Rastreio", rotulo_lado="esquerda", resumo="No envio ao Brasil, digite o rastreio", acao_em={"apos": "Brasil:"}),
        anexar("p7", 'Escolha também o comprovante do envio. Aqui o arquivo é obrigatório.', arquivo(A + "samples_brazil"), "amostras-envio-brasil.pdf",
               rotulo="Escolher arquivo", rotulo_lado="esquerda", resumo="Escolha o comprovante do envio ao Brasil", acao_em="fim"),
        clicar("p8", 'Depois, o botão "Enviar" dessa linha.', A + "samples_brazil " + enviar("samples_brazil"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha do envio ao Brasil', espera=feito(A + "samples_brazil")),
        digitar("p9", 'Repita os passos para o envio à agência de marketing na China: o rastreio.', campo(A + "samples_china"), "SF 1029 3847 5566",
                rotulo="Rastreio", rotulo_lado="esquerda", resumo="No envio à China, digite o rastreio", acao_em={"apos": "China:"}),
        anexar("p10", 'O comprovante.', arquivo(A + "samples_china"), "amostras-envio-china.pdf", rotulo="Escolher arquivo", rotulo_lado="esquerda",
               resumo="Escolha o comprovante do envio à China", acao_em="fim"),
        clicar("p11", 'E o botão "Enviar".', A + "samples_china " + enviar("samples_china"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha do envio à China', espera=feito(A + "samples_china")),
        mostrar("p12", 'O passo seguinte é da agência de marketing: ela registra que recebeu as amostras.', A + "samples_china_received", cursor=False),
        mostrar("p12b", 'Depois das fotos, a agência devolve uma amostra para você. A tela fala em "trading": é você, que entra com o login do fornecedor.',
                A + "samples_returned", cursor=False, pausa=0.6),
    ]),
    sua_vez("m12-c1-suavez", C1, "Registrar as amostras do pedido", [
        'Em Pendências, clique no ícone de abrir na linha "Retirada das amostras"',
        "Informe a data da retirada e envie",
        "No envio ao Brasil, digite o rastreio, escolha o comprovante e envie",
        "Faça o mesmo no envio à China",
    ], "Agora é com você: pause o vídeo e registre as amostras de um pedido."),

    # ------------------------------------------- 2 · Validar a devolução da amostra
    capitulo("m12-c2-cartao", C2, 2, 2, "Validar a devolução da amostra", "A amostra da China volta para seguir com a carga",
             "Agora: a devolução da amostra."),
    tela("m12-c2-devolucao", C2, "f2-m8-devolucao", salvar="f2-m8-s2", tarefa="Validar a devolução da amostra", passos=[
        mostrar("p1", 'A agência de marketing fez as fotos e registrou a devolução da amostra. Falta você confirmar que ela chegou de volta.',
                linha("Validar Devolução da amostra")),
        clicar("p2", 'Na linha dela, clique no ícone de abrir, à direita.', abrir_na_linha("Validar Devolução da amostra"),
               resumo='Em Pendências, clique no ícone de abrir na linha da devolução da amostra', **abre("Validar Devolução da amostra", A + "samples_returned")),
        mostrar("p3", 'A linha da devolução mostra "Enviado, aguardando validação". Quem valida é você, a trading.', A + "samples_returned"),
        mostrar("p4", 'Se a amostra não chegou, ou chegou errada, escreva o motivo neste campo e use "Recusar".', A + 'samples_returned input[name="reason"]',
                rotulo="Motivo (obrigatório para recusar)", rotulo_lado="esquerda"),
        clicar("p5", 'Se chegou, use o botão "Validar".', A + 'samples_returned [data-import-validate="samples_returned"]', rotulo="Validar", rotulo_lado="esquerda",
               resumo='Confira a amostra e clique em "Validar"', espera={"url": "importStep=validated", "rede": True}),
        mostrar("p6", 'Validado. Esse passo é importante: o container só pode ser carregado depois que essa amostra volta.', A + "samples_returned", pausa=0.6),
    ]),
    sua_vez("m12-c2-suavez", C2, "Validar a devolução da amostra", [
        'Em Pendências, clique no ícone de abrir na linha da devolução da amostra',
        "Confira se a amostra chegou de volta",
        'Se chegou, clique em "Validar"',
        'Se não chegou, escreva o motivo e clique em "Recusar"',
    ], "Sua vez. Pause o vídeo e valide a devolução de uma amostra."),

    encerramento("m12-z9-resumo", 'Amostras enviadas e devolvidas', 'Retirada, envios e a devolução validada.', [
        'Resumindo: você registra a retirada e os envios das amostras, com rastreio e comprovante, e valida a devolução da amostra.',
        'Agora responda ao quiz deste módulo. No próximo, o container na origem.',
    ]),
]

perguntas = [
    cenario("q1", "Para onde vão as amostras", ("m12-c1-amostras", "p3"),
            'O cartão "Amostras" divide as peças de cada produto em dois destinos. Quais?',
            ['O cliente final e o porto', 'O show room no Brasil e a agência de marketing na China', 'A certificadora e o despachante', 'A fábrica e a transportadora'], 1,
            'A maior parte vai ao show room no Brasil; a outra vai à agência de marketing na China, que faz as fotos e devolve uma amostra.'),
    ordenar("q2", "Ordem dos passos das amostras", ("m12-c1-amostras", "p4"),
            'Ponha em ordem o que você registra no cartão "Amostras".',
            ['A data da retirada das amostras', 'O envio ao show room no Brasil, com rastreio e comprovante',
             'O envio à agência de marketing na China, com rastreio e comprovante', 'A validação da amostra devolvida pela agência'],
            'Os envios só abrem depois da retirada; a devolução só chega depois que a agência recebe e faz as fotos.'),
    clique("q3", "Registrar a retirada", ("m12-c1-amostras", "p5"),
           'Você já informou a data da retirada das amostras. Clique no botão que grava esse passo.',
           'Cada passo tem o seu "Enviar", na coluna "Ação" da própria linha.'),
    cenario("q4", "O que o envio pede", ("m12-c1-amostras", "p7"),
            'No envio das amostras ao Brasil, o que é obrigatório informar?',
            ['Só a data', 'O rastreio e o arquivo do comprovante', 'O número do container', 'A foto do lacre'], 1,
            'Os dois envios pedem o rastreio e o comprovante em arquivo.'),
    cenario("q5", "Amostra que não voltou", ("m12-c2-devolucao", "p4"),
            'A agência registrou a devolução, mas a amostra não chegou à sua fábrica. O que fazer?',
            ['Clicar em "Validar" assim mesmo', 'Escrever o motivo e clicar em "Recusar"', 'Não fazer nada', 'Enviar outra amostra ao Brasil'], 1,
            'Validar confirma que a amostra chegou. Se não chegou, recuse com o motivo: a agência é avisada.'),
    cenario("q6", "Por que validar a devolução", ("m12-c2-devolucao", "p6"),
            'Por que a validação da amostra devolvida é importante para o embarque?',
            ['Porque libera o pagamento', 'Porque o container só pode ser carregado depois que a amostra volta', 'Porque encerra o pedido', 'Porque troca o ETD'], 1,
            'A amostra da China segue junto com a carga. Sem a devolução validada, o carregamento não é aceito.'),
]

MODULO = {"modulo": {"id": 12, "titulo": 'Amostras do pedido'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
