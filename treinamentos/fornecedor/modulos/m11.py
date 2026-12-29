# Fornecedor · Módulo 11 · Inspeção
# Portal de 29/12/2026 (refeito pelo modelo novo, docs/INSPECTION_SHEET.md, seções 10 a 12): de cada
# produto, as fotos 1 a 6 que valem (a 3, das cores misturadas, só com variações), o vídeo do produto
# e os 8 dados com a regra dos 5% (conferência cega; "Enviar assim mesmo" com alerta); a foto 7 é a
# foto comercial da agência (passo Artwork); a Wellmix diz Sim ou Não a cada evidência e o Supplier
# troca só o que foi recusado; o quadro "Dados do pedido para o booking" (local, porto de origem,
# contato, caixas por produto; a inspeção parcial). Saíram os grupos de fotos antigos, o "Medido", o
# vídeo da produção, a declaração e o "Salvar e enviar para validação".
# Dados: `_demo/e2e/caminho-pedido.spec.ts`, pontos f2-m11-inspecao, f2-m11-dados e f2-m11-recusado.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Fotos e vídeo do produto'
C2 = '2 · Os dados do produto'
C3 = '3 · Dados do pedido para o booking'
C4 = '4 · Trocar o que foi recusado'
NA_INSPECAO = {"url": "/app/flow/production/inspection/", "rede": True}
NO_PRODUTO = {"url": "item=", "seletor": "[data-inspection-product]", "rede": True}
ABRIR_PRODUTO = [pre("clicar", "[data-inspection-sheet-open]", NO_PRODUTO)]
PRODUTO = "[data-inspection-product] "
BOOKING = "[data-order-shipping-form] "


def foto(id, fala, slot, arquivo, rotulo, resumo, **kw):
    """Uma evidência da inspeção: "Escolher fotos" (ou "Enviar o vídeo"); sobe na hora e a miniatura aparece."""
    campo = 'input[aria-label="Enviar o vídeo"]' if slot == "video" else 'input[aria-label="Escolher fotos"]'
    return anexar(id, fala, f'{PRODUTO}[data-inspection-add="{slot}"] {campo}', arquivo,
                  alvo_visual=f'{PRODUTO}[data-inspection-add="{slot}"]', rotulo=rotulo, rotulo_lado="acima", acao_em="fim",
                  resumo=resumo, espera={"seletor": f'{PRODUTO}[data-inspection-slot="{slot}"] [data-inspection-photo]', "rede": True}, **kw)


def dado(nome):
    return f'{PRODUTO}input[name^="{nome}_"]'


def medida(id, nome, valor, fala=None, rotulo=None):
    p = digitar(id, fala, dado(nome), valor, rotulo=rotulo, rotulo_lado="acima" if rotulo else None,
                resumo="Digite as medidas da embalagem e das caixas" if fala else None)
    return p if fala else fora(p)


cenas = [
    abertura("m11-a0-abertura", "Fornecedor", 'Relatório de inspeção', 11, [
        'Com a produção pronta, vem a inspeção. De cada produto, você manda as fotos, o vídeo e os dados que leu no produto e nas caixas. E informa os dados do pedido para o booking.',
        'A Wellmix confere cada foto, o vídeo e cada dado com Sim ou Não. Você aprende também a trocar só o que ela recusou.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ----------------------------------------------------- 1 · Fotos e vídeo do produto
    capitulo("m11-c1-cartao", C1, 1, 4, "Fotos e vídeo do produto", "As fotos 1 a 6 e o vídeo, na tela de cada produto",
             "Primeiro: as fotos e o vídeo."),
    tela("m11-c1-relatorio", C1, "f2-m11-inspecao", inicio="/app/tasks", salvar="f2-m11-s1", tarefa="Enviar as fotos e o vídeo da inspeção", passos=[
        mostrar("p1", 'Depois da ciência do início da produção, chega a pendência "Preencher o relatório de inspeção". A inspeção é de cada entrega: aqui, a Entrega 1, o pedido número 2.',
                linha("Preencher o relatório de inspeção")),
        clicar("p2", 'Na linha dela, clique no ícone de abrir.', abrir_na_linha("Preencher o relatório de inspeção"),
               alvo_visual=linha("Preencher o relatório de inspeção"), resumo='Em Pendências, abra "Preencher o relatório de inspeção"', espera=NA_INSPECAO),
        mostrar("p3", 'No alto, "Como anda a inspeção deste pedido": primeiro o relatório de cada produto, que é seu; depois, a validação de cada produto, pela Wellmix.',
                "[data-inspection-walk]", foco=False),
        mostrar("p4", 'O relatório tem uma linha por produto, com as variações juntas: as fotos e o vídeo, os dados e a completude. Com muitos produtos, os dados também se preenchem aqui, com "Preencher" no alto da coluna.',
                "[data-inspection-sheet-row]"),
        clicar("p5", 'As fotos e o vídeo vão na tela do produto. Abra pelo ícone no fim da linha.', "[data-inspection-sheet-open]", rotulo="Abrir o produto",
               rotulo_lado="esquerda", resumo='Clique no ícone "Abrir o produto"', espera=NO_PRODUTO),
        mostrar("p6", 'No alto, o portal diz o que ainda falta para enviar este produto.', "[data-inspection-product-missing]"),
        foto("p7", 'Foto 1: o produto sem a embalagem, em cima da balança, com o visor legível. Use "Escolher fotos". No celular, "Tirar foto" abre a câmera. A foto sobe na hora.',
             "scale_unpacked", "inspecao-na-balanca.jpg", "Foto 1 · Sem embalagem na balança", "Envie a foto 1: o produto sem embalagem na balança"),
        foto("p8", 'Foto 2: a embalagem pelos seis lados. A foto 3, com as cores misturadas, só é pedida quando o produto tem variações.',
             "package_sides", "inspecao-com-embalagem.jpg", "Foto 2 · Os 6 lados da embalagem", "Envie a foto 2: os 6 lados da embalagem"),
        foto("p9", 'Foto 4: a etiqueta na embalagem, com o código de barras legível.', "package_label", "inspecao-com-embalagem.jpg",
             "Foto 4 · Etiqueta", "Envie a foto 4: a etiqueta com o EAN legível"),
        foto("p10", 'Foto 5: a caixa master, com o código DUN legível.', "master_dun", "inspecao-com-embalagem.jpg", "Foto 5 · Caixa master com o DUN",
             "Envie a foto 5: a caixa master com o DUN"),
        foto("p11", 'Foto 6: a caixa inner, com o DUN dela.', "inner_dun", "inspecao-com-embalagem.jpg", "Foto 6 · Caixa inner com o DUN",
             "Envie a foto 6: a caixa inner com o DUN"),
        mostrar("p12", 'A foto 7 você não envia: é a foto comercial que a agência mandou no passo Artwork. Ela fica aqui para a Wellmix conferir se é o mesmo produto.',
                f'{PRODUTO}[data-inspection-evidence="commercial"]', rotulo="Foto 7 · Foto comercial (agência)", rotulo_lado="acima"),
        foto("p13", 'Por último, o vídeo do produto, com e sem embalagem, funcionando. Use "Enviar o vídeo".', "video", "producao-video.mp4",
             "Enviar o vídeo", "Envie o vídeo do produto"),
        mostrar("p14", 'Fotos e vídeo enviados: eles ficam gravados na hora. Falta informar os dados do produto, no próximo capítulo.',
                f'{PRODUTO}[data-inspection-evidence="video"]', pausa=0.6),
    ], cuidados=[
        {"erro": 'O vídeo não sobe',
         "solucao": 'O campo do vídeo só aceita arquivo de vídeo (MP4, MOV ou WebM). Grave de novo e envie em "Enviar o vídeo".'},
    ]),
    sua_vez("m11-c1-suavez", C1, "Enviar as fotos e o vídeo", [
        'Em Pendências, abra "Preencher o relatório de inspeção"',
        'Abra o produto pelo ícone no fim da linha',
        'Envie as fotos que o portal pede em "Escolher fotos"',
        'Envie o vídeo do produto em "Enviar o vídeo"',
    ], "Sua vez. Pause o vídeo e envie as fotos e o vídeo de um produto."),

    # ----------------------------------------------------------- 2 · Os dados do produto
    capitulo("m11-c2-cartao", C2, 2, 4, "Os dados do produto", "O que você leu no produto e nas caixas, e a regra dos 5%",
             "Agora: os dados do produto."),
    tela("m11-c2-dados", C2, "f2-m11-s1", inicio="/app/flow/production/inspection", antes=[
        pre("clicar", "main a[data-step-order-open]", NA_INSPECAO), *ABRIR_PRODUTO,
    ], salvar="f2-m11-s2", tarefa="Informar os dados do produto e enviar", passos=[
        mostrar("p1", 'Mais abaixo, na tela do produto, os dados. Você informa o que leu no produto e nas caixas. A conferência é cega: você não vê o que o portal tem, e ele compara na hora.',
                f"{PRODUTO}[data-inspection-data]", foco=False),
        digitar("p2", 'O código de barras do item, o EAN, com os treze dígitos.', dado("ean13"), "7891234567895", rotulo="Código de barras do item (EAN)",
                rotulo_lado="acima", resumo="Digite o EAN do item"),
        digitar("p3", 'O DUN da caixa master, com catorze dígitos.', dado("dun14Master"), "17891234567892", rotulo="Código DUN da caixa master",
                rotulo_lado="acima", resumo="Digite o DUN da caixa master"),
        digitar("p4", 'As peças na caixa master: doze.', dado("masterQty"), "12", rotulo="Peças na caixa master", rotulo_lado="acima",
                resumo="Digite as peças na caixa master"),
        digitar("p5", 'O peso líquido do item, em quilos. Em alguns casos, o portal lê o peso na foto da balança e já preenche: confira sempre.',
                dado("netUnitKg"), "0,62", rotulo="Peso líquido do item (kg)", rotulo_lado="acima", resumo="Digite o peso líquido do item"),
        digitar("p6", 'Agora o peso bruto. Veja o que acontece com um valor errado: zero vírgula oitenta.', dado("grossUnitKg"), "0,80",
                rotulo="Peso bruto do item (kg)", rotulo_lado="acima", resumo="Digite o peso bruto do item"),
        mostrar("p7", 'O campo fica vermelho: o valor está mais de cinco por cento longe do que o portal tem. Confira na balança.',
                f'{PRODUTO}[data-tolerance-alert^="grossUnitKg_"]', rotulo="Fora dos 5%", rotulo_lado="abaixo"),
        digitar("p8", 'O peso certo é zero vírgula setenta. Corrigido, o alerta some.', dado("grossUnitKg"), "0,70", rotulo="Peso bruto do item (kg)",
                rotulo_lado="acima", resumo="Corrija o valor que ficou vermelho"),
        digitar("p9", 'O CBM da caixa master,', dado("cbmPerCarton"), "0,069", rotulo="CBM da caixa master", rotulo_lado="acima",
                resumo="Digite o CBM da caixa master"),
        digitar("p10", 'as peças na caixa inner,', dado("innerQty"), "6", rotulo="Peças na caixa inner", rotulo_lado="acima",
                resumo="Digite as peças na caixa inner"),
        digitar("p11", 'e o DUN da caixa inner.', dado("dun14Inner"), "27891234567899", rotulo="Código DUN da caixa inner", rotulo_lado="acima",
                resumo="Digite o DUN da caixa inner"),
        mostrar("p12", 'Em seguida, as medidas da embalagem e das caixas, em centímetros. Elas vão para o cadastro do produto quando ele for aprovado.',
                f"{PRODUTO}[data-inspection-measures]", foco=False),
        medida("p13", "packLengthCm", "13", 'A embalagem: comprimento, largura e altura.', "Embalagem (cm)"),
        medida("p13b", "packWidthCm", "13"),
        medida("p13c", "packHeightCm", "27"),
        medida("p14", "masterLengthCm", "50", 'A caixa master.', "Caixa master (cm)"),
        medida("p14b", "masterWidthCm", "38"),
        medida("p14c", "masterHeightCm", "28"),
        medida("p15", "innerLengthCm", "38", 'E a caixa inner.', "Caixa inner (cm)"),
        medida("p15b", "innerWidthCm", "26"),
        medida("p15c", "innerHeightCm", "27"),
        clicar("p16", 'Tudo certo? Clique em "Salvar e enviar este produto". Se ainda falta algo, "Salvar" guarda o que já está feito.',
               "[data-inspection-product-submit]", rotulo="Salvar e enviar este produto", rotulo_lado="acima",
               resumo='Clique em "Salvar e enviar este produto"', espera={"url": "sheetDone=submitted", "rede": True}),
        mostrar("p17", 'Produto enviado. As fotos e o vídeo ficam aguardando a validação, e o dado que confere com o portal já recebe "Sim". Se um valor não bater e você tiver certeza do que mediu, o portal oferece "Enviar assim mesmo": o produto vai com um alerta para a Wellmix.',
                f"{PRODUTO}[data-inspection-data]", foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": '"Há valores fora da tolerância do portal (5%, ou código diferente)."',
         "solucao": 'Confira o produto e corrija. Se o que você mediu está certo, use "Enviar assim mesmo": a Wellmix recebe o alerta.'},
        {"erro": '"O dígito verificador não confere: confira o código na etiqueta."',
         "solucao": 'O EAN tem 13 dígitos e o DUN, 14. Digite o código como está na etiqueta.'},
        {"erro": '"O peso bruto precisa ser maior que o peso líquido."',
         "solucao": 'O bruto inclui a embalagem: confira os dois pesos.'},
    ]),
    sua_vez("m11-c2-suavez", C2, "Informar os dados do produto", [
        'Na tela do produto, desça até "Dados do produto"',
        'Digite o EAN, os DUN, as peças por caixa, os pesos e o CBM',
        'Corrija o que ficar vermelho, ou use "Enviar assim mesmo"',
        'Digite as medidas e clique em "Salvar e enviar este produto"',
    ], "Agora você. Pause e informe os dados de um produto."),

    # ------------------------------------------------- 3 · Dados do pedido para o booking
    capitulo("m11-c3-cartao", C3, 3, 4, "Dados do pedido para o booking", "Local, porto de origem, contato e as caixas desta inspeção",
             "Agora: os dados do pedido para o booking."),
    tela("m11-c3-booking", C3, "f2-m11-dados", inicio="/app/flow/production/inspection", salvar="f2-m11-s3",
         tarefa="Enviar os dados do pedido para o booking", passos=[
        clicar("p1", 'Com o produto enviado, falta uma parte do pedido. Em Produção, Inspeção, abra o pedido pelo ícone no fim da linha.', "main a[data-step-order-open]",
               rotulo="Abrir o pedido no passo", rotulo_lado="esquerda", resumo='Em "Inspeção", abra o pedido pelo ícone no fim da linha', espera=NA_INSPECAO),
        mostrar("p2", 'Logo abaixo do relatório fica o quadro "Dados do pedido para o booking": de onde sai o container, o porto de origem, o contato e quantas caixas de cada produto vão nesta inspeção. A inspeção só conclui com estes dados aprovados.',
                "[data-order-shipping]", foco=False),
        digitar("p3", 'Em "Local de envio do container", digite o endereço de onde o container sai. Você pode salvar o endereço na lista da fábrica, para os próximos pedidos.',
                BOOKING + "[data-shipping-address]", "Shenzhen Supplier A, Bao'an District, Shenzhen", rotulo="Local de envio do container",
                rotulo_lado="acima", resumo='Digite o "Local de envio do container"'),
        digitar("p4", 'O porto de origem.', BOOKING + "[data-shipping-origin]", "SHENZHEN", rotulo="Porto de origem", rotulo_lado="acima",
                resumo="Digite o porto de origem"),
        mostrar("p5", 'O porto de destino vem do pedido; se ele não tiver, a Wellmix informa na validação. O contato para o agente de carga já vem do seu cadastro: se for outra pessoa, escolha "Outro contato" e digite.',
                BOOKING + "[data-shipping-contact-pick]", rotulo="Contato para o agente de carga", rotulo_lado="acima"),
        mostrar("p6", 'As caixas desta inspeção já vêm sugeridas: todas as do pedido. Os pesos e o CBM, o portal calcula.',
                BOOKING + "[data-shipping-cartons]", rotulo="Caixas nesta inspeção", rotulo_lado="acima"),
        mostrar("p7", 'Se só uma parte está pronta, informe menos caixas: a inspeção fica parcial e o saldo aparece aqui. O que falta volta para a Pré-produção, e de lá você abre a nova inspeção, só com as caixas.',
                BOOKING + "[data-shipping-balance]", rotulo="Saldo (caixas)", rotulo_lado="acima"),
        clicar("p8", 'Confira e clique em "Enviar para a Wellmix".', BOOKING + "[data-shipping-submit]", rotulo="Enviar para a Wellmix", rotulo_lado="acima",
               resumo='Clique em "Enviar para a Wellmix"', espera={"url": "shippingDone=submitted", "rede": True}),
        mostrar("p9", 'Enviado: agora a Wellmix confere os produtos e estes dados. Com tudo aprovado, a inspeção conclui, e o pedido segue para a Produção e para a Solicitação de Container ao mesmo tempo.',
                "[data-order-shipping]", foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": '"Para enviar falta: o local de envio, o porto de origem, o contato…"',
         "solucao": 'O quadro diz o que falta. Preencha e clique de novo em "Enviar para a Wellmix".'},
    ]),
    sua_vez("m11-c3-suavez", C3, "Dados do pedido para o booking", [
        'Em "Produção", "Inspeção", abra o pedido',
        'Em "Dados do pedido para o booking", digite o local de envio e o porto de origem',
        'Confira o contato e as caixas de cada produto',
        'Clique em "Enviar para a Wellmix"',
    ], "Sua vez. Pause o vídeo e envie os dados do pedido para o booking."),

    # --------------------------------------------------------- 4 · Trocar o que foi recusado
    capitulo("m11-c4-cartao", C4, 4, 4, "Trocar o que foi recusado", "A validação com Sim ou Não e a troca só do que voltou",
             "Por fim: quando a Wellmix recusa uma evidência."),
    tela("m11-c3-reprovado", C4, "f2-m11-recusado", inicio="/app/tasks", tarefa="Trocar uma evidência recusada pela Wellmix", passos=[
        mostrar("p1", 'A Wellmix, ou o gerente de produto do book, confere cada foto, o vídeo e cada dado com Sim ou Não. O dado que confere com o portal já vem com Sim. Com um Não, chega a pendência "Corrigir o relatório de inspeção".',
                linha("Corrigir o relatório de inspeção")),
        clicar("p2", 'Na linha dela, clique no ícone de abrir.', abrir_na_linha("Corrigir o relatório de inspeção"),
               alvo_visual=linha("Corrigir o relatório de inspeção"), resumo='Em Pendências, abra "Corrigir o relatório de inspeção"', espera=NA_INSPECAO),
        clicar("p3", 'Abra o produto pelo ícone no fim da linha.', "[data-inspection-sheet-open]", rotulo="Abrir o produto", rotulo_lado="esquerda",
               resumo="Abra o produto pelo ícone da linha", espera=NO_PRODUTO),
        mostrar("p4", 'No alto, "O que a Wellmix recusou": aqui, só a foto 4, a etiqueta, com o motivo. O que já teve Sim fica como está e não pode ser trocado.',
                "[data-inspection-redo]"),
        mostrar("p5", 'Na foto 4, o "Não" e o motivo: a etiqueta está desfocada.', f'{PRODUTO}[data-inspection-evidence="package_label"]',
                rotulo="Não: o motivo da Wellmix", rotulo_lado="acima"),
        anexar("p6", 'Tire uma foto nova da etiqueta, com o código legível, e envie em "Escolher fotos". A foto recusada pode sair pela lixeira, no canto dela.',
               f'{PRODUTO}[data-inspection-add="package_label"] input[aria-label="Escolher fotos"]', "inspecao-com-embalagem.jpg",
               alvo_visual=f'{PRODUTO}[data-inspection-add="package_label"]', rotulo="Escolher fotos", rotulo_lado="acima", acao_em="fim",
               resumo="Envie a foto nova no lugar da recusada", espera={"rede": True}),
        digitar("p7", 'Se quiser, diga em "Sua resposta" o que foi feito.', f'{PRODUTO}[name^="reply_"]', "Foto refeita com a etiqueta legível.",
                rotulo="Sua resposta (opcional)", rotulo_lado="acima", resumo='Se quiser, escreva o que foi feito em "Sua resposta"'),
        clicar("p8", 'E clique em "Salvar e enviar este produto".', "[data-inspection-product-submit]", rotulo="Salvar e enviar este produto",
               rotulo_lado="acima", resumo='Clique em "Salvar e enviar este produto"', espera={"url": "sheetDone=submitted", "rede": True}),
        mostrar("p9", 'Pronto: a Wellmix confere de novo só o que foi trocado. Se ela reprovar o produto pela qualidade, ele volta para a produção e conta uma tentativa, mas o ETD não muda.',
                "main", foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": '"Esta evidência já foi aprovada: só o que a Wellmix recusou pode ser trocado."',
         "solucao": 'Troque só o que está em "O que a Wellmix recusou".'},
        {"erro": '"A foto comercial foi recusada: escreva a sua resposta antes de enviar."',
         "solucao": 'A foto 7 é da agência e não se troca aqui: diga em "Sua resposta" o que foi feito no produto.'},
    ]),
    sua_vez("m11-c4-suavez", C4, "Trocar o que foi recusado", [
        'Em Pendências, abra "Corrigir o relatório de inspeção"',
        'Abra o produto e leia "O que a Wellmix recusou"',
        'Envie a evidência nova e, se quiser, a sua resposta',
        'Clique em "Salvar e enviar este produto"',
    ], "Agora você. Pause o vídeo e troque uma evidência recusada."),

    encerramento("m11-z9-resumo", 'Inspeção enviada', 'Fotos, vídeo e dados de cada produto, e os dados do pedido para o booking.', [
        'Resumindo: de cada produto, você envia as fotos, o vídeo e os dados. No pedido, os dados para o booking. A Wellmix diz Sim ou Não a cada evidência, e você troca só o que voltar.',
        'Com a inspeção concluída, o pedido segue para a Produção e para a Solicitação de Container, e as amostras abrem. Agora responda ao quiz deste módulo. No próximo, as amostras.',
    ]),
]

R, D, B, X = "m11-c1-relatorio", "m11-c2-dados", "m11-c3-booking", "m11-c3-reprovado"
perguntas = [
    cenario("q1", "A foto 3", (R, "p8"),
            'Na tela do produto não aparece a foto 3, das cores misturadas. Por quê?',
            ['É um erro do portal', 'Ela só é pedida quando o produto tem variações', 'Ela foi enviada pela Wellmix', 'Ela vem depois do embarque'], 1,
            'A foto 3 mostra todas as cores juntas. Produto sem variações não tem essa foto.'),
    clique("q2", "Enviar o vídeo", (R, "p13"),
           'Você gravou o vídeo do produto funcionando. Clique no botão certo para enviar.',
           '"Enviar o vídeo" aceita só arquivo de vídeo. Ele sobe na hora.'),
    cenario("q3", "A foto 7", (R, "p12"),
            'Quem envia a foto 7, a foto comercial?',
            ['Você, na inspeção', 'A agência, no passo Artwork; na inspeção ela só aparece para a Wellmix conferir', 'O despachante', 'A certificadora'], 1,
            'A foto comercial vem da agência. Na inspeção, ela serve para conferir se é o mesmo produto.'),
    cenario("q4", "Campo vermelho", (D, "p7"),
            'Você digitou o peso bruto e o campo ficou vermelho. O que isso quer dizer?',
            ['Que o produto foi reprovado', 'Que o valor está mais de 5% longe do que o portal tem: confira e corrija, ou envie assim mesmo com alerta', 'Que o campo é opcional', 'Que a foto está escura'], 1,
            'A conferência é cega e na hora. Fora dos 5%, confira; se o que você mediu está certo, "Enviar assim mesmo" leva um alerta à Wellmix.'),
    clique("q5", "Enviar o produto", (D, "p16"),
           'Fotos, vídeo e dados prontos. Clique no botão que envia o produto para a Wellmix validar.',
           '"Salvar e enviar este produto" manda o produto completo. "Salvar" só guarda o que já está feito.'),
    cenario("q6", "Dados do pedido para o booking", (B, "p2"),
            'O que você informa no quadro "Dados do pedido para o booking"?',
            ['O preço e o pedido mínimo', 'O local de envio do container, o porto de origem, o contato e as caixas de cada produto', 'O número do BL', 'O rastreio das amostras'], 1,
            'São os dados que o agente de carga precisa. A inspeção só conclui com eles aprovados.'),
    cenario("q7", "Inspeção parcial", (B, "p7"),
            'Só 600 das 975 caixas estão prontas. O que fazer?',
            ['Esperar tudo ficar pronto para enviar qualquer coisa', 'Informar 600 caixas: a inspeção fica parcial e o que falta volta para a Pré-produção, de onde você abre a nova inspeção depois', 'Informar 975 assim mesmo', 'Cancelar o pedido'], 1,
            'A inspeção pode ser parcial. Na próxima, você só informa as caixas: o relatório aprovado vale de novo.'),
    cenario("q8", "Evidência recusada", (X, "p4"),
            'A Wellmix recusou só a foto 4, a etiqueta. O que você faz?',
            ['Envia de novo todas as fotos e todos os dados', 'Troca só a foto 4 e envia o produto de novo', 'Espera a Wellmix trocar', 'Abre outra inspeção'], 1,
            '"O que a Wellmix recusou" lista só o que voltou. O que teve Sim não pode ser trocado.'),
    cenario("q9", "Quem valida", (X, "p1"),
            'Quem valida a inspeção de cada produto?',
            ['O despachante', 'A Wellmix, ou o gerente de produto do book, com Sim ou Não em cada foto, no vídeo e em cada dado', 'O agente de carga', 'Ninguém: vale o que você enviou'], 1,
            'Cada evidência recebe Sim ou Não. Todas Sim: o produto está aprovado.'),
    cenario("q10", "Depois da inspeção", (B, "p9"),
            'Os produtos e os dados do pedido foram aprovados. O que acontece?',
            ['O pedido é encerrado', 'A inspeção conclui e o pedido segue para a Produção e para a Solicitação de Container', 'Você assina o contrato de novo', 'O sinal é devolvido'], 1,
            'Com a inspeção concluída, a Produção e a Solicitação de Container andam ao mesmo tempo, e as amostras abrem.'),
]

MODULO = {"modulo": {"id": 11, "titulo": 'Relatório de inspeção'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
