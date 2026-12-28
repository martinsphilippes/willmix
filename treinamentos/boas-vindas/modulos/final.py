# Boas-vindas · Quiz final: cinco perguntas rápidas, para registrar que a pessoa viu o vídeo.
from roteiro_util import *  # noqa: F401,F403

A = "m1-c4-avisos"
perguntas = [
    cenario("f1", "O que é o portal", ("m1-c1-oque", "f1"),
            'O que o Portal Wellmix reúne?',
            ['Só os pedidos de venda', 'Toda a importação num fluxo só: Wellmix, fornecedores, parceiros de serviço e clientes', 'Só as mensagens', 'Só os documentos de carga'], 1,
            'O portal junta toda a operação de importação, do book à entrega, num fluxo só.'),
    cenario("f2", "De quem é a vez", ("m1-c2-objetivos", "f2"),
            'Uma etapa parou. Como saber de quem é a vez e o que falta?',
            ['Mandar um e-mail para todos', 'Olhar a etapa no portal: ela tem responsável, prazo e situação', 'Procurar numa planilha', 'Esperar alguém avisar'], 1,
            'Cada etapa tem responsável, prazo e situação, no próprio portal.'),
    clique("f3", "As mensagens", (A, "p5"),
           'Clique onde você abre as suas conversas.',
           'O balão, ao lado do sino, abre as mensagens.'),
    cenario("f4", "O idioma", (A, "p8"),
            'Um colega prefere ver o portal em chinês. O que ele faz?',
            ['Pede outro login', 'Troca o idioma no alto da tela: português, inglês ou chinês', 'Usa um tradutor fora do portal', 'Não dá: o portal é só em português'], 1,
            'O portal funciona em português, inglês e chinês, e o idioma se troca no alto da tela.'),
    ordenar("f5", "Depois das boas-vindas", ("m1-z9-resumo", "f2"),
            'Ponha em ordem o que fazer depois deste vídeo.',
            ['Abrir o seu curso no Treinamento', 'Assistir aos vídeos', 'Praticar na tela', 'Fazer o quiz'],
            'O portal mostra o curso do seu papel: assista, pratique e faça o quiz.'),
]

FINAL = {"corte": 0.6, "perguntas": perguntas}
