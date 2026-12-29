# Fornecedor · Módulo 13 · Container na origem
# Portal de 29/12/2026 (refeito): a inspeção aprovada vai à Solicitação de Container (a Wellmix
# junta as cargas em containers cheios e envia ao agente de carga, que responde o booking com a data
# de carregamento; docs/FREIGHT_BOOKING.md); o Supplier acompanha a solicitação. O passo Logística
# saiu: os registros do container ficam no passo Carregamento (docs/ORIGIN_CONTAINER.md), com a data
# do container vazio já preenchida pela data de carregamento do agente (o Supplier confirma); a
# chegada ao porto fica no passo Embarque.
# Dados: `_demo/e2e/caminho-pedido.spec.ts`, pontos f2-m13-container, f2-m14-comex, f2-m13-recusado e f2-m13-lacre.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · A Solicitação de Container'
C2 = '2 · Container vazio'
C3 = '3 · Carregamento, lacre e porto'
K = "#import-flow-step-"  # linhas do quadro Carregamento na tela do passo
NO_CARREGAMENTO = {"url": "/app/flow/production/loading/", "rede": True}
MENU_PRODUCAO = sel("aside button", "Produção")
CARREGAMENTO = "aside a[href='/app/flow/production/loading']"
EMBARQUE = "aside a[href='/app/flow/production/shipment']"


def pelo_menu(ids, item, nome, chave, url, grupo=True):
    """Do menu ao pedido no passo: o grupo "Produção" (se fechado), o passo e o ícone no fim da linha do pedido."""
    a, b, c = ids
    passos = [
        clicar(a, f'Os registros do container ficam no menu: abra o grupo "Produção".' if item == CARREGAMENTO else 'Abra o grupo "Produção" no menu.',
               MENU_PRODUCAO, rotulo="Produção", resumo='No menu, abra "Produção"', espera={"seletor": item}),
        clicar(b, f'E clique em "{nome}".', item, rotulo=nome, rotulo_lado="direita", resumo=f'Clique em "{nome}"',
               espera={"url": url + "$", "rede": True}),
        clicar(c, 'Abra o pedido pelo ícone no fim da linha.', "main a[data-step-order-open]", rotulo="Abrir o pedido no passo", rotulo_lado="esquerda",
               resumo="Abra o pedido pelo ícone da linha", espera={"url": url + "/", "seletor": K + chave, "rede": True}),
    ]
    if not grupo:
        passos = passos[1:]
        passos[0] = {**passos[0], "fala": f'No menu, em "Produção", clique em "{nome}".'}
    return passos


def campo(chave: str) -> str:
    return f'{K}{chave} input[name="value"]'


def arquivo(chave: str) -> str:
    return f"{K}{chave} input[type=file]"


def enviar(chave: str) -> str:
    return f'[data-import-submit="{chave}"]'


def feito(chave: str) -> dict:
    return {"seletor": f'{K}{chave}[data-import-status="submitted"]', "rede": True}


cenas = [
    abertura("m13-a0-abertura", "Fornecedor", 'Container na origem', 13, [
        'Com a inspeção aprovada, a Wellmix junta as cargas em containers cheios e pede a reserva ao agente de carga. Aqui você acompanha essa solicitação e registra o container no passo Carregamento: vazio, carregado e lacrado, e depois a chegada ao porto.',
        'São registros simples, mas em ordem: cada um abre o seguinte.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ---------------------------------------------------- 1 · A Solicitação de Container
    capitulo("m13-c1-cartao", C1, 1, 3, "A Solicitação de Container", "A reserva do navio pelo agente de carga, que você acompanha",
             "Primeiro: a Solicitação de Container."),
    tela("m13-c1-solicitacao", C1, "f2-m13-container", tarefa="Acompanhar a Solicitação de Container", passos=[
        clicar("p1", 'A solicitação fica no menu. Abra o grupo "Produção".', sel("aside button", "Produção"), rotulo="Produção", resumo='No menu, abra "Produção"',
               espera={"seletor": "aside a[href='/app/production/booking-requests']"}),
        clicar("p2", 'E clique em "Solicitação de Container".', "aside a[href='/app/production/booking-requests']", rotulo="Solicitação de Container",
               rotulo_lado="direita", resumo='Clique em "Solicitação de Container"', espera={"url": "/app/production/booking-requests", "rede": True}),
        mostrar("p3", 'A Wellmix junta as inspeções aprovadas do mesmo Supplier, local, porto de destino e família em containers cheios e envia a solicitação ao agente de carga. Aqui ficam as solicitações com a sua carga: a rota, a data estimada de prontidão, os containers, o peso e o CBM.',
                "main table tbody tr", foco=False),
        clicar("p4", 'Abra a solicitação pelo ícone no fim da linha.', "main table tbody tr a[data-open-link]", rotulo="Abrir", rotulo_lado="esquerda",
               resumo="Abra a solicitação pelo ícone da linha", espera={"url": "/app/production/booking-requests/[^/?#]+$", "rede": True}),
        mostrar("p5", 'A ficha do booking leva o local de estufagem e o contato que você informou na inspeção. Com a resposta do agente, ela ganha o número do booking e a data de carregamento: o dia em que o container chega ao seu local de carga.',
                "[data-freight-sheet]", foco=False),
        mostrar("p6", 'Embaixo, o booking de cada pedido: o armador, o navio, a viagem, a saída e a chegada. A resposta do agente vale para todos os pedidos da solicitação.',
                "[data-freight-orders]"),
        mostrar("p7", 'Você só acompanha: quem responde é o agente de carga, e a Wellmix valida. Com o booking validado, o container vai até você.',
                "[data-freight-orders]", pausa=0.6),
    ]),

    # ---------------------------------------------------------------- 2 · Container vazio
    capitulo("m13-c2-cartao", C2, 2, 3, "Container vazio", "A data em que ele chegou e a foto dele vazio",
             "Agora: o container vazio na fábrica."),
    tela("m13-c1-vazio", C2, "f2-m13-container", inicio="/app/tasks", salvar="f2-m13-s1", tarefa="Registrar o container vazio na fábrica", passos=[
        mostrar("p1", 'Com o booking validado, chega a pendência "Container vazio na fábrica", na etapa Carregamento.', linha("Container vazio na fábrica")),
        *pelo_menu(("p2", "p2b", "p2c"), CARREGAMENTO, "Carregamento", "container_at_factory", "/app/flow/production/loading"),
        mostrar("p3", 'O passo Carregamento tem os registros do container, em ordem: um abre depois do outro. Mais abaixo, a viagem: o número do booking, o local de coleta e os portos.',
                K + "container_at_factory", foco=False),
        mostrar("p4", 'A data do container vazio no depósito da fábrica já vem com a data de carregamento que o agente informou no booking. Confira.',
                campo("container_at_factory"), rotulo="Container vazio no depósito da fábrica (data)", rotulo_lado="acima"),
        clicar("p5", 'Se o container chegou nesse dia, clique em "Enviar". Se foi em outro, corrija a data antes.', K + "container_at_factory " + enviar("container_at_factory"),
               rotulo="Enviar", rotulo_lado="direita", resumo='Confira a data e clique em "Enviar"', espera=feito("container_at_factory")),
        anexar("p6", 'O registro seguinte: o container vazio por dentro, antes de carregar. Vale foto, vídeo ou PDF.', arquivo("container_empty"), "container-vazio.jpg",
               rotulo="Arquivo", rotulo_lado="acima", resumo="Escolha a foto, o vídeo ou o PDF do container vazio", acao_em="fim"),
        clicar("p7", 'E clique em "Enviar".', K + "container_empty " + enviar("container_empty"), rotulo="Enviar", rotulo_lado="direita",
               resumo='Clique em "Enviar" na linha do container vazio', espera=feito("container_empty")),
        mostrar("p8", 'Este registro guarda um arquivo só: enviar de novo troca o anterior. Com o container vazio registrado, abrem os documentos do embarque, no passo Comex, que você vê no próximo módulo.',
                "[data-step-material-shipping-docs]", rotulo="Documentos do embarque", rotulo_lado="esquerda", pausa=0.6),
    ]),
    sua_vez("m13-c1-suavez", C2, "Registrar o container vazio", [
        'No menu, em "Produção", abra "Carregamento" e o pedido',
        "Confira a data que veio do booking e clique em \"Enviar\"",
        "Escolha a foto, o vídeo ou o PDF do container vazio",
        'Clique em "Enviar"',
    ], "Agora você. Pause o vídeo e registre o container vazio."),

    # ---------------------------------------------------- 3 · Carregamento, lacre e porto
    capitulo("m13-c3-cartao", C3, 3, 3, "Carregamento, lacre e porto", "Os registros que fecham o container",
             "Por fim: carregamento, lacre e porto."),
    tela("m13-c2-carregamento", C3, "f2-m14-comex", inicio="/app/tasks", tarefa="Registrar o carregamento do container", passos=[
        mostrar("p1", 'Na hora de carregar, aparecem duas pendências: o check list de carga, que você aprende no próximo módulo, e o carregamento do container.',
                "main table tbody", cursor=False),
        *pelo_menu(("p2", "p2b", "p2c"), CARREGAMENTO, "Carregamento", "container_loaded", "/app/flow/production/loading"),
        {**digitar("p3", 'Escreva o resumo do carregamento: quantas caixas subiram, se houve avarias e as observações.', campo("container_loaded"),
                   "975 caixas, sem avarias.", rotulo="Check de carga", rotulo_lado="acima", resumo="Escreva o check de carga: caixas, avarias e observações",
                   acao_em={"apos": "carregamento:"}), "sim": False},
        anexar("p4", 'Escolha a foto ou o vídeo do carregamento.', arquivo("container_loaded"), "container-carregamento.jpg", rotulo="Arquivo", rotulo_lado="acima",
               resumo="Escolha a foto ou o vídeo do carregamento", acao_em="fim"),
        clicar("p5", 'E clique em "Enviar".', K + "container_loaded " + enviar("container_loaded"), rotulo="Enviar", rotulo_lado="direita",
               resumo='Clique em "Enviar" na linha do carregamento', espera=feito("container_loaded")),
        mostrar("p6", 'O registro fica enviado, aguardando a validação: o carregamento é o único do container que a Wellmix valida.', K + "container_loaded", pausa=0.6),
    ], cuidados=[
        {"erro": '"Recusado", com o motivo da Wellmix, na linha do carregamento.',
         "solucao": 'Leia o motivo, corrija (por exemplo, refaça a foto) e use "Enviar de novo" na mesma linha.'},
        {"erro": '"Conclua antes o passo anterior."',
         "solucao": "Os registros do container seguem uma ordem fixa. Envie o anterior primeiro."},
    ]),
    cuidado("m13-c2-cuidado", C3, "f2-m13-recusado", inicio="/app/flow/production/loading", antes=[
        pre("clicar", "main a[data-step-order-open]", {"url": "/app/flow/production/loading/", "seletor": K + "container_loaded", "rede": True}),
    ], passos=[
        mostrar("p1", 'Agora um cuidado. A Wellmix pode recusar o carregamento. Neste exemplo, ela recusou.', K + "container_loaded", foco=False),
        mostrar("p2", 'A linha mostra "Recusado" e o motivo: a foto está escura.', K + "container_loaded", cursor=False),
        mostrar("p3", 'Refaça a foto, escolha o arquivo novo e use "Enviar de novo", na mesma linha.', K + "container_loaded " + enviar("container_loaded"),
                rotulo="Enviar de novo", rotulo_lado="direita", pausa=0.6),
    ]),
    tela("m13-c2-lacre", C3, "f2-m13-lacre", inicio="/app/tasks", salvar="f2-m13-s4", tarefa="Registrar o lacre e a chegada ao porto", passos=[
        mostrar("p1", 'Com o carregamento validado, falta fechar o container. A pendência agora é a do lacre e do número do container.', linha("Lacre e número do container")),
        *pelo_menu(("p2", "p2b", "p2c"), CARREGAMENTO, "Carregamento", "container_sealed", "/app/flow/production/loading"),
        digitar("p3", 'Digite o número do container.', campo("container_sealed"), "WMXU4829135", rotulo="Nº do container", rotulo_lado="acima",
                resumo="Digite o número do container"),
        anexar("p4", 'Escolha a foto do lacre.', arquivo("container_sealed"), "container-lacre.jpg", rotulo="Arquivo", rotulo_lado="acima",
               resumo="Escolha a foto do lacre", acao_em="fim"),
        clicar("p5", 'E clique em "Enviar".', K + "container_sealed " + enviar("container_sealed"), rotulo="Enviar", rotulo_lado="direita",
               resumo='Clique em "Enviar" na linha do lacre', espera=feito("container_sealed")),
        mostrar("p6", 'Os quatro registros do Carregamento estão feitos. Falta a chegada do container lacrado ao porto, que fica no passo Embarque.',
                K + "container_sealed", foco=False),
        *pelo_menu(("p7", "p8", "p8b"), EMBARQUE, "Embarque", "container_at_port", "/app/flow/production/shipment", grupo=False),
        data("p9", 'Informe a data em que o container lacrado chegou ao porto.', campo("container_at_port"), 0, rotulo="Container lacrado no porto (data)",
             rotulo_lado="acima", resumo="Informe a data de chegada ao porto"),
        clicar("p10", 'E clique em "Enviar".', K + "container_at_port " + enviar("container_at_port"), rotulo="Enviar", rotulo_lado="direita",
               resumo='Clique em "Enviar" na linha do porto', espera=feito("container_at_port")),
        mostrar("p11", 'Pronto: o container está lacrado e no porto. Ficam os documentos do embarque, o assunto do próximo módulo.', K + "container_at_port", pausa=0.6),
    ]),
    sua_vez("m13-c2-suavez", C3, "Carregamento, lacre e porto", [
        "No carregamento, escreva o check de carga, escolha a foto e envie",
        "Espere a Wellmix validar o carregamento",
        "No lacre, digite o número do container, escolha a foto e envie",
        "No passo Embarque, informe a data de chegada ao porto",
    ], "Sua vez. Pause o vídeo e registre o carregamento de um container."),

    encerramento("m13-z9-resumo", 'Container lacrado e no porto', 'A solicitação, o booking e os registros do container.', [
        'Resumindo: você acompanha a Solicitação de Container e o booking do agente; no passo Carregamento, confirma o container vazio, registra o carregamento e o lacre; e no Embarque, a chegada ao porto. Só o carregamento espera a validação da Wellmix.',
        'Agora responda ao quiz deste módulo. No próximo, os documentos de carga, no passo Comex.',
    ]),
]

S, V, L, CU, LC = "m13-c1-solicitacao", "m13-c1-vazio", "m13-c2-carregamento", "m13-c2-cuidado", "m13-c2-lacre"
perguntas = [
    cenario("q1", "Quem reserva o navio", (S, "p6"),
            'Depois da inspeção aprovada, quem faz a reserva do navio, o booking?',
            ['Você, pelo portal', 'O agente de carga, pela Solicitação de Container que a Wellmix envia', 'O despachante', 'A companhia marítima, direto com você'], 1,
            'A Wellmix junta as cargas em containers cheios e envia a solicitação ao agente de carga, que responde o booking.'),
    cenario("q2", "A data de carregamento", (S, "p5"),
            'O que é a data de carregamento que o agente informa no booking?',
            ['A data do pagamento', 'O dia em que o container chega ao seu local de carga', 'A data da inspeção', 'A data de chegada ao Brasil'], 1,
            'É o dia em que o container vai até você. A data do container vazio já vem preenchida com ela.'),
    cenario("q3", "A data do container vazio", (V, "p4"),
            'A data do container vazio já veio preenchida, mas o container chegou um dia depois. O que fazer?',
            ['Enviar assim mesmo', 'Corrigir a data antes de clicar em "Enviar"', 'Esperar a Wellmix corrigir', 'Pular para o carregamento'], 1,
            'A data vem do booking. Se o container chegou em outro dia, corrija antes de enviar.'),
    cenario("q4", "Arquivo do container vazio", (V, "p8"),
            'Você já enviou a foto do container vazio e quer mandar um vídeo pelo "Enviar de novo". O que acontece?',
            ['Os dois arquivos ficam guardados', 'O vídeo substitui a foto: o registro guarda um arquivo só', 'O portal recusa o vídeo', 'O passo volta a pendente'], 1,
            'O registro do container vazio guarda um único arquivo. Enviar de novo troca o anterior.'),
    clique("q5", "Check de carga", (L, "p3"),
           'Você vai registrar o carregamento. Clique no campo onde escreve o resumo: caixas, avarias e observações.',
           'O campo do check de carga fica na linha do carregamento, junto do arquivo e do botão "Enviar".'),
    cenario("q6", "Carregamento recusado", (CU, "p3"),
            'A linha do carregamento mostra "Recusado: Foto escura". O que fazer?',
            ['Esperar a Wellmix validar', 'Refazer a foto, escolher o arquivo novo e usar "Enviar de novo"', 'Pular para o lacre', 'Abrir outro pedido'], 1,
            'O motivo aparece na linha. Corrija e reenvie: o lacre só abre com o carregamento validado.'),
    cenario("q7", "Quem valida o quê", (L, "p6"),
            'Dos registros do container, qual a Wellmix precisa validar?',
            ['A data do container vazio', 'O carregamento', 'O lacre', 'A chegada ao porto'], 1,
            'Só o carregamento é validado pela Wellmix. Os outros ficam concluídos quando você envia.'),
    cenario("q8", "Onde fica a chegada ao porto", (LC, "p6"),
            'O container foi lacrado. Onde você informa a data em que ele chegou ao porto?',
            ['No passo Carregamento, junto com o lacre', 'No passo Embarque, pela pendência do container no porto', 'Na Conta corrente', 'No BL'], 1,
            'O lacre fecha o Carregamento. A chegada ao porto fica no passo Embarque.'),
]

MODULO = {"modulo": {"id": 13, "titulo": 'Container na origem'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
