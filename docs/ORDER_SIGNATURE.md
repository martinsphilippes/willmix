# Documento do pedido com duas assinaturas

## A regra que vale hoje

O contrato vem logo depois do pedido, antes da Embalagem e da arte (docs/FLOW_MENU.md). As duas partes assinam; a folha do pedido é a da seção 2e.

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **Folha do pedido igual ao Sankhya** (seção 2e) (dono, 06/12/2026): o PDF do contrato segue o relatório `Pedido_Compra_Planilha` do Sankhya (pedido 117653): logo, foto do produto, "Link Artwork" clicável e a página Shipping Mark como imagem (`src/lib/simple-pdf.ts` com JPEG e link, `src/lib/order-sheet-assets.ts`), cabeçalho pelo pedido de importação (despachante, condição, comissão, ETD) e itens pelo cadastro (EAN, DUN, embalagem, descrições do Cadastrar produto); a tabela coluna por coluna diz de onde vem cada dado e em que momento o processo deveria tê-lo (respostas do dono de 06/12/2026: a LI na Mesa do NCM, `booking_items.importLicense` → `products.importLicense`; o Trading Code na resposta da Consulta, `supplier_requests.supplierTradingCode`; o EAN lido do Sankhya na inclusão e o DUN e as medidas da embalagem no Cadastrar produto, `dun14*`/`pack*Cm`); seção "Link das imagens do produto", 17/12/2026: o "Link Artwork" de cada item abre as imagens daquele produto num link público e assinado, sem login, `/imagens/<código>`, `src/lib/services/product-gallery.ts`, montado na hora (o que for salvo depois aparece), com a foto na balança (decisão do dono); seção "Tela do contrato no padrão", 18/12/2026: na tela do contrato do filho, os produtos na tabela padrão com foto, código, caixas, M³ e % do container de referência e os containers do pedido (`contractProducts`, foto por `orderLinePhotos`), sem o quadro "Folha do pedido" e na largura do portal; seção 2f, 07/12/2026: a Wellmix baixa também o Excel, igual à planilha `Pedido_Compra_Planilha` do Sankhya (uma linha por item, colunas A a AP), `/api/orders/<id>/purchase-order/xlsx`, `src/lib/simple-xlsx.ts` e `src/lib/services/order-sheet-xlsx.ts`).

<!-- fim da regra -->

Racional do dono (10/11/2026): depois das duas confirmações (a Wellmix selecionou; o fornecedor deu OK na embalagem, docs/historico/QUOTE_FLOW.md), o pedido tem um **documento assinado pelas duas partes**. Decisões do dono: assinam **o fornecedor e a Wellmix**. O fornecedor **baixa o documento em PDF, assina e anexa de volta** no portal (correção do dono, 10/11); o **aceite no portal** continua como opção.

## 1. Problema

O pedido nascia e seguia para a produção sem um registro de que as duas partes concordaram com o mesmo conteúdo (produto, quantidade, preço, prazo, pagamento).

## 2. Como funciona

1. Todo pedido novo nasce com dois itens obrigatórios:
   - **Documento do pedido assinado pela Wellmix**, na etapa "Pedido pré-aprovado";
   - **Documento do pedido assinado pelo fornecedor**, o primeiro item da Preparação.
2. Os dois levam à página **Documento do pedido** (`/app/orders/{id}/purchase-order`): comprador, fornecedor, itens (quantidade, preço por unidade, total), incoterm, prazo de produção, condição de pagamento e, quando houve, a proposta de embalagem com o OK do fornecedor.
3. **A Wellmix assina primeiro**; o fornecedor é avisado ("sua vez") e **assina em seguida**. Sem a assinatura da Wellmix, o fornecedor não assina.
4. **Fornecedor, por PDF**: na página há "Baixar o documento em PDF" (rótulos em inglês e português, com a versão no rodapé e o quadro de assinatura). Ele assina, carimba e **anexa o arquivo assinado** (PDF ou foto) no mesmo formulário. O arquivo fica guardado no pedido como interno: só a Wellmix e quem o enviou abrem (tem o preço de compra). Sem arquivo, vale o aceite. Arquivo errado ou ilegível: o **administrador devolve a assinatura** com o motivo (enquanto a Preparação está aberta) e o fornecedor assina de novo.
5. **Depois das duas assinaturas o pedido vai ao Sankhya** (antes ia ao nascer): com a integração ligada, o número volta sozinho; sem ela, a Wellmix recebe "pedido autorizado: gere-o no Sankhya e informe o número". A página mostra a situação: pronto para assinatura (esperando a Wellmix) → enviado ao fornecedor → assinado pelos dois (pedido autorizado) → gerado no Sankhya. **Exceção (02/12/2026):** o pedido que nasceu pela tela de criação do pedido da Consulta, e as entregas dele, já foi ao Sankhya como pedido de importação na confirmação. A assinatura não envia nada para ele; se aquele envio falhou, a Wellmix recebe o aviso de usar o "Enviar ao Sankhya de novo" na tela do pedido da consulta, sem incluir o pedido à mão (docs/INQUIRY_ORDER.md, seção 13.3).
6. O documento traz também o **MOQ** combinado (da cotação ou da ficha).
7. Aceite no portal = digitar o **nome completo**, marcar **"Li e concordo"** e tocar em Assinar. O sistema grava o nome digitado, o login, a data e a hora e a **versão exata do documento** (impressão digital SHA-256 do conteúdo). É um aceite no portal, **não um certificado digital**.
8. **O pedido só segue com as duas**: "Pedido pré-aprovado" não conclui sem a da Wellmix; a Preparação não conclui sem a do fornecedor.
9. Os itens de assinatura não têm o "Confirmar" comum (`signature_required`): só a página do documento os conclui.
10. Se o pedido mudar depois de uma assinatura (quantidade, preço…), a versão muda e a tela avisa que aquela assinatura é de uma **versão anterior**. Se mudar enquanto a pessoa lê, o envio é recusado e ela relê (`signature_document_changed`).
11. **Assinatura recebida por fora** (papel, e-mail): o fornecedor anexa o arquivo assinado com o login dele. A Wellmix, o administrador inclusive, não registra por ele (dono, 02/01/2027). Nos contratos antigos registrados assim, a tela segue mostrando quem registrou.
12. A página imprime (Ctrl/⌘ + P) para guardar em PDF.

## 2a. A folha do pedido no modelo da Wellmix

O dono enviou (10/11/2026) o modelo do pedido assinado pelo fornecedor. O PDF que o fornecedor baixa e a página do documento passaram a seguir esse modelo (folha deitada):

1. **Cabeçalho**: nome da empresa, Order Issued by (analista responsável), Date of issuance, On (quando o arquivo foi gerado), Lote (`número-ano`, o ano do ETD ou, sem ele, o da emissão), Partner, Forwarding Agent (o agente de carga do pedido, com o e-mail), Incoterm, Payment Condition, Order print by (quem baixou), Date ETD (da Produção), Purchase Order (o número no Sankhya, quando existe), WELLMIX Number (o número do pedido no portal), Commission % e Sent to partner on (quando a Wellmix assinou). No canto, os dois quadros de assinatura: o do fornecedor em cima (para assinar e carimbar no papel) e o da Wellmix embaixo.
2. **Cada item em duas faixas**: identificação (item, contato, foto, arte, Pantone, código da fábrica, trading, código Wellmix, EAN, DUN master, DUN inner, descrição, descrição em português, pilhas, NCM, LI) e, embaixo, embalagem, medidas da peça em metros, CBM da caixa master e total, pesos líquido e bruto (por peça e do pedido), peças por inner e por master, total de caixas, total de peças, preço e valor. Depois, "Comments / Specifications" do item e "Factory".
3. **Totais**: CBM, peso líquido, peso bruto, valor, comissão e valor com comissão. Depois o quadro geral "Comments /Specifications" (com o MOQ, o prazo de produção e a proposta de embalagem aprovada).
4. **WELLMIX PROCEDURES**: página própria com o texto padrão (`src/lib/order-procedures.ts`).

Os valores vêm da ficha do pedido (`purchase_sheets`), da variação pedida e do cadastro do produto, nessa ordem. Caixas e totais só são calculados com a quantidade em peças; um total só aparece quando todos os itens têm o dado (total parcial enganaria).

**Campo sem dado fica em branco, nunca inventado.** O que ainda fica em branco e de onde cada coluna vem: seção 2e (06/12/2026), que vale por cima desta.

A folha é **apresentação**: a versão que as partes assinam (a impressão digital) continua sendo o conteúdo comercial do `OrderDocument` (produto, quantidade, preço, total, incoterm, MOQ, prazo, pagamento, embalagem). Preencher a ficha depois da assinatura muda a folha, não a versão assinada.

## 2e. Igual ao pedido do Sankhya, coluna por coluna (dono, 06/12/2026; vale por cima da 2a)

O dono enviou o PDF do pedido 117653 como o Sankhya imprime (relatório `Pedido_Compra_Planilha`) e pediu a folha do portal **igual**, com os dados do pedido e dos produtos, para o fornecedor imprimir, assinar e devolver no portal; o que faltar, dizer em que momento do processo, até o contrato, o portal deveria ter o dado.

O que mudou no PDF:

- **Imagens**: o gerador (`src/lib/simple-pdf.ts`) passou a embutir JPEG e links. Entram o **logo** da Wellmix, a **foto principal** de cada produto na coluna Picture (reduzida pelo `sharp`; foto que falha deixa a célula vazia) e a página **Shipping Mark** (as oito marcas de embarque do modelo, como imagem, depois dos procedimentos). As duas imagens fixas foram tiradas do PDF modelo e estão em `src/lib/order-sheet-assets.ts` (a assinatura que vinha no modelo **não** foi copiada).
- **Link Artwork**: "Link Artwork / Supplier Outline - WX…" em azul, clicável, abre as artes do pedido (`/api/orders/<id>/artwork`, o zip das artes que a pessoa pode ver).
- **Cabeçalho pelo pedido de importação** (a tela de criação do pedido da Consulta, `orders.importTerms`, também para a entrega filha pelo `importOrderOf`): Forwarding Agent = o despachante ("código - nome" e o e-mail na linha de baixo), Payment Condition = a condição do Sankhya ("172 - 20% ANT-80% 120 DAYS AFTER"), Incoterm, **Commission %** e as linhas Commission Value e Total Value + Commission, ETD da entrega (o filho a dele, o pai a primeira; sem ela, o da produção) e a observação no quadro de comentários. Partner com o código do Sankhya na frente. Números do pedido com ponto de milhar (117.653).
- **Itens pelo cadastro**: EAN (`products.ean`, a REFERENCIA do Sankhya), DUN master e inner (`products.dun14Master`/`dun14Inner`), medidas da embalagem da peça (`products.pack*Cm`), descrição em inglês e em português e o código da fábrica como foram no Cadastrar produto (`supplier_requests.registration`: `descrEn`, `descrPt`, `factoryCode`) e a Factory pelo código do cadastro (CODFAB).

### Coluna por coluna: de onde vem e quando o processo deveria ter

| Coluna do modelo                                                  | De onde vem no portal                                                                                        | Situação                    | Momento certo (até o contrato)                                                                                                                                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Order Issued by / Order print by                                  | analista dono do pedido / quem baixou                                                                        | ok                          | —                                                                                                                                                                                                                       |
| Date of issuance / On / Lote                                      | criação do pedido / geração do PDF / nº-ano                                                                  | ok                          | —                                                                                                                                                                                                                       |
| Partner                                                           | Supplier do pedido, com o código do Sankhya                                                                  | ok                          | Book (Supplier com login e código)                                                                                                                                                                                      |
| Forwarding Agent                                                  | despachante do pedido de importação + e-mail do cadastro                                                     | ok quando informado         | **Criação do pedido** (hoje opcional; o e-mail vem do cadastro do despachante)                                                                                                                                          |
| Incoterm, Payment Condition, Commission %                         | pedido de importação                                                                                         | ok                          | Criação do pedido                                                                                                                                                                                                       |
| Date ETD                                                          | entrega do pedido de importação                                                                              | ok                          | Criação do pedido                                                                                                                                                                                                       |
| Purchase Order                                                    | número do Sankhya (NUNOTA)                                                                                   | ok depois do envio          | Confirmação do pedido                                                                                                                                                                                                   |
| WELLMIX Number                                                    | número do pedido no portal (dono, 06/12/2026)                                                                | ok                          | Criação do pedido                                                                                                                                                                                                       |
| Sent to partner on                                                | assinatura da Wellmix                                                                                        | ok                          | Contrato                                                                                                                                                                                                                |
| Supplier/Factory Contact                                          | ficha do pedido (loja e telefone)                                                                            | ok (vazio no modelo)        | Consulta                                                                                                                                                                                                                |
| Picture                                                           | foto principal do produto                                                                                    | ok                          | Book / Cadastrar produto                                                                                                                                                                                                |
| Packing/Die Cut Artwork                                           | link das artes do pedido                                                                                     | ok                          | Arte e embalagem (antes do contrato)                                                                                                                                                                                    |
| Pantone                                                           | cor da variação, da ficha ou do produto e os Pantone                                                         | ok                          | Seleção / Cadastrar produto                                                                                                                                                                                             |
| Supplier/Factory Product Code                                     | variação, ficha ou Cadastrar produto                                                                         | ok                          | Book / Consulta                                                                                                                                                                                                         |
| Trading Code                                                      | `supplier_requests.supplierTradingCode` (a do fornecedor do pedido primeiro)                                 | ok desde 06/12/2026         | **Consulta**: o fornecedor digita "Seu código do produto (Trading Code)" na resposta do item, antes da decisão da Wellmix                                                                                               |
| Wellmix Product Code                                              | SKU do produto (WX…)                                                                                         | ok                          | Cadastrar produto (o Sankhya gera)                                                                                                                                                                                      |
| EAN Code                                                          | `products.ean` (REFERENCIA do Sankhya)                                                                       | ok desde 06/12/2026         | **Cadastrar produto**: lido do Sankhya na inclusão, junto com o código Wellmix (`readSku`); a carga da noite segue atualizando. Se o Sankhya ainda não tiver o EAN na inclusão, ele chega na carga da noite seguinte    |
| Dun Code Master / Inner                                           | `products.dun14Master`/`dun14Inner`                                                                          | ok desde 06/12/2026         | **Cadastrar produto**: campos "DUN-14 da caixa master" e "DUN-14 da caixa inner" no bloco Embalagem (só do portal, não vão ao Sankhya), copiados ao produto no Cadastrar; o relatório de inspeção completa o que faltar |
| Product Description / Portuguese                                  | Cadastrar produto (inglês e português)                                                                       | ok                          | Cadastrar produto                                                                                                                                                                                                       |
| Any batteries?                                                    | ficha (alimentação)                                                                                          | ok (modelo imprime "--0-0") | Cadastrar produto (tipo e quantidade de pilhas)                                                                                                                                                                         |
| NCM                                                               | ficha ou produto                                                                                             | ok                          | Mesa do NCM (Book)                                                                                                                                                                                                      |
| Import authorization - LI                                         | `booking_items.importLicense` → `products.importLicense` ("NO", "YES - PRE BOARDING", "YES - POST BOARDING") | ok desde 06/12/2026         | **Mesa do NCM**: o despachante escolhe a LI junto com o NCM a aplicar; vai ao produto no Cadastrar produto                                                                                                              |
| Packing                                                           | tipo de embalagem da variação ou da ficha                                                                    | ok                          | Book / Cadastrar produto                                                                                                                                                                                                |
| Medidas da peça                                                   | variação, ficha ou produto                                                                                   | ok                          | Consulta (ficha técnica)                                                                                                                                                                                                |
| Product packing (medidas da embalagem da peça)                    | `products.pack*Cm`                                                                                           | ok desde 06/12/2026         | **Cadastrar produto**: a altura, largura e profundidade da embalagem individual (que já iam ao Sankhya como ALTURA/LARGURA/ESPESSURA) agora vão também ao produto do portal                                             |
| CBM, pesos, peças por inner e master, caixas, peças, preço, valor | ficha, variação, cadastro e o pedido                                                                         | ok                          | Consulta / criação do pedido                                                                                                                                                                                            |
| Comments / Specifications (item)                                  | observação da ficha                                                                                          | ok (modelo imprime "null")  | Consulta                                                                                                                                                                                                                |
| Factory                                                           | Factory do Cadastrar produto (código); sem ela, a da produção                                                | ok                          | Book                                                                                                                                                                                                                    |
| Totais e comissão                                                 | soma dos itens; comissão do pedido de importação                                                             | ok                          | —                                                                                                                                                                                                                       |
| WELLMIX PROCEDURES                                                | texto fixo (`src/lib/order-procedures.ts`, com os erros de digitação do modelo corrigidos)                   | ok                          | —                                                                                                                                                                                                                       |
| Shipping Mark                                                     | imagem fixa do modelo (as oito linhas)                                                                       | ok                          | —                                                                                                                                                                                                                       |

### Respostas do dono (06/12/2026)

1. **WELLMIX Number**: o número do pedido no portal (como está).
2. **Quadros de assinatura**: ficam os títulos pequenos.
3. **Shipping Mark**: a página inteira, como no modelo.
4. **Os campos que faltavam** entram nos momentos da tabela acima, todos antes do contrato: a LI na Mesa do NCM (Book), o Trading Code na resposta da Consulta, o EAN, o DUN e as medidas da embalagem no Cadastrar produto. Pedido antigo, de produto cadastrado antes, mostra esses campos em branco até alguém preencher (DUN e embalagem pelo relatório de inspeção; EAN pela carga da noite).

**Em aberto**: quem gera o EAN no Sankhya e quando (se o Sankhya ainda não tiver o EAN quando o produto é incluído, a folha só o terá depois da carga da noite).

## 2f. PDF e Excel para a Wellmix baixar (dono, 07/12/2026)

Na tela do contrato (`/app/orders/<id>/purchase-order`), ao lado de "Baixar o documento em PDF", a Wellmix tem **"Baixar a planilha em Excel"** (`/api/orders/<id>/purchase-order/xlsx`, `renderOrderDocumentXlsx`). O fornecedor continua só com o PDF, que é o que ele imprime, assina e devolve. Desde 17/12/2026 (dono), o fornecedor do pedido também baixa o Excel pelo "Baixar o contrato" do passo Embalagem (docs/FLOW_MENU.md, "Passo Embalagem"; a rota aceita a Wellmix e o fornecedor do pedido, não o despachante); a tela do contrato segue com o Excel só para a Wellmix.

- O Excel segue a planilha que o Sankhya gera para o mesmo pedido (`Pedido_Compra_Planilha`, modelo Order_117653.xls enviado pelo dono): uma aba só; o cabeçalho nas linhas 1 a 13, com a logo e os mesmos rótulos nas mesmas células; os títulos na linha 14; uma linha por item, com as colunas do modelo menos a L, que saiu (dono, 18/12/2026; de A a AO na planilha); a linha TOTALS com o CBM e os pesos; os totais de valor à direita (Total Amount, Commission Value, Total Value + Commission Value); e "Comments / Observações" no pé. As larguras das colunas, as mesclas, as fontes e os formatos de número são os do modelo, e a impressão sai em 100%, sem margem, como a do Sankhya. Ajustes do dono (18/12/2026): os títulos da linha 14 alinhados embaixo da célula; as linhas dos itens com o texto no meio da célula (vertical); o valor do Total Amount (e dos outros dois totais) com a moeda do pedido antes do número, pela formatação da célula (segue número); e as medidas da peça e da embalagem (e os pesos) de cada item caem para o que o Cadastrar produto gravou quando o cadastro do produto no portal está sem elas (os filhos da variação vinham em branco, só o 1º item saía com as medidas). Na tela do documento (`/app/orders/<id>/purchase-order`), o "Baixar a planilha em Excel" fica ao lado do PDF para a Wellmix e o fornecedor do pedido, também no passo de assinar pelo arquivo (dono, 18/12/2026; a mesma regra da rota do Excel).
- Os dados são os mesmos do PDF (`buildOrderSheet`): a foto do produto em "Picture" (desde 17/12/2026, a "Foto Marketing", a arte da variação que subiu na Seleção de itens, `supplier_requests.variant.artDocumentId`, a da solicitação deste pedido e do fornecedor dele; sem ela, a do cadastro: a principal, senão a primeira que não é a da balança; antes era só a principal do cadastro, e o PDF saía sem foto), o "Link Artwork" clicável, a LI, o Trading Code, o EAN e o DUN da seção 2e. Os comentários do item vão em "Comments / Specifications" e a Factory na coluna "Factory".
- Medidas, pesos, CBM, peças, caixas, preço e valores vão como número. O Excel soma e mostra no idioma de quem abre.
- Diferenças do modelo: a versão do documento vai junto dos comentários do pé, e "Comission"/"Comimission" estão escritos certo ("Commission").
- Sem dependência nova: a planilha sai do gerador próprio `src/lib/simple-xlsx.ts`, e o desenho fica em `src/lib/services/order-sheet-xlsx.ts`.

## 2d. Assinatura off-line, só pelo arquivo (dono, 04/12/2026; vale por cima)

Decisão do dono, na revisão do card H05: "a assinatura é off-line: o fornecedor imprime, assina e carrega no sistema", para os dois lados e em todo pedido, sem o aceite no portal e sem provedor de assinatura eletrônica. A assinatura vale também como o aceite da programação de entregas (o fornecedor não confirma as datas à parte). Mapa P11 revisto no mesmo dia.

No portal isso já vale para todo pedido criado hoje: o único caminho é a tela de criação do pedido da Consulta (docs/INQUIRY_ORDER.md, seção 10), que gera o pedido de compra (`flow = supplier_request`), e nele as duas partes só assinam com o arquivo (`signature_file_required`, desde a seção 2b). O aceite no portal da seção 2b fica só no fluxo antigo (pedidos que não nascem mais) e nos testes dele.

## 2c. Ordem nova: a assinatura vem depois da arte e do selo (10/11/2026)

Decisão do dono: a assinatura do documento sai do começo do pedido e vai para **depois da arte**. A tela de assinatura não muda; muda a ordem das etapas.

**Caminho** (etapa "Arte e embalagem"):

1. O fornecedor manda a faca (die-cut); a agência faz a arte e envia (item "Arte da embalagem").
2. A certificadora envia o selo e quem fez a arte aplica o selo na arte (cartão Certificação, passos `cert_seal` e `cert_seal_art`).
3. Quem fez a arte aperta **"Enviar para assinatura"** (item `order_sign_send`, "Documento do pedido enviado para assinatura"). A Wellmix também pode apertar.
4. A Wellmix assina; o fornecedor assina em seguida (as duas formas da seção 2b). A etapa só conclui com as duas assinaturas e a arte aprovada pelo fornecedor.

**Regras**

- **Trava (decisão do dono)**: o envio só é aceito com a arte enviada **e** o selo já aplicado nela (a arte com o selo enviada e não recusada). Sem um deles, o botão não aparece e a linha diz o que falta; a tentativa é recusada com `sign_send_art_required` ou `sign_send_seal_required` (`signSendBlockers`).
- Antes do envio ninguém assina (`signature_not_sent`); o documento aparece como **"Em preparação"** (`awaiting_send`). O fornecedor vê o aviso de que assina depois da arte e do selo.
- Quem envia: o papel do item "Arte" (`artRole`: a agência do pedido; sem agência, a Wellmix). A Wellmix também pode: o envio só põe o contrato na vez dela de assinar (docs/ACCESS.md). Ao enviar, a Wellmix recebe o aviso para assinar.
- Pendências: o envio só vira pendência com a arte enviada e o selo aplicado; a assinatura da Wellmix, depois do envio; a do fornecedor, depois da Wellmix.
- Tabela "Etapas do pedido": a linha "Documento do pedido (assinaturas)" fica debaixo de "Arte e embalagem", depois de "Artes da embalagem" e antes de "Produção e inspeção".
- O pedido só vai ao Sankhya depois das duas assinaturas (como antes), agora mais adiante no fluxo.
- **Pedidos criados antes desta decisão** guardam os itens onde nasceram (Wellmix em "Pedido pré-aprovado", fornecedor na Preparação), não têm o item de envio e seguem como eram, inclusive a liberação automática da seção 2b.
- Sem mudança de esquema: os itens são linhas de `requirements` criadas quando o pedido nasce.

## 2b. As duas formas de o fornecedor assinar (10/11/2026)

Correção do dono: o fornecedor baixava o PDF e não achava onde devolver assinado. Três causas, três consertos:

- **A assinatura da Wellmix libera o pedido.** O item "Pedido conferido e liberado ao fornecedor" (`ORDER_CONFIRMED`, mesma etapa da assinatura dela) conclui junto, em nome de quem assinou (`releaseOrderBySignature`). Antes, sem esse item marcado à parte, a Preparação não abria: o fornecedor era avisado para assinar e a tela não mostrava onde. Pedido que já estava assim é liberado ao abrir o documento; se a liberação não for possível, um aviso diz a cada lado o que falta (`supplierBlocked`).
- **Quadro "Sua vez de assinar" no topo**, com as duas opções lado a lado para o fornecedor: **1) assinar no portal** (nome + "li e concordo") e **2) enviar o documento assinado** (baixa o PDF, assina, carimba e escolhe o arquivo; escolher já registra a assinatura). A Wellmix vê só a opção do portal.
- **Arquivo grande** (foto do celular, PDF escaneado): acima de 4 MB sobe direto ao armazenamento (`FileAutoInput`, `uploadedFileId` → `signedFileKey`), sem passar pelo teto da requisição na Vercel. Só PDF ou foto; outro tipo é recusado e apagado.

## 3. Casos especiais

- **Pedidos antigos** (de antes desta mudança) não têm os itens: seguem como estavam e o documento fica só para consulta.
- Pedido cancelado ou encerrado: não aceita assinatura.
- Compra para estoque: vale igual (o fornecedor é o mesmo tipo de parte).

## 4. Papéis e permissões

- O documento tem o **preço de compra**: só a **Wellmix**, o **fornecedor do pedido** e o **despachante do pedido** (só leitura) abrem, na tela e no PDF. O dono disse em 17/12/2026 que "só quem tem acesso a esse contrato são o Supplier e a Wellmix onde quer que tenha este botão" (vale para todo botão ou rota nova do contrato); perguntado sobre o despachante, respondeu "Manter o despachante": ele segue lendo o contrato pelo link da página do pedido, como desde 15/11/2026. Desde 15/11/2026 a **certificadora (OCP)** não abre (decisão do dono; docs/LINHA_DE_VISAO.md, seção 7): para o selo e o memorial ela usa a ficha de compra e os documentos de certificação, sem o preço. Cliente, outro fornecedor e demais parceiros recebem "não encontrado".
- Wellmix: assina quem tem a ação "Assinar o contrato pela Wellmix" (Equipe → Funções e acessos). Padrão desde 13/11/2026 (decisão do dono): Diretoria de compras e Diretoria executiva; o administrador sempre assina.
- Fornecedor: o login do fornecedor do pedido.
- **Certificadora do pedido** (10/11/2026): abre o documento só para ler (vê tudo do pedido para gerar o selo); não assina.
- **Fornecedor**: a lista de pedidos abre direto o documento; no alto, as pendências dele naquele pedido. O arquivo assinado (PDF ou foto, até 50 MB) sobe direto ao armazenamento quando é grande e fica guardado no pedido sem prazo.

## 5. Dados

Sem coluna nova: a assinatura fica no próprio item da etapa (`requirements.value`, JSON `{side, name, userId, userName, at, hash, method: accept|file, documentId?, onBehalf?}`). Não precisa publicar esquema.

## 6. Auditoria e avisos

`order.signed` (quem, nome digitado, versão, se foi por arquivo; e quem registrou, quando veio por fora), `order.signature_reopened`, `order.erp_sync` e `requirement.submit`. Avisos: ao fornecedor quando a Wellmix assina; à Wellmix quando o fornecedor assina.

## 7. Código

`src/lib/services/order-signature.ts`, `src/app/app/actions/order-signature.ts`, `src/app/app/orders/[id]/purchase-order/page.tsx`, o PDF em `src/app/api/orders/[id]/purchase-order/route.ts` e `src/lib/simple-pdf.ts` (gerador sem dependências; caracteres fora do alfabeto latino são omitidos no PDF), a folha no modelo em `src/lib/services/order-sheet.ts` (dados), `src/lib/order-sheet-layout.ts` (colunas e células, comum ao PDF e à tela), `src/lib/services/order-sheet-pdf.ts` (PDF deitado) e `src/components/order-sheet-view.tsx` (tela), chaves em `src/lib/workflow/templates.ts` (`ORDER_SIGNATURE_KEYS`) e a trava em `submitRequirement`. Testes: `tests/unit/order-signature.test.ts`, `tests/unit/order-sheet.test.ts` e o E2E do caminho principal.

## 8. Melhorias futuras

- Assinatura com validade jurídica por serviço externo (Clicksign, DocuSign): fora do plano desde 04/12/2026 (assinatura off-line, seção 2d).
- Alçada por função para a assinatura da Wellmix e reassinatura obrigatória quando o documento muda.
- Guardar o PDF gerado junto ao pedido e lembrete por prazo ao fornecedor.
- Folha do pedido: texto dos procedimentos editável nas Configurações; quem gera o EAN no Sankhya (seção 2e).

## Link das imagens do produto (dono, 17/12/2026)

Pedido do dono: o "Link Artwork" de cada item no PDF e no Excel do contrato estava quebrado (levava ao zip das artes do pedido, que pede login e, na entrega filha, vinha vazio). Ele deve abrir as imagens de cada produto, todas as que o processo trabalhou até o pedido, num link público: quem tiver o link vê.

Como foi lido: um link por produto, público e sem login, que não dá para adivinhar (assinado pelo servidor, como o link do atendimento). Os arquivos continuam no Storage, privados: a página do link os serve um a um, só os daquele produto naquele pedido (o dono confirmou, 17/12/2026: "Fica assim").

- Endereço: `/imagens/<pedido>.<produto>.<assinatura>` (`galleryPath`, `readGalleryToken` em `src/lib/services/product-gallery.ts`); cada arquivo em `/imagens/<código>/<documento>` (com `?download=1`, baixa).
- O que entra (`productGalleryFiles`), montado na hora em que o link abre (o que for salvo depois aparece sozinho; dono, 17/12/2026):
  - do book, a foto principal (a foto na balança: o dono decidiu em 17/12/2026 que ela entra no link), as fotos adicionais e o vídeo do item;
  - a arte da variação da Seleção;
  - as fotos e vídeos da amostragem;
  - as fotos do cadastro do produto;
  - todo arquivo do produto nos passos do pedido (faca, foto em alta, arte, arte final e os que vierem), no pai, nas entregas e no pedido de amostras;
  - as fotos do relatório de inspeção do produto e as fotos reais da agência.
- O que não entra: o cartão de visita e o prompt.
- Sem repetidas (dono, 17/12/2026): a mesma imagem copiada de uma etapa para outra (a foto do book e a arte da variação viram fotos do cadastro no Cadastrar produto) aparece uma vez só, com a etapa de onde veio primeiro; mesmo arquivo = mesmo nome e tamanho, ou a mesma impressão digital da imagem.
- No PDF e no Excel, o link vale para cada linha de item (`artworkUrlFor`); a rota antiga `/api/orders/<id>/artwork` (o zip, com login) continua para quem a usa no portal.

## Contrato já assinado pela Wellmix (dono, 18/12/2026; vale por cima)

O contrato do pedido de compra (PDF e Excel) nasce com o lado da Wellmix
assinado: a imagem da assinatura enviada pelo dono vai no quadro
"WELLMIX signature" do PDF e nas colunas AM:AP do Excel, com a data. O item
`order_signed_wellmix` fica concluído sozinho (`method: "stamp"`, nome
"Wellmix", sem login) e a pendência abre direto para o Supplier assinar e
subir o dele.

- Quando: assim que o documento existe e nada o segura, isto é, na criação
  dos requisitos do pedido (`createOrderRequirements`) e logo depois da
  decisão do pedido de amostras (`decideSampleOrder`), que continua vindo
  antes da assinatura (`autoSignWellmix`, `src/lib/services/order-signature.ts`).
- Pedidos já abertos: a mesma assinatura entra na revisão única das regras
  dos marcos (`MILESTONE_RULES_VERSION` = 2, `resyncMilestonesOnRuleChange`).
- A imagem fica em `src/lib/wellmix-signature.ts` (como o logo do contrato);
  trocar a assinatura é trocar esse arquivo.
- O fornecedor recebe o aviso de que o contrato está pronto para ele assinar.
- A tabela de Pedidos (coluna Contrato) e a tela do passo Contrato já mostram
  "✓ Wellmix" e a vez do fornecedor; o administrador ainda pode subir o do
  fornecedor recebido por fora.

## Tela do contrato no padrão (dono, 18/12/2026)

Na tela do contrato do pedido filho (`/app/orders/<id>/purchase-order`):

- Os produtos do documento vão para a tabela padrão das telas novas
  (`Table`/`Th`/`Td`): Nº, Foto, Código, Produto (variação embaixo e as cores
  em sublinhas, `data-doc-color`), Incoterm | Moeda | Preço por unidade,
  Peças/caixa, Caixas master, Quantidade, M³, % do container e Total, com a
  linha de totais (caixas, peças quando a unidade é a mesma, M³ e o total
  do documento, `data-order-total`).
- O % do container é o M³ do produto sobre o container de referência das
  Configurações (o 40HC, `referenceContainer`); embaixo da tabela, os
  containers do pedido enchidos produto a produto em caixas inteiras
  (`containerComposition`, uma programação), com a ocupação de cada um
  (verde a partir de 98%) e os produtos sem caixa master ou M³ fora da conta.
- Quantidade, preço e total são os do documento que as partes assinam (a
  mesma ordem dos itens; o hash não muda). Caixas e M³ vêm da variação do
  item ou do cadastro (`itemLogistics`).
- Foto da linha pela regra da tabela do passo (Foto Marketing; para o
  fornecedor, a foto do item do book; depois o catálogo), num helper comum
  (`orderLinePhotos`, `src/lib/services/order-line-photos.ts`). O código é o
  SKU Wellmix para a Wellmix e o código da fábrica para quem é de fora.
- Saiu da tela o quadro "Folha do pedido (modelo Wellmix)". O PDF e o Excel
  do contrato não mudam (`buildOrderSheet` segue neles; o componente
  `OrderSheetView` ficou no código, sem uso na tela).
- A tela usa a largura do portal (sem o limite de largura antigo).
- Código: `src/lib/services/contract-products.ts` (`contractProducts`) e a
  página `src/app/app/orders/[id]/purchase-order/page.tsx`.
