# Fornecedor · Módulo 11 · Relatório de inspeção
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Relatório de inspeção'
C2 = '2 · Vídeo e declaração'
C3 = '3 · Produto reprovado'
PLANO = "[data-production-plan] "
ABRIR_PEDIDO = abrir_na_linha("Pedido #2: Inspeção")
ABRIR_RELATORIO = abrir_na_linha("Preencher o relatório de inspeção")
ABRIR_CORRIGIR = abrir_na_linha("Corrigir o relatório de inspeção")
NO_PEDIDO = {"url": "/app/orders/[^/?#]+", "rede": True}
NA_INSPECAO = {"url": "/app/flow/production/inspection/", "rede": True}
AVISO_PRODUCAO = sel("[data-notification-open]", "produção liberada")
ABA_OPERACAO = 'button[data-tab="order-tab-operation"]'
PELA_LISTA = [pre("clicar", sel("aside button", "Pedido"), {"seletor": "aside a[href='/app/flow/order/orders']"}),
              pre("clicar", "aside a[href='/app/flow/order/orders']", {"url": "/app/flow/order/orders", "rede": True}),
              pre("clicar", "main a[data-flow-orders-list]", {"url": "/app/orders$", "rede": True}),
              pre("clicar", sel("main table tbody tr a", n=0), {"url": "/purchase-order", "rede": True}),
              pre("clicar", sel("main a", "Etapas e pendências do pedido"), NO_PEDIDO),
              pre("clicar", 'button[data-tab="order-tab-operation"]', {"seletor": "[data-production-plan]"})]
ATE_O_CARTAO = [pre("clicar", "header a[href='/app/notifications']", {"url": "/app/notifications", "rede": True}),
                pre("clicar", AVISO_PRODUCAO, NO_PEDIDO), pre("clicar", ABA_OPERACAO, {"seletor": "[data-production-plan]"})]
LINHA = "[data-inspection-sheet-row] "
VIDEO = 'li[data-flow-order-requirement="production_video"] '
DECLARACAO = sel("li[data-flow-order-requirement]", "Produto conforme o pedido")
CORRECAO = "Trocamos o molde da tampa."


def foto(id, fala, slot, arquivo, rotulo, **kw):
    """Uma foto do relatório: o "+" do grupo; o envio é na hora e a miniatura aparece."""
    return anexar(id, fala, f'{LINHA}[data-inspection-add="{slot}"] input[type=file]', arquivo,
                  alvo_visual=f'{LINHA}[data-inspection-add="{slot}"]', rotulo=rotulo, rotulo_lado="acima", acao_em="fim",
                  espera={"seletor": f'{LINHA}[data-inspection-slot="{slot}"] [data-inspection-photo]', "rede": True}, **kw)


def campo(nome):
    return f'{LINHA}input[name^="{nome}_"]'

cenas = [
    abertura("m11-a0-abertura", "Fornecedor", 'Relatório de inspeção', 11, [
        'Com a produção pronta, vem a inspeção. Ela é um relatório por produto, com fotos e dados, mais o vídeo da produção e a sua declaração.',
        'Você também aprende a corrigir um produto que a Wellmix reprovou.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # --------------------------------------------------------- 1 · Relatório de inspeção
    capitulo("m11-c1-cartao", C1, 1, 3, "Relatório de inspeção", "Fotos e dados de cada produto do pedido",
             "Agora: o relatório de inspeção."),
    tela("m11-c1-relatorio", C1, "f2-m7-relatorio", salvar="f2-m7-s2", tarefa="Preencher e enviar o relatório de inspeção", passos=[
        mostrar("p1", 'Quando a Wellmix aprova a pré-produção, chega a pendência "Preencher o relatório de inspeção". O relatório tem uma linha por produto do pedido.',
                linha("Preencher o relatório de inspeção")),
        clicar("p2", 'Na linha dela, clique no ícone de abrir.', ABRIR_RELATORIO, alvo_visual=linha("Preencher o relatório de inspeção"),
               resumo='Em Pendências, abra "Preencher o relatório de inspeção"', espera=NA_INSPECAO),
        mostrar("p3", 'No alto, "Como anda a inspeção deste pedido": primeiro o relatório por produto, depois o vídeo e a declaração, e por fim a validação da Wellmix.',
                "[data-inspection-walk]", foco=False),
        mostrar("p4", 'Mais abaixo, o relatório. Fundo branco: o portal já tem o dado. Campo aberto: você informa. Em amarelo: ainda falta.',
                texto("Fundo branco: o portal já tem o dado.")),
        foto("p5", 'As fotos vão por grupo. Primeiro, o item dentro da embalagem: clique no mais de "Frente" e escolha a foto. Ela sobe na hora.',
             "packed_front", "inspecao-com-embalagem.jpg", "Frente", resumo='No grupo "Item dentro da embalagem", envie a foto da frente'),
        foto("p6", 'Do mesmo jeito, o verso,', "packed_back", "inspecao-com-embalagem.jpg", "Verso", resumo="Envie a foto do verso"),
        foto("p7", 'e as laterais.', "packed_sides", "inspecao-com-embalagem.jpg", "Laterais", resumo="Envie a foto das laterais"),
        foto("p8", 'Depois, o item fora da embalagem. O sortimento, com cada variação, é opcional.', "unpacked", "inspecao-sem-embalagem.jpg",
             "Item fora da embalagem", resumo="Envie a foto do item fora da embalagem"),
        foto("p9", 'Na balança: uma foto sem a embalagem,', "scale_unpacked", "inspecao-na-balanca.jpg", "Sem a embalagem, na balança",
             resumo="Envie a foto na balança, sem a embalagem"),
        foto("p10", 'e outra com a embalagem, com o peso à vista.', "scale_packed", "inspecao-na-balanca.jpg", "Com a embalagem, na balança",
             resumo="Envie a foto na balança, com a embalagem"),
        foto("p11", 'A caixa master na balança,', "master_scale", "inspecao-na-balanca.jpg", "Caixa master na balança",
             resumo="Envie a foto da caixa master na balança"),
        foto("p12", 'e as marcações da caixa, as shipping marks.', "master_marks", "inspecao-com-embalagem.jpg", "Marcações da caixa",
             resumo="Envie a foto das marcações da caixa"),
        foto("p13", 'Por último, o item sem fundo, em PNG ou PSD.', "cutout", "pote-1500ml-sem-fundo.png", "Enviar PNG ou PSD",
             resumo="Envie o arquivo sem fundo, em PNG ou PSD"),
        mostrar("p14", 'Agora os dados. As medidas do produto já estão no portal, em fundo branco: só confira.', campo("m_productLengthCm"),
                rotulo="Medido, se diferente", rotulo_lado="abaixo"),
        digitar("p15", 'Se o que você mediu for diferente, escreva no campo de baixo, "Medido, se diferente". Aqui, a altura deu vinte e seis centímetros.',
                campo("m_productHeightCm"), "26", rotulo="Medido, se diferente", rotulo_lado="abaixo",
                resumo='Se a medida for diferente, escreva em "Medido, se diferente"'),
        digitar("p16", 'Os campos abertos são seus. As medidas da embalagem: comprimento,', campo("packLengthCm"), "13",
                rotulo="Comprimento da embalagem (cm)", rotulo_lado="acima", resumo="Digite as medidas da embalagem"),
        digitar("p17", 'largura', campo("packWidthCm"), "13", rotulo="Largura da embalagem (cm)", rotulo_lado="acima", resumo="Digite a largura"),
        digitar("p18", 'e altura.', campo("packHeightCm"), "27", rotulo="Altura da embalagem (cm)", rotulo_lado="acima", resumo="Digite a altura"),
        digitar("p19", 'O código de barras da peça, o EAN-13,', campo("ean13"), "7891234567895", rotulo="EAN-13", rotulo_lado="acima",
                resumo="Digite o EAN-13"),
        digitar("p20", 'As medidas da caixa master: comprimento,', campo("masterLengthCm"), "50",
                rotulo="Comprimento da master (cm)", rotulo_lado="acima", resumo="Digite as medidas da caixa master"),
        digitar("p20b", 'largura', campo("masterWidthCm"), "38", rotulo="Largura da master (cm)", rotulo_lado="acima", resumo="Digite a largura"),
        digitar("p20c", 'e altura.', campo("masterHeightCm"), "28", rotulo="Altura da master (cm)", rotulo_lado="acima", resumo="Digite a altura"),
        digitar("p20d", 'Este pote tem caixa inner, então as medidas dela também: comprimento,', campo("innerLengthCm"), "38",
                rotulo="Comprimento da inner (cm)", rotulo_lado="acima", resumo="Digite as medidas da caixa inner"),
        digitar("p20e", 'largura', campo("innerWidthCm"), "26", rotulo="Largura da inner (cm)", rotulo_lado="acima", resumo="Digite a largura"),
        digitar("p20f", 'e altura.', campo("innerHeightCm"), "27", rotulo="Altura da inner (cm)", rotulo_lado="acima", resumo="Digite a altura"),
        mostrar("p20g", 'O DUN-14 das caixas você não digita: o Sankhya gera, e a coluna só mostra o código que veio de lá.',
                f'{LINHA}[data-inspection-field="dun14Master"]', rotulo="DUN-14", rotulo_lado="acima"),
        digitar("p21", 'Os pesos da caixa master: o bruto,', campo("grossMasterKg"), "9,2", rotulo="Peso bruto da caixa master (kg)",
                rotulo_lado="acima", resumo="Digite o peso bruto da caixa master"),
        digitar("p22", 'e o líquido.', campo("netMasterKg"), "7,44", rotulo="Peso líquido da caixa master (kg)", rotulo_lado="acima",
                resumo="Digite o peso líquido da caixa master"),
        clicar("p23", 'Tudo preenchido? Clique em "Salvar e enviar para validação". Se ainda falta algo, "Salvar" guarda o que já está feito.',
               "[data-inspection-sheet-submit]", rotulo="Salvar e enviar para validação", rotulo_lado="acima",
               resumo='Clique em "Salvar e enviar para validação"', espera={"url": "sheetDone=submitted", "rede": True}),
        mostrar("p24", 'Relatório enviado. Depois de enviada, a linha só muda se a Wellmix devolver.', LINHA.strip(), pausa=0.6),
    ], cuidados=[
        {"erro": 'A linha não foi enviada e continua com campos em amarelo',
         "solucao": 'Só vão as linhas completas: todas as fotos obrigatórias e todos os dados. Complete o que está em amarelo e clique de novo em "Salvar e enviar para validação".'},
    ]),
    cuidado("m11-c1-cuidado", C1, "f2-m7-relatorio", antes=[pre("clicar", ABRIR_RELATORIO, NA_INSPECAO)], passos=[
        mostrar("p1", 'Agora um cuidado. Só vai para a Wellmix a linha completa: todas as fotos obrigatórias e todos os dados.', LINHA.strip(), foco=False),
        foto("p2", 'Vou mandar só a foto da frente.', "packed_front", "inspecao-com-embalagem.jpg", "Frente"),
        clicar("p3", 'E tento enviar assim mesmo.', "[data-inspection-sheet-submit]", espera={"url": "error=inspection_sheet_incomplete", "rede": True}),
        mostrar("p4", 'O portal avisa: nenhuma linha está completa. O que foi digitado ficou gravado, nada se perde.',
                texto("Nenhuma linha está completa")),
        mostrar("p5", 'O que falta continua em amarelo. Complete e envie de novo.', f'{LINHA}[data-inspection-slot="packed_back"]',
                rotulo="Falta", rotulo_lado="acima", pausa=0.6),
    ]),
    sua_vez("m11-c1-suavez", C1, "Preencher o relatório de inspeção", [
        'Em Pendências, abra "Preencher o relatório de inspeção"',
        'Envie as fotos de cada grupo pelo "+"',
        'Confira os dados do portal e, se o medido for diferente, escreva em "Medido, se diferente"',
        'Preencha a embalagem, o EAN-13, o DUN-14 e os pesos da caixa master',
        'Clique em "Salvar e enviar para validação"',
    ], "Sua vez. Pause o vídeo e preencha o relatório de inspeção de um produto."),

    # ------------------------------------------------------------ 2 · Vídeo e declaração
    capitulo("m11-c2-cartao", C2, 2, 3, "Vídeo e declaração", "O vídeo da produção e a declaração de conformidade",
             "Agora: o vídeo da produção e a declaração."),
    tela("m11-c2-video", C2, "f2-m7-s2", salvar="f2-m7-s3", tarefa="Enviar o vídeo e declarar a conformidade", passos=[
        clicar("p0", 'O vídeo e a declaração ficam na mesma tela da Inspeção. No menu, abra o grupo "Produção".', sel("aside button", "Produção"),
               resumo='No menu, abra "Produção"', espera={"seletor": "aside a[href='/app/flow/production/inspection']"}),
        clicar("p0b", 'Clique em "Inspeção".', "aside a[href='/app/flow/production/inspection']", resumo='Clique em "Inspeção"',
               espera={"url": "/app/flow/production/inspection$", "rede": True}),
        clicar("p1", 'A lista mostra uma linha por pedido, com a próxima ação: o vídeo da produção do pedido número 2. Abra pelo ícone no fim da linha.',
               "main a[data-step-order-open]", rotulo="Abrir o pedido no passo", rotulo_lado="esquerda",
               resumo='Na linha do pedido, clique no ícone "Abrir o pedido no passo"', espera=NA_INSPECAO),
        anexar("p2", 'Em "Vídeo da produção", use "Escolher arquivo" e mande o vídeo da linha de produção.', VIDEO + 'input[aria-label="Escolher arquivo"]',
               "producao-video.mp4", alvo_visual=VIDEO + "[data-file-button]", rotulo="Escolher arquivo", rotulo_lado="esquerda",
               resumo='Em "Vídeo da produção", escolha o vídeo', acao_em="fim", espera={"some": VIDEO.strip(), "rede": True}),
        mostrar("p3", 'Com o relatório e o vídeo enviados, a declaração "Produto conforme o pedido" fica liberada.', DECLARACAO),
        clicar("p4", 'Confira o produto e clique em "Confirmar".', sel("button[type=submit]", dentro=DECLARACAO), rotulo="Confirmar",
               rotulo_lado="esquerda", resumo='Na declaração "Produto conforme o pedido", clique em "Confirmar"',
               espera={"some": 'li[data-step-action="open"]:has-text("Produto conforme o pedido")', "rede": True}),
        mostrar("p5", 'Declaração feita: as duas ações foram para a tabela "Já feito". Agora a Wellmix valida cada produto: aprova, devolve uma linha para correção ou reprova o produto.',
                "[data-inspection-walk]", foco=False, pausa=0.6),
    ]),
    sua_vez("m11-c2-suavez", C2, "Vídeo e declaração", [
        'Em "Produção", "Inspeção", abra o pedido pelo ícone no fim da linha',
        'Em "Vídeo da produção", escolha o vídeo',
        'Na declaração "Produto conforme o pedido", clique em "Confirmar"',
    ], "Agora você. Pause, envie o vídeo da produção e faça a declaração."),

    # ------------------------------------------------------------ 3 · Produto reprovado
    capitulo("m11-c3-cartao", C3, 3, 3, "Produto reprovado", "Ler o motivo, corrigir e enviar de novo",
             "Por fim: quando a Wellmix reprova o produto."),
    tela("m11-c3-reprovado", C3, "f2-m7-reprovado", tarefa="Corrigir um produto reprovado na inspeção", passos=[
        mostrar("p1", 'Se a Wellmix reprova o produto, chega a pendência "Corrigir o relatório de inspeção".', linha("Corrigir o relatório de inspeção")),
        clicar("p2", 'Na linha dela, clique no ícone de abrir.', ABRIR_CORRIGIR, alvo_visual=linha("Corrigir o relatório de inspeção"),
               resumo='Em Pendências, abra "Corrigir o relatório de inspeção"', espera=NA_INSPECAO),
        mostrar("p3", 'Na linha do produto, o motivo: tampa com rebarba em três das vinte peças conferidas.', texto("Devolvido pela Wellmix:")),
        mostrar("p4", 'Repare: o vídeo e a declaração também voltaram para pendente. Depois da correção, você faz os dois de novo.', VIDEO.strip()),
        digitar("p5", 'Primeiro, corrija na fábrica. Depois, no campo "O que foi corrigido no produto", conte o que foi feito.',
                "[data-inspection-sheet-fix]", CORRECAO, rotulo="O que foi corrigido no produto", rotulo_lado="acima",
                resumo='Em "O que foi corrigido no produto", descreva a correção'),
        mostrar("p6", 'Se uma foto mudou, troque: a lixeira tira a antiga e o mais acrescenta a nova.', f'{LINHA}[data-inspection-slot="packed_front"]'),
        clicar("p7", 'E clique em "Salvar e enviar para validação".', "[data-inspection-sheet-submit]", rotulo="Salvar e enviar para validação",
               rotulo_lado="acima", resumo='Clique em "Salvar e enviar para validação"', espera={"url": "sheetDone=submitted", "rede": True}),
        mostrar("p8", 'Relatório reenviado. Agora mande o vídeo de novo e confirme a declaração, como no capítulo anterior.', "[data-inspection-walk]",
                foco=False, pausa=0.6),
    ]),
    sua_vez("m11-c3-suavez", C3, "Corrigir um produto reprovado", [
        'Em Pendências, abra "Corrigir o relatório de inspeção"',
        'Leia o motivo na linha do produto',
        'Descreva a correção em "O que foi corrigido no produto" e troque as fotos que mudaram',
        'Clique em "Salvar e enviar para validação"',
        'Envie o vídeo de novo e confirme a declaração',
    ], "Agora você. Pause o vídeo e corrija um produto reprovado."),

    encerramento("m11-z9-resumo", 'Inspeção em dia', 'Relatório por produto, vídeo, declaração e a correção.', [
        'Resumindo: você preenche o relatório de inspeção de cada produto, manda o vídeo da produção e confirma a declaração.',
        'Se a Wellmix reprovar, você corrige, conta o que fez e envia de novo. Agora responda ao quiz deste módulo.',
    ]),
]

perguntas = [
    cenario("q3", "As cores do relatório", ("m11-c1-relatorio", "p4"),
            'No relatório de inspeção, um campo está em amarelo. O que isso quer dizer?',
            ['Que o portal já tem o dado', 'Que ainda falta: você precisa preencher', 'Que a Wellmix reprovou', 'Que é opcional'], 1,
            'Fundo branco: o portal já tem. Campo aberto: você informa. Amarelo: ainda falta.'),
    clique("q4", "Mandar a foto da frente", ("m11-c1-relatorio", "p5"),
           'Você vai enviar a foto da frente do item dentro da embalagem. Clique no lugar certo.',
           'Cada foto tem o seu "+" no grupo dela. A foto sobe na hora.'),
    cenario("q5", "Medida diferente", ("m11-c1-relatorio", "p15"),
            'O portal diz que o produto tem 25 cm de altura, mas você mediu 26 cm. O que fazer?',
            ['Nada: vale o do portal', 'Escrever 26 em "Medido, se diferente", logo abaixo do dado do portal', 'Mandar por mensagem', 'Reprovar o produto'], 1,
            'O medido vai no campo de baixo. A Wellmix vê em vermelho e decide se o cadastro muda.'),
    cenario("q6", "Arquivo sem fundo", ("m11-c1-relatorio", "p13"),
            'Em que formato vai o item sem fundo?',
            ['JPG', 'PNG ou PSD', 'PDF', 'Vídeo'], 1,
            'O item sem fundo (transparente) vai em PNG ou PSD.'),
    cenario("q13", "Linha incompleta", ("m11-c1-cuidado", "p4"),
            'Você clicou em "Salvar e enviar para validação" e o portal disse: "Nenhuma linha está completa". O que aconteceu?',
            ['Tudo foi apagado', 'Nada foi para a Wellmix, mas o que você digitou ficou gravado: complete o que está em amarelo e envie de novo', 'O produto foi reprovado', 'O relatório foi enviado assim mesmo'], 1,
            'Só vão as linhas completas. O que foi digitado fica gravado; complete o amarelo e envie.'),
    clique("q7", "Enviar o relatório", ("m11-c1-relatorio", "p23"),
           'O relatório está completo. Clique no botão que manda para a Wellmix validar.',
           '"Salvar e enviar para validação" manda as linhas completas. "Salvar" só guarda.'),
    ordenar("q8", "Ordem da inspeção", ("m11-c1-relatorio", "p3"),
            'Ponha em ordem o passo da Inspeção.',
            ['Preencher e enviar o relatório de cada produto', 'Enviar o vídeo da produção', 'Confirmar a declaração "Produto conforme o pedido"',
             'A Wellmix valida cada produto'],
            'Primeiro o relatório, depois o vídeo e a declaração, e por fim a validação da Wellmix.'),
    cenario("q9", "Quando a declaração libera", ("m11-c2-video", "p3"),
            'O botão "Confirmar" da declaração ainda não aparece. Por quê?',
            ['Porque a Wellmix ainda não pagou', 'Porque faltam o relatório enviado ou o vídeo da produção', 'Porque o contrato não foi assinado', 'Porque o ETD venceu'], 1,
            'A declaração espera o vídeo da produção e o relatório de inspeção enviado.'),
    cenario("q10", "Produto reprovado", ("m11-c3-reprovado", "p5"),
            'A Wellmix reprovou o produto por rebarba na tampa. O que você faz no relatório?',
            ['Nada: espera a Wellmix', 'Corrige na fábrica, escreve em "O que foi corrigido no produto" e envia de novo', 'Abre outra solicitação', 'Muda o preço'], 1,
            'Conte o que foi corrigido, troque as fotos que mudaram e clique em "Salvar e enviar para validação".'),
    cenario("q11", "Depois de reenviar o relatório", ("m11-c3-reprovado", "p8"),
            'Você reenviou o relatório corrigido. O que mais falta?',
            ['Nada', 'Enviar de novo o vídeo da produção e confirmar a declaração', 'Assinar o contrato de novo', 'Confirmar o sinal'], 1,
            'Com a reprovação, o vídeo e a declaração voltam para pendente e precisam ser feitos de novo.'),
    cenario("q12", "Medidas das caixas e DUN-14", ("m11-c1-relatorio", "p20g"),
            'No relatório, o que você informa sobre as caixas do produto?',
            ['O DUN-14 da caixa master', 'As medidas da caixa master e da inner (se houver); o DUN-14 vem do Sankhya', 'Nada: a Wellmix informa tudo', 'Só o peso da peça'], 1,
            'Você mede as caixas e a embalagem; o DUN-14 é gerado pelo Sankhya e só aparece na coluna.'),
]

MODULO = {"modulo": {"id": 11, "titulo": 'Relatório de inspeção'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
