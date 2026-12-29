# Fornecedor · Módulo 6 · Pre-order de compra (antes, cotação de compra)
# A Wellmix cota um produto do catálogo dela com os Suppliers da família (Estratégia de compra);
# cada um dá o preço, os termos e a ficha técnica; com duas ofertas ou mais, o portal compara os
# preços num container cheio e devolve a todos a contraproposta com o preço campeão; o resultado
# vira pedido, um por fornecedor (docs/PURCHASE_DEMAND.md, "Preço campeão e contraproposta
# automática"; docs/INQUIRY_ORDER.md, seção 20). Dados: `_demo/e2e/caminho-cotacao.spec.ts`
# (pontos f2-m4-base: o B já ofertou e o A está por responder; f2-m4-contra: a contraproposta
# automática esperando o A; f2-m4-vencedora: o A aceitou, a Wellmix fechou com ele e nasceu o
# pedido). Telas de 29/12/2026.
#
# Porto de embarque: a lista dos portos é a do país do fornecedor. Nos cursos em português a
# empresa é do Brasil (idioma pelo país) e o campo é de texto; na variante em chinês, a empresa
# volta para a China e aparece a lista. O passo digita e tecla Enter, que escolhe o porto na lista
# (e não faz nada no campo de texto, que fica fora do formulário de envio).
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Responder à Pre-order de compra"
C2 = "2 · A contraproposta da Wellmix"
C3 = "3 · Quando a Wellmix fecha com você"

P = "prod-jarra"
PEND = "Pre-order de compra nº 1"
LINHA = linha(PEND)
ABRIR = abrir_na_linha(PEND)
PEND2 = "Contraproposta da Pre-order nº 1"
LINHA2 = linha(PEND2)
ABRIR2 = abrir_na_linha(PEND2)
NA_COTACAO = {"url": "/app/purchase-quotes/[^/?#]+", "rede": True}
NO_PRODUTO = {"url": f"item={P}", "rede": True}
FICHA = lambda campo: f'[data-sheet-field="{P}.{campo}"]'  # noqa: E731
PORTO = '[data-quote-port], [data-quote-ports-list] [data-sheet-field="port"]'
PROPOSTA = "[data-quote-proposal-form]"
OPCAO = lambda v: f'[data-quote-proposal-option="{P}:{v}"]'  # noqa: E731

cenas = [
    abertura("m6-a0-abertura", "Fornecedor", "Pre-order de compra", 6, [
        'Além do book, a Wellmix compra produtos do catálogo dela. Ela convida os Suppliers da família do produto a dar o preço: é a Pre-order de compra.',
        'Aqui você aprende a responder com o preço, os termos e a ficha técnica, a responder à contraproposta que o portal monta com o melhor preço, e o que acontece quando a Wellmix fecha com você.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ---------------------------------------------- 1 · Responder à Pre-order de compra
    capitulo("m6-c1-cartao", C1, 1, 3, "Responder à Pre-order de compra", "Preço, termos e a ficha técnica do produto",
             "Primeiro: responder à Pre-order de compra."),
    tela("m6-c1-responder", C1, "f2-m4-base", salvar="f2-m4-s1", tarefa="Responder a uma Pre-order de compra", passos=[
        mostrar("p1", 'Quando a Wellmix convida você, chega a pendência "Pre-order de compra", com o produto, a quantidade e o prazo.', LINHA),
        clicar("p2", 'Na linha da Pre-order, clique no ícone de abrir, à direita.', ABRIR, alvo_visual=LINHA,
               resumo='Em Pendências, clique no ícone de abrir na linha da Pre-order de compra', espera=NA_COTACAO),
        mostrar("p3", 'A Pre-order lista os produtos que a Wellmix quer comprar. Aqui, um só: a jarra de vidro de um litro e meio, duas mil e quatrocentas unidades.',
                f"[data-quote-product-row={P}]"),
        clicar("p4", 'Clique no nome do produto para abrir a resposta dele.', f"[data-quote-product-open={P}]", rotulo="Abrir o produto",
               rotulo_lado="direita", resumo="Clique no nome do produto", espera=NO_PRODUTO),
        mostrar("p5", 'No alto, o prazo para responder. À direita, a conversa com a Wellmix sobre este produto.', texto("Faltam"), foco=False),
        mostrar("p6", 'Como você nunca vendeu este produto à Wellmix, ela pede os dados técnicos completos. É o aviso amarelo.',
                texto("Atualização da ficha do produto")),
        escolher("p7", 'Comece pela moeda. Aqui, dólar.', f"[data-quote-currency={P}]", "USD", rotulo="Moeda", rotulo_lado="acima",
                 resumo='Em "Moeda", escolha a moeda do preço'),
        digitar("p8", 'Em "Preço unitário", digite só os números, sem vírgula: dois, um, oito vira dois dólares e dezoito centavos.',
                f"[data-quote-price={P}]", "218", rotulo="Preço unitário", rotulo_lado="acima", resumo="Digite o preço unitário, só os números"),
        mostrar("p9", 'Em "Termos comerciais", o Incoterm já vem como FOB. Se for EXW, o portal pede também o plus charge por container.',
                "[data-quote-incoterm]", rotulo="Incoterm", rotulo_lado="acima"),
        digitar("p10", 'Informe o prazo de produção, em dias.', "[data-quote-lead]", "35", rotulo="Prazo de produção", rotulo_lado="acima",
                resumo="Digite o prazo de produção, em dias"),
        digitar("p11", 'O pedido mínimo, em peças.', "[data-quote-moq]", "1200", rotulo="Pedido mínimo", rotulo_lado="acima",
                resumo="Digite o pedido mínimo, em peças"),
        digitar("p12", 'E o porto de embarque: digite o nome do porto. Para a empresa da China, aparece a lista dos portos, e você escolhe o porto nela.',
                PORTO, "Shenzhen", enter=True, rotulo="Porto de embarque", rotulo_lado="acima", resumo="Informe o porto de embarque"),
        digitar("p13", 'Agora a ficha técnica: o produto e a embalagem que você vai fornecer. Primeiro, o código do produto na sua fábrica.',
                FICHA("factoryItemCode"), "SZ-JR15", rotulo="Código na fábrica", rotulo_lado="acima", resumo="Digite o código na fábrica"),
        digitar("p14", 'Quantas peças vão em cada caixa master.', FICHA("masterBoxQty"), "24", rotulo="Peças por caixa master",
                rotulo_lado="acima", resumo="Digite as peças por caixa master"),
        digitar("p15", 'O peso líquido de uma peça, em quilos.', FICHA("netWeightKg"), "0,45", rotulo="Peso líquido por peça (kg)",
                rotulo_lado="acima", resumo="Digite o peso líquido por peça"),
        digitar("p16", 'E o peso bruto da caixa master cheia.', FICHA("grossWeightBoxKg"), "12,5", rotulo="Peso bruto da caixa master (kg)",
                rotulo_lado="acima", resumo="Digite o peso bruto da caixa master"),
        digitar("p17", 'As medidas da caixa master, em centímetros: comprimento,', FICHA("boxLengthCm"), "60", rotulo="Comprimento (cm)",
                rotulo_lado="acima", resumo="Digite o comprimento da caixa"),
        digitar("p18", 'largura', FICHA("boxWidthCm"), "40", rotulo="Largura (cm)", rotulo_lado="acima", resumo="Digite a largura da caixa"),
        digitar("p19", 'e altura.', FICHA("boxHeightCm"), "35", rotulo="Altura (cm)", rotulo_lado="acima", resumo="Digite a altura da caixa"),
        digitar("p20", 'O material vem de uma lista. Digite o começo do nome,', FICHA("material"), "Vidro", rotulo="Material",
                rotulo_lado="acima", resumo="Digite o material"),
        clicar("p21", 'e escolha o material na lista.', "[data-material-option=mat-vidro]", rotulo="Vidro", rotulo_lado="direita",
               resumo="Escolha o material na lista"),
        clicar("p23", 'O que você digita fica guardado sozinho até o envio. Confira tudo e clique em "Enviar a Pre-order". Se você não tem o produto, o caminho é "Não vou cotar".',
               "[data-quote-submit]", rotulo="Enviar a Pre-order", rotulo_lado="acima", resumo='Clique em "Enviar a Pre-order"',
               espera={"url": "answered=1", "rede": True}),
        mostrar("p24", 'Pronto: resposta enviada. Ela fica aqui, em "A resposta que você enviou". Você nunca vê os outros fornecedores.',
                texto("A resposta que você enviou")),
        mostrar("p25", 'Aqui, a outra oferta já tinha chegado: o portal comparou os preços na hora, e a contraproposta já apareceu no alto. É a parte 2 deste módulo.',
                acima(sel(PROPOSTA), 1), foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": '"No EXW, informe o plus charge por container (zero se não houver)."',
         "solucao": 'No EXW, o plus charge por container é obrigatório. Digite o valor, ou zero se não houver, e envie de novo.'},
    ]),
    cuidado("m6-c1-cuidado", C1, "f2-m4-base", antes=[
        pre("clicar", ABRIR, NA_COTACAO),
        pre("clicar", f"[data-quote-product-open={P}]", NO_PRODUTO),
    ], passos=[
        mostrar("p1", 'Agora um cuidado, antes do envio. Se a sua condição de entrega é EXW, falta uma informação.', "[data-quote-incoterm]", foco=False),
        escolher("p2", 'Escolho EXW.', "[data-quote-incoterm]", "EXW"),
        mostrar("p3", 'Na hora aparece o campo "Plus charge (EXW), por container": o que você cobra a mais por container no EXW. É obrigatório. Se não houver, digite zero.',
                "[data-quote-incoterm-value-box]"),
        clicar("p4", 'Veja o que acontece se eu tentar enviar sem ele.', "[data-quote-submit]", espera={"seletor": "[data-sheet-missing]"}),
        mostrar("p5", 'O portal não envia e mostra o que falta, com o plus charge na lista. Preencha e envie de novo.', "[data-sheet-missing]", pausa=0.6),
    ]),
    sua_vez("m6-c1-suavez", C1, "Responder a uma Pre-order de compra", [
        'Em Pendências, abra a Pre-order de compra',
        'Clique no nome do produto',
        'Escolha a moeda e digite o preço, só os números',
        'Preencha prazo de produção, pedido mínimo e porto (no EXW, também o plus charge)',
        'Preencha a ficha técnica e escolha o material na lista',
        'Clique em "Enviar a Pre-order"',
    ], "Sua vez. Pause o vídeo e responda a uma Pre-order de compra."),

    # ---------------------------------------------- 2 · A contraproposta da Wellmix
    capitulo("m6-c2-cartao", C2, 2, 3, "A contraproposta da Wellmix", "O melhor preço de cada produto, devolvido a você",
             "Agora: a contraproposta da Wellmix."),
    tela("m6-c2-contra", C2, "f2-m4-contra", tarefa="Responder à contraproposta de uma Pre-order de compra", passos=[
        mostrar("p1", 'Com duas ofertas ou mais, o portal compara os preços supondo um container cheio e devolve a cada fornecedor o melhor preço de cada produto. A pendência "Contraproposta da Pre-order" chega para você.', LINHA2),
        clicar("p2", 'Abra a Pre-order pelo ícone de abrir.', ABRIR2, alvo_visual=LINHA2, resumo="Abra a Pre-order de compra", espera=NA_COTACAO),
        mostrar("p3", 'No alto, o quadro "Contraproposta da Wellmix". Os preços já vêm na sua moeda e no seu Incoterm, e o prazo para responder aparece aqui.',
                acima(sel(PROPOSTA), 1), foco=False),
        mostrar("p4", 'Na linha do produto, o seu preço e o preço proposto. Você não sabe de quem é esse preço, nem quantos fornecedores participaram.',
                sel(PROPOSTA + " [data-quote-proposal-price]"), rotulo="Preço proposto", rotulo_lado="acima"),
        mostrar("p5", 'Por produto, três respostas. "Aceitar": você fica com o preço proposto. "Novo preço": você propõe outro, que não pode ser maior que o seu. "Recusar": vale a sua oferta original.',
                OPCAO("accept"), rotulo="Aceitar", rotulo_lado="acima", destaque_em={"em": "Aceitar"},
                destaques=[{"alvo": {"seletor": OPCAO("counter")}, "rotulo": "Novo preço", "rotulo_lado": "abaixo", "em": {"em": "Novo preço"}},
                           {"alvo": {"seletor": OPCAO("reject")}, "rotulo": "Recusar", "rotulo_lado": "acima", "em": {"em": "Recusar"}}]),
        mostrar("p6", 'Com vários produtos, o botão "Aceitar todos" marca tudo de uma vez. Nos produtos em que o seu preço já é o melhor, ele fica mantido.',
                PROPOSTA, foco=False),
        marcar("p7", 'Aqui, o preço serve. Marque "Aceitar".', OPCAO("accept"), rotulo="Aceitar", rotulo_lado="acima",
               resumo='Na linha do produto, marque "Aceitar"'),
        clicar("p8", 'E clique em "Enviar a resposta".', "[data-quote-proposal-submit]", rotulo="Enviar a resposta", rotulo_lado="direita",
               resumo='Clique em "Enviar a resposta"', espera={"url": "proposal=1", "rede": True}),
        mostrar("p9", 'Resposta enviada. Até o fim do prazo, você ainda pode corrigir. Se não responder, vale a oferta que você já tinha enviado.',
                "main", foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": '"O novo preço não pode ser maior que o que você já enviou."',
         "solucao": 'O "Novo preço" só pode baixar. Digite um valor igual ou menor que a sua oferta e envie de novo.'},
    ]),
    cuidado("m6-c2-cuidado", C2, "f2-m4-contra", antes=[pre("clicar", ABRIR2, NA_COTACAO)], passos=[
        mostrar("p1", 'Outro cuidado. Voltei à contraproposta, antes da resposta. O "Novo preço" só pode baixar.', PROPOSTA, foco=False),
        marcar("p2", 'Marco "Novo preço",', OPCAO("counter")),
        digitar("p3", 'e digito um valor maior que a minha oferta: dois dólares e cinquenta.', f'[data-quote-proposal-new="{P}"]', "250"),
        clicar("p4", 'E envio.', "[data-quote-proposal-submit]", espera={"texto": "O novo preço não pode ser maior", "rede": True}),
        mostrar("p5", 'O portal recusa: o novo preço não pode passar do que você já enviou. Nada foi gravado.',
                texto("O novo preço não pode ser maior"), pausa=0.6),
    ]),
    sua_vez("m6-c2-suavez", C2, "Responder à contraproposta", [
        'Abra a Pre-order de compra pelas Pendências',
        'No quadro "Contraproposta da Wellmix", compare o seu preço e o preço proposto',
        'Em cada produto, marque "Aceitar", "Novo preço" ou "Recusar"',
        'Clique em "Enviar a resposta"',
    ], "Agora você. Pause e responda a uma contraproposta."),

    # ---------------------------------------------- 3 · Quando a Wellmix fecha com você
    capitulo("m6-c3-cartao", C3, 3, 3, "Quando a Wellmix fecha com você", "A Pre-order vira pedido",
             "Por fim: quando a Wellmix fecha com você."),
    tela("m6-c3-vencedora", C3, "f2-m4-vencedora", tarefa="Ver o pedido que nasceu da Pre-order de compra", passos=[
        clicar("p1", 'Quando a rodada fecha, chega o aviso no sino.', "header a[href='/app/notifications']",
               rotulo="Avisos", rotulo_lado="esquerda", resumo="Clique no sino", espera={"url": "/app/notifications", "rede": True}),
        mostrar("p2", 'O aviso diz: a Wellmix fechou com você.', sel("main tr", "a Wellmix fechou com você"), foco=False),
        mostrar("p3", 'Funciona assim. Se um fornecedor aceita tudo, a Pre-order vira pedido sozinha. Se mais de um aceita, a Wellmix escolhe. Se ninguém aceita tudo, cada produto fica com o menor preço final, e sai um pedido por fornecedor.',
                "main", foco=False),
        clicar("p4", 'O pedido já está no menu. Abra o grupo "Pedido".', sel("aside button", "Pedido"), rotulo="Pedido",
               resumo='No menu, abra o grupo "Pedido"', espera={"seletor": "aside a[href^='/app/flow/order/orders']"}),
        clicar("p5", 'E clique em "Pedidos".', "aside a[href^='/app/flow/order/orders']", rotulo="Pedidos", resumo='Clique em "Pedidos"',
               espera={"url": "/app/flow/order/orders", "rede": True}),
        mostrar("p6", 'Aqui está o pedido que nasceu da Pre-order, com a entrega dele. Daqui em diante, ele segue como qualquer pedido de compra: contrato, embalagem e produção, nos próximos módulos.',
                "main table tbody tr", pausa=0.6),
    ]),
    encerramento("m6-z9-resumo", "Pre-order de compra respondida", "Preço, termos, ficha técnica e a contraproposta automática.", [
        'Resumindo: a Pre-order de compra chega pelas pendências. Você abre o produto, informa o preço, os termos e a ficha técnica, e envia.',
        'Com as ofertas, o portal devolve a contraproposta com o melhor preço: aceite, proponha um novo preço ou recuse. O resultado vira pedido. Agora responda ao quiz deste módulo.',
    ]),
]

R = "m6-c1-responder"
RC = "m6-c1-cuidado"
CT = "m6-c2-contra"
CC = "m6-c2-cuidado"
V = "m6-c3-vencedora"
perguntas = [
    cenario("q1", "De onde vem a Pre-order de compra", (R, "p1"),
            'Chegou uma "Pre-order de compra" para um produto que você nunca vendeu à Wellmix. Por que ela chegou para você?',
            ['Porque você mandou um book com esse produto', 'Porque você atende a família desse produto, e a Wellmix convida quem atende',
             'Porque outro fornecedor desistiu', 'Por engano'], 1,
            'A Wellmix convida os Suppliers cadastrados na família do produto. Por isso a Pre-order chega mesmo sem book.'),
    cenario("q2", "Digitar o preço", (R, "p8"),
            'O preço é USD 2,18 por peça. O que você digita em "Preço unitário"?',
            ['2.18', '218', 'USD 2,18', '0218'], 1,
            'Digite só os números: 218 vira 2,18. A moeda fica no campo ao lado.'),
    cenario("q3", "EXW", (RC, "p3"),
            'A sua condição de entrega é EXW. O que mais o portal pede?',
            ['Nada a mais', 'O plus charge por container, zero se não houver', 'O número do container', 'A foto da fábrica'], 1,
            'No EXW, o plus charge por container é obrigatório. Sem ele, a resposta não sai.'),
    clique("q4", "Escolher o material", (R, "p21"),
           'Você digitou "Vidro" no material. Clique onde se escolhe o material certo.',
           'O material vem de uma lista: depois de digitar o começo, escolha a opção da lista.'),
    cenario("q6", "Sem o produto", (R, "p23"),
            'A Wellmix convidou você, mas a sua fábrica não faz esse produto. O que fazer?',
            ['Ignorar até o prazo vencer', 'Usar "Não vou cotar"', 'Enviar com preço zero', 'Mandar mensagem e não fazer nada'], 1,
            '"Não vou cotar" avisa a Wellmix na hora, e a Pre-order sai das suas pendências.'),
    cenario("q7", "O que é a contraproposta", (CT, "p1"),
            'Depois das ofertas, chegou o quadro "Contraproposta da Wellmix". De onde vem o preço proposto?',
            ['É um desconto fixo da Wellmix', 'É o melhor preço de cada produto entre as ofertas, comparado num container cheio, na sua moeda e no seu Incoterm',
             'É o preço do seu último pedido', 'É o preço do book'], 1,
            'O portal compara as ofertas supondo um container cheio e devolve a cada um o melhor preço, sem dizer de quem é.'),
    clique("q8", "Aceitar o preço proposto", (CT, "p7"),
           'O preço proposto serve para você. Clique onde você aceita o preço deste produto.',
           '"Aceitar" fica com o preço proposto. Depois, "Enviar a resposta".'),
    cenario("q9", "Novo preço", (CC, "p5"),
            'Você ofereceu USD 2,18 e o preço proposto é USD 1,95. Você consegue fazer por USD 2,05. O que faz?',
            ['Recusa e espera', 'Marca "Novo preço", digita 2,05 e envia a resposta', 'Digita 2,50', 'Aceita e cobra a diferença depois'], 1,
            'O "Novo preço" pode ser qualquer valor até o que você já ofereceu. Acima dele, o portal recusa.'),
    cenario("q10", "Sem resposta à contraproposta", (CT, "p9"),
            'O prazo da contraproposta acabou e você não respondeu. O que vale?',
            ['O preço proposto', 'A oferta que você já tinha enviado', 'Nada: você sai da Pre-order', 'A Wellmix escolhe um preço'], 1,
            'Recusou ou não respondeu: vale a sua oferta original.'),
    cenario("q11", "Quando vira pedido", (V, "p3"),
            'Você aceitou tudo na contraproposta e nenhum outro fornecedor aceitou tudo. O que acontece?',
            ['A Wellmix abre outra Pre-order', 'A Pre-order vira pedido com você, sozinha', 'Você precisa mandar o book', 'Nada, até a Wellmix ligar'], 1,
            'Quem aceita tudo, sozinho, fica com o pedido. Com mais de um, a Wellmix escolhe; sem nenhum, cada produto vai ao menor preço, um pedido por fornecedor.'),
]

MODULO = {"modulo": {"id": 6, "titulo": "Pre-order de compra"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
