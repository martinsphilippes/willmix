# Interações entre os usuários (roteiros de passagem)

Quadro do projeto, planejamento de 01/12/2026 ("fechar o portal: interação
entre usuários"). Cada interação é uma passagem de ponta a ponta entre as
pessoas de cada lado: quem age, o que o outro lado vê, o aviso ou a
pendência que chega e a permissão de cada um. Ela fecha quando roda uma vez
com os **logins reais de cada lado, sem atalho de administrador**, e o Well
aprova.

Como fica a entrega (dono, 04/12/2026): o portal entrega o roteiro abaixo e
um teste automático do mesmo caminho; o item é marcado e a história vai para
validação. A passagem da Belgos com os logins reais é a validação: o que ela
achar vira um item novo no quadro.

## I2. Analista Wellmix → Supplier/Trading (consulta, oferta, amostragem e conversa)

História H03 "Consulta e criar pedido". Teste automático:
`tests/e2e/interaction-i2.spec.ts` (Comprador e Supplier; o administrador só
prepara o book e cria o login).

**Logins para a passagem**

- Wellmix: um analista com a função **Comprador**, sem a função de
  administrador (o Comprador tem as telas Book, Consulta e Cadastrar
  produto; o Gerente de produto também serve para os passos abaixo, mas não
  cadastra).
- Supplier/Trading: o login do **Supplier do book** (o `partnerId` do book;
  docs/SUPPLIER_PRIMACY.md). Sem login, o book trava e a pendência
  "Login do Supplier" vai ao administrador.
- Um segundo Supplier com book parecido, para conferir que ele não vê a
  consulta do outro.

**Antes de começar:** um book fechado do Supplier, com Família, NCM e o
Supplier preenchidos (a I1).

| #   | Quem age | O que faz (onde)                                                                     | O que o outro lado vê                                              | Aviso ou pendência que chega                                                                                        | Conferir                                                                                                                                |
| --- | -------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Analista | Abre o book e clica em **Travar** (Backlog → Books)                                  | O book mostra que está travado com ele                             | —                                                                                                                   | Só os books travados para ele aparecem na Seleção de itens (regra de 25/11/2026); quem libera é o gestor dele                           |
| 1   | Analista | Seleção de itens → escolhe o item → "Gravar escolha" (Backlog → Seleção de itens)    | A consulta aparece em **Consultas** do Supplier, com a vez dele    | Supplier: "Responder a solicitação" nas Pendências (amarelo no prazo, vermelho atrasado) e o aviso da consulta nova | A consulta foi só para o Supplier do book (nunca para a fábrica sem autorização); o analista é o responsável                            |
| 2   | Supplier | Abre a consulta → responde a oferta (preço, mínimo, FOB/EXW) ou aprova a do book     | O analista vê "Respondida", com o preço dele e o do book           | Analista: "Decidir a resposta do fornecedor" nas Pendências                                                         | O Supplier não vê a alternativa nem o preço de compra de outro fornecedor; o outro Supplier recebe "não encontrado" ao abrir o endereço |
| 3   | Analista | Produto da consulta → "Devolver com contraproposta" (preço, prazo, incoterm e texto) | O Supplier vê a contraproposta como a oferta vigente, no Histórico | Supplier: a vez volta para ele                                                                                      | Sem a resposta do Supplier, o analista não consegue aprovar                                                                             |
| 4   | Supplier | Conversa do produto: escreve ao analista; depois aceita (ou contrapropõe de novo)    | O analista lê a mensagem com "De" e "Para" e o login de cada lado  | Analista: aviso da mensagem (o administrador lê, mas não recebe o aviso)                                            | "Enviando para" do Supplier é o analista, não o administrador                                                                           |
| 5   | Analista | Responde na conversa, aprova o item e marca **"Necessita amostragem"**               | O Supplier vê a resposta e o quadro da amostragem com o prazo      | Supplier: "Carregar a amostragem"                                                                                   | Sem a marca, nada espera a amostra (o padrão é desmarcado)                                                                              |
| 6   | Supplier | Quadro da amostragem → sobe fotos/vídeo → "Enviar"                                   | O analista vê a amostra enviada                                    | Analista: "Validar a amostragem"                                                                                    | O status na lista leva direto ao quadro da amostragem                                                                                   |
| 7   | Analista | Valida (aprova ou devolve com o motivo)                                              | O Supplier vê "Amostra aprovada" ou o motivo da devolução          | Na devolução, a vez volta ao Supplier                                                                               | Aprovada, a consulta não espera mais ninguém e o item segue para Cadastrar produto                                                      |

**Ao rodar com os logins reais, anotar para cada passo:** se a pessoa
conseguiu sozinha (sem pedir acesso ao administrador), se o aviso ou a
pendência chegou e para quem, o idioma da tela de cada lado (o Supplier em
chinês ou inglês) e qualquer texto confuso. Cada problema vira um item novo
no quadro, ligado à H03.

## I4. Comprador → Fornecedor (pedido, aceite assinado por arquivo e programação)

História H05 "Pedido, arte e certificação". Regras do dono de 04/12/2026: a
assinatura é off-line (o fornecedor imprime, assina e carrega o arquivo) e
vale como o aceite do pedido e da programação (docs/ORDER_SIGNATURE.md, 2d;
mapa P11). Teste automático: o caminho principal
(`tests/e2e/happy-path.spec.ts`, do pedido de compra ao contrato) e o
calendário (`tests/e2e/booking-supplier-request.spec.ts`).

**Logins para a passagem:** um analista com a função **Comprador** (sem
administrador) e o login do **Supplier** do pedido.

| #   | Quem age  | O que faz (onde)                                                                                            | O que o outro lado vê                                              | Aviso ou pendência que chega          | Conferir                                                                                                                                                                                |
| --- | --------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Comprador | Consulta → "Criar pedido" → confere fornecedor, condições e quantidades por entrega (docs/INQUIRY_ORDER.md) | O pedido aparece em Pedidos do Supplier                            | —                                     | O Supplier não vê o preço de compra de outro fornecedor nem as colunas internas                                                                                                         |
| 1   | Comprador | Documento do pedido (`/app/orders/<id>/purchase-order`): assina pela Wellmix (a Wellmix assina primeiro)    | O Supplier vê "Abrir e assinar o documento"                        | Supplier: a assinatura nas Pendências | A conversa do passo ("Conversar com o fornecedor") abre no canto, sem sair da tela                                                                                                      |
| 2   | Supplier  | Abre o documento, imprime, assina e carrega o arquivo assinado                                              | O Comprador vê o arquivo assinado no documento e no passo Contrato | —                                     | Não há "aceitar" no portal: só o arquivo vale, como aceite do pedido e da programação (entregas e datas do documento); os filhos da programação seguem (docs/INQUIRY_ORDER.md, seção 9) |
| 3   | Os dois   | Pedido → Pedidos → **Calendário**                                                                           | Cada entrega no dia combinado, no embarque, no porto e na Wellmix  | —                                     | O Supplier só vê os pedidos dele                                                                                                                                                        |

## I5. Marketing ↔ Agência, com o fornecedor pela Wellmix (die cut, briefing, arte e aprovação)

Regras do dono de 04/12/2026 (mapa P5 e P5?): o fornecedor envia o die cut e
a foto em alta, a agência faz a arte e **só a Wellmix (Marketing) aprova** ou
devolve com o comentário até aprovar; o fornecedor não aprova a arte; tudo
passa pela Wellmix (a agência não fala direto com o fornecedor;
docs/ARTWORK.md, "Quem aprova a arte" e "Briefing da arte"). Desde
05/12/2026 vale para todo pedido, também o clássico e o do Sankhya, e a arte
de cada produto espera só o die cut dele (docs/ARTWORK.md, "Um processo
só"). Teste
automático: o caminho principal (`tests/e2e/happy-path.spec.ts`, passos 6a a
6c e a tela Pedido → Arte, com o briefing).

**Logins para a passagem:** um analista de **Marketing** (função designer,
com a validação da arte), o login da **agência** do pedido e o do
**Supplier**.

| #   | Quem age  | O que faz (onde)                                                                                              | O que o outro lado vê                                                                                                      | Aviso ou pendência que chega                                         | Conferir                                                                     |
| --- | --------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 0   | Supplier  | Material de arte (`/app/orders/<id>/die-cut`): die cut, foto em alta, mínimo e prazo por produto              | A Wellmix e a agência veem o material do produto no passo Arte                                                             | Agência: a arte do produto, assim que o die cut dele chega           | Sem aprovação do material: mandou, a agência pode começar (dono, 05/12/2026) |
| 1   | Marketing | Pedido → Arte → o pedido → quadro **Briefing da arte** (o pedido à agência; não obrigatório, dono 05/12/2026) | A agência vê o briefing com, por produto, die cut, foto em alta, medidas, cores/Pantone, EAN, selo e os prompts da família | Agência: aviso do briefing e a arte nas Pendências (mesa da agência) | O fornecedor não vê o briefing; outra agência também não                     |
| 2   | Agência   | Envia a arte do produto (Resolver na linha)                                                                   | O Marketing vê a arte na linha da validação                                                                                | Marketing: "Validação da arte"                                       | A conversa do passo da agência é só com a Wellmix                            |
| 3   | Marketing | Devolve com o comentário ("Logo maior") ou aprova                                                             | Na devolução, a agência vê o motivo e a vez volta para ela                                                                 | Agência: "Arte devolvida" na mesa (selo Devolvida)                   | O fornecedor não é chamado a aprovar                                         |
| 4   | Agência   | Reenvia; o Marketing aprova; depois a arte final com o selo (com o certificado)                               | O pedido segue para a Certificação e o material                                                                            | —                                                                    | Dúvida do fornecedor sobre a arte vai pela conversa dele com a Wellmix       |

## I6. Wellmix ↔ Certificadora (fila, agenda e certificado)

Regras do dono de 04/12/2026 (mapa P15): datas de ensaio e de auditoria por
pedido, num calendário como o da programação (docs/CERTIFICATION.md,
"Agenda da certificação"). Teste automático: o caminho principal
(`tests/e2e/happy-path.spec.ts`, passo 6d: a fila Pedido → Certificação, a
agenda, a mesa da certificadora, o calendário da Wellmix, o certificado, o
memorial e o selo).

**Logins para a passagem:** um analista da Wellmix com a tela de pedidos (sem
administrador) e o login da **certificadora (OCP)** do pedido.

| #   | Quem age | O que faz (onde)                                                                        | O que o outro lado vê                                                                          | Aviso ou pendência que chega     | Conferir                                                                                        |
| --- | -------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------- |
| 0   | OCP      | Pedido → Certificação: uma linha por produto, com busca, filtros e abas → "Resolver"    | —                                                                                              | —                                | Não abre o documento do pedido (tem o preço de compra)                                          |
| 1   | OCP      | Quadro **Agenda da certificação**: marca o ensaio (dia, hora, laboratório)              | O analista dono do pedido vê o compromisso no passo e no **Calendário** (tipo Certificação, ◆) | Analista: aviso "Ensaio marcado" | O compromisso também aparece na fila "Agenda" da mesa da OCP; o fornecedor e a agência não veem |
| 2   | Wellmix  | Marca a auditoria ou muda a data (cancela e marca de novo)                              | A OCP vê o compromisso e o cancelado                                                           | OCP: aviso do compromisso        | O dia passado ainda marcado aparece "Atrasado"                                                  |
| 3   | OCP      | Depois do ensaio: "Feito" na agenda; sobe o certificado do produto, o memorial e o selo | A Wellmix vê o certificado no passo e a agência pode fazer a arte final com o selo             | Agência: arte final com o selo   | A conversa do passo da OCP é só com a Wellmix                                                   |
