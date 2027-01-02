# Certificação com o OCP (Fase F)

## A regra que vale hoje

- **O certificado vem antes do Artwork** (dono, 02/01/2027: "o time da Agência não consegue finalizar a arte sem ele"): o pedido só entra no Artwork com a Embalagem pronta **e** o certificado (`certificate__<item>`) de todos os produtos que precisam dele. Até lá, ele fica na Certificação: fora do bolsão, das Pendências e da mesa da agência, mesmo já vinculado a ela, e o envio da arte é recusado (`lane_prerequisite`). Produto que não exige certificado não espera nada. Só o certificado segura: o selo, a arte com o selo (feita pela agência) e a aprovação do GP vêm depois. Código: `blockedBy` e `isCertificateKey` (`src/lib/purchase-lanes.ts`), `certificateHoldsArt` (`src/lib/milestones.ts`).
- **A agência valida a arte com o selo** (dono, 31/12/2026): o master dela ou quem ele autorizar; a Wellmix não confere de novo (docs/AGENCY_POOL.md, "O time da agência valida").
- **A agência só recebe os arquivos da certificação** (dono, 31/12/2026): não envia nem troca certificado, memorial, registro ou selo; e a Wellmix não troca o que veio da certificadora (docs/ACCESS.md, "O arquivo é de quem o enviou").
- **Memorial de certificação por produto** (dono, 06/12/2026): a planilha MEMORIAL_CERTIFICAÇÃO por produto no passo Certificação; o que o portal tem (cadastro, Cadastrar produto, grupo do Sankhya, foto do book) vem preenchido e o que falta (EVA, ímã, cordão, laser, grampo, saco plástico, fecho metálico, pó/gel, restrição de idade, pilha inclusa…) a Wellmix informa e envia; a certificadora devolve registro, número, link, validade e lote; planilha CSV em `/api/orders/<id>/cert-memorial` (`src/lib/cert-memorial.ts`, `src/lib/services/cert-memorial.ts`, tabela `cert_memorials`). Decisões do dono (06/12/2026, seção "Decisões do dono"): o "Certificado (Inmetro)" espera o item `cert_memorial_item__<item>`; quem envia o memorial é o responsável pelo pedido (Compras, quem cadastra o produto e cria o pedido; `laneRoute` → `internalRoute`); as perguntas que faltavam entram já no Cadastrar produto (seção Certificações, `MEMORIAL_QUESTIONS`, campos `cm*` só do portal); e a certificação devolvida com o número vira a certificação do produto, válida por um ano sem a validade informada.

<!-- fim da regra -->

> **Quem certifica (decisões do dono).** Desde 14/11/2026 o **memorial descritivo** e o **selo** são da **certificadora (OCP) vinculada ao pedido** (`orders.ocpId`, em Parceiros do pedido): só ela preenche e envia os dois; a Wellmix (inclusive o administrador) e o despachante só acompanham (seção 14). O **laudo** e o **registro** continuam com o **despachante do pedido** (`orders.brokerId`, decisão de 13/11/2026), e o certificado das raias do pedido de compra é da certificadora (14/11/2026). Sem certificadora no pedido, a pendência "Vincular a certificadora (OCP)" fica com o analista, uma só por pedido, em Parceiros do pedido. Regras: `isOrderOcp` / `hasOcp` e `isOrderCertifier` / `hasCertifier` (`src/lib/auth/permissions.ts`), `OCP_ONLY_STEPS` (`src/lib/services/import-flow.ts`), `certifierRoute` e `ocpRoute` (`src/lib/services/cert-art-routing.ts`).

- **OCP (organismo de certificação)**: login próprio (papel `ocp`, empresa do tipo OCP), designado no pedido em "Parceiros" (`orders.ocpId`). Com uma só certificadora ativa, ela é designada sozinha quando o pedido nasce. Vê só os pedidos em que está: o cartão Certificação e o pedido completo para ler (seção 6), inclusive cliente e preço de compra (decisão do dono, 10/11/2026).
- **Todo pedido precisa do selo de certificação** (decisão do dono, 10/11/2026): as duas linhas do selo aparecem no cartão **Certificação** de todo pedido, desde que ele nasce (não esperam a Preparação).
- Memorial, laudo e registro aparecem no cartão quando há OCP designado, quando a ficha da cotação/pedido marca "Precisa de certificação" ou quando algum deles já começou.

| Passo                                                     | Faz                              | Valida                                   | Vê (além da Wellmix) | Depois de |
| --------------------------------------------------------- | -------------------------------- | ---------------------------------------- | -------------------- | --------- |
| Memorial descritivo (arquivo)                             | OCP do pedido (só ela)           | —                                        | OCP                  | —         |
| Ensaio em laboratório (laboratório/nº do laudo + arquivo) | despachante (13/11/2026)         | —                                        | OCP                  | memorial  |
| Número de registro (nº + certificado)                     | despachante (13/11/2026)         | Wellmix                                  | OCP, comex           | laudo     |
| **Selo de certificação** (arquivo + nº opcional)          | OCP do pedido (só ela)           | —                                        | OCP, agência         | —         |
| **Selo aplicado na arte** (arte com o selo)               | agência (sem agência, a Wellmix) | time da agência; a da Wellmix, a Wellmix | agência, OCP         | selo      |

Usa o mesmo mecanismo dos passos de embarque (docs/IMPORT_FLOW.md):

- recusar exige motivo;
- quem enviou não valida (exceto o administrador);
- o arquivo só abre para quem vê o passo;
- as pendências vão para quem faz e para quem valida.

## Selo de certificação: do pedido à arte

### 1. Problema

O pedido nascia e a certificadora não tinha o que fazer: o primeiro passo (memorial) é da Wellmix e a certificação só virava pendência depois da etapa de conferência. O selo era combinado por fora (e-mail, WhatsApp) e a agência podia fechar a arte da embalagem sem ele.

### 2. Objetivo

O pedido, assim que é gerado, cai no login da certificadora para ela gerar o selo. O selo fica anexado ao pedido e vai sozinho para quem faz a arte da embalagem, que o aplica na arte que já está sendo criada em paralelo. A arte da agência é validada pelo time dela (dono, 31/12/2026); a do Designer da Wellmix, pela Wellmix.

### 3. Como funciona

1. **Pedido gerado** (sinal confirmado da solicitação cujo fornecedor ganhou a RFQ; ver "Booking e previsão de preço" abaixo): a certificadora do pedido recebe o aviso "gerar o selo de certificação" e a pendência em Minhas pendências, com o pedido ainda em "Conferência".
2. **Certificadora** abre o pedido, vê o cartão Certificação e envia o **arquivo do selo** (o número do selo ou do registro é opcional).
3. **Quem faz a arte** (a agência do pedido) recebe o aviso e a pendência "aplicar o selo de certificação na arte". Baixa o selo no cartão Certificação (ou no zip "Baixar todas as artes"), aplica na arte e envia a **arte com o selo**.
4. **Validação** (dono, 31/12/2026): a arte com o selo da agência é validada pelo master dela ou por quem ele autorizar, na própria tela da Certificação; o que um deles envia já vale, e o passo só anda depois da validação. Devolvida, volta para quem fez, com o motivo. A Wellmix só valida quando a arte é do Designer dela ou quando a agência não tem quem valide (docs/AGENCY_POOL.md, "O time da agência valida").
5. Concluído: o pedido sai de "Certificação pendente" no Dashboard quando o selo foi enviado e a arte com o selo conferida (e, com certificação pedida, quando memorial, laudo e registro também estão concluídos).

A arte não espera o selo: o briefing de embalagem continua nascendo na RFQ. Na tela do briefing (onde a agência trabalha) e no cartão do pedido a agência vê desde cedo que haverá um selo e em que pé ele está.

### 4. Regras de negócio

- **Todo pedido precisa de selo**: a pendência do selo existe em todo pedido aberto e nunca fica sem dono. Com certificadora no pedido, é dela; sem certificadora, é da Wellmix ("designar a certificadora do selo", que abre em Parceiros do pedido).
- **O selo não trava** (decisão do dono; o certificado trava, desde 02/01/2027, no alto do documento): a arte pode ser enviada sem o selo; o que avisa é a pendência e o quadro "Certificação pendente". Travas ficam para depois.
- **Quem recebe o selo**: quem faz a arte (seção 13): o designer do pedido; sem ele, a agência do pedido quando é ela quem faz a arte (`artRole`); sem agência, ou com "Arte da embalagem feita pela agência" desligado, a Wellmix (quem tem a função Designer; sem ninguém nela, o analista).
- **Pedido recém-criado**: só o selo já nasce como pendência. Memorial, laudo e registro viram pendência a partir da Preparação; se alguém começar o memorial antes, pelo cartão, o que vem depois (validar, laudo) segue normalmente. O memorial é pendência da certificadora do pedido (dono, 14/11/2026; de 13/11 a 14/11 foi do responsável interno, e antes não virava pendência de começar); laudo e registro continuam sem pendência de começar.
- **Selo trocado**: a certificadora pode reenviar o selo. Se a arte com o selo já tinha sido enviada ou validada, o passo da arte **reabre** (a arte leva o selo antigo), o reenvio pede um arquivo novo e quem faz a arte é avisado. Reenviar sem mudar arquivo nem número não reabre nem avisa.
- **Só a certificadora envia** (dono, 14/11/2026): o memorial e o selo (número e arquivo) são enviados só pela certificadora vinculada ao pedido. A Wellmix, inclusive o administrador, e o despachante não enviam no lugar dela (até 14/11/2026 a Wellmix podia enviar o selo recebido por fora); sem certificadora, a Wellmix vincula uma em Parceiros do pedido.
- **Pedido encerrado ou cancelado**: os passos não aceitam mais envio e as pendências somem.

### 5. Casos especiais

- **Nenhuma certificadora no pedido** (nenhuma cadastrada ou mais de uma ativa; com uma só, ela é designada sozinha): a Wellmix recebe o aviso "sem certificadora para o selo" e a pendência de designar em Parceiros do pedido; a certificadora vinculada depois é avisada na hora e a pendência passa para ela (só ela envia o memorial e o selo).
- **Agência trocada ou retirada** depois de o selo chegar: quem passa a fazer a arte é avisado.
- **Wellmix fez a arte**: quem enviou não valida a própria arte com o selo; outro usuário da Wellmix (ou o administrador) valida, e o aviso de validar vai para o resto da equipe.
- **Arte feita pela Wellmix nas configurações** ("Arte da embalagem feita pela agência" desligado): a agência do pedido só acompanha as linhas do selo; não envia a arte com o selo.
- **Pedidos que já estavam abertos** antes desta entrega: ganham a pendência do selo na certificadora, ou na Wellmix quando o pedido não tem certificadora (sem aviso retroativo).

### 6. Papéis e o que cada um vê

| Papel                              | Vê                                                                                          | Faz                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| OCP                                | o **pedido completo** (abaixo); o cartão Certificação inteiro; o arquivo da arte com o selo | envia o memorial e o selo (só a do pedido)          |
| Agência                            | só as duas linhas do selo e os dois arquivos                                                | envia a arte com o selo                             |
| Wellmix                            | tudo                                                                                        | valida a arte com o selo; acompanha memorial e selo |
| Fornecedor, cliente, comex, demais | nada do selo                                                                                | —                                                   |

O cliente e o preço continuam invisíveis para OCP e agência.

#### O que a certificadora vê: o pedido completo (decisão do dono, 10/11/2026)

Para gerar o selo ela precisa de tudo o que é do produto e do pedido. No pedido em que é a certificadora, ela vê, só para ler (a ficha de compra do pedido e o atalho "Ver ficha de compra" saíram em 21/12/2026, D7b de docs/LIMPEZA_GO_LIVE.md):

- **Resumo**: fornecedor, data do pedido e o atalho "Ver ficha de compra".
- **Itens**: foto, nome, código, variação e quantidade. As fotos são as de vitrine do cadastro do produto mais, no pedido de um item só, as enviadas na ficha do pedido.
- **Ficha de compra do pedido** inteira, com todos os blocos abertos: fornecedor (nome, cidade, loja, telefone, código na fábrica), produto (pesos, capacidade, cores Pantone, material, energia), caixa e embalagem (medidas, CBM), programação, **fotos** (balança, medidas, ângulos, original, HD, faca), despachante (NCM, II, IPI, dumping, certificação pedida) e descrição/observações.
- **Certificações já registradas** do produto e do fornecedor (tipo, número, emissor, situação, validade e o arquivo).
- **Documentos** do pedido que já eram dela: artes, faca, etiquetas, manual, BL, inspeção e fotos.
- A **certificação pedida na ficha** aparece no cartão Certificação só para a Wellmix e para ela (não para a agência nem para o comex).

O que **não** vai para a certificadora: preço (o bloco Preço da ficha não aparece e os valores não saem do servidor: condição, moeda, preço, pedido mínimo e a média do despachante), pagamentos, margem, valores do pedido e o nome do cliente. Cartão do fabricante e foto de referência do cadastro também não. Ela não edita nada na ficha.

### 7. Dados

Sem tabela e sem coluna nova: dois valores novos no enum `import_steps.key` (`cert_seal`, `cert_seal_art`). O arquivo é um documento `import_step` do pedido (visibilidade interna; abre só para quem vê o passo). No Supabase a coluna é texto e não pede publicação.

### 8. Avisos e pendências

| Quando                                  | Para quem        | Aviso                  | Pendência                         |
| --------------------------------------- | ---------------- | ---------------------- | --------------------------------- |
| Pedido gerado (ou OCP designado depois) | certificadora    | gerar o selo           | Gerar o selo de certificação      |
| Selo enviado                            | quem faz a arte  | selo disponível        | Aplicar o selo na arte            |
| Selo trocado                            | quem faz a arte  | selo trocado           | Aplicar o selo na arte (reaberta) |
| Arte com o selo enviada pela agência    | quem valida nela | validar                | Validar a arte com o selo         |
| Arte com o selo enviada pela Wellmix    | Wellmix          | validar                | Validar o selo aplicado na arte   |
| Arte recusada                           | quem faz a arte  | recusado + motivo      | Aplicar o selo na arte            |
| Pedido sem certificadora                | Wellmix          | vincular certificadora | Vincular a certificadora (OCP)    |

As pendências de certificação aparecem com o tipo "Certificação" e abrem direto na tarefa: o selo e o memorial a enviar, no quadro em destaque do cartão (`#certification-featured`); aplicar o selo e as validações, na linha do passo (`#certification-step-<passo>`); a de designar a certificadora, em Parceiros do pedido. Os avisos usam os mesmos links. Quem recebe cada uma: seção 13. A recusa de uma ação (arquivo que falta, formato não aceito, passo anterior por fazer) aparece dentro do próprio cartão. Arquivo grande (a arte com o selo) sobe direto ao armazenamento, até 50 MB, e o botão só envia depois que o arquivo terminou de subir.

### 9. Indicadores

- Dashboard, "Certificação pendente": todo pedido aberto sem o selo enviado ou sem a arte com o selo conferida; com certificação pedida (OCP, ficha ou passo começado), também memorial, laudo e registro.
- Painéis → Certificação e artes, "em andamento": passo enviado sem concluir ou passo seguinte de um concluído ainda por fazer (ex.: selo enviado e a arte pendente).

### 10. Auditoria e segurança

- Cada envio, validação, recusa e reabertura fica na auditoria (`import.step_*`, com o texto "Certificação: ...").
- O servidor confere quem pode antes de gravar o arquivo; a agência nunca abre memorial, laudo ou registro.

### 11. Booking e previsão de preço

O **Booking** de que o dono fala é a tela **Pedidos → Booking** (`docs/BOOKING.md`): as planilhas de fornecedor, com a previsão de preço do Sankhya nos itens (até 24/11/2026, a análise do Superplan, que saiu), a Seleção de itens e a solicitação ao fornecedor. Não é o booking do navio (passo do embarque). A fila antiga de produtos (tabela `bookings`) foi removida em 11/11/2026.

Na ordem do fluxo, o selo fica depois dele: Booking e previsão de preço → solicitação → fornecedor escolhido → sinal → **pedido gerado → selo**. Nada no selo depende do Booking.

### 11.1 Decisões do dono (10/11/2026)

1. **Todo pedido precisa de selo**: feito (regra da seção 4).
2. **Sem trava na aprovação da arte por enquanto**: travas ficam para depois. (Desde 02/01/2027 a arte espera o certificado, no alto do documento; o selo segue sem travar.)
3. **Booking**: decidido (10/11/2026, com a tela Booking no ar): a certificadora recebe **quando o pedido é criado**, não antes. O selo não depende de nenhuma etapa do Booking.
4. **Quem confere o selo na arte**: o time da agência (dono, 31/12/2026; até então, a Wellmix). A do Designer da Wellmix segue com a Wellmix.
5. **A certificadora vê o pedido completo**, fotos e tudo o mais: feito (seção 6).

### 11.1a Pedido de compra: certificação pela linha (dono, 13/11/2026)

No pedido de compra (`orders.flow = "supplier_request"`) vale o mapa do processo: o certificado e a arte final com o selo só existem quando a linha do produto exige certificação, e o produto com certificação válida pelo período do pedido não renova (docs/PURCHASE_ORDER.md, seção 1a). Os passos do cartão Certificação (selo, memorial e arte com o selo) viram pendência nesses pedidos quando algum produto exige certificação (há o item "Certificado" na Preparação), cada um no login certo (seção 13; até 13/11/2026 não viravam pendência). Sem produto que exige certificação, nada do cartão vira pendência e o cartão avisa a Wellmix. A regra "todo pedido precisa do selo" segue para os outros fluxos.

### 11.2 Ainda em aberto

0. Registro das respostas do dono de 10/11/2026 sobre o fluxo com a RFQ em espera (docs/historico/QUOTE_FLOW.md): a faca continua sendo pedida ao fornecedor **depois da confirmação** da cotação, como hoje; o selo é enviado pela certificadora, aplicado na arte por quem faz a arte e validado como na seção 13.
1. **Preço e cliente para a certificadora**: resolvido (dono, 10/11/2026): ela vê **tudo do pedido** (cliente, fornecedor, FOB, preço dos itens, a ficha inteira com o bloco Preço e o documento do pedido, só para ler; não assina). **Revisto em 15/11/2026** (docs/LINHA_DE_VISAO.md, seção 7): a certificadora não vê o preço de compra (FOB, preço dos itens e o bloco Preço da ficha saem da tela) e **não abre o documento do pedido** (tela e PDF). O dono vai pedir depois o que tirar: campo da ficha sai incluindo o nome em `CERTIFIER_HIDDEN_FIELDS` (`purchase-sheet.ts`); o resto, nas condições `certifier` de `orders/[id]/page.tsx` e em `canViewOrderDocument`. Ficam fora o financeiro da Wellmix (preço de venda, margem, pagamentos), que não é dado do pedido para ela.
2. **Quem gera e quem anexa o selo** (dono, 10/11/2026): a certificadora gera o selo; a agência anexa o selo ao produto/pedido (a arte com o selo) para o pedido seguir. É o que os passos `cert_seal` e `cert_seal_art` já fazem.

### 12. Melhorias futuras

- Prazo (SLA) para a certificadora e para a agência, com lembrete e atraso no Painel de SLA.
- Um envio só para a arte (hoje a arte com o selo é enviada no cartão Certificação e a arte para o fornecedor no item "Arte").
- Reaproveitar o selo de um produto já certificado em pedidos de recompra.
- Certificadora padrão nas Configurações quando houver mais de uma.

### 13. Quem recebe cada tarefa (dono, 13/11/2026)

Cada tarefa dos cartões **Certificação** e **Artes** do pedido vai para o login responsável, pelo que o pedido já tem: **Parceiros do pedido** (certificadora e agência), **Designer do pedido** (cartão Artes) e o **analista do pedido** (`orders.ownerUserId`, o mesmo dono do Painel de SLA), que é o responsável interno da Wellmix. Regra única em `src/lib/services/cert-art-routing.ts`, usada pelas pendências, pelos avisos e pela visão interna.

| Tarefa                                             | Quem recebe                                                | Sem ele                                                                                                     |
| -------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Gerar o selo                                       | a certificadora (OCP) do pedido (todos os logins dela)     | o analista: "Vincular a certificadora (OCP)", em Parceiros do pedido                                        |
| Enviar o memorial descritivo                       | a certificadora (OCP) do pedido (dono, 14/11/2026)         | o analista: "Vincular a certificadora (OCP)" (a mesma do selo, uma só por pedido)                           |
| Validar o memorial                                 | ninguém desde 14/11/2026: o envio da certificadora conclui | —                                                                                                           |
| Aplicar o selo na arte (só depois do selo enviado) | o designer do pedido (login da Wellmix ou da agência)      | a agência, quando é ela quem faz a arte; senão quem tem a função Designer; senão o analista; senão a equipe |
| Validar o selo aplicado na arte (agência)          | o master da agência ou quem ele autorizou                  | sem ninguém ativo que valide, quem tem a ação "Validar a arte" na Wellmix                                   |
| Validar o selo aplicado na arte (Wellmix)          | o analista, se pode validar arte (ação "Validar a arte")   | quem tem a ação; quem enviou nunca valida o próprio envio                                                   |
| Corrigir a arte (não conformidade, cartão Artes)   | igual a "aplicar o selo na arte"                           | igual                                                                                                       |
| Conferir a correção da arte                        | quem apontou a não conformidade, se pode validar arte      | quem valida a arte (como acima)                                                                             |

- **Só no login certo**: a pendência aparece só para quem a recebe. Os outros logins da Wellmix não a veem em Minhas pendências; o acompanhamento fica no cartão do pedido e no Painel de SLA, que mostra as da equipe toda, cada uma com quem a recebeu como dono. O fornecedor não recebe nenhuma destas.
- **Visão interna**: no cartão Certificação, a Wellmix vê em cada passo aberto com quem ele está ("Com: …" ou "Para validar: …"); no cartão Artes, "Quem faz a arte: …". O que falta designar aparece em destaque, com o link de onde designar: certificadora → Parceiros do pedido; designer → cartão Artes; analista → Equipe e acessos ("Distribuir agora"). A pendência sem dono certo também diz o que falta.
- **O servidor confere** antes de gravar: o memorial e o selo, só a certificadora (OCP) do pedido (nem a Wellmix, nem o administrador, nem o despachante; o arquivo nem sobe para quem não pode enviar); a arte com o selo, quem faz a arte (o designer do pedido, a agência quando é ela quem faz a arte, a Wellmix); validar a arte com o selo enviada pela Wellmix e conferir a correção da arte, só quem tem a ação "Validar a arte" (o administrador sempre), como a validação da arte do pedido de compra. Quem enviou não valida o próprio passo (exceto o administrador).
- **Selo para baixar**: quem aplica o selo baixa o arquivo na linha "Selo aplicado na arte" ("Baixar o selo"), no quadro do alto ou no zip das artes.
- **Trocar o responsável**: as pendências são calculadas na hora a partir do pedido. Designar ou trocar a certificadora, a agência, o designer ou o analista muda o dono da pendência aberta, sem criar outra; o que já foi feito continua com quem fez e quem validou. No pedido de compra, as quatro tarefas das raias (arte, validação, certificado e arte final) seguem a regra delas (abaixo).
- **Raias do pedido de compra (dono, 14/11/2026)**: as quatro tarefas da Preparação também vão para um login só: arte e arte final com o selo para o designer do pedido; validação da arte para o operador responsável pelo pedido; certificado (Inmetro) para a **certificadora (OCP)** do pedido, não para o despachante. Sem a certificadora, ninguém envia o certificado e a gestão interna vê "Responsável não definido". O selo e o memorial deste cartão também passaram para a certificadora (seção 14). Detalhes em docs/PURCHASE_ORDER.md, seção 2, "Quem faz cada tarefa".

### 14. Memorial e selo com a certificadora do pedido (dono, 14/11/2026)

**Problema.** O memorial era enviado pela Wellmix (o analista) e validado pelo despachante; o selo, pelo despachante ou pela Wellmix "no lugar dele". Na tela Certificação o Comprador via campo, seletor de arquivo e botão de envio nas duas tarefas, e o selo aparecia "Faz: OCP" com "Com: Despachante".

**Regra.** A certificadora (OCP) vinculada ao pedido é quem preenche e envia o memorial descritivo e o selo (número do selo ou do registro e o arquivo). Mais ninguém envia: nem a Wellmix (Comprador, analista, administrador) nem o despachante. A coluna "Quem faz / valida" mostra "Faz: OCP · valida: —" nos dois.

- **Memorial sem validação**: como quem o validava (a certificadora) passou a enviá-lo, o envio dela conclui o passo (antes, o memorial anexado por ela já nascia validado). O laudo continua dependendo do memorial concluído.
- **Quem acompanha**: a Wellmix vê a situação, quem faz, "Com: <certificadora>" e abre os arquivos enviados, como antes; sem formulário. O quadro do alto diz a quem acompanha que a certificadora envia os dois. O despachante e a agência continuam vendo o que viam.
- **Servidor**: `canSubmitStep` recusa o memorial e o selo para quem não é a certificadora do pedido, antes de subir o arquivo (`submitImportStepAction`); `submitStep` confere de novo. O upload direto ao armazenamento não registra documento no pedido sem essa ação.
- **Pendências** (calculadas na hora, sem duplicar): o memorial e o selo abertos vão para os logins da certificadora do pedido, inclusive os que já estavam abertos (mudam de dono na leitura; os resumos guardam só o que está pendente). Sem certificadora: uma pendência só por pedido, "Vincular a certificadora (OCP)", para o analista (sem analista, a equipe; no filtro do operador, Compras), com o link para Parceiros do pedido. A linha do tempo do pedido, a contagem do menu e o Painel de SLA usam a mesma regra.
- **Avisos**: o pedido novo (e a certificadora vinculada depois) avisa a certificadora; sem ela, a Wellmix recebe "sem certificadora (OCP) para o selo e o memorial". Designar o despachante não avisa mais do selo.
- **Laudo e registro** não mudaram: seguem com o despachante (13/11/2026).
- **Preservado**: arquivos, autoria (quem enviou e quando), histórico e auditoria dos passos já gravados; nada foi apagado nem regravado. Em produção (14/11/2026) não havia passo de certificação gravado, e os 2 pedidos de compra abertos estavam sem certificadora (o cadastro da certificadora estava inativo): eles mostram a pendência de vincular até a certificadora ser ativada e vinculada.
- **Testes**: `tests/unit/cert-seal.test.ts`, `tests/unit/cert-art-routing.test.ts` e o caminho principal do E2E (a OCP envia os dois no quadro do alto; o Comprador, no mesmo pedido, só acompanha e abre os arquivos).

### 15. Quadro do alto: enviar e substituir o arquivo (dono, 14/11/2026)

O quadro do alto do cartão Certificação tem um quadro por documento: **Selo** e **Memorial descritivo**. Cada um anda sozinho.

- **Sem arquivo**: o formulário normal, com "Enviar" (o Selo também pede o nº do selo ou do registro, opcional).
- **Depois do primeiro envio** (gravado pelo servidor): o formulário recolhe e o "Enviar de novo" sai. O quadro mostra a situação ("Concluído"), o link do arquivo atual, o nº do selo (quando informado) e, para quem pode enviar (a certificadora do pedido, seção 14), o botão compacto **"Substituir arquivo"**. Recarregar a página mantém o quadro recolhido (o estado vem do passo gravado). Quem só acompanha vê a situação e o arquivo, sem botão.
- **Substituir arquivo**: o botão abre o seletor; escolhido o arquivo, o quadro mostra o nome dele e as opções **"Confirmar substituição"** e **"Cancelar"**. Nada sobe antes de confirmar (o arquivo grande sobe direto ao armazenamento só depois da confirmação). O arquivo atual continua no quadro até o servidor gravar a troca. Deu certo: o link passa para o arquivo novo, o formulário recolhe e o quadro diz **"Arquivo substituído"**. Cancelou ou falhou: o arquivo anterior continua valendo e, na falha, o quadro diz o motivo.
- **O que a troca muda**: só o arquivo (`submitStep` com `replace`, `src/lib/services/import-flow.ts`). O nº do selo fica como estava. O arquivo antigo continua nos documentos do pedido, e a auditoria registra `import.step_file_replaced` com o arquivo de antes e o de depois. Selo trocado com a arte com o selo já enviada: a arte reabre, como no reenvio de antes. O servidor confere quem pode (a mesma regra do envio) antes de subir o arquivo e de novo ao gravar; só o selo e o memorial têm substituição (`REPLACEABLE_STEPS`).
- **Testes**: `tests/unit/cert-replace-file.test.ts` e o caminho principal do E2E (primeiro envio, quadro recolhido ao recarregar, cancelar, falha, substituição com o nº mantido, despachante e Comprador sem botão).

## Agenda da certificação (dono, 04/12/2026, card H05; mapa P15)

Pergunta ao dono: "quer datas de ensaio e de auditoria por pedido, num calendário igual ao da programação?" — "Sim".

- **Onde**: no passo Certificação do pedido (`/app/flow/order/certification/<pedido>`), o quadro "Agenda da certificação" (`#cert-agenda`, `src/components/cert-agenda-card.tsx`) com os compromissos numa tabela (quando, compromisso, onde, observação, situação) e o formulário para marcar mais um.
- **Tipos**: ensaio em laboratório, auditoria, inspeção, coleta da amostra e outro (`CERT_APPOINTMENT_KINDS`); situação marcado, feito ou cancelado, e "Atrasado" quando o dia passou ainda marcado.
- **Quem marca e vê**: a Wellmix (com a tela de pedidos), a certificadora (OCP) e o despachante do pedido (`canUseCertAgenda`, `src/lib/services/cert-agenda.ts`). O fornecedor e a agência não abrem.
- **Aviso**: a certificadora marcar ou cancelar avisa o analista dono do pedido (sem dono, a equipe Wellmix); a Wellmix ou o despachante, a certificadora do pedido.
- **Calendário**: os compromissos entram no calendário dos pedidos (`/app/orders/calendar`, tipo "Certificação", `?k=cert`, marca ◆), menos os cancelados, e abrem a agenda do pedido (`certCalendarEvents`, `src/lib/purchase-calendar.ts`).
- **Mesa da certificadora**: a fila "Agenda" com os compromissos marcados, pelo dia (Pendências → mesa, `src/lib/services/desks.ts`).
- Tabela `cert_appointments` (aditiva); registro em `audit` (`cert.appointment`, `cert.appointment_status`).

## Memorial de certificação por produto (dono, 06/12/2026)

Pedido do dono: "precisamos considerar este arquivo (MEMORIAL_CERTIFICAÇÃO.xls) para entender o que a Wellmix precisa disponibilizar para a certificadora conseguir realizar a certificação e devolver o certificado de cada item do pedido que precisa de certificação; garanta que conseguimos entregar todos estes dados, ainda de um produto que nasce do processo de book, e caso não tenhamos, devemos solicitar nesta etapa para a Wellmix".

### Como ficou

- **Um item novo por produto no passo Certificação**: "Memorial de certificação" (`cert_memorial_item__<item do pedido>`, da Wellmix), antes do "Certificado (Inmetro)" da certificadora. **O certificado espera o memorial** (decisão 1 do dono, 06/12/2026, abaixo): a certificadora só recebe a tarefa do certificado depois do memorial enviado (`prerequisitesOf`). O produto que já tem certificação válida pelo período do pedido (não renova) não ganha o memorial.
- **O quadro "Memorial de certificação"** (`#cert-memorial`, `src/components/cert-memorial-card.tsx`) na tela do passo: no pedido, uma linha por produto com a situação e o que falta; no produto aberto (`?item=`), as colunas da planilha nos três blocos dela, cada dado com a origem ("Cadastro do produto", "Cadastrar produto", "Pelo processo" ou "Informado no passo") e o que falta em vermelho.
- **A Wellmix** completa e clica **"Enviar à certificadora"**: quem envia é o responsável pelo pedido (Compras, o mesmo login que cadastra o produto e cria o pedido; decisão 2 abaixo), e o administrador. Incompleto, recusa e guarda o que foi digitado; completo, conclui o item do produto, libera o certificado e avisa a certificadora (`afterLaneStep`). Dá para corrigir e reenviar. O "Confirmar" comum do item recusa (`use_cert_memorial`): só o envio completo conclui.
- **A certificadora** do pedido vê o memorial só para consulta, baixa a planilha e preenche o bloco **Certificação** (precisa de registro, nº do registro, link do certificado, validade e lote), além de enviar o arquivo do certificado no item de sempre. Com registro, o número é obrigatório. Com o número, a certificação vai para o cadastro do produto (decisão 4 abaixo).
- **Planilha para baixar**: "Baixar a planilha do memorial" (`/api/orders/<pedido>/cert-memorial`), CSV com as colunas nas mesmas letras da planilha da Wellmix (C a AX), a linha de Data e TrackID, a dos blocos e a dos cabeçalhos, uma linha por produto. Wellmix e certificadora do pedido.
- **Respostas reaproveitadas**: o que a Wellmix informou de um produto volta preenchido no próximo pedido do mesmo produto.
- **Pedidos já abertos**: o produto com o certificado ainda por fazer (nem enviado) ganha o item do memorial ao abrir o passo Certificação do pedido (`adoptMemorialLanesFor`); o certificado já enviado ou concluído não muda.
- **Produto já certificado pelo período do pedido**: o item do memorial fecha sozinho junto com o certificado (os itens automáticos, `purchase-gates.ts`).
- Dados: tabela nova `cert_memorials` (um por item do pedido: `answers`, envio, `cert` da certificadora). O que a Wellmix informa no passo não muda o cadastro nem o Sankhya; a certificação devolvida pela certificadora vira a certificação do produto (decisão 4).

### De onde vem cada coluna (produto do book)

| Col.  | Planilha                                                         | De onde vem                                                             | Sem o dado                |
| ----- | ---------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------- |
| C     | Foto                                                             | foto principal do produto (a do item do book)                           | —                         |
| E     | Código Wellmix                                                   | SKU do produto (REFFORN; senão o CODPROD)                               | **pedido à Wellmix**      |
| G     | EAN WELLMIX                                                      | EAN do produto                                                          | **pedido**                |
| I     | Descontinuado                                                    | Cadastrar produto (Situação); senão "Não"                               | —                         |
| J     | Descrição                                                        | Cadastrar produto (Descrição); senão o nome                             | **pedido**                |
| K     | Características                                                  | Cadastrar produto (Características)                                     | opcional                  |
| L     | Sortimento                                                       | Cadastrar produto (Sortimento)                                          | opcional                  |
| M     | Marca                                                            | Cadastrar produto (Marca); senão a marca do produto                     | **pedido**                |
| N     | Coleção                                                          | grupo do Cadastrar produto na árvore do Sankhya                         | opcional                  |
| O     | Linha                                                            | Categoria (topo da árvore, a família) do grupo                          | opcional                  |
| P     | Caixa Master                                                     | Cadastrar produto (peças na master); senão o produto                    | **pedido**                |
| Q     | Lançamento                                                       | "Sim" para o produto que nasceu do book                                 | **pedido**                |
| R     | Embalagem                                                        | Cadastrar produto (Tipo de embalagem)                                   | **pedido**                |
| S     | Indicação Faixa Etária                                           | Cadastrar produto (Faixa etária N → "MAIORES DE N ANOS")                | **pedido**                |
| T     | Restrição Faixa Etária                                           | Cadastrar produto (Certificações, pergunta do memorial)                 | **pedido**                |
| U     | Possui EVA                                                       | Cadastrar produto (pergunta do memorial)                                | **pedido**                |
| W     | Pó, pasta, líquido ou gel                                        | Cadastrar produto (pergunta do memorial)                                | **pedido**                |
| X     | Cordão                                                           | Cadastrar produto (pergunta do memorial)                                | **pedido**                |
| Y     | Ímã                                                              | Cadastrar produto (pergunta do memorial)                                | **pedido**                |
| Z     | Mecanismo                                                        | Cadastrar produto (fricção, corda, bate e volta, roda livre, movimento) | opcional                  |
| AA    | Controle remoto                                                  | Cadastrar produto (Controle Remoto)                                     | **pedido**                |
| AB    | Pilha/bateria/acumulador                                         | Cadastrar produto (Alimentação: tipo ou quantidade de pilha)            | **pedido**                |
| AC    | Quantidade de pilhas                                             | Cadastrar produto (produto + acessório)                                 | **pedido** (só com pilha) |
| AD    | Tipo de pilha                                                    | Cadastrar produto                                                       | **pedido** (só com pilha) |
| AE    | Pilha inclusa                                                    | Cadastrar produto (pergunta do memorial)                                | **pedido** (só com pilha) |
| AF    | Laser                                                            | Cadastrar produto (pergunta do memorial)                                | **pedido**                |
| AG    | Emite som                                                        | Cadastrar produto (Produto tem SOM)                                     | **pedido**                |
| AH    | Matéria-prima principal                                          | Cadastrar produto (1ª Composição); senão o material                     | **pedido**                |
| AI    | Matéria-prima secundária                                         | Cadastrar produto (as outras Composições)                               | opcional                  |
| AJ–AM | Pelúcia (exterior, enchimento, costura) e fixação de componentes | Cadastrar produto (perguntas do memorial)                               | opcional                  |
| AN    | Grampo                                                           | Cadastrar produto (pergunta do memorial)                                | **pedido**                |
| AO    | Saco plástico                                                    | Cadastrar produto (pergunta do memorial)                                | **pedido**                |
| AP    | Fecho metálico                                                   | Cadastrar produto (pergunta do memorial)                                | **pedido**                |
| AQ    | Peças na embalagem                                               | Cadastrar produto (Qtde de peças na embalagem)                          | **pedido**                |
| AR–AX | Precisa de registro, Nº, Link, Validade, Lote                    | **da certificadora**                                                    | —                         |

Regras puras em `src/lib/cert-memorial.ts` (`MEMORIAL_COLUMNS`, `memorialCells`, `memorialCsv`); serviço em `src/lib/services/cert-memorial.ts`; testes em `tests/unit/cert-memorial.test.ts` e no caminho principal do E2E (envio incompleto recusado, envio completo, a planilha, a certificadora só consultando e devolvendo a certificação).

### Decisões do dono (06/12/2026)

As cinco perguntas que ficaram em aberto na primeira entrega, com as respostas do dono:

1. **O certificado espera o memorial? Sim.** O "Certificado (Inmetro)" de cada produto só fica liberado para a certificadora depois de o memorial do produto ser enviado (`prerequisitesOf` em `src/lib/purchase-lanes.ts`). Pedido antigo sem o item do memorial não fica preso; quando ganha o item (ao abrir o passo Certificação, `adoptMemorialLanesFor`), o certificado por fazer passa a esperar por ele. A certificadora é avisada quando o memorial chega.
2. **Quem preenche: Compras, o mesmo que cadastra o produto e cria o pedido.** A tarefa vai para o responsável pelo pedido (`orders.ownerUserId`, quem criou o pedido; sem ele, a equipe), como as tarefas com dono por login das raias (`laneRoute`, `internalRoute` em `src/lib/services/cert-art-routing.ts`); só ele e o administrador enviam. Os outros da Wellmix veem o memorial só para consulta.
3. **Perguntar antes: sim.** As perguntas que o portal não tinha entram no Cadastrar produto, seção Certificações (`MEMORIAL_QUESTIONS` em `src/lib/product-registration.ts`, campos `cm*`): restrição de faixa etária, EVA, pó/pasta/líquido/gel, cordão, ímã, pilha inclusa, laser, grampo, saco plástico, fecho metálico e os dados de pelúcia e fixação. Só no portal (não vão ao Sankhya), o Sim/Não começa em branco (sem resposta não vira "Não"), não são obrigatórias para cadastrar e não contam na completude do cadastro. O memorial do pedido já nasce com o que foi respondido ali (origem "Cadastrar produto"); o que ficou em branco continua sendo pedido no passo.
4. **Certificação devolvida no cadastro do produto: sim, com a validade de um ano.** Quando a certificadora salva o bloco Certificação com o número do registro, o portal grava a certificação do produto (`certifications`, válida, do tipo que a família exige, o Inmetro, com o número, a certificadora como emissora, o link e o lote nas observações e o arquivo do certificado quando já enviado); salvar de novo com o mesmo número só atualiza. Sem a validade informada, vale um ano a partir de hoje. Com ela válida pelo período, o próximo pedido do produto não pede o certificado nem o memorial de novo.
5. **O "Memorial descritivo" do cartão Certificação** (seção 14): não é a planilha nem um PDF gerado pelo portal; é um arquivo que a certificadora anexa no pedido inteiro (o item `cert_memorial` do cartão, só dela). Continua como está até o dono decidir se sai, agora que o memorial por produto existe.
