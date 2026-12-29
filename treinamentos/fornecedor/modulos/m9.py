# Fornecedor · Módulo 9 · Pedido de compra: o sinal
# Revisto em 29/12/2026: com o sinal aprovado, a Pré-produção é automática (docs/PRODUCTION.md).
# Portal de 18/12/2026: o sinal tem o passo Financeiro no bloco Pedido, depois do Artwork pronto; a
# Wellmix paga com o comprovante, e o fornecedor confirma o recebimento (pendência → Conta corrente).
# Dados: `_demo/e2e/caminho-pedido.spec.ts`, ponto f2-m9-sinal (Entrega 1 = pedido #2).
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Confirmar o recebimento do sinal'
ABRIR_RECEBIMENTO = abrir_na_linha("Confirmar recebimento: pedido #2")

cenas = [
    abertura("m9-a0-abertura", "Fornecedor", 'Pedido de compra: o sinal', 9, [
        'Com o contrato assinado e a arte pronta, vem o sinal: a primeira parcela do pedido. Aqui você confirma que o dinheiro chegou.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),
    capitulo("m9-c1-cartao", C1, 1, 1, "Confirmar o recebimento do sinal", "A pendência, a Conta corrente e a primeira parcela",
             "Vamos ao sinal."),
    tela("m9-c1-sinal", C1, "f2-m9-sinal", salvar="f2-m9-s0", tarefa="Confirmar o recebimento de um pagamento", passos=[
        mostrar("p1", 'Com o contrato assinado e a arte pronta, o Financeiro da Wellmix paga o sinal, que é a primeira parcela, e anexa o comprovante. Quando ela registra o pagamento, chega a pendência "Confirmar recebimento".',
                linha("Confirmar recebimento: pedido #2")),
        clicar("p2", 'Na linha dela, clique no ícone de abrir, à direita.', ABRIR_RECEBIMENTO, alvo_visual=linha("Confirmar recebimento: pedido #2"), 
               resumo='Em Pendências, clique no ícone de abrir na linha "Confirmar recebimento"', espera={"url": "/app/account", "rede": True}),
        mostrar("p3", 'Esta é a Conta corrente. No alto, o total dos pedidos, o que você já recebeu e o saldo.', 'div:has(> div > div:text-is("Total")):has(> div > div:text-is("Saldo"))', foco=False),
        mostrar("p4", 'A previsão mostra as parcelas pela condição combinada. Aqui, trinta por cento na data do pedido. O restante, noventa dias após a entrega ao cliente.',
                "section:has(#forecast)"),
        mostrar("p5", 'Mais abaixo fica o pagamento que a Wellmix registrou, ainda pendente. Antes de confirmar, confira no seu banco se o dinheiro chegou.',
                sel("main tr", "Confirmar recebimento")),
        clicar("p6", 'Se chegou, use o botão "Confirmar recebimento".', {"papel": "button", "nome": "Confirmar recebimento"}, rotulo="Confirmar recebimento",
               rotulo_lado="esquerda", resumo='Confira no banco e clique em "Confirmar recebimento"', espera={"some": "main button:has-text('Confirmar recebimento')", "rede": True}),
        mostrar("p7", 'Recebimento confirmado. Depois, a Diretoria de compras aprova o sinal. Com isso, o portal calcula sozinho o início da produção e o ETD, que você vê no próximo módulo.',
                'div:has(> div:text-is("Recebido"))', rotulo="Recebido", rotulo_lado="abaixo", pausa=0.6),
    ]),
    sua_vez("m9-c1-suavez", C1, "Confirmar um recebimento", [
        'Em Pendências, clique no ícone de abrir na linha "Confirmar recebimento"',
        "Confira a parcela na Conta corrente",
        "Confira no seu banco se o dinheiro chegou",
        'Clique em "Confirmar recebimento"',
    ], "Sua vez. Pause o vídeo e confirme o recebimento de um pagamento."),

    encerramento("m9-z9-resumo", 'Sinal confirmado', 'O pagamento conferido no banco e confirmado no portal.', [
        'Resumindo: a Wellmix paga o sinal e anexa o comprovante; você confere no banco e confirma o recebimento. Cada pedido de amostra tem o seu sinal, do mesmo jeito.',
        'Agora responda ao quiz deste módulo. No próximo, o início da produção e o ETD.',
    ]),
]

S = "m9-c1-sinal"
perguntas = [
    cenario("q1", "Quando confirmar o recebimento", (S, "p5"),
            'Apareceu a pendência "Confirmar recebimento: pedido #2". Quando você clica em "Confirmar recebimento"?',
            ['Assim que a pendência aparece', 'Depois de conferir no banco que o dinheiro chegou', 'Só depois do embarque', 'Nunca: quem confirma é a Wellmix'], 1,
            'A confirmação é um registro seu de que o dinheiro chegou. Confira no banco antes.'),
    cenario("q2", "A condição de pagamento", (S, "p4"),
            'Na previsão das parcelas, a condição é "30% na data do pedido + 70% 90 dias após a entrega ao cliente". O que é o sinal?',
            ['Os 70% finais', 'A primeira parcela, de 30%', 'O valor do frete', 'A comissão'], 1,
            'O sinal é a primeira parcela da condição combinada.'),
    cenario("q3", "Passos para confirmar o sinal", (S, "p2"),
            "Quando você clica em \"Confirmar recebimento\" do sinal?",
            ["Assim que a pendência aparece", "Antes de assinar o contrato", "Só depois de conferir no banco que o dinheiro chegou", "Quando a Wellmix pedir pelo chat"],
            2,
            'Primeiro a pendência e a Conta corrente, depois o banco, e só então a confirmação.'),
    cenario("q4", "Depois de confirmar", (S, "p7"),
            'Você confirmou o recebimento do sinal. O que vem depois?',
            ['O pedido é encerrado', 'A Diretoria de compras aprova o sinal, e o portal calcula o início da produção e o ETD', 'Você digita o início da produção e o ETD', 'A Embalagem volta para você'], 1,
            'Com o sinal aprovado, a Pré-produção é automática: o portal calcula o início e o ETD, e você só dá ciência.'),
    clique("q5", "O botão da confirmação", (S, "p6"),
           'Você conferiu no banco e o sinal chegou. Clique no botão que registra o recebimento.',
           '"Confirmar recebimento" fica na linha do pagamento que a Wellmix registrou.'),
    cenario("q6", "O sinal dos pedidos filhos", (S, "p1"),
            'O pedido tem a Entrega 1 e cinco pedidos de amostra. Como fica o sinal?',
            ['Um sinal só, no Master control', 'Cada pedido filho tem o seu sinal, e você confirma cada um do mesmo jeito', 'Só a entrega tem sinal', 'O sinal é pago pelo despachante'], 1,
            'Cada pedido filho tem contrato e sinal próprios. A confirmação é igual: confira no banco e clique em "Confirmar recebimento".'),
    cenario("q7", "Total, recebido e saldo", (S, "p3"),
            'Onde você vê quanto já recebeu da Wellmix e quanto falta receber?',
            ['No contrato', 'No alto da Conta corrente: o total, o recebido e o saldo', 'Na Embalagem', 'No sino de avisos'], 1,
            'A Conta corrente mostra o total dos pedidos, o que você já recebeu e o saldo, e a previsão das parcelas.'),
]

MODULO = {"modulo": {"id": 9, "titulo": 'Pedido de compra: o sinal'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
