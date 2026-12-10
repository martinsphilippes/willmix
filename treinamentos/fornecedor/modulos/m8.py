# Fornecedor · Módulo 8 · Pedido de compra: Die Cut e amostras
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Die Cut'
C2 = '2 · Aceitar o pedido de amostras'
FACA = '[data-die-cut-item="dieline"] '
FOTO = '[data-die-cut-item="hd"] '
TERMOS = '[data-die-cut-item="terms"] '
ABRIR_DIECUT = abrir_na_linha("Die Cut:")
LINHA_AMOSTRAS = sel('main table tbody tr:has(a[data-open-link]:not([href*="purchase-order"]))', "Pedido #1: Assinar o pedido")
LINHA_CONTRATO = sel('main table tbody tr:has(a[data-open-link][href$="/purchase-order"])', "Pedido #1: Assinar o pedido")
ABRIR_AMOSTRAS = sel("a[data-open-link]", dentro=LINHA_AMOSTRAS)
ABRIR_CONTRATO = sel("a[data-open-link]", dentro=LINHA_CONTRATO)
ABRIR_RECEBIMENTO = abrir_na_linha("Confirmar recebimento: pedido #1")
ACEITE = "form[data-sample-order-accept] "
ASSINAR = "[data-order-sign-file] "

cenas = [
    abertura("m8-a0-abertura", "Fornecedor", 'Pedido de compra: Die Cut e amostras', 8, [
        'A Wellmix aprovou os seus itens e criou o pedido de compra. Aqui você aprende as duas primeiras tarefas do pedido: o Die Cut e o aceite do pedido de amostras.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ------------------------------------------------------------------ 1 · Die Cut
    capitulo("m8-c1-cartao", C1, 1, 2, "Die Cut", "A faca da caixa, a foto em alta, o pedido mínimo e o prazo",
             "Primeiro: o Die Cut."),
    tela("m8-c1-diecut", C1, "f2-m6-diecut", salvar="f2-m6-s1", tarefa="Fazer o Die Cut do pedido", passos=[
        mostrar("p1", 'A primeira tarefa do pedido é o Die Cut: a faca da caixa e a foto do produto em alta. Sem elas, a agência não começa a arte.',
                linha("Die Cut:")),
        clicar("p2", 'Na linha do Die Cut, clique no ícone de abrir, à direita.', ABRIR_DIECUT, alvo_visual=linha("Die Cut:"), 
               resumo='Em Pendências, clique no ícone de abrir na linha do Die Cut', espera={"url": "/die-cut", "rede": True}),
        mostrar("p3", 'O quadro tem um cartão por produto e avisa o que falta. Aqui faltam os quatro itens.', texto("Falta:"), rotulo="O que falta", rotulo_lado="acima"),
        anexar("p4", 'No item "Die Cut", envie a faca da caixa. Para um PDF, use "Escolher arquivo". Para uma imagem, "Tirar ou escolher foto". O envio é automático.',
               FACA + 'input[aria-label="Escolher arquivo"]', "faca-caixa-pote-1500ml.pdf", alvo_visual=FACA + "[data-file-button]",
               rotulo="Escolher arquivo", rotulo_lado="acima", resumo='No item "Die Cut", escolha o arquivo da faca', destaque_em={"em": "Escolher"},
               acao_em="fim", espera={"seletor": FACA.strip()[:-1] + '][data-done="yes"]', "rede": True}),
        mostrar("p5", 'O arquivo foi enviado e o item passou para "Feito".', FACA.strip()),
        anexar("p6", 'Em "Foto em alta", envie a foto do produto em alta resolução.', FOTO + "input[type=file]", "foto-alta-pote-1500ml.jpg",
               alvo_visual=FOTO + "[data-photo-button]", rotulo="Tirar ou escolher foto", rotulo_lado="acima",
               resumo='Em "Foto em alta", escolha a foto do produto', acao_em="fim", espera={"seletor": FOTO.strip()[:-1] + '][data-done="yes"]', "rede": True}),
        mostrar("p7", 'Depois do primeiro arquivo, o sinal de mais acrescenta outras fotos, e a lixeira exclui a que foi por engano.', FOTO.strip()),
        mostrar("p8", 'Por último, o pedido mínimo e o prazo de entrega. Os campos já vêm com o que foi negociado: mínimo de 1.200 e prazo de 35 dias.',
                TERMOS.strip(), rotulo="Pedido mínimo e prazo", rotulo_lado="acima"),
        clicar("p9", 'Se os números estiverem certos, é só confirmar. Se mudaram, corrija antes. Clique em "Confirmar pedido mínimo e prazo".',
               TERMOS + "[data-die-cut-terms] button[type=submit]", rotulo="Confirmar pedido mínimo e prazo", rotulo_lado="direita",
               resumo='Confira os números e clique em "Confirmar pedido mínimo e prazo"', acao_em={"apos": "antes."}, espera={"url": "saved=terms", "rede": True}),
        mostrar("p10", 'Pronto: os quatro itens estão feitos. A Wellmix e a agência são avisadas, e a arte pode começar.',
                texto("Os quatro itens estão feitos"), pausa=0.6),
    ], cuidados=[
        {"erro": '"Prazo inválido: informe um número inteiro de dias, de 1 a 720."',
         "solucao": "O prazo de entrega é em dias inteiros, de 1 a 720. Corrija o número e confirme de novo."},
        {"erro": '"Arquivo grande demais (máx. 50 MB). Reduza ou envie em PDF compactado."',
         "solucao": "Cada arquivo pode ter até 50 MB. Reduza o arquivo e envie de novo."},
    ]),
    cuidado("m8-c1-cuidado", C1, "f2-m6-diecut", antes=[pre("clicar", ABRIR_DIECUT, {"url": "/die-cut", "rede": True})], passos=[
        mostrar("p1", 'Um cuidado com o prazo de entrega: ele vai em dias inteiros. Voltei para o começo do Die Cut.', TERMOS.strip(), foco=False),
        digitar("p2", 'Veja o que acontece com um prazo de zero dias.', TERMOS + "[data-die-cut-terms] input[name=leadTimeDays]", "0",
                rotulo="Prazo de entrega (dias)", rotulo_lado="acima"),
        clicar("p3", 'Tento confirmar.', TERMOS + "[data-die-cut-terms] button[type=submit]", espera={"texto": "Prazo inválido", "ms": 300}),
        mostrar("p4", 'O portal avisa que o prazo é inválido: tem de ser um número de 1 a 720 dias. Corrija e confirme de novo.',
                texto("Prazo inválido"), pausa=0.6),
    ]),
    sua_vez("m8-c1-suavez", C1, "Fazer o Die Cut", [
        'Em Pendências, clique no ícone de abrir na linha do Die Cut',
        'Envie a faca no item "Die Cut" e a foto em "Foto em alta"',
        "Confira o pedido mínimo e o prazo de entrega",
        'Clique em "Confirmar pedido mínimo e prazo"',
    ], "Agora é com você: pause o vídeo e faça o Die Cut de um pedido."),

    # ------------------------------------------- 2 · Aceitar o pedido de amostras
    capitulo("m8-c2-cartao", C2, 2, 2, "Aceitar o pedido de amostras", "Um contrato à parte do pedido de compra",
             "Agora: o pedido de amostras."),
    tela("m8-c2-amostras", C2, "f2-m6-contrato", salvar="f2-m6-s2", tarefa="Aceitar o pedido de amostras", passos=[
        mostrar("p1", 'Com a arte e o certificado prontos, a Wellmix gera o pedido de amostras e assina o contrato. As duas tarefas que chegam para você ficam no passo "Contrato".',
                "main table tbody", foco=False),
        clicar("p2", 'No menu, abra o grupo "Pedido".', sel("aside button", "Pedido"), resumo='No menu, abra "Pedido"',
               espera={"seletor": "aside a[href='/app/flow/order/contract']"}),
        clicar("p2b", 'E clique em "Contrato".', "aside a[href='/app/flow/order/contract']", rotulo="Contrato", rotulo_lado="direita",
               resumo='Clique em "Contrato"', espera={"url": "/app/flow/order/contract$", "rede": True}),
        clicar("p3", 'A lista tem uma linha por pedido, com quantas ações são suas e a próxima. Abra o pedido pelo ícone no fim da linha.',
               "main a[data-step-order-open]", rotulo="Abrir o pedido no passo", rotulo_lado="esquerda",
               resumo='Na linha do pedido, clique no ícone "Abrir o pedido no passo"', espera={"url": "/app/flow/order/contract/", "rede": True}),
        mostrar("p3b", 'Em "Ações deste passo", as duas são suas: o aceite do pedido de amostras e a assinatura do documento. Comece pelo aceite.',
                'li[data-flow-order-requirement="sample_order_supplier"]'),
        clicar("p4", 'Clique em "Abrir o pedido de amostras".', sel("a", dentro={"seletor": 'li[data-flow-order-requirement="sample_order_supplier"]'}),
               rotulo="Abrir o pedido de amostras", rotulo_lado="abaixo", resumo='Clique em "Abrir o pedido de amostras"',
               espera={"url": "/samples", "rede": True}),
        mostrar("p5", 'É um contrato separado do pedido de compra: amostras para o show room no Brasil e para a agência de marketing na China. A regra é de quinze peças por variante de cada produto.',
                texto("Regra: 15 peças")),
        digitar("p6", 'Para dar o aceite, escreva o nome completo de quem aceita.', ACEITE + "input[name=name]", "Li Wei", rotulo="Nome completo de quem aceita",
                rotulo_lado="acima", resumo="Escreva o nome completo de quem aceita"),
        marcar("p7", 'Marque a caixinha: você confirma a leitura do pedido de amostras e concorda em produzir e separar essas quantidades.', ACEITE + "input[name=agree]",
               alvo_visual=sel(ACEITE + "label", "Li o pedido de amostras"), resumo='Marque a caixinha "Li o pedido de amostras e concordo…"'),
        clicar("p8", 'E clique em "Aceitar o pedido de amostras".', ACEITE + "button[type=submit]", rotulo="Aceitar o pedido de amostras",
               rotulo_lado="direita", resumo='Clique em "Aceitar o pedido de amostras"', espera={"url": "accepted=1", "rede": True}),
        mostrar("p9", 'Pedido de amostras aceito. Essas amostras voltam mais adiante, depois da inspeção.', texto("Pedido de amostras aceito."), pausa=0.6),
    ]),
    sua_vez("m8-c2-suavez", C2, "Aceitar o pedido de amostras", [
        'No menu, em "Pedido", clique em "Contrato" e abra o pedido pelo ícone no fim da linha',
        'Na ação "Pedido de amostras aceito pelo fornecedor", clique em "Abrir o pedido de amostras"',
        'Escreva o nome completo e marque a caixinha "Li o pedido de amostras e concordo…"',
        'Clique em "Aceitar o pedido de amostras"',
    ], "Sua vez. Pause o vídeo e aceite um pedido de amostras."),

    encerramento("m8-z9-resumo", 'Die Cut feito e amostras aceitas', 'A faca, a foto em alta, o mínimo, o prazo e o pedido de amostras.', [
        'Resumindo: no Die Cut, você envia a faca e a foto em alta e confirma o pedido mínimo e o prazo. Depois, aceita o pedido de amostras no passo "Contrato".',
        'Agora responda ao quiz deste módulo. No próximo, o contrato e o sinal.',
    ]),
]

perguntas = [
    cenario("q1", "Para que serve o Die Cut", ("m8-c1-diecut", "p1"),
            'A Wellmix gerou o pedido de compra e apareceu a pendência "Die Cut". Por que ela vem primeiro?',
            ['Porque sem ela o pagamento não sai', 'Porque a agência só faz a arte da caixa depois da faca e da foto em alta', 'Porque ela substitui o contrato', 'Porque libera o embarque'], 1,
            'A arte da embalagem é feita em cima da faca (die-cut) e usa a foto do produto em alta resolução.'),
    clique("q2", "Enviar a faca em PDF", ("m8-c1-diecut", "p4"),
           'Você tem a faca da caixa em PDF. Clique no botão certo para enviar.',
           'No item "Die Cut", "Escolher arquivo" aceita PDF. "Tirar ou escolher foto" é para imagem.'),
    cenario("q3", "Pedido mínimo e prazo no Die Cut", ("m8-c1-diecut", "p9"),
            'No Die Cut, os campos de pedido mínimo e prazo já vêm preenchidos com 1.200 peças e 35 dias, e o prazo mudou para 40 dias. O que fazer?',
            ['Confirmar como está e avisar depois', 'Corrigir o prazo para 40 e clicar em "Confirmar pedido mínimo e prazo"', 'Deixar o item sem confirmar', 'Recusar o pedido'], 1,
            'Os campos vêm com o negociado. Se os números mudaram, corrija antes de confirmar: são eles que valem para o pedido.'),
    cenario("q4", "Prazo inválido", ("m8-c1-cuidado", "p4"),
            'Você digitou 0 no prazo de entrega e o portal respondeu "Prazo inválido: informe um número inteiro de dias, de 1 a 720". O que fazer?',
            ['Deixar em branco', 'Digitar o prazo em dias inteiros, de 1 a 720, e confirmar de novo', 'Enviar a faca outra vez', 'Esperar a Wellmix corrigir'], 1,
            'O prazo de entrega é um número inteiro de dias, de 1 a 720.'),
    cenario("q5", "Onde aceitar o pedido de amostras", ("m8-c2-amostras", "p3b"),
            'Chegou a hora de aceitar o pedido de amostras. Como você chega até ele hoje?',
            ['Pela Conta corrente', 'Pelo menu "Pedido", "Contrato": abrir o pedido e clicar em "Abrir o pedido de amostras"', 'Pelo menu "Meus books"', 'Pela conversa da solicitação'], 1,
            'As ações do contrato ficam no passo "Contrato": abra o pedido pelo ícone da linha e, na ação do aceite, clique em "Abrir o pedido de amostras".'),
    ordenar("q6", "Passos para aceitar o pedido de amostras", ("m8-c2-amostras", "p4"),
            'Ponha em ordem os passos para aceitar o pedido de amostras.',
            ['Abrir o pedido no passo "Contrato"', 'Clicar em "Abrir o pedido de amostras"',
             'Escrever o nome completo e marcar a caixinha de leitura e concordância', 'Clicar em "Aceitar o pedido de amostras"'],
            'Primeiro o pedido, depois a tela do pedido de amostras; o aceite pede o nome completo e a marcação de que você leu e concorda.'),
]

MODULO = {"modulo": {"id": 8, "titulo": 'Pedido de compra: Die Cut e amostras'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
