# Fornecedor · Módulo 12 · Amostras do pedido
# Portal de 29/12/2026 (refeito, docs/SAMPLE_FLOW.md, "Passo Amostra em três blocos"): a Amostra
# abre nos pedidos de amostras com a 1ª inspeção aprovada da Entrega; de cada produto, a foto na
# balança, a da balança com água (opcional), a da embalagem e o vídeo, aprovados pela Wellmix (ou
# pelo GP do book); 1. dados do pedido para o booking com a data da retirada; 2. produtos; 3.
# Montagem de caixas ("Montar caixa": quantidades, foto e vídeo da caixa, medidas e etiqueta); a
# amostra validada vai direto à Solicitação de Container. Saiu o envio com rastreio e comprovante;
# a Entrega não espera a devolução da amostra.
# Dados: `_demo/e2e/caminho-pedido.spec.ts`, pontos f2-m12-amostra e f2-m12-caixas (Amostra 1 = #3).
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Fotos e vídeo da amostra'
C2 = '2 · Dados e caixas'
REQ = lambda chave: f'[data-flow-order-requirement^="{chave}__"]'  # noqa: E731
BALANCA, AGUA, EMBALAGEM, VIDEO = REQ("sample_photo_scale"), REQ("sample_photo_water"), REQ("sample_photo_package"), REQ("sample_video")
NA_AMOSTRA = {"url": "/app/flow/production/sample/", "rede": True}
CAIXA = "form[data-shipping-new-box] "
LINHA_DADOS = linha("Dados do pedido e caixas · pedido #3")


def foto(id, fala, req, arquivo, rotulo, resumo):
    return anexar(id, fala, req + " input[type=file]", arquivo, alvo_visual=req, rotulo=rotulo, rotulo_lado="acima", acao_em="fim",
                  resumo=resumo, espera={"seletor": req + '[data-step-action="done"]', "rede": True})


cenas = [
    abertura("m12-a0-abertura", "Fornecedor", 'Amostras do pedido', 12, [
        'O pedido de book nasce com cinco pedidos de amostra, de três peças de cada variação. Quando a primeira inspeção da entrega é aprovada, eles abrem para você.',
        'Aqui você aprende o passo Amostra: as fotos e o vídeo de cada produto, os dados do pedido com a data da retirada e a montagem das caixas.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ----------------------------------------------------- 1 · Fotos e vídeo da amostra
    capitulo("m12-c1-cartao", C1, 1, 2, "Fotos e vídeo da amostra", "A balança, a embalagem e o vídeo de cada produto",
             "Primeiro: as fotos e o vídeo da amostra."),
    tela("m12-c1-amostras", C1, "f2-m12-amostra", inicio="/app/tasks", salvar="f2-m12-s1", tarefa="Enviar as fotos e o vídeo da amostra", passos=[
        mostrar("p1", 'Com a inspeção da Entrega 1 aprovada, a Amostra 1, o pedido número 3, entra no passo Amostra. A etapa "Amostra" das Pendências acende.',
                '[data-supplier-step="sample"]', rotulo="Amostra", rotulo_lado="abaixo"),
        clicar("p2", 'O passo fica no menu: abra o grupo "Produção".', sel("aside button", "Produção"), rotulo="Produção", resumo='No menu, abra "Produção"',
               espera={"seletor": "aside a[href='/app/flow/production/sample']"}),
        clicar("p3", 'E clique em "Amostra".', "aside a[href='/app/flow/production/sample']", rotulo="Amostra", rotulo_lado="direita",
               resumo='Clique em "Amostra"', espera={"url": "/app/flow/production/sample$", "rede": True}),
        mostrar("p4", 'A lista mostra o Master control e, embaixo, a Amostra 1, com o que falta: a foto na balança e os dados do pedido.',
                sel("main table tbody tr", "Amostra 1"), foco=False),
        clicar("p5", 'Abra a amostra pelo ícone no fim da linha.', "main a[data-step-order-open]", rotulo="Abrir o pedido no passo", rotulo_lado="esquerda",
               resumo="Abra a amostra pelo ícone da linha", espera=NA_AMOSTRA),
        mostrar("p6", '"Como este passo anda" mostra todas as partes, e quem faz cada uma: os dados do pedido, as fotos e o vídeo de cada produto, a aprovação da Wellmix, a montagem das caixas e a validação.',
                {"texto": "Como este passo anda", "exato": True, "acima": 2}, foco=False),
        mostrar("p7", 'Na tabela, uma linha por produto. Com muitos produtos, marque as linhas e use "Preencher" no alto da coluna: a mesma foto ou o mesmo vídeo vai para todos os marcados.',
                sel("button", "Preencher"), rotulo="Preencher", rotulo_lado="acima"),
        foto("p8", 'Em "Ações deste passo", a foto do produto na balança. Use "Tirar ou escolher foto". O envio é na hora.', BALANCA,
             "inspecao-na-balanca.jpg", "Foto do produto na balança", "Envie a foto do produto na balança"),
        mostrar("p9", 'A foto na balança com água é opcional: serve para validar os mililitros, quando o produto leva líquido.', AGUA,
                rotulo="Opcional", rotulo_lado="acima"),
        foto("p10", 'Agora, a foto da embalagem.', EMBALAGEM, "inspecao-com-embalagem.jpg", "Foto da embalagem", "Envie a foto da embalagem"),
        anexar("p11", 'E o vídeo do produto, em "Escolher vídeo". Aqui só vale arquivo de vídeo.', VIDEO + " input[type=file]", "amostra-3d-video.mp4",
               alvo_visual=VIDEO, rotulo="Escolher vídeo", rotulo_lado="acima", acao_em="fim", resumo="Envie o vídeo do produto",
               espera={"seletor": VIDEO + '[data-step-action="done"]', "rede": True}),
        mostrar("p12", 'Pronto: agora a Wellmix, ou o gerente de produto do book, aprova a amostra. Se reprovar, as fotos voltam para você com o motivo, e você envia de novo.',
                {"texto": "Já feito", "exato": False, "acima": 2}, foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": 'O vídeo não sobe',
         "solucao": 'O item do vídeo só aceita arquivo de vídeo. Grave de novo e envie em "Escolher vídeo".'},
        {"erro": 'A amostra foi reprovada',
         "solucao": 'Leia o motivo da Wellmix, refaça as fotos ou o vídeo e envie de novo: a aprovação volta a esperar.'},
    ]),
    sua_vez("m12-c1-suavez", C1, "Fotos e vídeo da amostra", [
        'No menu, abra "Produção" e clique em "Amostra"',
        'Abra a amostra pelo ícone no fim da linha',
        'Envie a foto na balança, a da embalagem e o vídeo',
        'Com muitos produtos, use "Preencher" na tabela',
    ], "Agora é com você: pause o vídeo e envie as fotos e o vídeo de uma amostra."),

    # ----------------------------------------------------------------- 2 · Dados e caixas
    capitulo("m12-c2-cartao", C2, 2, 2, "Dados e caixas", "A data da retirada e a montagem das caixas",
             "Agora: os dados do pedido e as caixas."),
    tela("m12-c2-caixas", C2, "f2-m12-caixas", inicio="/app/tasks", salvar="f2-m12-s2", tarefa="Informar a retirada e montar as caixas da amostra", passos=[
        mostrar("p1", 'Com a amostra aprovada, a pendência é "Dados do pedido e caixas".', LINHA_DADOS),
        clicar("p2", 'Na linha dela, clique no ícone de abrir.', abrir_na_linha("Dados do pedido e caixas · pedido #3"), alvo_visual=LINHA_DADOS,
               resumo='Em Pendências, abra "Dados do pedido e caixas"', espera=NA_AMOSTRA),
        mostrar("p3", 'No bloco 1, "Dados do pedido para o booking", uma vez por pedido: o local de envio, o porto de origem e a data da retirada das amostras. O porto de destino vem do pedido.',
                {"texto": "1. Dados do pedido para o booking", "exato": True, "acima": 2}, foco=False),
        digitar("p4", 'Digite o local de envio.', "[data-order-shipping-form] [data-shipping-address]", "Shenzhen Supplier A, Bao'an District, Shenzhen",
                rotulo="Local de envio", rotulo_lado="acima", resumo="Digite o local de envio"),
        digitar("p5", 'O porto de origem.', "[data-order-shipping-form] [data-shipping-origin]", "SHENZHEN", rotulo="Porto de origem", rotulo_lado="acima",
                resumo="Digite o porto de origem"),
        data("p6", 'E a data da retirada das amostras.', "[data-shipping-pickup]", 3, rotulo="Data da retirada das amostras", rotulo_lado="acima",
             resumo="Informe a data da retirada"),
        clicar("p7", 'Clique em "Salvar" para guardar os dados.', "[data-order-shipping-form] [data-shipping-save]", rotulo="Salvar", rotulo_lado="direita",
               resumo='Clique em "Salvar"', espera={"url": "shippingDone=saved", "rede": True}),
        clicar("p8", 'Mais abaixo, no bloco 3, a "Montagem de caixas". Clique em "Montar caixa".', "[data-shipping-build-box]", rotulo="Montar caixa",
               rotulo_lado="acima", resumo='Clique em "Montar caixa"', espera={"seletor": CAIXA + "[data-shipping-box-qty]"}),
        digitar("p9", 'Na janela, escolha quanto de cada produto vai nesta caixa: aqui, as três peças.', CAIXA + "[data-shipping-box-qty]", "3",
                rotulo="Nesta caixa", rotulo_lado="acima", resumo="Digite as peças de cada produto nesta caixa"),
        digitar("p10", 'As medidas da caixa: comprimento, largura e altura.', CAIXA + '[data-shipping-box-size="lengthCm"]', "40",
                rotulo="Medidas (cm)", rotulo_lado="acima", resumo="Digite as medidas da caixa"),
        fora(digitar("p10b", None, CAIXA + '[data-shipping-box-size="widthCm"]', "30")),
        fora(digitar("p10c", None, CAIXA + '[data-shipping-box-size="heightCm"]', "30")),
        digitar("p11", 'O código da etiqueta da caixa.', CAIXA + "[data-shipping-box-label]", "AM-0115-01", rotulo="Código da etiqueta", rotulo_lado="acima",
                resumo="Digite o código da etiqueta"),
        anexar("p12", 'A foto da caixa fechada,', CAIXA + 'input[type=file]:not([name="video"])', "inspecao-com-embalagem.jpg",
               rotulo="Foto da caixa fechada", rotulo_lado="acima", acao_em="fim", resumo="Escolha a foto da caixa fechada"),
        anexar("p13", 'e o vídeo dela.', CAIXA + "[data-shipping-box-video]", "amostra-3d-video.mp4", rotulo="Vídeo da caixa", rotulo_lado="acima",
               acao_em="fim", resumo="Escolha o vídeo da caixa"),
        clicar("p14", 'Clique em "Fechar a caixa".', CAIXA + "[data-shipping-box-close]", rotulo="Fechar a caixa", rotulo_lado="acima",
               resumo='Clique em "Fechar a caixa"', espera={"seletor": "[data-shipping-box]", "rede": True}),
        mostrar("p15", 'A caixa entra no resumo, com as peças e os metros cúbicos. Só o produto com a amostra aprovada entra na caixa.',
                "[data-shipping-box]", rotulo="Caixa 1", rotulo_lado="acima"),
        clicar("p16", 'Com todas as peças nas caixas, clique em "Enviar para a Wellmix".', "[data-shipping-submit]", rotulo="Enviar para a Wellmix",
               rotulo_lado="acima", resumo='Clique em "Enviar para a Wellmix"', espera={"url": "shippingDone=submitted", "rede": True}),
        mostrar("p19", 'A Wellmix valida os dados e as caixas. Validada, a amostra vai direto para a Solicitação de Container, e o envio segue pelo booking do agente de carga, sem rastreio à mão. A entrega não espera a amostra.',
                "main", foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": '"Ainda sem aprovação, não entram nas caixas"',
         "solucao": 'Só o produto com a amostra aprovada pela Wellmix entra na caixa. Espere a aprovação, ou corrija o que foi reprovado.'},
        {"erro": '"Para enviar falta: …"',
         "solucao": 'O quadro diz o que falta: o local de envio, o porto, a data da retirada, a aprovação ou as peças nas caixas.'},
    ]),
    sua_vez("m12-c2-suavez", C2, "Dados e caixas da amostra", [
        'Em Pendências, abra "Dados do pedido e caixas"',
        'Digite o local de envio, o porto de origem e a data da retirada, e salve',
        'Em "Montar caixa", informe as peças, as medidas, a etiqueta, a foto e o vídeo',
        'Clique em "Enviar para a Wellmix"',
    ], "Sua vez. Pause o vídeo, monte a caixa e envie a amostra."),

    encerramento("m12-z9-resumo", 'Amostras prontas', 'Fotos, vídeo, dados e caixas de cada pedido de amostra.', [
        'Resumindo: em cada pedido de amostra, você envia as fotos e o vídeo de cada produto, informa os dados com a data da retirada e monta as caixas. A Wellmix aprova e valida, e a amostra segue pelo booking.',
        'Agora responda ao quiz deste módulo. No próximo, a Solicitação de Container e o container na origem.',
    ]),
]

A, K = "m12-c1-amostras", "m12-c2-caixas"
perguntas = [
    cenario("q1", "Quando a amostra abre", (A, "p1"),
            'Quando os pedidos de amostra entram no passo Amostra?',
            ['Logo depois do contrato', 'Quando a primeira inspeção da entrega é aprovada', 'Depois do embarque', 'Quando o cliente pede'], 1,
            'A primeira inspeção aprovada da entrega abre a Amostra nos pedidos de amostra.'),
    cenario("q2", "O que a amostra pede", (A, "p8"),
            'Quais itens de cada produto a amostra pede?',
            ['Só o rastreio do correio', 'A foto na balança, a foto da embalagem e o vídeo; a da balança com água é opcional', 'O contrato assinado', 'O packing list'], 1,
            'De cada produto: balança, embalagem e vídeo. A balança com água serve para validar os mililitros.'),
    cenario("q3", "Amostra reprovada", (A, "p12"),
            'A Wellmix reprovou a amostra de um produto. O que fazer?',
            ['Nada: a amostra segue assim mesmo', 'Ler o motivo, refazer as fotos ou o vídeo e enviar de novo', 'Montar a caixa sem esse produto', 'Cancelar o pedido de amostra'], 1,
            'As fotos voltam com o motivo. Reenviadas, a aprovação volta a esperar.'),
    clique("q4", "Montar a caixa", (K, "p8"),
           'Os dados estão salvos. Clique no botão que abre a montagem de uma caixa.',
           '"Montar caixa" abre a janela com as quantidades, as medidas, a etiqueta, a foto e o vídeo da caixa.'),
    cenario("q5", "O que a caixa pede", (K, "p9"),
            'Na janela "Montar caixa", o que você informa?',
            ['Só o peso', 'As peças de cada produto, as medidas, o código da etiqueta, a foto e o vídeo da caixa', 'O número do container', 'O preço'], 1,
            'Cada caixa tem as peças, as medidas, a etiqueta, a foto da caixa fechada e o vídeo.'),
    cenario("q6", "Produto sem aprovação", (K, "p15"),
            'Um produto ainda não teve a amostra aprovada. Ele entra na caixa?',
            ['Sim, normalmente', 'Não: só o produto com a amostra aprovada entra na caixa', 'Sim, se você pedir', 'Só na entrega'], 1,
            'O portal só aceita na caixa o produto com a amostra aprovada.'),
    cenario("q7", "Como a amostra viaja", (K, "p19"),
            'A Wellmix validou os dados e as caixas da amostra. Como ela é enviada?',
            ['Você manda pelo correio e informa o rastreio', 'Vai direto para a Solicitação de Container e segue pelo booking do agente de carga', 'Vai junto com a invoice', 'Fica na fábrica'], 1,
            'O rastreio à mão saiu. A amostra validada entra na Solicitação de Container.'),
    cenario("q8", "Entrega e amostra", (K, "p19"),
            'A amostra ainda não foi validada. A entrega do pedido pode seguir para o carregamento?',
            ['Não: espera a amostra', 'Sim: a entrega não espera a amostra', 'Só com a amostra devolvida', 'Só com a aprovação do despachante'], 1,
            'A entrega e a amostra seguem separadas.'),
]

MODULO = {"modulo": {"id": 12, "titulo": 'Amostras do pedido'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
