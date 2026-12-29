# Fornecedor · Módulo 8 · Pedido de compra: contrato e Embalagem
# Revisto em 29/12/2026 (só o aspecto: o histórico do passo e a conversa ficam à direita).
# Portal de 18/12/2026: o pedido nasce Master control, com a Entrega 1 e os cinco pedidos de amostra;
# o contrato de cada filho nasce assinado pela Wellmix e vem antes da Embalagem (passo Contrato);
# a Embalagem do Master control tem a faca, a foto em alta e o prazo de produção na própria tela (o
# quadro Die Cut e o pedido mínimo saíram). Dados: `_demo/e2e/caminho-pedido.spec.ts`, pontos
# f2-m8-contrato e f2-m8-embalagem.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Assinar o contrato'
C2 = '2 · Embalagem'
LINHA_ENTREGA = sel("main table tbody tr", "Entrega 1")
ABRIR_CONTRATO = sel("[data-contract-open]", dentro=LINHA_ENTREGA)
ASSINAR = "[data-order-sign-file] "
REQ = lambda chave: f'[data-flow-order-requirement^="{chave}__"]'  # noqa: E731
FACA, FOTO, PRAZO = REQ("die_cut"), REQ("hd_photo"), REQ("lead_time_confirmed")

cenas = [
    abertura("m8-a0-abertura", "Fornecedor", 'Pedido de compra: contrato e Embalagem', 8, [
        'A Wellmix aprovou os seus itens e criou o pedido de compra. Aqui você aprende as duas primeiras tarefas do pedido: assinar o contrato e enviar a embalagem.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ------------------------------------------------------------ 1 · Assinar o contrato
    capitulo("m8-c1-cartao", C1, 1, 2, "Assinar o contrato", "A Wellmix já assinou: baixe, assine, carimbe e envie",
             "Primeiro: o contrato."),
    tela("m8-c1-contrato", C1, "f2-m8-contrato", inicio="/app/tasks", salvar="f2-m8-s1", tarefa="Assinar o contrato de um pedido", passos=[
        clicar("p1", 'O contrato fica no menu. Abra o grupo "Pedido".', sel("aside button", "Pedido"), rotulo="Pedido", resumo='No menu, abra "Pedido"',
               espera={"seletor": "aside a[href='/app/flow/order/contract']"}),
        clicar("p2", 'E clique em "Contrato".', "aside a[href='/app/flow/order/contract']", rotulo="Contrato", rotulo_lado="direita",
               resumo='Clique em "Contrato"', espera={"url": "/app/flow/order/contract", "rede": True}),
        mostrar("p3", 'O pedido nasce como um Master control, o pedido pai, com um pedido filho por entrega e, no pedido de book, cinco pedidos de amostra. Cada filho tem o seu contrato: aqui, a Entrega 1 e as Amostras 1 a 5.',
                "main table tbody", foco=False),
        mostrar("p4", 'O contrato já nasce assinado pela Wellmix, com a data. Agora é a sua vez.', sel("td:nth-child(4)", dentro=LINHA_ENTREGA),
                rotulo="Assinado pela Wellmix", rotulo_lado="acima"),
        mostrar("p5", 'Na mesma linha, o contrato em PDF e em Excel, para baixar e conferir.', sel("[data-contract-pdf]", dentro=LINHA_ENTREGA),
                rotulo="PDF e Excel", rotulo_lado="acima"),
        clicar("p6", 'Abra o contrato da Entrega 1 pelo ícone no fim da linha.', ABRIR_CONTRATO, alvo_visual=LINHA_ENTREGA, rotulo="Abrir o contrato",
               rotulo_lado="esquerda", resumo='Clique no ícone "Abrir o contrato" da linha', espera={"url": "/purchase-order", "rede": True}),
        mostrar("p7", 'Confira o que foi combinado: o produto, o Incoterm, o preço por unidade, as caixas, a quantidade, o total, o container e a condição de pagamento.',
                sel("main table", "Glass jar 1.5L with lid"), rotulo="O que foi combinado", rotulo_lado="acima", foco=False),
        apontar("p8", 'Em "Sua vez de assinar", baixe o documento em PDF. Imprima, assine e carimbe.', "[data-order-pdf-step]",
                rotulo="Baixar o documento em PDF", rotulo_lado="direita", resumo='Baixe o documento em PDF, imprima, assine e carimbe',
                destaque_em={"em": "baixe"}),
        mostrar("p9", 'De volta ao portal, confira o nome de quem assinou.', ASSINAR + "input[name=name]", rotulo="Nome de quem assinou", rotulo_lado="acima"),
        anexar("p10", 'Depois, clique em "Enviar o documento assinado" e escolha o arquivo: o PDF ou uma foto do contrato assinado e carimbado. Atenção: escolher o arquivo já registra a assinatura.',
               ASSINAR + "input[type=file]", "contrato-assinado-e-carimbado.pdf", alvo_visual=ASSINAR + "[data-file-button]",
               rotulo="Enviar o documento assinado (PDF ou foto)", rotulo_lado="acima", resumo='Clique em "Enviar o documento assinado" e escolha o arquivo',
               destaque_em={"em": "clique"}, acao_em="fim", espera={"url": "signed=1", "rede": True}),
        mostrar("p11", 'Pronto: o contrato está assinado pelos dois. Os contratos dos cinco pedidos de amostra se assinam do mesmo jeito, na mesma lista.',
                '[data-order-signature="supplier"]', rotulo="Assinado", rotulo_lado="acima", pausa=0.6),
    ], cuidados=[
        {"erro": '"O arquivo assinado precisa ser PDF ou foto (JPG, PNG ou WebP)."',
         "solucao": "Envie o contrato assinado em PDF ou como foto, com até 50 MB."},
        {"erro": "Assinei o arquivo errado",
         "solucao": 'Escolher o arquivo já registra a assinatura. Confira antes; se enviou o errado, fale com a Wellmix pela conversa do pedido.'},
    ]),
    sua_vez("m8-c1-suavez", C1, "Assinar o contrato", [
        'No menu, em "Pedido", clique em "Contrato"',
        'Abra o contrato pelo ícone no fim da linha e confira',
        'Baixe o PDF, imprima, assine e carimbe',
        'Clique em "Enviar o documento assinado" e escolha o arquivo',
    ], "Agora é com você: pause o vídeo e assine o contrato de um pedido."),

    # ---------------------------------------------------------------------- 2 · Embalagem
    capitulo("m8-c2-cartao", C2, 2, 2, "Embalagem", "A faca, a foto em alta e o prazo de produção",
             "Agora: a Embalagem."),
    tela("m8-c2-embalagem", C2, "f2-m8-embalagem", inicio="/app/flow/order/art-material", salvar="f2-m8-s2", tarefa="Enviar a embalagem do pedido", passos=[
        mostrar("p1", 'Com o contrato assinado, começa a Embalagem, no menu "Pedido". A lista mostra o pedido, o que falta de cada parte e a próxima ação: aguardando você, enviar o die cut.',
                "main table tbody tr", foco=False),
        clicar("p2", 'Abra o pedido pelo ícone no fim da linha.', "[data-step-order-open]", rotulo="Abrir o pedido no passo", rotulo_lado="esquerda",
               resumo='Clique no ícone "Abrir o pedido no passo"', espera={"url": "/app/flow/order/art-material/", "rede": True}),
        mostrar("p3", '"Como este passo anda" mostra as três partes, todas com você: o die cut, a foto em alta e o prazo de produção.',
                {"texto": "Como este passo anda", "exato": True, "acima": 2}, foco=False),
        mostrar("p4", 'Na tabela, uma linha por produto. Com muitos produtos, marque as linhas e use "Preencher" no alto da coluna: o mesmo arquivo ou número vai para todos os marcados.',
                sel("button", "Preencher"), rotulo="Preencher", rotulo_lado="acima"),
        anexar("p5", 'Em "Ações deste passo", a faca da caixa, o die cut. Para um PDF, use "Escolher arquivo". O envio é automático.',
               FACA + ' input[aria-label="Escolher arquivo"]', "faca-caixa-pote-1500ml.pdf", alvo_visual=FACA + " [data-file-button]",
               rotulo="Escolher arquivo", rotulo_lado="acima", resumo='Na "Faca (die cut)", escolha o arquivo', destaque_em={"em": "Escolher"},
               acao_em="fim", espera={"seletor": FACA + '[data-step-action="done"]', "rede": True}),
        anexar("p6", 'Depois, a foto do produto em alta resolução, em "Tirar ou escolher foto".', FOTO + " input[type=file]", "foto-alta-pote-1500ml.jpg",
               alvo_visual=FOTO + " [data-photo-button]", rotulo="Tirar ou escolher foto", rotulo_lado="acima",
               resumo='Na "Foto em alta resolução", escolha a foto', acao_em="fim",
               espera={"seletor": FOTO + '[data-step-action="done"]', "rede": True}),
        mostrar("p7", 'Por último, o prazo de produção, em dias. O campo já vem com o que foi combinado na Pre-order: 35 dias.', PRAZO + " input[name=value]",
                rotulo="Prazo de produção (dias)", rotulo_lado="acima"),
        clicar("p8", 'Se estiver certo, clique em "Enviar". Se mudou, corrija antes.', PRAZO + " button[type=submit]", rotulo="Enviar", rotulo_lado="direita",
               resumo='Confira o prazo e clique em "Enviar"', espera={"seletor": PRAZO + '[data-step-action="done"]', "rede": True}),
        mostrar("p9", 'Tudo o que você envia vai na hora para "Já feito", com a miniatura. Ali, o lápis edita e a lixeira limpa, enquanto a próxima etapa não começou.',
                {"texto": "Já feito", "exato": False, "acima": 2}, foco=False),
        mostrar("p10", 'E à direita, o "Histórico do passo" registra quem enviou o quê, e quando; logo abaixo, a conversa com a Wellmix. Com o die cut, a foto e o prazo de todos os produtos, a agência começa a arte.',
                {"texto": "Histórico do passo", "exato": True, "acima": 2}, pausa=0.6),
    ], cuidados=[
        {"erro": '"Arquivo grande demais (máx. 50 MB). Reduza ou envie em PDF compactado."',
         "solucao": "Cada arquivo pode ter até 50 MB. Reduza o arquivo e envie de novo."},
        {"erro": "A arte ainda não começou",
         "solucao": "A agência só começa quando todos os produtos do pedido têm o die cut, a foto em alta e o prazo. Confira a tabela do passo."},
    ]),
    sua_vez("m8-c2-suavez", C2, "Enviar a embalagem", [
        'No menu, em "Pedido", clique em "Embalagem" e abra o pedido',
        'Envie a faca em "Faca (die cut)" e a foto em "Foto em alta resolução"',
        'Confira o prazo de produção e clique em "Enviar"',
        'Com muitos produtos, use "Preencher" na tabela',
    ], "Sua vez. Pause o vídeo e envie a embalagem de um pedido."),

    encerramento("m8-z9-resumo", 'Contrato assinado e embalagem enviada', 'O contrato de cada pedido filho e a Embalagem do Master control.', [
        'Resumindo: o contrato de cada pedido filho já vem assinado pela Wellmix, e você assina e envia no passo "Contrato". Depois, na Embalagem, envia a faca, a foto em alta e o prazo de produção.',
        'Agora responda ao quiz deste módulo. No próximo, o sinal.',
    ]),
]

K = "m8-c1-contrato"
E = "m8-c2-embalagem"
perguntas = [
    cenario("q1", "Quem assina primeiro", (K, "p4"),
            'Você abriu o passo "Contrato". Quem assina o contrato primeiro?',
            ['Você, e depois a Wellmix', 'A Wellmix: o contrato já nasce assinado por ela, e a vez é sua', 'O despachante', 'Ninguém: o contrato não é assinado'], 1,
            'O contrato nasce com a assinatura da Wellmix. Você baixa, assina, carimba e envia.'),
    cenario("q2", "Os pedidos filhos", (K, "p3"),
            'Por que a lista do passo "Contrato" tem seis contratos para um pedido só?',
            ['É um erro do portal', 'O pedido pai tem um filho por entrega e cinco pedidos de amostra, e cada filho tem o seu contrato', 'São seis fornecedores', 'Cada produto tem um contrato'], 1,
            'O Master control tem os pedidos filhos: as entregas e as amostras. Cada um tem o seu contrato.'),
    cenario("q3", "O que registra a assinatura", (K, "p10"),
            'No documento do pedido, o que registra a sua assinatura?',
            ['Clicar em "Baixar o documento em PDF"', 'Escolher o arquivo assinado em "Enviar o documento assinado"', 'Digitar o nome de quem assinou', 'Abrir o contrato'], 1,
            'Escolher o arquivo já registra a assinatura, com o arquivo guardado no pedido. Confira antes de escolher.'),
    clique("q4", "Enviar a faca em PDF", (E, "p5"),
           'Você tem a faca da caixa em PDF. Clique no botão certo para enviar.',
           'Na "Faca (die cut)", "Escolher arquivo" aceita PDF. "Tirar ou escolher foto" é para imagem.'),
    cenario("q5", "O prazo de produção", (E, "p8"),
            'O prazo de produção veio com 35 dias, mas a fábrica precisa de 40. O que fazer?',
            ['Enviar 35 e avisar depois', 'Corrigir para 40 e clicar em "Enviar"', 'Deixar em branco', 'Recusar o pedido'], 1,
            'O campo vem com o combinado. Se mudou, corrija antes de enviar: é ele que vale para o pedido.'),
    cenario("q6", "Muitos produtos", (E, "p4"),
            'O pedido tem 18 produtos com a mesma faca. Qual é o jeito mais rápido?',
            ['Enviar produto por produto', 'Marcar os produtos na tabela e usar "Preencher" no alto da coluna', 'Mandar por e-mail', 'Pedir à Wellmix'], 1,
            '"Preencher" leva o mesmo arquivo ou número para todos os produtos marcados.'),
    cenario("q7", "Quando a arte começa", (E, "p10"),
            'Quando a agência começa a arte?',
            ['Logo depois do contrato', 'Quando todos os produtos do pedido têm o die cut, a foto em alta e o prazo', 'Depois do embarque', 'Quando o sinal é pago'], 1,
            'A arte espera a Embalagem completa de todos os produtos do pedido.'),
]

MODULO = {"modulo": {"id": 8, "titulo": 'Pedido de compra: contrato e Embalagem'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
