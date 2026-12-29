# Fornecedor · Módulo 7 · Amostragem
# Tarefa T5 do levantamento: fotos e vídeos da amostra e a nova rodada quando a amostra é
# reprovada. Desde 10/12/2026 (dono, #955) a amostragem corre só durante a Pre-order, antes da
# decisão da Wellmix: o quadro aparece na tela do produto (sem pendência própria) e a aprovação
# do item a encerra. Dados: pontos f2-m5-base e f2-m5-reprovada (`_demo/e2e/caminho-consulta.spec.ts`).
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Enviar a amostragem"
C2 = "2 · Amostra reprovada: nova rodada"

ARQUIVO = "[data-sampling-upload] input[type=file]"
BOTAO = "[data-sampling-upload] [data-file-button], [data-sampling-upload] [data-photo-button]"
DA_RODADA = "[data-sampling-file]:not(details [data-sampling-file])"
ROW = lambda nome: f'[data-supplier-table-row]:has-text("{nome}") '  # noqa: E731
ABRIR_LISTA = "main a[data-supplier-request-open]"
VAI_PRODUTO = {"url": "view=item", "seletor": "#amostragem", "rede": True}
AVISO = sel("[data-notification-open]", "amostra reprovada")
NO_COPO = [pre("clicar", ABRIR_LISTA, {"url": "/app/supplier-requests/[^/?]+$", "rede": True}),
           pre("clicar", ROW("Glass cup") + "[data-supplier-table-open]", VAI_PRODUTO)]

cenas = [
    abertura("m7-a0-abertura", "Fornecedor", "Amostragem", 7, [
        'Antes de decidir um item da Pre-order, a Wellmix pode pedir uma amostra. Aqui você aprende a enviar a amostragem: as fotos e os vídeos da amostra.',
        'E descobre o que fazer quando a amostra é reprovada.',
    ]),

    # ------------------------------------------------------ 1 · Enviar a amostragem
    capitulo("m7-c1-cartao", C1, 1, 2, "Enviar a amostragem", "Fotos e vídeos da amostra do item",
             "Para começar: como enviar a amostragem."),
    tela("m7-c1-enviar", C1, "f2-m5-base", salvar="f2-m5-s1", tarefa="Enviar a amostragem", passos=[
        mostrar("p1", 'Você respondeu à Pre-order do pote e do copo. Antes de decidir, a Wellmix quer ver uma amostra de cada um. Esse pedido não aparece nas Pendências: ele aparece na própria Pre-order.',
                "main", foco=False),
        clicar("p2", 'No menu, abra o grupo "Meus books".', sel("aside button", "Meus books"), rotulo="Meus books",
               resumo='No menu, abra "Meus books"', espera={"seletor": "aside a[href='/app/supplier-requests']"}),
        clicar("p2b", 'E clique em "Pre-orders".', "aside a[href='/app/supplier-requests']", rotulo="Pre-orders",
               resumo='Clique em "Pre-orders"', espera={"url": "/app/supplier-requests$", "rede": True}),
        clicar("p2c", 'A Pre-order número 1 está respondida, esperando a Wellmix. Abra pelo ícone no fim da linha.', ABRIR_LISTA,
               alvo_visual=linha("Glass jar"), resumo="Abra a Pre-order pelo ícone de abrir",
               espera={"url": "/app/supplier-requests/[^/?]+$", "rede": True}),
        clicar("p2d", 'Comece pelo pote: use o ícone "Abrir produto" da linha dele.', ROW("Glass jar") + "[data-supplier-table-open]",
               rotulo="Abrir produto", rotulo_lado="acima", resumo='Clique no ícone "Abrir produto"', espera=VAI_PRODUTO, zoom=1.4),
        mostrar("p3", 'Desça até o quadro "Amostragem", no fim da tela. Ele aparece quando a Wellmix pede a amostra. O selo mostra "Esperando a amostra" e a rodada.', "#amostragem", foco=False),
        mostrar("p4", 'A amostra é a do item, feita em impressora 3D. Você manda fotos e vídeos dela, mostrando detalhes, medidas e encaixes. A amostra física não é enviada. E não precisa esperar a decisão da Wellmix.',
                texto("A amostra física não é enviada.")),
        anexar("p5", 'Use o botão "Adicionar foto ou vídeo" e escolha o primeiro arquivo. Vai um arquivo de cada vez.', ARQUIVO, "amostra-3d-frente.jpg",
               alvo_visual=BOTAO, rotulo="Adicionar foto ou vídeo", rotulo_lado="acima", resumo='Clique em "Adicionar foto ou vídeo" e escolha a foto',
               acao_em="fim", espera={"seletor": DA_RODADA, "rede": True}),
        mostrar("p6", 'A foto entrou na lista da rodada.', DA_RODADA),
        anexar("p7", 'Adicione a outra foto do mesmo jeito.', ARQUIVO, "amostra-3d-tampa.jpg", alvo_visual=BOTAO, rotulo="Adicionar foto ou vídeo",
               rotulo_lado="acima", resumo="Adicione a segunda foto", acao_em="fim", espera={"seletor": DA_RODADA + " >> nth=1", "rede": True}),
        anexar("p8", 'E também o vídeo da amostra.', ARQUIVO, "amostra-3d-video.mp4", alvo_visual=BOTAO, rotulo="Adicionar foto ou vídeo",
               rotulo_lado="acima", resumo="Adicione o vídeo", acao_em="fim", espera={"seletor": DA_RODADA + " >> nth=2", "rede": True}),
        mostrar("p9", 'Se escolher o arquivo errado, use o xis ao lado dele para tirar da lista.', sel(DA_RODADA + " button", n=0), zoom=1.3),
        {**digitar("p10", 'Se quiser, escreva uma observação para a Wellmix.', '[data-sampling-submit-form] textarea[name="note"]',
                   "Amostra em impressora 3D, com a tampa preta.", rotulo="Observação para a Wellmix (opcional)", rotulo_lado="acima", resumo="Se quiser, escreva uma observação", acao_em={"apos": "quiser"}, pausa=0.4), "sim": False},
        clicar("p11", 'Com tudo na lista, clique em "Enviar para a validação".', "[data-sampling-submit]", rotulo="Enviar para a validação",
               rotulo_lado="direita", resumo='Clique em "Enviar para a validação"', espera={"seletor": "[data-sampling=submitted]", "rede": True}),
        mostrar("p12", 'Enviada. O selo agora diz "Esperando a validação da Wellmix". Ela confere e avisa você. Se o item veio do book de um GP, quem valida a amostra também pode ser o próprio GP.', texto("Esperando a validação da Wellmix"), rotulo="Situação", rotulo_lado="abaixo"),
        mostrar("p13", 'Faça o mesmo no copo. Atenção: a amostragem só corre enquanto a Pre-order está em negociação. Quando a Wellmix aprova o item, ela se encerra.',
                "#amostragem", foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": '"Envie uma foto (JPG, PNG, HEIC) ou um vídeo (MP4, MOV)."',
         "solucao": "A amostragem só aceita foto e vídeo. O arquivo não entrou na lista: escolha uma foto ou um vídeo."},
        {"erro": '"Arquivo acima de 50 MB. Grave um vídeo mais curto."',
         "solucao": "Cada arquivo pode ter até 50 MB. Grave um vídeo mais curto e adicione de novo."},
    ]),
    cuidado("m7-c1-cuidado", C1, "f2-m5-s1", inicio="/app/supplier-requests", antes=NO_COPO, passos=[
        mostrar("p1", 'Agora um cuidado, na amostra do copo, que ainda falta enviar. A amostragem aceita foto e vídeo. Documento não entra.', "#amostragem", foco=False),
        anexar("p2", 'Veja o que acontece se eu escolher um PDF.', ARQUIVO, "faca-caixa-pote-1500ml.pdf", alvo_visual=BOTAO, acao_em="fim",
               espera={"url": "error=", "rede": True}),
        mostrar("p3", 'O portal pede uma foto ou um vídeo, e nada entra na lista.', texto("Envie uma foto")),
        mostrar("p4", 'Outro limite: cada arquivo pode ter até cinquenta megas. Se o vídeo passar disso, grave um mais curto.',
                texto("50 MB"), pausa=0.6),
    ]),
    sua_vez("m7-c1-suavez", C1, "Enviar a amostragem", [
        'Em "Pre-orders", abra a Pre-order e clique no ícone "Abrir produto"',
        'No quadro "Amostragem", clique em "Adicionar foto ou vídeo" e escolha um arquivo de cada vez',
        "Confira a lista da rodada",
        'Clique em "Enviar para a validação"',
    ], "Agora é com você: pause o vídeo e envie uma amostragem."),

    # ------------------------------------------ 2 · Amostra reprovada: nova rodada
    capitulo("m7-c2-cartao", C2, 2, 2, "Amostra reprovada: nova rodada", "Ler o motivo e enviar de novo",
             "Agora: quando a amostra é reprovada."),
    tela("m7-c2-rodada", C2, "f2-m5-reprovada", tarefa="Enviar a nova rodada de uma amostra reprovada", passos=[
        mostrar("p1", 'A Wellmix confere cada amostra. Você enviou também a do copo. A do pote foi aprovada. A do copo voltou, e o aviso chega no sino.',
                "header a[href='/app/notifications']", rotulo="Avisos", rotulo_lado="esquerda"),
        clicar("p2", 'Clique no sino.', "header a[href='/app/notifications']", resumo="Clique no sino", espera={"url": "/app/notifications", "rede": True}),
        mostrar("p2b", 'O aviso "amostra reprovada, envie de novo" já traz o motivo.', sel("main tr", "amostra reprovada")),
        clicar("p2c", 'Na linha dele, clique em "Resolver".', AVISO, rotulo="Resolver", rotulo_lado="esquerda",
               resumo='No aviso "amostra reprovada", clique em "Resolver"', espera=VAI_PRODUTO),
        mostrar("p3", 'O selo avisa: amostra reprovada, envie de novo.', texto("Amostra reprovada: envie de novo"), zoom=1.3),
        mostrar("p4", 'E o motivo vem escrito no quadro. Aqui, a borda veio lascada em duas peças, e a Wellmix pede fotos de outra peça.', texto("A borda veio lascada em duas peças.")),
        mostrar("p5", 'O portal abriu a rodada 2.', texto("Rodada 2"), zoom=1.3),
        mostrar("p5b", 'O arquivo da primeira rodada fica guardado em "Rodadas anteriores".', texto("Rodadas anteriores")),
        anexar("p6", 'Adicione as fotos de outra peça, com o mesmo botão. Primeiro, a da borda.', ARQUIVO, "amostra-copo-borda.jpg", alvo_visual=BOTAO, rotulo="Adicionar foto ou vídeo",
               rotulo_lado="acima", resumo='Clique em "Adicionar foto ou vídeo" e escolha a foto da borda', acao_em="fim",
               espera={"seletor": DA_RODADA, "rede": True}),
        anexar("p6b", 'Depois, a do fundo.', ARQUIVO, "amostra-copo-fundo.jpg", alvo_visual=BOTAO, rotulo="Adicionar foto ou vídeo",
               rotulo_lado="acima", resumo="Adicione a foto do fundo", acao_em="fim", espera={"seletor": DA_RODADA + " >> nth=1", "rede": True}),
        clicar("p7", 'E clique em "Enviar para a validação".', "[data-sampling-submit]", rotulo="Enviar para a validação", rotulo_lado="direita",
               resumo='Clique em "Enviar para a validação"', espera={"seletor": "[data-sampling=submitted]", "rede": True}),
        mostrar("p8", 'Pronto: a rodada 2 foi para a validação.', texto("Esperando a validação da Wellmix")),
        mostrar("p9", 'Quando a Wellmix aprovar, o selo passa a dizer "Amostra aprovada", e ela decide o item. Com o item aprovado, a amostragem se encerra.',
                "#amostragem", foco=False, pausa=0.6),
    ]),
    sua_vez("m7-c2-suavez", C2, "Enviar a nova rodada", [
        'No sino, ache o aviso "amostra reprovada" e clique em "Resolver"',
        'Leia o motivo no quadro "Amostragem"',
        'Adicione os arquivos que faltaram em "Adicionar foto ou vídeo"',
        'Clique em "Enviar para a validação"',
    ], "Sua vez. Pause o vídeo e envie a nova rodada de uma amostra."),

    encerramento("m7-z9-resumo", "Amostragem em dia", "Enviar fotos e vídeos, ler o motivo da reprovação e mandar a nova rodada.", [
        'Resumindo: quando a Wellmix pede a amostra, você envia fotos e vídeos pelo quadro "Amostragem", na tela do produto, sem esperar a decisão. Se ela for reprovada, você lê o motivo e envia a nova rodada.',
        'Agora responda ao quiz deste módulo. No próximo, chega o pedido de compra.',
    ]),
]

E, CU, RO = "m7-c1-enviar", "m7-c1-cuidado", "m7-c2-rodada"
perguntas = [
    cenario("q1", "Onde a amostragem aparece", (E, "p3"),
            'A Wellmix quer ver uma amostra do pote antes de decidir. Onde você encontra esse pedido?',
            ['Numa linha própria das Pendências', 'Na tela do produto da Pre-order, no quadro "Amostragem"', 'Na Conta corrente', 'No pedido de compra'], 1,
            'A amostragem corre durante a Pre-order: o quadro "Amostragem" aparece na tela do produto. Hoje ele não gera pendência.'),
    cenario("q9", "Esperar a decisão?", (E, "p4"),
            'O quadro "Amostragem" apareceu no pote, que você já respondeu. Precisa esperar a Wellmix aprovar o item para enviar a amostra?',
            ['Sim, só depois da aprovação', 'Não: envie já; a amostragem corre enquanto a Pre-order está em negociação', 'Só depois do contrato', 'Só depois do sinal'], 1,
            'Envie sem esperar. Quando a Wellmix aprova o item, a amostragem se encerra.'),
    cenario("q10", "Quem valida a amostra do book do GP", (E, "p12"),
            'O pote veio do book de um GP e você enviou a amostragem. Quem pode validar essa amostra?',
            ['Só a Wellmix', 'A Wellmix ou o próprio GP do book', 'Outro fornecedor', 'Ninguém: ela é aprovada sozinha'], 1,
            'No book do GP, o GP valida a amostra dos itens dele, e a Wellmix continua podendo validar.'),
    cenario("q2", "O que é a amostragem", (E, "p4"),
            'O que você envia na amostragem?',
            ['A amostra física, pelo correio', 'Fotos e vídeos da amostra do item, pelo portal', 'A planilha do book', 'O contrato assinado'], 1,
            'Você envia fotos e vídeos da amostra feita em impressora 3D. A amostra física não é enviada.'),
    clique("q3", "Adicionar um arquivo à rodada", (E, "p5"),
           'Você está no quadro "Amostragem" e quer subir a primeira foto. Clique no lugar certo.',
           'O botão "Adicionar foto ou vídeo" sobe um arquivo de cada vez; cada um aparece na lista da rodada.'),
    cenario("q4", "Passos para enviar a amostragem", (E, "p2d"),
            "Como você sobe as fotos e o vídeo da amostragem?",
            ["Um arquivo de cada vez e, no fim, clica em \"Enviar para a validação\"", "Todos juntos num .zip", "Por e-mail à Wellmix", "No chat do produto"],
            0,
            'Abra a Pre-order e o produto, suba os arquivos um a um no quadro "Amostragem" e só então envie para a validação.'),
    cenario("q5", "Arquivo recusado na amostragem", (CU, "p3"),
            'Você escolheu um PDF na amostragem e o portal respondeu: "Envie uma foto (JPG, PNG, HEIC) ou um vídeo (MP4, MOV)". O que fazer?',
            ['Enviar para a validação assim mesmo', 'Escolher uma foto ou um vídeo: o PDF não entrou na lista', 'Mandar o PDF pela Conta corrente', 'Esperar a Wellmix liberar'], 1,
            'A amostragem só aceita foto e vídeo, com até 50 MB por arquivo. O que é recusado não entra na lista.'),
    cenario("q6", "Amostra reprovada", (RO, "p4"),
            'Chegou no sino o aviso "amostra reprovada, envie de novo". Qual é o primeiro passo?',
            ['Enviar as mesmas fotos de novo', 'Abrir o aviso e ler o motivo escrito no quadro "Amostragem"', 'Recusar a Pre-order', 'Esperar a Wellmix abrir outra Pre-order'], 1,
            'O motivo da reprovação vem escrito no quadro. É ele que diz o que falta na nova rodada.'),
    cenario("q7", "Arquivos da rodada anterior", (RO, "p5b"),
            'O portal abriu a rodada 2 da amostra. O que aconteceu com os arquivos da rodada 1?',
            ['Foram apagados', 'Ficam guardados em "Rodadas anteriores"', 'Foram enviados de novo sozinhos', 'Voltaram para o book'], 1,
            'Cada rodada guarda os seus arquivos. Os das rodadas anteriores ficam em "Rodadas anteriores", para consulta.'),
    clique("q8", "Enviar a nova rodada", (RO, "p7"),
           'As fotos que faltavam já estão na lista da rodada 2. Clique no botão que manda a rodada para a Wellmix.',
           '"Enviar para a validação" manda a rodada. O selo passa a "Esperando a validação da Wellmix".'),
]

MODULO = {"modulo": {"id": 7, "titulo": "Amostragem"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
