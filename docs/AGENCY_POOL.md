# Bolsão das agências

## A regra que vale hoje

- **Sem o certificado, o pedido não entra** (dono, 02/01/2027): o pedido com produto que precisa de certificado só aparece no bolsão e nas Pendências da agência com o certificado de todos eles (docs/CERTIFICATION.md). O já vinculado à agência, sem nada feito e sem nada liberado, também espera fora da lista (`src/lib/services/agency-work.ts`).
- Bolsão das agências (dono, 18/12/2026; vale por cima do que fala da Wellmix designar a agência): a Wellmix não vincula mais a agência ao pedido (nem pela família nem pela única agência ativa; `assignPartnerAction` recusa `agencyId`); toda agência vê os pedidos sem agência com arte pronta para começar na aba Pendências do passo Artwork (`/app/flow/order/art`), o login que clica em "Iniciar trabalho" trava o pedido para a agência dele (`agency_locks`, `orders.agencyId`) e o prazo conta (`agencyLockSlaDays`, padrão 5 dias); um trabalho por login por vez; nas últimas 24 h pode pedir a postergação, que a Wellmix autoriza ou não na mesma tabela; vencido o prazo, o pedido volta ao bolsão e a agência fica 24 h sem travá-lo de novo; quem entrega as artes e as fotos comerciais de todos os produtos fica vinculada (`src/lib/agency-lock.ts`, `src/lib/services/agency-lock.ts`, job `/api/jobs/agency-locks`, `sweepAgencyLocks`). Nos testes, a agência entra no pedido por `agencyTakesOrder` (`tests/unit/setup.ts`).

- **O time da agência valida; a Wellmix não aprova mais** (dono, 30/12/2026): o Layout da Embalagem, a foto comercial e a arte com o selo da Certificação (dono, 31/12/2026) que a agência envia são validados por ela mesma, pelo login master ou por quem ele autorizar. Validados, já valem no pedido e no produto. Detalhe na seção "O time da agência valida".
- **Foto comercial sem pedido** (dono, 22/12/2026): na ficha do produto, aba Fotos e medições, a Wellmix pede uma nova foto comercial; o trabalho entra no bolsão, sem pedido de compra, o time da agência valida ou devolve e a validada vira a foto principal no portal e a foto do produto no Sankhya. Detalhe na seção de mesmo nome.

- **Os trabalhos ficam no passo Artwork** (dono, 23/12/2026): a tela à parte do bolsão saiu. A aba **Pendências** de `/app/flow/order/art` tem uma tabela só com o que está com a agência e o que espera no bolsão: a origem (**Pedido** ou **Atualização de produto**), com quem está, o que fazer, artes feitas, fotos comerciais, prazo e postergação, com "Iniciar trabalho" e "Abrir o trabalho" na linha. O histórico fica em "Todos no passo". O número da aba é o mesmo do balão do menu. A agência não tem mais "Pedidos" no menu.
- **Com o trabalho iniciado, a agência vê o que já temos do produto** (dono, 23/12/2026): os dados da ordem de serviço do marketing (docs/ARTWORK.md, "Os dados da ordem de serviço") e as fotos e vídeos de todas as etapas, por tipo, na tela em que ela envia o Artwork e a foto comercial. Nunca o preço de compra, o nome do fornecedor, as conversas nem as ocorrências. Detalhe na seção "Telas".
- **A tela do produto no Artwork, em três partes** (dono, 30/12/2026): 1. informações e fotos do produto, com as fotos lado a lado em miniatura e o **Manual de identidade visual** do layout do produto (docs/PRODUCT_REGISTRATION.md, "Manuais de identidade visual"); 2. o material do fornecedor ao lado do certificado, quando há; 3. os dois envios da agência, a foto comercial ao lado do **Layout da Embalagem** (`ArtPair`, `src/components/flow-order-step.tsx`).
- **A foto comercial é do Artwork e conta no mesmo prazo** (dono, 23/12/2026): ela é feita nesta etapa, muito antes da produção, ou fora do fluxo, na atualização de um produto. O trabalho só termina com as artes **e** a foto comercial de cada produto; até lá, o login não inicia outro. Vencido o prazo sem a foto, o pedido volta ao bolsão. Detalhe na seção "Artwork e foto comercial, um trabalho só".
- **O arquivo é de quem o enviou** (dono, 31/12/2026): a Wellmix não troca, não acrescenta nem exclui a arte e a foto da agência; ela aponta o erro e a agência envia de novo. A correção da arte também é só da agência do pedido. A agência só abre os arquivos da Certificação, nunca envia nem troca (docs/ACCESS.md, "O arquivo é de quem o enviou").
- **No bolsão também há prazo: o de iniciar** (dono, 24/12/2026): 2 dias por padrão desde que o trabalho entrou ou voltou ao bolsão, em Configurações → "Prazo de cada atividade" (docs/SLA_PANEL.md). Vencido, a linha aparece atrasada; nada muda de dono.

<!-- fim da regra -->

Pedido do dono (18/12/2026). Vale por cima do que os outros documentos dizem sobre a Wellmix designar a agência do pedido (docs/ARTWORK.md, docs/FLOW_MENU.md, "Arte: material completo, briefing e agência", docs/PARTNER_FAMILIES.md, a agência da família).

**Só quem travou o pedido faz a arte** (dono, 21/12/2026, D6b): a agência que travou ou o Designer da Wellmix que travou, como uma agência. Sem trava, ninguém recebe a arte. Detalhe na seção "Designer da Wellmix no bolsão", abaixo.

## A regra

1. **A Wellmix não vincula mais a agência ao pedido.** O pedido nasce sem agência. A agência da família e a "única agência ativa" não são mais aplicadas. Em Parceiros do pedido, a linha da Agência só mostra quem está com o pedido.
2. **Toda agência cadastrada vê o bolsão**: os pedidos abertos, sem agência, com arte (ou arte final) de algum produto pronta para começar. A arte de um produto fica pronta quando o material do fornecedor chegou (a regra da Embalagem 100%, `blockedBy`) e, desde 02/01/2027, com o certificado dos que precisam dele.
3. **Iniciar trabalho trava o pedido.** O login da agência clica em "Iniciar trabalho": o pedido passa a ser da agência dele e o prazo começa a contar. O prazo vem das Configurações → Pedido e produção, "Prazo da agência com o pedido travado (dias)" (`agencyLockSlaDays`, padrão 5 dias corridos).
4. **Um trabalho por login por vez.** O login com um pedido ou uma foto comercial em andamento não inicia outro. Outro login da mesma agência pode pegar outro trabalho.
5. **Postergação.** Faltando menos de 24 h para o fim do prazo, o login que travou pode pedir mais dias (de 1 a 30) com o motivo. A Wellmix autoriza ou não, na tabela do passo Artwork. Autorizada, os dias somam ao fim do prazo. Sem resposta até o fim do prazo, o pedido vence do mesmo jeito.
6. **Fim do prazo.** Vencido o prazo sem as artes e as fotos comerciais de todos os produtos, o pedido volta ao bolsão e a agência perde o acesso a ele. Essa agência fica 24 h sem poder travar o mesmo pedido; as outras podem na hora. O que ela já enviou continua no pedido.
7. **Quem fecha fica vinculada.** A agência que entrega a arte, a arte final e a foto comercial de todos os produtos do pedido fica vinculada a ele (`orders.agencyId`), e o login fica livre para outro trabalho.

## Artwork e foto comercial, um trabalho só (dono, 23/12/2026)

"A foto comercial é feita na etapa do Artwork, muito antes de haver produção ou fora do fluxo de produção, quando se quer atualizar um produto."

- **O pedido com a arte pronta e sem a foto** continua travado com o login, no mesmo prazo, na tabela dos trabalhos e nas Pendências ("Pedido #n: enviar a foto comercial", `order_photo`), até a última foto. Conta uma foto por produto com arte; as variações do mesmo item do book contam juntas, e a foto do pedido pai ou de outra entrega serve (`commercialPhotoWork`).
- **Vencido o prazo sem a foto**, o pedido volta ao bolsão, só pela foto, e outra agência a entrega. O pedido que nunca passou pelo bolsão (arte feita fora dele) não entra na fila só pela falta da foto.
- **Vale nos dois sentidos:** quem está com um pedido não inicia uma atualização de produto, e quem está com uma foto não inicia um pedido. A foto já enviada, que espera a validação do time da agência, não segura; a do pedido segura até ser validada.
- A falta da foto não segura a Pré-produção do pedido (docs/INSPECTION_SHEET.md, 10.8).
- Código: `sweepAgencyLocks`, `poolOrders`, `assertFreeForWork` e `orderPhotoTaskDrafts` em `src/lib/services/agency-lock.ts`; `photoInProgressOf` em `src/lib/services/commercial-photo-request.ts`. Sem coluna nova.

## O time da agência valida (dono, 30/12/2026)

"Depois que a agência envia a nova arte (validada) não há mais aprovação por parte da Wellmix e a arte é automaticamente atualizada no produto. (...) a arte vai ser validada pelo próprio time da Agência, a princípio indo esta etapa de aprovação para o usuário master da agência, ou aquele que este usuário der permissão de validar trabalhos."

1. **Quem valida:** o login master da agência (o mais antigo do cadastro, docs/EQUIPE_ACESSOS.md, seção 15) e quem ele autorizar em Usuários da empresa, na coluna "Valida arte e foto" (`users.artValidator`).
2. **O que quem valida envia já vale**, sem outro passo. O que outro login envia espera: o arquivo fica interno (só o time da agência e a Wellmix abrem), o item do pedido segue aberto e a pendência passa para quem valida.
3. **Vale para** o Layout da Embalagem, o layout com o selo (`art_final`), a foto comercial do pedido, a foto da "Atualização de produto" e a arte com o selo do passo Certificação (`cert_seal_art`; dono, 31/12/2026: "A agência também valida a arte com o selo").
4. **Validar ou devolver:** no quadro "Validação do time da agência", no passo Artwork do pedido, no passo Certificação (a arte com o selo) ou na tela da foto. A devolução pede o que corrigir (mínimo de 10 letras) e volta para quem fez. O reenvio toma o lugar do anterior.
5. **Validado:** o layout fecha o item, e a arte com o selo conclui o passo da Certificação, em nome de quem fez. Se a certificadora trocar o selo, o que esperava a validação deixa de valer. A foto comercial, do pedido ou da atualização, vira a foto principal do produto no portal e vai ao Sankhya no lugar da atual (docs/SANKHYA.md, "Foto do portal para o Sankhya").
6. **O prazo do pedido não para:** a validação é parte do trabalho da agência. Vencido o prazo, o que esperava deixa de valer e o pedido volta ao bolsão.
7. **Exceções:** agência sem nenhum validador ativo, ou trabalho do Designer da Wellmix: quem valida é a Wellmix, quem tem "Validar a arte" (`art.validate`), nunca quem fez. O Layout que o Designer da Wellmix envia no pedido segue sem validação. O administrador pode decidir por uma agência, sem que isso entre nas Pendências dele. A foto do pedido enviada pela Wellmix fica só no pedido, como antes. A arte com o selo enviada pela Wellmix, ou pela agência antes de 31/12/2026, segue com a conferência da Wellmix na Certificação.

Código: `src/lib/services/agency-review.ts`, `src/app/app/actions/agency-review.ts`, `src/components/agency-review-card.tsx`; tabela `agency_reviews`; textos `src/i18n/modules/agency-review.ts`; pendência `photo_request_review`. Teste: `tests/unit/agency-review.test.ts`.

## Como foi lido (para o dono conferir)

- "SLA" é um prazo único por pedido, em dias corridos, igual para todas as agências. Não para enquanto a agência espera alguém (o selo da certificadora, por exemplo): para isso existe a postergação.
- "Fechar todos os produtos" é concluir a arte, onde existe a arte final com o selo, e a foto comercial de cada produto.
- A foto comercial entrou no prazo do bolsão porque o dono disse que ela é da etapa do Artwork (23/12/2026). Antes, o portal lia do mapa do processo que ela vinha 7 dias depois do início da produção e a deixava sem prazo.
- "Um trabalho por usuário por vez" é por login: uma agência com três logins faz até três trabalhos.
- Enquanto o pedido está no bolsão, a arte não é de ninguém (D6b, 21/12/2026; antes, ela aparecia para o Designer ou o analista da Wellmix). O Designer da Wellmix que quiser fazer a arte trava o pedido como uma agência.
- Se a arte de um pedido já fechado for reaberta, ela volta para a agência vinculada, sem prazo novo.

## Telas

- **Passo Artwork, aba Pendências** (`/app/flow/order/art`; dono, 23/12/2026): a tabela dos trabalhos (`AgencyWorkTable`). Para a agência e o Designer da Wellmix, o que está com eles vem primeiro, depois o bolsão. Para a Wellmix, todos os pedidos travados (com Autorizar e Não autorizar) e o bolsão. No bolsão, a agência vê o número, o grupo e quantos produtos estão prontos; só abre o pedido depois de iniciar. Uma tabela só (dono, 31/12/2026): as outras pendências do pedido no passo (foto em alta, correção da arte, atualização de foto) entram na linha dele, em O que fazer; o pedido que só tem pendência ganha a linha.
- **Aba "Todos no passo"**: os pedidos dela e o histórico das travas.
- **Tela do trabalho**: no pedido, o produto no passo Artwork (`/app/flow/order/art/<pedido>?item=<item>`): die cut e fotos em alta (todas, também as do "+"), os dados e as fotos do produto, o envio do Artwork e o da foto comercial. Na atualização de produto, `/app/orders/agency-pool/photo/<id>`: o que mudar, a foto de hoje, os dados e as fotos do produto e o envio da foto.
- **Quem abre as fotos do processo**: cada endereço leva o trabalho assinado (`?work=`), e o arquivo só abre enquanto o trabalho estiver com o login (ou para a Wellmix). Vencido o prazo, o endereço para de abrir.
- Endereços antigos: `/app/orders/agency-pool` leva ao passo Artwork; `/app/orders`, para a agência, leva a "Todos no passo".
- Atalhos: nas Pendências da agência (botão com a contagem) e nas da Wellmix quando há postergação pedida. O aviso "No bolsão das agências" do pedido leva ao passo Artwork.

## Avisos

- Trabalho iniciado: o analista do pedido (sem ele, a equipe Wellmix).
- Postergação pedida: o analista do pedido. Decisão: o login que pediu.
- Prazo vencido: o login que estava com o pedido e o analista do pedido.

## No código

| O quê                                                                       | Onde                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras puras (prazo, janela de 24 h, bloqueio de 24 h, trabalho da agência) | `src/lib/agency-lock.ts`                                                                                                                                                                                                                       |
| Bolsão, trava, postergação, decisão e a passada do prazo                    | `src/lib/services/agency-lock.ts` (`agencyPoolView`, `startAgencyWork`, `requestAgencyExtension`, `decideAgencyExtension`, `sweepAgencyLocks`, `setOrderAgency`)                                                                               |
| Ações                                                                       | `src/app/app/actions/agency-lock.ts`                                                                                                                                                                                                           |
| Tela                                                                        | `src/components/agency-work.tsx` e `src/lib/services/agency-work.ts`, no passo (`src/app/app/flow/[block]/[step]/page.tsx`); dados e fotos do produto: `src/components/product-work-material.tsx`, `src/lib/services/product-work-material.ts` |
| Tabela                                                                      | `agency_locks` (uma linha por trava; nunca apagada, é o histórico)                                                                                                                                                                             |
| Job                                                                         | `/api/jobs/agency-locks` (cron em `vercel.json`, minutos 7 e 37); a passada também corre ao abrir o bolsão e a cada ação                                                                                                                       |
| Textos                                                                      | `src/i18n/modules/agency-pool.ts`                                                                                                                                                                                                              |
| Vínculo automático desligado                                                | `assignDefaultPartners` (`src/lib/services/requests.ts`), `FAMILY_AGENCY_APPLIES` (`src/lib/services/line-agency.ts`), `assignPartnerAction` recusa `agencyId` (`agency_pool_only`)                                                            |
| Testes                                                                      | `tests/unit/agency-lock.test.ts`, `tests/unit/agency-work.test.ts`, `tests/unit/line-agency.test.ts`; nos outros, `agencyTakesOrder` (`tests/unit/setup.ts`)                                                                                   |

Com a trava, o pedido ganha `orders.agencyId`, e tudo o que já lia esse campo (quem abre o pedido, Pendências, arte, conversa do produto, avisos) vale para a agência. Vencida a trava, o campo volta a ficar vazio.

## Designer da Wellmix no bolsão (dono, 21/12/2026, D6b)

"Só a agência que travou o pedido faz a arte. Mas o Designer da Wellmix atua como uma agência e pode travar como eles e fazer a arte, assim como recebe a mesma pendência da agência."

- **Quem é o Designer da Wellmix:** o login da equipe com a função que dá "Fazer a arte" (`art.design`, a função Designer), quem recebia a arte do pedido sem agência antes do bolsão (`isWellmixDesigner`, `src/lib/services/cert-art-routing.ts`). O administrador só conta com a função; o acesso total dele não o faz designer.
- **No bolsão:** ele vê o bolsão como a Wellmix (todas as travas, o bolsão e o histórico) e trabalha nele como uma agência: "Iniciar trabalho", o prazo `agencyLockSlaDays`, um trabalho por login por vez, a postergação nas últimas 24 h (que outra pessoa da Wellmix autoriza ou não; ele nunca decide a própria, `own_extension`), o fim do prazo com a volta ao bolsão e o bloqueio de 24 h, e quem fecha a arte de todos os produtos fica vinculado. As Pendências dele têm o atalho do bolsão, como as da agência.
- **Como fica gravado:** a trava (`agency_locks`) leva o login dele e a "agência" `WELLMIX_AGENCY_ID` (`"wellmix"`; não é um parceiro): a Wellmix inteira é uma agência para o bloqueio de 24 h. O pedido ganha o designer em `orders.designerUserId` (o campo que a arte, os arquivos, o briefing e os pedidos filhos já liam) e fica **sem agência** (`orders.agencyId` vazio), para nada que lê a agência (a conversa Agência ↔ Supplier, os avisos às agências, Parceiros do pedido) tratar a Wellmix como uma agência de fora. Vencido o prazo, o designer sai do pedido (`setOrderDesigner`); fechado, fica. Sem coluna nova no banco.
- **Quem recebe a arte** (`artMakerRoute`): a agência do pedido (todos os logins dela); senão o Designer da Wellmix que travou; senão ninguém (`via: "pool"`): a arte, a arte final com o selo, aplicar o selo e a correção da arte não viram pendência, mesa nem lembrete de ninguém, nem do administrador (`receivesLaneTask`), e o aviso não sai (`notifyTargetOf`). A tela do pedido mostra "No bolsão das agências" com o link do bolsão (`missing: "pool"`). O servidor só aceita o envio de quem travou (o administrador sempre; `makesArt`, `canActOnLane`).
- **Saíram** (o caminho antigo): a arte para quem tem "Fazer a arte" sem trava (o "designer em falta"); o "Designer do pedido" escolhido pela Wellmix no cartão Artes (`assignDesigner`, a ação e a lista), que passava na frente até da agência que travou; e a chave "Arte feita pela agência" das Configurações (`agencyValidationEnabled`), que tirava a arte da agência que travou: a agência que trava sempre faz a arte. O valor gravado dessa chave fica no banco, sem uso. Os pedidos com um designer da Wellmix escolhido à mão antes de 21/12/2026 ficam com ele, como vinculado (fora do bolsão).
- **Com quem está:** a arte do pedido travado pelo designer vai gravada com o papel da Wellmix (`laneRoleFor`, `artRole`) e o "Com quem está" diz **Designer Wellmix** (`turn.name.designer`, parte `designer` de `TURN_PARTIES`, `laneTurnRole`, `responsibleOfItems`); no bolsão e com a agência, Agência. A passada que acerta os papéis das raias (`normalizeLaneRoles`) corrige sozinha as raias de arte do bolsão gravadas antes como da Wellmix.
- **Testes:** `tests/unit/agency-lock.test.ts` ("Designer da Wellmix no bolsão"), `tests/unit/purchase-lane-owners.test.ts` ("bolsão das agências … só quem travou faz a arte"); nos outros, `designerTakesOrder` (`tests/unit/setup.ts`).

## Foto comercial sem pedido (dono, 22/12/2026)

"Tem que ser possível solicitar aqui a alteração da foto comercial, que é a mesma que é produzida na etapa de Artwork, gerando uma demanda deste produto às Agências naquela etapa, mesmo sem pedido atrelado."

1. **Pedir:** ficha do produto, aba Fotos e medições, quadro "Foto comercial": o que precisa mudar (mínimo de 10 letras) e "Solicitar nova foto comercial". Quem tem a tela Produtos. Um pedido aberto por produto; dá para cancelar enquanto não for aprovado.
2. **Fazer:** o pedido aparece na tabela do passo Artwork com a origem "Atualização de produto" e conta na aba, no balão do menu e no atalho das Pendências. A agência ou o Designer da Wellmix clica em "Iniciar trabalho" e envia a foto na tela dela (`/app/orders/agency-pool/photo/<id>`). Antes de iniciar, a agência vê o produto (nome, códigos e fotos de vitrine); com o trabalho iniciado, os dados e as fotos de todas as etapas (seção "Telas"). Nunca o preço.
3. **Prazo:** o do bolsão (`agencyLockSlaDays`). Vencido, volta ao bolsão. Não conta enquanto espera a validação, e recomeça quando a foto é devolvida. Um trabalho por login por vez: a foto segura também o próximo pedido. Sem postergação e sem o bloqueio de 24 h.
4. **Validar ou devolver:** o time da agência (dono, 30/12/2026; seção "O time da agência valida"). A devolução pede o motivo e volta para quem fez.
5. **Aprovada:** vira foto comercial e principal do produto no portal e fica "Falta enviar ao Sankhya" até o Sankhya confirmar (docs/SANKHYA.md, "Foto do portal para o Sankhya"). Até a aprovação, só a Wellmix e o time da agência abrem o arquivo.

A foto comercial de um pedido, enviada no passo Artwork (docs/INSPECTION_SHEET.md, 10.8), fica no item do pedido e, validada pela agência, também vira a foto do produto no portal e no Sankhya (dono, 30/12/2026; antes, não mudava o cadastro).

Pendências: `photo_request` (quem está com a foto) e `photo_request_review` (quem valida). Código: `src/lib/services/commercial-photo-request.ts`, `src/app/app/actions/commercial-photo-request.ts`, `src/app/app/products/_components/commercial-photo-request-card.tsx`; tabela `commercial_photo_requests`; textos `src/i18n/modules/photo-request.ts`; o job `/api/jobs/agency-locks` vence o prazo e reenvia ao Sankhya. Testes: `tests/unit/commercial-photo-request.test.ts`, `tests/e2e/commercial-photo-request.spec.ts`.

Na mesma aba, cada foto e vídeo do produto diz a etapa de onde veio (docs/PRODUCT_MEDIA.md) e se é de um tipo que conta para as 5 da Ficha mestre.
