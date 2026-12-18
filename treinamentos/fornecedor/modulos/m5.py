# Fornecedor · Módulo 5 · Conversa e contraproposta
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Conversar com a Wellmix'
C2 = '2 · Responder à contraproposta'
FORM = "form:has([data-supplier-answer-submit]) "
OBS = "Tampa preta e caixa com a marca: USD 2,25 por peça."
MSG = "Bom dia! A tampa preta é a deste modelo? Segue a foto de referência."
POTE_PEND = "Solicitação nº 1: Glass jar"
ABRIR_1 = abrir_na_linha(POTE_PEND)
ROW = lambda nome: f'[data-supplier-table-row]:has-text("{nome}") '  # noqa: E731
ABRIR_LISTA = "main a[data-supplier-request-open]"
VAI_PRODUTO = {"url": "view=item", "rede": True}

cenas = [
    abertura("m5-a0-abertura", "Fornecedor", 'Pre-order: conversa e contraproposta', 5, [
        'Depois da sua resposta, a negociação continua. Aqui você aprende a conversar com a Wellmix dentro da Pre-order, com mensagem e arquivo.',
        'E a responder quando ela devolve a sua oferta com uma contraproposta.',
    ]),

    # ----------------------------------------------- 1 · Conversar com a Wellmix
    capitulo("m5-c1-cartao", C1, 1, 2, "Conversar com a Wellmix", "Mensagem e arquivo dentro da solicitação",
             "Agora: a conversa dentro da solicitação."),
    tela("m5-c1-conversa", C1, "f2-m3-s2", salvar="f2-m3-s3", inicio="/app/supplier-requests", tarefa="Mandar mensagem e arquivo na solicitação",
         antes=[pre("clicar", ABRIR_LISTA, {"url": "/app/supplier-requests/[^/?]+$", "rede": True})], passos=[
        mostrar("p1", 'Ficou com dúvida, ou quer combinar um detalhe? Fale com a Wellmix dentro da própria solicitação. Assim a conversa fica junto do produto.',
                {"papel": "heading", "nome": "Produtos desta solicitação"}, foco=False),
        fora(clicar("p2", 'Na tabela, o ícone "Mensagem" abre uma caixa para um recado rápido, só com texto.', "[data-supplier-table-message]",
                    rotulo="Mensagem", rotulo_lado="acima", zoom=1.4, espera={"seletor": "dialog[open]"})),
        fora(clicar("p3", 'Fecho, porque desta vez quero mandar também uma foto.', "dialog[open] button[aria-label='Fechar']",
                    espera={"some": "dialog[open]"})),
        clicar("p4", 'Para mandar um arquivo junto, abra o produto. Aqui, o pote.', ROW("Glass jar") + "[data-supplier-table-open]", rotulo="Abrir produto", rotulo_lado="acima",
               resumo='Clique no ícone "Abrir produto"', espera=VAI_PRODUTO, zoom=1.4),
        mostrar("p5", 'À direita, embaixo do quadro "Responder", fica a "Conversa" deste produto, já aberta.', "[data-request-chat-toggle]",
                rotulo="Conversa", rotulo_lado="esquerda", resumo='À direita, ache a "Conversa", embaixo de "Responder"'),
        {**digitar("p6", 'Escreva sua mensagem no campo de baixo. Neste exemplo, uma pergunta sobre a tampa, que vai junto com uma foto.', "[data-negotiation-message-text]", MSG, rotulo="Escreva uma mensagem",
                   rotulo_lado="acima", resumo="Escreva a mensagem", acao_em={"apos": "mensagem"}, pausa=0.4), "sim": False},
        anexar("p7", 'Para anexar, use o ícone à esquerda do campo e escolha o arquivo. Vale foto, PDF ou Excel.', "[data-negotiation-message-file]",
               "tampa-preta-referencia.jpg", alvo_visual="label:has([data-negotiation-message-file])", rotulo="Arquivo (opcional)",
               rotulo_lado="acima", resumo="Clique no clipe e escolha o arquivo", acao_em="fim", zoom=1.3),
        clicar("p8", 'E clique no botão de enviar, à direita do campo.', "[data-negotiation-message-submit]", rotulo="Enviar", rotulo_lado="acima",
               resumo='Clique em "Enviar"', espera={"url": "negotiation=message", "rede": True}, zoom=1.3),
        mostrar("p9", 'Mensagem enviada. Ela fica na conversa, com o arquivo, e a Wellmix recebe um aviso.', texto("Mensagem enviada.")),
        mostrar("p10", 'Só a Wellmix e a sua empresa abrem esse arquivo.', sel("[data-request-chat] a", "tampa-preta-referencia.jpg"), pausa=0.6),
    ], cuidados=[
        {"erro": '"Arquivo não aceito: envie foto, PDF ou Excel."',
         "solucao": "A conversa não aceita vídeo. Nada foi enviado: mande foto, PDF ou Excel. O vídeo da amostra vai na amostragem."},
    ]),
    cuidado("m5-c1-cuidado", C1, "f2-m3-s2", inicio="/app/supplier-requests", antes=[
        pre("clicar", ABRIR_LISTA, {"url": "/app/supplier-requests/[^/?]+$", "rede": True}),
        pre("clicar", ROW("Glass jar") + "[data-supplier-table-open]", VAI_PRODUTO),
    ], passos=[
        mostrar("p1", 'Agora um cuidado. Voltei no tempo: a conversa ainda está vazia. Ela aceita foto, PDF e Excel. Vídeo não entra.', "[data-request-chat]", foco=False),
        anexar("p2", 'Veja o que acontece se eu escolher um vídeo.', "[data-negotiation-message-file]", "amostra-3d-video.mp4",
               alvo_visual="label:has([data-negotiation-message-file])", acao_em="fim"),
        clicar("p3", 'Depois, o botão de enviar.', "[data-negotiation-message-submit]", espera={"texto": "Arquivo não aceito", "rede": True}),
        mostrar("p4", 'O portal responde que o arquivo não foi aceito. Nada foi enviado. O vídeo da amostra tem lugar próprio: o quadro "Amostragem" do produto, que você vê no Módulo 7.',
                texto("Arquivo não aceito: envie foto, PDF ou Excel."), pausa=0.6),
    ]),
    sua_vez("m5-c1-suavez", C1, "Mandar uma mensagem com arquivo", [
        'Abra a solicitação e clique no ícone "Abrir produto"',
        'À direita, ache a "Conversa", embaixo de "Responder"',
        "Escreva a mensagem e anexe uma foto pelo clipe",
        'Clique em "Enviar"',
    ], "Agora você. Pause, abra a conversa de uma solicitação e mande uma mensagem."),

    # ---------------------------------------------- 2 · Responder à contraproposta
    capitulo("m5-c2-cartao", C2, 2, 2, "Responder à contraproposta", "Aceitar, propor de novo ou recusar",
             "Por fim: a contraproposta da Wellmix."),
    tela("m5-c2-contra", C2, "f2-m3-contra", tarefa="Responder a uma contraproposta", passos=[
        mostrar("p1", 'A Wellmix pode devolver a sua resposta com outros valores. É a contraproposta. A pendência volta para a sua lista, com esse aviso.',
                linha(POTE_PEND)),
        clicar("p2", 'Na linha do pote, clique no ícone de abrir, à direita.', ABRIR_1, alvo_visual=linha(POTE_PEND), 
               resumo='Em Pendências, clique no ícone de abrir na solicitação com a contraproposta', espera={"url": "/app/supplier-requests/", "rede": True}),
        mostrar("p3", 'A tabela confirma: a contraproposta espera você.',
                texto("Contraproposta esperando você: confirme, renegocie ou recuse."), rotulo="Vez", rotulo_lado="acima"),
        clicar("p4", 'Abra o pote para ver os detalhes.', ROW("Glass jar") + "[data-supplier-table-open]", rotulo="Abrir produto", rotulo_lado="acima",
               resumo='Clique no ícone "Abrir produto"', espera=VAI_PRODUTO, zoom=1.4),
        mostrar("p5", 'No "Histórico de interações", a última linha é a contraproposta. A Wellmix propõe dois dólares e dezoito centavos, com o mesmo prazo, e deixa um comentário.',
                sel("[data-timeline] li", "Contraproposta da Wellmix"), rotulo="Contraproposta", rotulo_lado="esquerda"),
        mostrar("p6", 'À direita, no quadro "Responder", você responde.', texto("A Wellmix devolveu com uma contraproposta."), foco=False),
        mostrar("p7", 'Os campos já vêm com os valores que a Wellmix propôs.', "[data-negotiation-price]", rotulo="Preço por peça", rotulo_lado="esquerda"),
        mostrar("p8", 'São três saídas. "Aceitar": os valores da Wellmix viram a sua resposta. "Enviar nova proposta": você muda os campos e devolve. "Recusar": fica valendo a sua resposta anterior.',
                '[data-negotiation-respond="accept"]', rotulo="Aceitar", rotulo_lado="acima", destaque_em={"em": "Aceitar"},
                destaques=[{"alvo": {"seletor": '[data-negotiation-respond="counter"]'}, "rotulo": "Enviar nova proposta", "rotulo_lado": "acima", "em": {"em": "Enviar"}},
                           {"alvo": {"seletor": '[data-negotiation-respond="reject"]'}, "rotulo": "Recusar", "rotulo_lado": "acima", "em": {"em": "Recusar"}}]),
        clicar("p9", 'Neste caso, o preço serve. Clique em "Aceitar".', '[data-negotiation-respond="accept"]', rotulo="Aceitar", rotulo_lado="acima",
               resumo='Confira os valores e clique em "Aceitar"', espera={"texto": "Contraproposta aceita", "rede": True}),
        mostrar("p10", 'A contraproposta foi aceita. Os valores propostos agora são a sua resposta.', texto("Contraproposta aceita")),
        mostrar("p11", 'Agora a decisão é da Wellmix. Antes de decidir, ela pode pedir uma amostra do item, como você vê no Módulo 7.', pausa=0.6),
    ], cuidados=[
        {"erro": 'Nova proposta sem preço: "Informe o preço por peça para dizer que faz."',
         "solucao": 'Na nova proposta o preço é obrigatório. Preencha o valor e clique em "Enviar nova proposta" de novo.'},
    ]),
    cuidado("m5-c2-cuidado", C2, "f2-m3-contra", antes=[
        pre("clicar", ABRIR_1, {"url": "/app/supplier-requests/", "rede": True}),
        pre("clicar", ROW("Glass jar") + "[data-supplier-table-open]", VAI_PRODUTO),
    ], passos=[
        mostrar("p1", 'Outro cuidado. Voltei à contraproposta, antes do aceite. Na nova proposta, o preço é obrigatório.', texto("Responder à contraproposta", exato=True), foco=False),
        digitar("p2", 'Veja o que acontece sem o preço.', "[data-negotiation-price]", "", rotulo="Preço por peça", rotulo_lado="esquerda"),
        clicar("p3", 'E envio a nova proposta assim mesmo.', '[data-negotiation-respond="counter"]', espera={"texto": "Informe o preço por peça para dizer que faz.", "rede": True}),
        mostrar("p4", 'O portal recusa, porque falta o preço por peça. Nada mudou. Basta informar o valor e enviar de novo.',
                texto("Informe o preço por peça"), pausa=0.6),
    ]),
    sua_vez("m5-c2-suavez", C2, "Responder a uma contraproposta", [
        'Em Pendências, clique no ícone de abrir na solicitação com a contraproposta',
        'Clique no ícone "Abrir produto"',
        'Confira os valores em "Responder à contraproposta"',
        'Clique em "Aceitar", "Enviar nova proposta" ou "Recusar"',
    ], "Sua vez. Pause o vídeo e responda a uma contraproposta."),

    encerramento("m5-z9-resumo", 'Negociação pelo portal', 'Conversar dentro da Pre-order e responder à contraproposta.', [
        'Resumindo: a conversa fica dentro da Pre-order, junto do produto. A contraproposta você aceita, devolve com outra proposta ou recusa.',
        'Agora responda ao quiz deste módulo. No próximo, a Pre-order de compra.',
    ]),
]

perguntas = [
    cenario("q8", "Mandar uma foto dentro da solicitação", ("m5-c1-conversa", "p5"),
            'Você quer mandar à Wellmix a foto de uma tampa, dentro da solicitação. Por onde?',
            ['Pelo ícone "Mensagem" da tabela', 'Pela tela do produto: a "Conversa", à direita, com o anexo ao lado do campo', 'Pela "Conta corrente"', 'Por "Convites de book"'], 1,
            'O ícone "Mensagem" da tabela leva só texto. Para anexar foto, PDF ou Excel, abra o produto e use a "Conversa", à direita.'),
    cenario("q9", "Arquivo não aceito na conversa", ("m5-c1-cuidado", "p4"),
            'Você tentou mandar um vídeo pela conversa e apareceu "Arquivo não aceito: envie foto, PDF ou Excel". E agora?',
            ['Tentar de novo até passar', 'Mandar foto, PDF ou Excel; o vídeo da amostra vai na amostragem', 'Recusar a oferta', 'Abrir outra solicitação'], 1,
            'A conversa aceita foto, PDF e Excel. Vídeo da amostra tem lugar próprio: a amostragem.'),
    ordenar("q10", "Passos para aceitar a contraproposta", ("m5-c2-contra", "p2"),
            'Ponha em ordem os passos para aceitar uma contraproposta da Wellmix.',
            ['Em Pendências, clicar no ícone de abrir na solicitação com a contraproposta', 'Clicar no ícone "Abrir produto"',
             'Conferir os valores que a Wellmix propôs', 'Clicar em "Aceitar"'],
            'A pendência leva à tabela; o produto mostra os valores propostos; depois de conferir, "Aceitar".'),
    cenario("q11", "Aceitar, propor de novo ou recusar", ("m5-c2-contra", "p8"),
            'A Wellmix propôs USD 2,18 (cerca de RMB 14,54) e você só consegue fazer por USD 2,20 (cerca de RMB 14,68). O que fazer na resposta à contraproposta?',
            ['"Aceitar"', 'Mudar o preço para USD 2,20 (cerca de RMB 14,68) e clicar em "Enviar nova proposta"', '"Recusar"', 'Não responder'], 1,
            '"Enviar nova proposta" devolve os valores que você escrever. "Aceitar" fecha nos valores da Wellmix e "Recusar" mantém a sua resposta anterior.'),
    clique("q12", "Fechar nos valores da Wellmix", ("m5-c2-contra", "p9"),
           'A contraproposta serve. Clique no botão que fecha nos valores da Wellmix.',
           '"Aceitar" faz os valores propostos virarem a sua resposta. Depois disso, a vez é da Wellmix.'),
    cenario("q13", "Onde a contraproposta aparece", ("m5-c2-contra", "p5"),
            'A pendência avisa que a Wellmix fez uma contraproposta. Dentro do produto, onde você vê o valor e o comentário dela?',
            ['Na última linha do "Histórico de interações"', 'Só no e-mail', 'Em "Meus books"', 'Na conversa do book'], 0,
            'A contraproposta é a última linha do "Histórico de interações" do produto, com o valor e o comentário da Wellmix.'),
    cenario("q14", "Recusar a contraproposta", ("m5-c2-contra", "p8"),
            'Você clicou em "Recusar" na contraproposta. O que fica valendo?',
            ['Os valores da Wellmix', 'A sua resposta anterior', 'Nada: o item é cancelado', 'Um preço médio entre os dois'], 1,
            '"Recusar" mantém a sua resposta anterior. Depois, a decisão volta para a Wellmix.'),
]

MODULO = {"modulo": {"id": 5, "titulo": 'Pre-order: conversa e contraproposta'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
