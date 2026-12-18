# Fornecedor · Módulo 13 · Container na origem
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Container vazio na fábrica'
C2 = '2 · Carregamento, lacre e porto'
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
    abertura("m13-a0-abertura", "Fornecedor", 'Container na origem', 13, [
        'Com a reserva no navio confirmada, o container vazio vai para a sua fábrica. Aqui você registra cada passo dele: vazio, carregado, lacrado e no porto.',
        'São registros simples, mas em ordem: cada passo abre o seguinte.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ----------------------------------------------- 1 · Container vazio na fábrica
    capitulo("m13-c1-cartao", C1, 1, 2, "Container vazio na fábrica", "A chegada do container e as fotos dele vazio",
             "Agora: o container na sua fábrica."),
    tela("m13-c1-vazio", C1, "f2-m8-container", salvar="f2-m8-s3", tarefa="Registrar o container vazio na fábrica", passos=[
        mostrar("p1", 'Com a reserva no navio confirmada, o container vazio vai para a sua fábrica. O portal acompanha cada passo, até ele voltar lacrado ao porto.',
                linha("Container vazio na fábrica")),
        clicar("p2", 'Na linha "Container vazio na fábrica", clique no ícone de abrir, à direita.', abrir_na_linha("Container vazio na fábrica"),
               resumo='Em Pendências, clique no ícone de abrir na linha "Container vazio na fábrica"', **abre("Container vazio na fábrica", K + "container_at_factory")),
        mostrar("p3", 'O cartão "Container na origem" tem cinco passos, em ordem. Cada um só abre depois do anterior.',
                "tbody[data-import-flow]:has(#container-origin-step-container_at_factory)", foco=False),
        data("p4", 'O primeiro passo pede a data em que o container vazio chegou ao depósito da fábrica.', campo(K + "container_at_factory"), 0,
             rotulo="Container vazio no depósito da fábrica (data)", rotulo_lado="esquerda", resumo="Informe a data de chegada do container vazio"),
        clicar("p5", 'E clique em "Enviar".', K + "container_at_factory " + enviar("container_at_factory"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha do container vazio', espera=feito(K + "container_at_factory")),
        anexar("p6", 'No segundo passo, registre o container vazio por dentro, antes de carregar. Vale foto, vídeo ou PDF.', arquivo(K + "container_empty"),
               "container-vazio.jpg", rotulo="Escolher arquivo", rotulo_lado="esquerda", resumo="Escolha a foto, o vídeo ou o PDF do container vazio", acao_em="fim"),
        clicar("p7", 'Depois, o botão "Enviar" dessa linha.', K + "container_empty " + enviar("container_empty"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha das fotos', espera=feito(K + "container_empty")),
        mostrar("p8", 'Atenção: este passo guarda um arquivo só. Se você usar "Enviar de novo", o arquivo novo substitui o anterior.', K + "container_empty"),
        mostrar("p9", 'Com o container vazio registrado, o check list de carga fica liberado. Ele faz parte dos documentos do embarque, que você vê no próximo módulo.', "[data-shipping-docs-link]",
                rotulo="Documentos do embarque", rotulo_lado="esquerda", pausa=0.6),
    ]),
    sua_vez("m13-c1-suavez", C1, "Registrar o container vazio", [
        'Em Pendências, clique no ícone de abrir na linha "Container vazio na fábrica"',
        "Informe a data de chegada do container e envie",
        "Escolha a foto, o vídeo ou o PDF do container vazio",
        'Clique em "Enviar"',
    ], "Agora você. Pause o vídeo e registre a chegada de um container."),

    # ---------------------------------------------- 2 · Carregamento, lacre e porto
    capitulo("m13-c2-cartao", C2, 2, 2, "Carregamento, lacre e porto", "Os três últimos passos do container",
             "Por fim: carregamento, lacre e porto."),
    tela("m13-c2-carregamento", C2, "f2-m9-base", tarefa="Registrar o carregamento do container", passos=[
        mostrar("p1", 'Na hora de carregar, aparecem duas pendências: o check list de carga, que você preenche durante o carregamento e aprende no próximo módulo, e o carregamento do container.', "main table tbody", cursor=False),
        clicar("p2", 'Na linha do carregamento, clique no ícone de abrir, à direita.', abrir_na_linha("Carregamento do container"),
               resumo='Em Pendências, clique no ícone de abrir na linha "Carregamento do container"', **abre("Carregamento do container", K + "container_loaded")),
        {**digitar("p3", 'Em seguida, escreva o resumo do carregamento no campo do check de carga: quantas caixas subiram, se houve danos e as observações.', campo(K + "container_loaded"),
                   "975 caixas, sem avarias.", rotulo="Check de carga", rotulo_lado="esquerda", resumo="Escreva o check de carga: caixas, danos e observações", acao_em={"apos": "carregamento:"}), "sim": False},
        anexar("p4", 'Escolha a foto ou o vídeo do carregamento.', arquivo(K + "container_loaded"), "container-carregamento.jpg", rotulo="Escolher arquivo", rotulo_lado="esquerda",
               resumo="Escolha a foto ou o vídeo do carregamento", acao_em="fim"),
        clicar("p5", 'E clique em "Enviar".', K + "container_loaded " + enviar("container_loaded"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha do carregamento', espera=feito(K + "container_loaded")),
        mostrar("p6", 'O passo fica como "Enviado, aguardando validação". Este é o único do container que a Wellmix precisa validar.', K + "container_loaded", pausa=0.6),
    ], cuidados=[
        {"erro": '"Recusado", com o motivo da Wellmix, no passo do carregamento.',
         "solucao": 'Leia o motivo, corrija (por exemplo, refaça a foto) e use "Enviar de novo" na mesma linha.'},
        {"erro": '"Conclua antes o passo anterior."',
         "solucao": "Os passos do container seguem uma ordem fixa. Envie o passo anterior primeiro."},
    ]),
    cuidado("m13-c2-cuidado", C2, "f2-m8-recusado", antes=[
        pre("clicar", abrir_na_linha("Carregamento do container"), {"url": "/app/orders/", "seletor": K + "container_loaded", "rede": True}),
    ], passos=[
        mostrar("p1", 'Agora um cuidado. A Wellmix pode recusar o carregamento. Neste exemplo, ela recusou.', K + "container_loaded", foco=False),
        mostrar("p2", 'A linha mostra "Recusado" e o motivo: a foto está escura.', K + "container_loaded", cursor=False),
        mostrar("p3", 'Refaça a foto, escolha o arquivo novo e use "Enviar de novo", na mesma linha.', K + "container_loaded " + enviar("container_loaded"),
                rotulo="Enviar de novo", rotulo_lado="esquerda", pausa=0.6),
    ]),
    tela("m13-c2-lacre", C2, "f2-m8-lacre", salvar="f2-m8-s4", tarefa="Registrar o lacre e a chegada ao porto", passos=[
        mostrar("p1", 'Com o carregamento validado, falta fechar o container. A pendência agora é a do lacre e do número do container.', linha("Lacre e número do container")),
        clicar("p2", 'Na linha dela, clique no ícone de abrir, à direita.', abrir_na_linha("Lacre e número do container"),
               resumo='Em Pendências, clique no ícone de abrir na linha do lacre', **abre("Lacre e número do container", K + "container_sealed")),
        digitar("p3", 'No passo do lacre, digite o número do container.', campo(K + "container_sealed"), "WMXU4829135", rotulo="Nº do container", rotulo_lado="esquerda",
                resumo="Digite o número do container"),
        anexar("p4", 'Escolha a foto do lacre.', arquivo(K + "container_sealed"), "container-lacre.jpg", rotulo="Escolher arquivo", rotulo_lado="esquerda",
               resumo="Escolha a foto do lacre", acao_em="fim"),
        clicar("p5", 'E clique em "Enviar".', K + "container_sealed " + enviar("container_sealed"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha do lacre', espera=feito(K + "container_sealed")),
        data("p6", 'Por último, a data em que o container lacrado chegou ao porto.', campo(K + "container_at_port"), 0, rotulo="Container lacrado no porto (data)", rotulo_lado="esquerda",
             resumo="Informe a data de chegada ao porto"),
        clicar("p7", 'Depois, o botão "Enviar".', K + "container_at_port " + enviar("container_at_port"), rotulo="Enviar", rotulo_lado="esquerda",
               resumo='Clique em "Enviar" na linha do porto', espera=feito(K + "container_at_port")),
        mostrar("p8", 'Os cinco passos do container estão concluídos. Ficam faltando os documentos do embarque, que são o assunto do próximo módulo.', texto("5 de 5 concluídos"), pausa=0.6),
    ]),
    sua_vez("m13-c2-suavez", C2, "Carregamento, lacre e porto", [
        "No carregamento, escreva o check de carga, escolha a foto e envie",
        "Espere a Wellmix validar o carregamento",
        "No lacre, digite o número do container, escolha a foto e envie",
        "Informe a data de chegada do container ao porto",
    ], "Sua vez. Pause o vídeo e registre o carregamento de um container."),

    encerramento("m13-z9-resumo", 'Container lacrado e no porto', 'Os cinco passos do container na origem.', [
        'Resumindo: você registra o container vazio, o carregamento, o lacre e a chegada ao porto. Só o carregamento espera a validação da Wellmix.',
        'Agora responda ao quiz deste módulo. No próximo, os documentos de carga.',
    ]),
]

perguntas = [
    cenario("q7", "Arquivo do container vazio", ("m13-c1-vazio", "p8"),
            'Você já enviou a foto do container vazio e quer mandar também um vídeo pelo "Enviar de novo". O que acontece?',
            ['Os dois arquivos ficam guardados', 'O vídeo substitui a foto: o passo guarda um arquivo só', 'O portal recusa o vídeo', 'O passo volta a pendente'], 1,
            'O passo das fotos do container vazio guarda um único arquivo. "Enviar de novo" troca o anterior.'),
    clique("q8", "Check de carga", ("m13-c2-carregamento", "p3"),
           'Você vai registrar o carregamento. Clique no campo onde escreve o resumo: caixas, avarias e observações.',
           'O campo "Check de carga" fica na linha "Carregamento", junto do arquivo e do botão "Enviar".'),
    cenario("q9", "Carregamento recusado", ("m13-c2-cuidado", "p3"),
            'A linha do carregamento mostra "Recusado: Foto escura". O que fazer?',
            ['Esperar a Wellmix validar', 'Refazer a foto, escolher o arquivo novo e usar "Enviar de novo"', 'Pular para o lacre', 'Abrir outro pedido'], 1,
            'O motivo da recusa aparece na linha. Corrija e reenvie pelo "Enviar de novo"; o lacre só abre com o carregamento validado.'),
    ordenar("q10", "Os cinco passos do container", ("m13-c1-vazio", "p3"),
            'Ponha em ordem os passos do cartão "Container na origem".',
            ['Container vazio no depósito da fábrica (data)', 'Fotos e vídeos do container vazio', 'Carregamento: fotos, vídeos e check de carga',
             'Lacre: foto e número do container', 'Container lacrado no porto (data)'],
            'A ordem é fixa e cada passo só abre depois do anterior.'),
    cenario("q11", "Quem valida o quê", ("m13-c2-carregamento", "p6"),
            'Dos passos do container, qual precisa da validação da Wellmix?',
            ['A data do container vazio', 'O carregamento', 'O lacre', 'A chegada ao porto'], 1,
            'Só o carregamento é validado pela Wellmix. Os outros passos ficam concluídos quando você envia.'),
    cenario("q12", "O número do container", ("m13-c2-lacre", "p3"),
            'O container foi lacrado. Onde você informa o número dele?',
            ['No passo do lacre, com a foto do lacre', 'Na conversa com a Wellmix', 'No passo do container vazio', 'Só no BL'], 0,
            'O número do container vai no passo do lacre, junto com a foto do lacre.'),
    cenario("q13", "Ordem dos passos", ("m13-c1-vazio", "p3"),
            'Você tentou registrar o lacre, mas o portal respondeu "Conclua antes o passo anterior". Por quê?',
            ['O portal está fora do ar', 'Os passos do container seguem uma ordem: falta enviar ou validar o passo anterior', 'O número do container está errado', 'A foto é grande demais'], 1,
            'Cada passo do container só abre depois do anterior. Envie o que falta antes, e espere a validação do carregamento.'),
]

MODULO = {"modulo": {"id": 13, "titulo": 'Container na origem'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
