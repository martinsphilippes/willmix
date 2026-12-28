# Equipe · Módulo 9 · Pre-order
# `/app/supplier-requests`: a lista das Pre-orders, a página da Pre-order (linha do tempo, Autorização
# da Factory, "Produtos desta solicitação", "Necessita amostragem"), o produto (`?view=item`): o
# resumo com o preço do book riscado, a conversa, o Quadro comparativo e a contraproposta, as
# Alternativas, a decisão (Aprovar, Recusar), "Mudar preço" e "Mudar variação e arte", a aba
# Cancelados e o modal "Containers e programações". Dados: `_demo/e2e/caminho-equipe.spec.ts`
# (ponto eq-m9-base: a Pre-order nº 1 com o pote, o copo e o copo com alça, respondidos; o pote mais
# caro que o book e com uma pergunta do fornecedor na conversa). Telas de 16/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · A Pre-order"
C2 = "2 · Conversar e negociar"
C3 = "3 · Aprovar ou recusar"
C4 = "4 · Containers e programações"

BACKLOG = sel("aside button", "Backlog")
CONSULTA = "aside a[href='/app/supplier-requests']"
# Endereços do caminho de dados (refeito a cada rodada: os ids mudam).
import json as _json, pathlib as _pl
_END = _json.loads((_pl.Path(__file__).resolve().parents[2] / "_demo" / "caminho-equipe.enderecos.json").read_text(encoding="utf-8"))
POTE = _END["pote"].rsplit("/", 1)[-1]
COPO = _END["copo"].rsplit("/", 1)[-1]
ALCA = _END["alca"].rsplit("/", 1)[-1]
URL = "/app/supplier-requests/"


cenas = [
    abertura("m9-a0-abertura", "Equipe Wellmix", "Pre-order", 9, [
        'Na Pre-order, você conversa com o fornecedor, negocia e decide cada item, até a Pre-order virar pedido.',
        'Neste módulo: a lista e a página da Pre-order, a conversa e a contraproposta, aprovar ou recusar, mudar o preço e ajustar os containers.',
    ]),

    # ---------------------------------------------------------------- 1 · A Pre-order
    capitulo("m9-c1-cartao", C1, 1, 4, "A Pre-order", "A lista, a página e os produtos",
             "Primeiro: a lista e a página da Pre-order."),
    tela("m9-c1-lista", C1, "eq-m9-base", inicio="/app/tasks", tarefa="Abrir uma Pre-order", passos=[
        clicar("p1", 'No menu, abra "Backlog".', BACKLOG, rotulo="Backlog", resumo='Abra o grupo "Backlog"', espera={"seletor": CONSULTA}),
        clicar("p2", 'O número ao lado de "Pre-order" conta os itens que esperam pela Wellmix. Clique nele para abrir.', CONSULTA,
               rotulo="Pre-order", rotulo_lado="direita", resumo='Clique em "Pre-order"', espera={"url": "/app/supplier-requests", "rede": True}),
        mostrar("p3", 'As abas: "Em andamento"; "Encerradas", as que já viraram pedido; e "Convites de book".',
                "[data-supplier-request-tab='open']", alvo_visual={"seletor": "[data-supplier-request-tab='open']", "acima": 1}, foco=False),
        mostrar("p4", 'Uma linha por Pre-order: o fornecedor, a família, o book, os itens, as programações, o ETD, os containers, o CBM e o valor total.',
                {"seletor": "main table", "acima": 1}, foco=False),
        mostrar("p5", 'A situação diz com quem está: aqui, "Aguardando Wellmix".', "main table tbody [data-status-link]",
                rotulo="Aguardando Wellmix", rotulo_lado="abaixo", zoom=1.4),
        clicar("p6", 'Abra a Pre-order pelo ícone.', f"[data-supplier-request-open='{POTE}']", rotulo="Abrir", rotulo_lado="esquerda",
               resumo="Abra a Pre-order", espera={"url": POTE, "rede": True}),
        mostrar("p7", 'No alto, a linha do tempo: do Backlog à Entrega. Em "Pre-order", quantos itens já estão decididos.',
                texto("Linha do tempo"), alvo_visual={"texto": "Linha do tempo", "acima": 3}, foco=False),
        mostrar("p8", 'Quem age do lado do fornecedor é o Supplier. A Factory só consulta, a menos que a Wellmix a autorize aqui.',
                {"texto": "Autorização da Factory", "exato": True, "acima": 2}, foco=False),
        mostrar("p9", 'Em "Produtos desta solicitação", uma linha por produto, com as condições do book e as da última proposta.',
                "[data-supplier-table]", foco=False),
        mostrar("p10", '"Necessita amostragem" vem desmarcado. Só com essa marca o fornecedor vê a amostragem, e algo passa a esperar a amostra.',
                "[data-sampling-need-toggle]", rotulo="Necessita amostragem", rotulo_lado="abaixo", zoom=1.4),
        mostrar("p11", 'Em cada linha, o balão manda uma mensagem ao fornecedor',
                f"[data-supplier-table-message='{POTE}']", rotulo="Mensagem", rotulo_lado="esquerda", zoom=1.4),
        clicar("p12", 'e a seta abre a tela do produto. Abra o pote.', f"[data-supplier-table-open='{POTE}']", rotulo="Abrir produto",
               rotulo_lado="esquerda", resumo="Abra o produto", espera={"url": "view=item", "rede": True}),
    ]),

    # ---------------------------------------------------------------- 2 · Conversar e negociar
    capitulo("m9-c2-cartao", C2, 2, 4, "Conversar e negociar", "A conversa e a contraproposta",
             "Agora: conversar com o fornecedor e negociar o preço."),
    tela("m9-c2-negociar", C2, "eq-m9-base", inicio=f"{URL}{POTE}?view=item", tarefa="Responder e mandar uma contraproposta", passos=[
        mostrar("p1", 'No resumo, o preço da resposta: USD 2,25 por peça. O do book, 2,1, fica ao lado, riscado.',
                {"texto": "Preço/peça", "exato": True, "acima": 1}, zoom=1.5),
        mostrar("p2", 'No Quadro comparativo, cada fornecedor que respondeu. A Shenzhen já está marcada para receber a contraproposta.',
                {"texto": "Quadro comparativo", "exato": True, "acima": 2}, foco=False),
        clicar("p3", 'O balão da linha abre a conversa sobre este produto. O fornecedor perguntou sobre a caixa.', "[data-quotation-chat]",
               rotulo="Conversa", rotulo_lado="esquerda", resumo="Abra a conversa", espera={"seletor": "dialog[open] [data-negotiation-message-text]"}),
        digitar("p4", 'Escreva a resposta', "dialog[open] [data-negotiation-message-text]", "Sim, pode ser a mesma caixa do modelo anterior.",
                rotulo="Mensagem", rotulo_lado="acima", resumo="Escreva a resposta"),
        clicar("p5", 'e envie. A mensagem vai para o login do fornecedor, com o seu nome.', "dialog[open] [data-negotiation-message-submit]",
               rotulo="Enviar", rotulo_lado="esquerda", resumo="Envie a mensagem", espera={"url": "negotiation=message", "rede": True}),
        clicar("p6", 'Depois, clique em "Fechar".', "dialog[open] button[aria-label='Fechar']", rotulo="Fechar", rotulo_lado="esquerda",
               resumo="Feche a conversa", espera={"some": "dialog[open]"}),
        digitar("p7", 'Agora, a contraproposta, no quadro da direita: o preço que a Wellmix quer, 2,10',
                "[data-negotiation-price]", "2,10", rotulo="Preço/peça", rotulo_lado="acima", resumo="Digite o preço da contraproposta"),
        digitar("p8", 'e o comentário, que é obrigatório.', "[data-negotiation-text]", "Podemos fechar a USD 2,10 por peça, como no book?",
                rotulo="Comentário", rotulo_lado="acima", resumo="Escreva o comentário"),
        clicar("p9", 'Clique em "Enviar aos marcados".', "[data-negotiation-propose-submit]", rotulo="Enviar aos marcados",
               rotulo_lado="esquerda", resumo='Clique em "Enviar aos marcados"', espera={"url": "countered=1", "rede": True}),
        mostrar("p10", 'Pronto: a contraproposta foi para o fornecedor, que responde de novo. Cada proposta fica no Histórico de interações.',
                texto("Contraproposta enviada", exato=False), zoom=1.4),
        mostrar("p11", 'O quadro "Alternativas", que o fornecedor não vê, traz os itens parecidos de outros books, com o preço, para comparar ou abrir outra solicitação.',
                {"texto": "Só a Wellmix vê: itens parecidos", "exato": False, "acima": 1}, foco=False),
    ], cuidados=[
        {"erro": 'A contraproposta não sai',
         "solucao": 'O comentário é obrigatório, com pelo menos um valor. E o fornecedor precisa estar marcado no Quadro comparativo.'},
    ]),

    # ---------------------------------------------------------------- 3 · Aprovar ou recusar
    capitulo("m9-c3-cartao", C3, 3, 4, "Aprovar ou recusar", "A decisão, o preço e os cancelados",
             "Agora: a decisão de cada item."),
    tela("m9-c3-aprovar", C3, "eq-m9-base", inicio=f"{URL}{COPO}?view=item", tarefa="Aprovar um item", passos=[
        mostrar("p1", 'O copo de 350 mililitros veio pelo preço do book: USD 1,25 por peça.',
                {"texto": "Preço/peça", "exato": True, "acima": 1}, zoom=1.5),
        digitar("p2", 'Na Decisão da Wellmix, escreva a observação. O fornecedor a vê no Histórico de interações.', "textarea[name=note]",
                "Aprovado nas condições do book.", rotulo="Observação da decisão", rotulo_lado="acima", resumo="Escreva a observação"),
        clicar("p3", 'Clique em "Aprovar".', "[data-supplier-decide='approved']", rotulo="Aprovar", rotulo_lado="esquerda",
               resumo='Clique em "Aprovar"', espera={"url": "decided=approved", "rede": True}),
        clicar("p4", 'Até o pedido, ainda dá para mudar o preço. Para isso, abra o quadro "Mudar preço".', sel("summary", "Mudar preço"), rotulo="Mudar preço",
               rotulo_lado="direita", resumo='Abra "Mudar preço"', espera={"seletor": "[data-request-terms-price]"}),
        mostrar("p5", 'Com a resposta já dada, mesmo aprovada, o novo preço devolve o item ao fornecedor, e a resposta antiga fica no Histórico.',
                "[data-request-terms-price]", rotulo="Preço/peça", rotulo_lado="acima", zoom=1.4),
        mostrar("p6", 'O quadro "Mudar variação e arte" muda a variação e a arte do item, do mesmo jeito.', sel("summary", "Mudar variação e arte"),
                rotulo="Mudar variação e arte", rotulo_lado="direita", zoom=1.3),
    ]),
    tela("m9-c3-recusar", C3, "eq-m9-base", inicio=f"{URL}{ALCA}?view=item", tarefa="Recusar um item e ver os cancelados", passos=[
        digitar("p1", 'Para recusar um item, escreva o motivo na observação', "textarea[name=note]", "Alça fora do padrão da Wellmix.",
                rotulo="Observação da decisão", rotulo_lado="acima", resumo="Escreva o motivo"),
        clicar("p2", 'e clique em "Recusar".', "[data-supplier-decide='declined']", rotulo="Recusar", rotulo_lado="esquerda",
               resumo='Clique em "Recusar"', espera={"url": "decided=declined", "rede": True}),
        mostrar("p3", 'O item foi recusado.', texto("Solicitação recusada.", exato=True), zoom=1.4),
        clicar("p4", 'Volte aos produtos da Pre-order.', "[data-supplier-table-back]", rotulo="Ver todos os produtos", rotulo_lado="esquerda",
               resumo='Clique em "Ver todos os produtos"', espera={"seletor": "[data-consulta-tab='cancelled']", "rede": True}),
        mostrar("p5", 'A Pre-order ganhou as abas "Itens" e "Cancelados". O recusado sai dos itens e da composição dos containers.',
                "[data-consulta-tab='items']", alvo_visual={"seletor": "[data-consulta-tab='items']", "acima": 1}, zoom=1.3),
        clicar("p6", 'Abra "Cancelados".', "[data-consulta-tab='cancelled']", rotulo="Cancelados", rotulo_lado="abaixo",
               resumo='Abra "Cancelados"', espera={"url": "tab=cancelled", "rede": True}),
        mostrar("p7", 'Aqui ficam os itens recusados e cancelados da Pre-order, para consultar.', "[data-supplier-table]", foco=False),
    ]),

    # ---------------------------------------------------------------- 4 · Containers e programações
    capitulo("m9-c4-cartao", C4, 4, 4, "Containers e programações", "As caixas de cada item em cada programação",
             "Por fim: ajustar os containers da Pre-order."),
    tela("m9-c4-containers", C4, "eq-m9-base", inicio=f"{URL}{POTE}", tarefa="Ajustar os containers da Pre-order", passos=[
        clicar("p1", 'Na página da Pre-order, clique em "Containers e programações".', "[data-consulta-containers-open]",
               rotulo="Containers e programações", rotulo_lado="abaixo", resumo='Clique em "Containers e programações"',
               espera={"seletor": "[data-consulta-containers]"}),
        mostrar("p2", 'No alto, a data da 1ª programação e o intervalo de todos os itens, como na Seleção.',
                {"texto": "Data da 1ª programação (todos os itens)", "exato": True, "acima": 3}, foco=False),
        mostrar("p3", 'Cada linha é um produto: as caixas master em cada programação, com as peças e o percentual do container.',
                f"[data-consulta-containers-row='{POTE}']", foco=False),
        digitar("p4", 'Para encher o container, mude o percentual da linha, que vale igual em todas as programações. O pote vai a 30%.',
                f"[data-consulta-containers-share='{POTE}']", "30", rotulo="% do container", rotulo_lado="acima",
                resumo="Digite o percentual do container"),
        mostrar("p5", 'As caixas acompanham: 296 em cada programação. E a Composição de containers sobe para 48%.', texto("Composição de containers"),
                alvo_visual={"texto": "Composição de containers", "acima": 2}, foco=False),
        clicar("p6", 'Agora, clique em "Gravar e avisar o fornecedor". O item mudado volta para o fornecedor, que responde de novo, e a escolha da Seleção acompanha.',
               "[data-consulta-containers-save]", rotulo="Gravar e avisar o fornecedor", rotulo_lado="esquerda",
               resumo='Clique em "Gravar e avisar o fornecedor"', espera={"texto": "Quantidades gravadas", "rede": True}),
        mostrar("p7", 'Pronto: as quantidades foram gravadas.', texto("Quantidades gravadas", exato=False), zoom=1.4),
    ], cuidados=[
        {"erro": 'Mudar as caixas de um item que já estava respondido',
         "solucao": 'Toda quantidade mudada volta para o fornecedor responder. Para mudar só as datas, use a data da 1ª programação e o intervalo: a resposta e a aprovação continuam.'},
    ]),
    sua_vez("m9-c4-suavez", C4, "Pre-order", [
        'Abra uma Pre-order em "Pre-order"',
        'Abra um produto e responda à conversa',
        'Mande uma contraproposta com o comentário',
        'Aprove ou recuse cada item, com a observação',
        'Confira "Containers e programações"',
    ], "Sua vez. Pause o vídeo e trabalhe uma Pre-order."),
    encerramento("m9-z9-resumo", "Pre-order decidida", "Conversar, negociar, decidir e ajustar.", [
        'Resumindo: na Pre-order você conversa com o fornecedor, manda a contraproposta, aprova ou recusa cada item, muda o preço até o pedido e ajusta os containers.',
        'Agora responda ao quiz deste módulo.',
    ]),
]

L = "m9-c1-lista"
N = "m9-c2-negociar"
A = "m9-c3-aprovar"
R = "m9-c3-recusar"
K = "m9-c4-containers"
perguntas = [
    cenario("q1", "Necessita amostragem", (L, "p10"),
            'O fornecedor vai precisar mandar amostra deste item. O que a Wellmix faz?',
            ['Nada: a amostragem é sempre pedida', 'Marca "Necessita amostragem"', 'Manda uma mensagem', 'Recusa o item'], 1,
            '"Necessita amostragem" vem desmarcado. Só com a marca o fornecedor vê a amostragem.'),
    cenario("q2", "A Factory", (L, "p8"),
            'A fábrica tem login no portal. Ela pode responder a Pre-order?',
            ['Sim, sempre', 'Só com a autorização da Wellmix', 'Nunca', 'Só se o Supplier pedir'], 1,
            'Quem age é o Supplier. A Factory só consulta, a menos que a Wellmix a autorize.'),
    cenario("q3", "O preço riscado", (N, "p1"),
            'No resumo do produto, um preço aparece riscado. Qual é?',
            ['O da resposta do fornecedor', 'O do book', 'O do pedido', 'O da previsão do Sankhya'], 1,
            'O preço do book fica ao lado, riscado; o que vale é o da resposta.'),
    clique("q4", "Contraproposta", (N, "p9"),
           'Você já digitou o preço e o comentário. Clique onde a contraproposta vai para o fornecedor.',
           '"Enviar aos marcados" manda a contraproposta aos fornecedores marcados no Quadro comparativo.'),
    cenario("q5", "Mudar o preço depois de aprovar", (A, "p5"),
            'O item já está aprovado e você muda o preço em "Mudar preço". O que acontece?',
            ['Nada muda para o fornecedor', 'O item volta para o fornecedor, e a resposta antiga fica no Histórico', 'O item é cancelado', 'Não dá para mudar'], 1,
            'Até o pedido, a Wellmix muda o preço; com a resposta já dada, o item volta para o fornecedor.'),
    cenario("q6", "O item recusado", (R, "p5"),
            'Você recusou a caneca com alça. Onde ela fica?',
            ['Some do portal', 'Na aba "Cancelados" da Pre-order, fora da composição dos containers', 'Volta para a Seleção', 'Continua nos itens'], 1,
            'O recusado vai para a aba "Cancelados" e sai da composição dos containers.'),
    cenario("q7", "Gravar os containers", (K, "p6"),
            'Você muda as caixas de um item em "Containers e programações" e grava. O que acontece com o item?',
            ['Nada', 'Volta para o fornecedor responder, e a escolha da Seleção acompanha', 'Vira pedido', 'É aprovado'], 1,
            'Toda quantidade mudada volta para o fornecedor responder.'),
]

MODULO = {"modulo": {"id": 9, "titulo": "Pre-order"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
