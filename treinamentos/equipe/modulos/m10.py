# Equipe · Módulo 10 · Pedido da Pre-order
# O quadro "Pedido da Pre-order" (itens decididos e cadastrados), a página de conferência
# `/app/supplier-requests/<id>/order` (Fornecedor e condições, Dados do pedido, Datas das entregas,
# Itens do pedido, Composição de containers), a trava dos 98% por container, "Salvar rascunho",
# "Criar pedido" (pedido pai e um filho por entrega; o envio ao Sankhya é do portal) e a aba
# Encerradas; desde 28/12 a Pre-order confirmada vira pedido sozinha (docs/INQUIRY_ORDER.md, seção 20), e o
# vídeo mostra o caso que não passa (98%). Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto eq-m10-base: os três itens da
# Pre-order nº 1 aprovados e cadastrados pelo operador, que iniciou o cadastro). Sankhya desligado neste
# ambiente. Telas de 18/12/2026 (importador, Origem de Compra, cinco pedidos de amostra).
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Pronta para o pedido"
C2 = "2 · Conferir e criar o pedido"
C3 = "3 · Depois do pedido"

# Endereços do caminho de dados (refeito a cada rodada: os ids mudam).
import json as _json, pathlib as _pl
_END = _json.loads((_pl.Path(__file__).resolve().parents[2] / "_demo" / "caminho-equipe.enderecos.json").read_text(encoding="utf-8"))
POTE = _END["pote"].rsplit("/", 1)[-1]
URL = f"/app/supplier-requests/{POTE}"


cenas = [
    abertura("m10-a0-abertura", "Equipe Wellmix", "Pedido da Pre-order", 10, [
        'Com todos os itens decididos e os aprovados cadastrados, a Pre-order vira pedido de compra sozinha, na hora.',
        'Neste módulo: quando o pedido nasce sozinho, o que fazer quando ele não passa, a conferência, a regra dos 98% por container, o rascunho e o "Criar pedido".',
    ]),

    # ---------------------------------------------------------------- 1 · Pronta para o pedido
    capitulo("m10-c1-cartao", C1, 1, 3, "Pronta para o pedido", "Decididos e cadastrados",
             "Primeiro: quando a Pre-order pode virar pedido."),
    tela("m10-c1-pendencia", C1, "eq-m10-base", inicio="/app/tasks", tarefa="Achar o pedido a criar", passos=[
        mostrar("p1", 'Quando a última coisa fica pronta, a decisão do último item ou o cadastro do último aprovado, o portal cria o pedido sozinho. Se alguma regra impede, como os 98% do container, quem cadastrou recebe o aviso com o motivo, e a tarefa aparece aqui: "Criar o pedido da Pre-order número 1".',
                sel("main table tbody tr", "Criar o pedido da Pre-order"), foco=False),
        mostrar("p2", 'No detalhe, o Supplier e quantos itens estão prontos: aprovados, cadastrados e com a amostra aprovada.',
                sel("main table tbody td", "itens prontos"), zoom=1.3),
    ]),
    tela("m10-c1-pronta", C1, "eq-m10-base", inicio="/app/supplier-requests", tarefa="Ver se a Pre-order está pronta", passos=[
        mostrar("p1", 'A Pre-order que não virou pedido sozinha continua em "Em andamento". "Encerradas" é só para a que já virou pedido.',
                "[data-supplier-request-tab='open']", rotulo="Em andamento", rotulo_lado="abaixo"),
        mostrar("p2", 'Na linha dela, com quem está: criar o pedido. E o botão "Criar pedido". Com um rascunho salvo, ele vira "Abrir rascunho do pedido", e o portal espera você.',
                f"[data-request-to-order='{POTE}']", rotulo="Criar pedido", rotulo_lado="abaixo", zoom=1.3,
                destaques=[{"alvo": {"texto": "Com quem está: criar o pedido", "exato": False}, "rotulo": "Com quem está", "em": {"em": "com quem"}}]),
        clicar("p3", 'Antes, abra a Pre-order pelo ícone.', f"[data-supplier-request-open='{POTE}']", rotulo="Abrir", rotulo_lado="esquerda",
               resumo="Abra a Pre-order", espera={"url": POTE, "rede": True}),
        mostrar("p4", 'Na linha do tempo, o quadro "Pedido da Pre-order": 3 itens, 3 aprovados, 3 cadastrados.',
                {"texto": "Pedido da Pre-order", "exato": True, "acima": 1}, zoom=1.4),
        mostrar("p5", 'O pedido só sai com a decisão de todos os itens tomada e os aprovados cadastrados. Quem cadastra é o analista ou o assistente de compras que inicia o cadastro da Pre-order, em "Cadastrar produto". O pedido nasce em nome dele.',
                "aside a[href='/app/product-registration']", rotulo="Cadastrar produto", rotulo_lado="direita"),
        clicar("p6", 'Clique em "Criar pedido" para ver o que falta.', "[data-inquiry-order-open]", rotulo="Criar pedido", rotulo_lado="direita",
               resumo='Clique em "Criar pedido"', espera={"url": "/order", "rede": True}),
        mostrar("p7", 'Abre a página de conferência. Nada é criado ainda.', texto("Confirmar o pedido da Pre-order nº 1", exato=True),
                zoom=1.3, foco=False),
    ]),

    # ---------------------------------------------------------------- 2 · Conferir e criar o pedido
    capitulo("m10-c2-cartao", C2, 2, 3, "Conferir e criar o pedido", "Dados, datas, itens e containers",
             "Agora: conferir e criar o pedido."),
    tela("m10-c2-criar", C2, "eq-m10-base", inicio=f"{URL}/order", tarefa="Conferir e criar o pedido", salvar="eq-m10-s1", passos=[
        mostrar("p1", 'Em "Fornecedor e condições", o Supplier, o importador, o Incoterm, a moeda e a TOP do pedido, 1100. O importador segue o despachante: com o despachante padrão, é a filial da Wellmix em Santa Catarina, com o código embaixo. A condição de pagamento, o porto e o despachante já vêm prontos, cada um com a origem.',
                {"texto": "Fornecedor e condições", "exato": True, "acima": 2}, foco=False),
        mostrar("p2", 'Em "Dados do pedido", nada se digita. O analista de compras é quem cadastrou os produtos da Pre-order. A "Origem de Compra" mostra se veio de Book, Encomenda ou Reposição. A comissão e o plus charge só aparecem quando o pedido é EXW.',
                {"texto": "Dados do pedido", "exato": True, "acima": 2}, foco=False),
        mostrar("p3", 'As datas das entregas saem da programação da Pre-order: a chegada ao porto no prazo de entrega de cada uma, o embarque 48 dias antes e a chegada na Wellmix 10 dias depois. Cada entrega vira um pedido filho.',
                {"texto": "Datas das entregas", "exato": True, "acima": 2}, foco=False),
        mostrar("p4", 'O quadro "Itens do pedido" traz o que foi combinado na Pre-order. Desmarque o item que fica para outro pedido; a quantidade de cada entrega ainda pode ser ajustada.',
                {"texto": "Itens do pedido", "exato": True, "acima": 2}, foco=False),
        mostrar("p5", 'E a Composição de containers: cada container está com 28%.', texto("Composição de containers"),
                alvo_visual={"texto": "Composição de containers", "acima": 2}, foco=False),
        clicar("p6", 'Veja o que acontece ao clicar em "Criar pedido" assim.', "[data-inquiry-order-submit]", rotulo="Criar pedido",
               rotulo_lado="direita", resumo='Clique em "Criar pedido"', espera={"url": "error=container_occupancy", "rede": True}),
        mostrar("p7", 'O pedido não foi criado: cada container de cada entrega precisa ter no mínimo 98%.',
                texto("O pedido não foi criado", exato=False), zoom=1.3),
        digitar("p8", 'Ajuste as quantidades. O pote vai a 9.480 peças na entrega 1', f"[data-inquiry-order-round='{POTE}:1']", "9480",
                rotulo="Entrega 1", rotulo_lado="esquerda", resumo="Digite a quantidade da entrega 1"),
        digitar("p9", 'e 9.480 na entrega 2.', f"[data-inquiry-order-round='{POTE}:2']", "9480",
                rotulo="Entrega 2", rotulo_lado="esquerda", resumo="Digite a quantidade da entrega 2"),
        mostrar("p10", 'Caixas, CBM e valor acompanham, e cada container chega a 98%.', texto("Composição de containers"),
                alvo_visual={"texto": "Composição de containers", "acima": 2}, foco=False),
        clicar("p11", 'Para continuar depois, "Salvar rascunho": ele guarda os itens marcados e as quantidades, na Pre-order, até o pedido ser criado.',
               "[data-inquiry-order-save-draft]", rotulo="Salvar rascunho", rotulo_lado="direita", resumo='Clique em "Salvar rascunho"',
               espera={"url": "draft=saved", "rede": True}),
        mostrar("p12", 'Rascunho salvo.', texto("Rascunho do pedido salvo.", exato=False), zoom=1.3),
        mostrar("p13b", 'Antes do botão, o aviso: como o pedido vem de book, nascem junto cinco pedidos de amostra, cada um com três peças de cada variação.',
                texto("Pedido de amostras:", exato=False), alvo_visual={"texto": "Pedido de amostras:", "exato": False, "acima": 1}, zoom=1.2),
        clicar("p13", 'Agora, "Criar pedido".', "[data-inquiry-order-submit]", rotulo="Criar pedido", rotulo_lado="direita",
               resumo='Clique em "Criar pedido"', espera={"url": "created=", "rede": True}),
        mostrar("p14", 'Pedido de compra número 1 criado. Neste ambiente, o Sankhya está desligado; com ele ligado, o portal inclui o pedido no Sankhya sozinho.',
                texto("Pedido de compra #1 criado", exato=False), zoom=1.3),
        mostrar("p15", 'Em "Pedidos desta Pre-order", o pedido pai, o Master control, um pedido filho por entrega e os cinco pedidos de amostra. Os filhos esperam a Preparação do pai e o dia de cada um.',
                {"texto": "Pedidos desta Pre-order", "exato": True, "acima": 2}, foco=False),
    ], cuidados=[
        {"erro": '"Criar pedido" recusado pelos 98%',
         "solucao": 'Ajuste as quantidades das entregas ou ponha mais itens do mesmo Supplier e família na Pre-order, até cada container chegar a 98%.'},
        {"erro": '"Criar pedido" desligado: só quem cadastrou os produtos cria',
         "solucao": 'O pedido é de quem iniciou o cadastro da Pre-order. Peça a essa pessoa, ou ao administrador, que também cria em nome dela.'},
        {"erro": 'Fornecedor sem condição de pagamento',
         "solucao": 'O pedido só sai com a condição de pagamento preferencial no cadastro do fornecedor no Sankhya. Cadastre lá e volte.'},
        {"erro": 'Item de fora por ter outra programação',
         "solucao": 'O pedido só junta itens com as mesmas datas. Acerte a data da 1ª programação e o intervalo de todos os itens antes.'},
    ]),

    # ---------------------------------------------------------------- 3 · Depois do pedido
    capitulo("m10-c3-cartao", C3, 3, 3, "Depois do pedido", "A Pre-order encerrada",
             "Por fim: onde a Pre-order fica depois do pedido."),
    tela("m10-c3-encerradas", C3, "eq-m10-s1", inicio="/app/supplier-requests", tarefa="Achar a Pre-order encerrada", passos=[
        clicar("p1", 'Depois do pedido, a Pre-order vai para "Encerradas".', "[data-supplier-request-tab='closed']",
               rotulo="Encerradas", rotulo_lado="abaixo", resumo='Abra "Encerradas"', espera={"url": "tab=closed", "rede": True}),
        mostrar("p2", 'Na coluna "Pedido", o "Criar pedido" da linha virou "Ver os pedidos".', f"[data-request-orders='{POTE}']",
                rotulo="Ver os pedidos", rotulo_lado="abaixo", zoom=1.3),
    ]),
    sua_vez("m10-c3-suavez", C3, "Pedido da Pre-order", [
        'Veja se a Pre-order já virou pedido sozinha, em "Encerradas"',
        'Se não virou, confira o aviso e o quadro "Pedido da Pre-order"',
        'Clique em "Criar pedido" e confira os dados, as datas e os itens',
        'Ajuste as quantidades até cada container chegar a 98%',
        'Salve o rascunho, se for continuar depois',
        'Clique em "Criar pedido"',
    ], "Sua vez. Pause o vídeo e crie o pedido de uma Pre-order pronta."),
    encerramento("m10-z9-resumo", "Pedido criado", "Da Pre-order ao pedido de compra.", [
        'Resumindo: com todos os itens decididos e os aprovados cadastrados, o pedido nasce sozinho. Se uma regra impede, como os 98% de cada container, quem cadastrou ajusta e clica em "Criar pedido". Cada entrega vira um pedido filho, e o pedido de book ganha cinco pedidos de amostra.',
        'Agora responda ao quiz deste módulo e, depois, à prova final.',
    ]),
]

P = "m10-c1-pronta"
K = "m10-c2-criar"
perguntas = [
    cenario("q1", "Quando o pedido sai", (P, "p5"),
            'A Pre-order tem 3 itens: 2 aprovados e cadastrados, 1 sem decisão. Dá para criar o pedido?',
            ['Sim, com os 2 prontos', 'Não: todos precisam estar decididos e os aprovados cadastrados', 'Sim, o portal decide o terceiro', 'Só o administrador'], 1,
            'O pedido só sai com a decisão de todos os itens tomada e os aprovados cadastrados.'),
    cenario("q2", "Quem cadastra", (P, "p5"),
            'Quem cadastra o produto aprovado em "Cadastrar produto" e, depois, cria o pedido?',
            ['O gerente de produto', 'O analista ou assistente de compras que iniciou o cadastro da Pre-order', 'O fornecedor', 'O despachante'], 1,
            'Quem inicia o cadastro da Pre-order cadastra os produtos e cria o pedido; o gerente de produto só consulta.'),
    cenario("q3", "Os 98%", (K, "p7"),
            'Cada container está com 28%. O que acontece no "Criar pedido"?',
            ['O pedido é criado', 'O pedido não é criado: cada container precisa de no mínimo 98%', 'O portal completa sozinho', 'Vai para o fornecedor'], 1,
            'Cada container de cada entrega precisa ter no mínimo 98%.'),
    clique("q4", "Salvar para depois", (K, "p11"),
           'Você precisa parar e continuar amanhã. Clique onde guarda o que já preencheu.',
           '"Salvar rascunho" guarda o pedido na Pre-order até ele ser criado.'),
    cenario("q5", "As entregas", (K, "p15"),
            'A Pre-order de book tem duas entregas. Como o pedido nasce?',
            ['Um pedido só, sem divisão', 'O pedido pai, um filho por entrega e cinco pedidos de amostra', 'Dois pedidos sem ligação', 'Um pedido por produto'], 1,
            'O pai (Master control), um filho por entrega e, no pedido de book, cinco pedidos de amostra.'),
    cenario("q7", "Quem cria o pedido", (K, "p2"),
            'Quem pode criar o pedido da Pre-order?',
            ['Qualquer pessoa da Wellmix', 'Quem cadastrou os produtos da Pre-order, ou o administrador', 'Qualquer analista de compras', 'O fornecedor'], 1,
            'Cria o pedido quem cadastrou os produtos da Pre-order (o analista de compras do pedido), ou o administrador.'),
    cenario("q8", "Dados do pedido", (K, "p2"),
            'O que você digita em "Dados do pedido"?',
            ['O analista e a condição de pagamento', 'Nada: tudo vem da Pre-order, das Configurações e do Sankhya', 'O porto e o despachante', 'As datas das entregas'], 1,
            'Nada se digita: analista, origem, condição, porto, despachante, moeda e datas vêm prontos.'),
    cenario("q9", "O pedido sozinho", ("m10-c1-pendencia", "p1"),
            'O último item aprovado da Pre-order acabou de ser cadastrado e os containers estão com 98%. O que acontece?',
            ['Você precisa abrir "Encerradas" e clicar em "Criar pedido"', 'O portal cria o pedido sozinho, na hora', 'O fornecedor cria o pedido', 'O pedido espera a Diretoria'], 1,
            'Com a última coisa pronta e as regras atendidas, a Pre-order vira pedido sozinha. Só quando uma regra impede é que o "Criar pedido" fica com você.'),
    cenario("q6", "O Sankhya", (K, "p14"),
            'Com o Sankhya ligado, quem inclui o pedido no Sankhya?',
            ['Você, digitando no Sankhya', 'O portal, sozinho, ao criar o pedido', 'O fornecedor', 'Ninguém'], 1,
            'O portal inclui o pedido no Sankhya; se falhar, a falha fica no pedido com "Enviar ao Sankhya de novo".'),
]

MODULO = {"modulo": {"id": 10, "titulo": "Pedido da Pre-order"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
