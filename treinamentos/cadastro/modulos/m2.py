# Cadastro · Módulo 2 · Abrir o produto e o semelhante do catálogo
# O cabeçalho do cadastro (foto, arte da Wellmix, situação, Supplier e código, condições, GP),
# o texto de abertura, "Ligar outro item do book" (dono, 10/12/2026) e "É semelhante a algum do
# catálogo?" (Associar e "Trazer do produto semelhante", dono, 27/11/2026); a trava da Pre-order
# ("Iniciar o cadastro desta Pre-order", 16/12/2026). Dados: cad-livre; cad-base (travado) → cad-s1.
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))  # noqa: E702
from comum import *  # noqa: F401,F403,E402

C1 = "1 · O cabeçalho do produto"
C2 = "2 · É semelhante a algum do catálogo?"

CAB = "[data-registration-header]"
SEMELHANTE = titulo("É semelhante a algum do catálogo?", 1)
BUSCA_CAT = "input[data-request-product-search=pq]"
DIALOGO = "[data-registration-similar-modal] > div"
SIM = "[data-registration-similar]"

cenas = [
    abertura("m2-a0-abertura", "Cadastro", "Abrir o produto e o semelhante do catálogo", 2, [
        'Neste módulo, você abre o cadastro de um produto, lê o cabeçalho e traz dados de um produto parecido que já está no catálogo.',
    ]),

    # --------------------------------------------------- 1 · O cabeçalho do produto
    capitulo("m2-c1-cartao", C1, 1, 2, "O cabeçalho do produto", "Iniciar o cadastro, foto, arte e o GP",
             "Para começar: o alto da tela."),
    tela("m2-c1-cabecalho", C1, "cad-livre", inicio=PRODUTO, tarefa="Iniciar o cadastro e ler o cabeçalho", passos=[
        mostrar("p1", 'No alto, o produto: o pote de vidro de um litro e meio, da Pre-order número 1.',
                {"papel": "heading", "nome": "Cadastrar produto · Pre-order nº 1"}, foco=False),
        mostrar("p1b", 'Antes de tudo, o quadro "Cadastro desta Pre-order": ninguém iniciou ainda, e o formulário está só para leitura. Quem iniciar fica com todos os produtos da Pre-order até o último ser cadastrado, e é quem cria o pedido.',
                "[data-registration-lock]", foco=False),
        clicar("p1c", 'Clique em "Iniciar o cadastro desta Pre-order". Só o analista ou o assistente de compras inicia.', "[data-registration-lock-start]",
               rotulo="Iniciar o cadastro desta Pre-order", rotulo_lado="direita", resumo='Clique em "Iniciar o cadastro desta Pre-order"',
               espera={"url": "lock=started", "rede": True}),
        mostrar("p1d", 'Pronto: a Pre-order está com você, com o prazo de cada produto. Se precisar, "Liberar a trava" devolve; o seu gestor e o administrador também liberam.',
                "[data-registration-lock]", rotulo="Liberar a trava", rotulo_lado="direita", zoom=1.2),
        mostrar("p2", 'À esquerda, a foto do item, que veio do book. Ao lado, a arte da Wellmix, gravada na Seleção de itens. As duas ampliam com um clique.',
                sel("[data-gallery-open]", dentro=CAB), rotulo="Foto", rotulo_lado="direita",
                destaques=[{"alvo": sel('[data-gallery-open][aria-label="Arte da Wellmix"]'), "rotulo": "Arte da Wellmix", "rotulo_lado": "direita", "em": {"em": "arte"}}]),
        mostrar("p3", 'Depois, a situação, "A cadastrar", o Supplier e o código do item na fábrica, e as condições combinadas na Pre-order.',
                texto("Shenzhen Supplier A · SZ-JR15"), rotulo="Supplier e código",
                destaques=[{"alvo": sel("span", "A cadastrar", dentro=CAB), "rotulo": "Situação", "em": {"em": "situação"}}]),
        mostrar("p4", 'À direita, o gerente de produto, o GP: quem gravou a escolha na Seleção de itens. É com ele que você tira as dúvidas.',
                "[data-registration-manager]", rotulo="Gerente de produto", rotulo_lado="esquerda"),
        mostrar("p5", 'Logo abaixo, o recado da tela: os campos são os do cadastro no Sankhya, e o que o processo já tem vem preenchido. Confira e complete.',
                texto("Os campos são os do cadastro do produto no Sankhya", exato=False), foco=False),
        mostrar("p6", 'E "Ligar outro item do book" serve para ligar a este produto o mesmo item que veio em outro book. Você busca e marca o que é o mesmo produto.',
                "[data-registration-item-link]", rotulo="Ligar outro item do book", rotulo_lado="esquerda"),
        mostrar("p7", 'Embaixo de cada campo, o destino: "Sankhya", com o nome do campo lá, ou "Só no portal", quando o dado fica só no portal.',
                texto("Sankhya: AD_FACTORYCODE"), rotulo="Destino do campo", pausa=0.6),
    ]),

    # ----------------------------------------- 2 · É semelhante a algum do catálogo?
    capitulo("m2-c2-cartao", C2, 2, 2, "É semelhante a algum do catálogo?", "Trazer o que o processo não preencheu",
             "Agora: aproveitar um produto parecido."),
    tela("m2-c2-semelhante", C2, "cad-base", inicio=PRODUTO, salvar="cad-s1", tarefa="Trazer dados do produto semelhante", passos=[
        mostrar("p1", 'Na coluna da direita, "É semelhante a algum do catálogo?". Se a Wellmix já tem um produto parecido, ele pode emprestar o que falta.',
                SEMELHANTE, rotulo="É semelhante?", rotulo_lado="esquerda"),
        digitar("p2", 'Busque pelo nome, pelo código ou pelo CODPROD. Por exemplo, "jarra".', BUSCA_CAT, "jarra", rotulo="Buscar no catálogo",
                rotulo_lado="esquerda", resumo="Digite o nome na busca do catálogo", acao_em={"apos": "exemplo"}),
        clicar("p3", 'E clique em "Buscar".', sel("button", "Buscar", dentro=SIM), rotulo="Buscar", rotulo_lado="esquerda",
               resumo='Clique em "Buscar"', espera={"url": "pq=jarra", "rede": True}),
        clicar("p4", 'Apareceu a jarra de vidro de um litro e meio. Marque o produto.', sel("label", "Jarra de vidro", dentro=SIM),
               rotulo="Jarra de vidro 1,5 L", rotulo_lado="esquerda", resumo="Marque o produto parecido"),
        clicar("p5", 'E clique em "Associar".', sel("button", "Associar", dentro=SIM), rotulo="Associar", rotulo_lado="esquerda",
               resumo='Clique em "Associar"', espera={"seletor": DIALOGO}),
        mostrar("p6", 'Abre o quadro "Trazer do produto semelhante". Ele só mostra os campos que o processo não preencheu e que a jarra tem: a marca, as unidades e o Pantone.',
                DIALOGO, foco=False),
        mostrar("p7", 'Os campos vazios já vêm marcados. Desmarque o que não serve para o pote.', sel("label", "Pantone", dentro=DIALOGO),
                rotulo="Marcado"),
        clicar("p8", 'Então, "Trazer os marcados".', sel("button", "Trazer os marcados", dentro=DIALOGO), rotulo="Trazer os marcados",
               rotulo_lado="esquerda", resumo='Clique em "Trazer os marcados"', espera={"url": "similarApplied=", "rede": True}),
        mostrar("p9", 'O portal avisa quantos campos vieram, e grava o rascunho. A marca já aparece escolhida.', AVISOS, foco=False,
                destaques=[{"alvo": busca("Marca"), "rotulo": "Marca", "em": {"em": "marca"}}], pausa=0.6),
    ]),
    sua_vez("m2-c2-suavez", C2, "O semelhante do catálogo", [
        'Abra o cadastro de um produto e clique em "Iniciar o cadastro desta Pre-order"',
        'Em "É semelhante a algum do catálogo?", busque um produto parecido',
        'Marque o produto e clique em "Associar"',
        'Confira os campos marcados e clique em "Trazer os marcados"',
    ], "Agora é com você: pause o vídeo e traga dados de um produto parecido."),

    encerramento("m2-z9-resumo", "O cadastro já começa adiantado", "O cabeçalho, o destino de cada campo e o produto semelhante.", [
        'Resumindo: o cabeçalho mostra a foto, a arte, o fornecedor e o GP. Cada campo diz para onde vai. E o produto semelhante do catálogo traz o que o processo não preencheu.',
        'Responda ao quiz. No próximo módulo, você completa a identificação e as medidas.',
    ]),
]

H, S = "m2-c1-cabecalho", "m2-c2-semelhante"
perguntas = [
    cenario("q0", "Iniciar o cadastro", (H, "p1b"),
            'Você abriu o produto e o formulário está só para leitura. O quadro diz que ninguém iniciou o cadastro da Pre-order. O que fazer?',
            ['Esperar o GP', 'Clicar em "Iniciar o cadastro desta Pre-order"', 'Gravar o rascunho assim mesmo', 'Pedir ao fornecedor'], 1,
            'Quem inicia fica com todos os produtos da Pre-order até o último ser cadastrado, e é quem cria o pedido.'),
    cenario("q1", "A arte da Wellmix", (H, "p2"),
            'De onde vem a arte que aparece ao lado da foto do produto?',
            ['Do fornecedor', 'Da Seleção de itens, onde a Wellmix gravou a arte do item', 'Do Sankhya', 'Da agência, depois do pedido'], 1,
            'A arte da Wellmix é a gravada na Seleção de itens. A foto vem do book.'),
    clique("q2", "Com quem tirar dúvidas", (H, "p4"),
           'Você tem uma dúvida sobre o produto. Aponte quem é o gerente de produto dele.',
           'O GP aparece no canto direito do cabeçalho: quem gravou a escolha na Seleção de itens.'),
    cenario("q3", "O destino do campo", (H, "p7"),
            'Embaixo de um campo está escrito "Só no portal". O que isso quer dizer?',
            ['O campo é obrigatório', 'O dado fica só no portal e não vai ao Sankhya', 'O campo está errado', 'O campo é do fornecedor'], 1,
            '"Sankhya" mostra o campo de destino no Sankhya. "Só no portal" quer dizer que o dado não vai para lá.'),
    cenario("q4", "Ligar outro item do book", (H, "p6"),
            'Para que serve "Ligar outro item do book"?',
            ['Para trocar o fornecedor', 'Para ligar a este produto o mesmo item que veio em outro book', 'Para apagar o item', 'Para abrir um book novo'], 1,
            'Você busca nos books e marca o item que é o mesmo produto.'),
    ordenar("q5", "Trazer do semelhante", (S, "p2"),
            'Ponha em ordem os passos para trazer dados de um produto parecido.',
            ['Buscar no catálogo e clicar em "Buscar"', 'Marcar o produto parecido', 'Clicar em "Associar"', 'Conferir os campos e clicar em "Trazer os marcados"'],
            'Busque, marque, associe e traga só o que serve.'),
    cenario("q6", "O que o quadro mostra", (S, "p6"),
            'Quais campos aparecem no quadro "Trazer do produto semelhante"?',
            ['Todos os campos do produto parecido', 'Só os que o processo não preencheu e que o produto parecido tem', 'Só o NCM', 'Só as fotos'], 1,
            'O quadro não mexe no que o processo já preencheu: só oferece o que está faltando.'),
    cenario("q7", "Desmarcar", (S, "p7"),
            'Um dos campos marcados no quadro não serve para o seu produto. O que fazer?',
            ['Trazer assim mesmo', 'Desmarcar o campo antes de clicar em "Trazer os marcados"', 'Cancelar o cadastro', 'Pedir ao fornecedor'], 1,
            'Só vem o que estiver marcado. Desmarque o que não serve.'),
    clique("q8", "Trazer", (S, "p8"),
           'Os campos certos estão marcados. Clique no botão que traz os dados.',
           '"Trazer os marcados" preenche os campos e grava o rascunho.'),
]

MODULO = {"modulo": {"id": 2, "titulo": "Abrir o produto e o semelhante do catálogo"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
