# Bolsão das agências

Pedido do dono (18/12/2026). Vale por cima do que os outros documentos dizem sobre a Wellmix designar a agência do pedido (docs/ARTWORK.md, docs/FLOW_MENU.md, "Arte: material completo, briefing e agência", docs/PARTNER_FAMILIES.md, a agência da família).

## A regra

1. **A Wellmix não vincula mais a agência ao pedido.** O pedido nasce sem agência. A agência da família e a "única agência ativa" não são mais aplicadas. Em Parceiros do pedido, a linha da Agência só mostra quem está com o pedido.
2. **Toda agência cadastrada vê o bolsão**: os pedidos abertos, sem agência, com arte (ou arte final) de algum produto pronta para começar. A arte de um produto fica pronta quando o material do fornecedor chegou (a regra da Embalagem 100%, `blockedBy`).
3. **Iniciar trabalho trava o pedido.** O login da agência clica em "Iniciar trabalho": o pedido passa a ser da agência dele e o prazo começa a contar. O prazo vem das Configurações → Pedido e produção, "Prazo da agência com o pedido travado (dias)" (`agencyLockSlaDays`, padrão 5 dias corridos).
4. **Um pedido por login por vez.** O login com um pedido em andamento não inicia outro. Outro login da mesma agência pode pegar outro pedido.
5. **Postergação.** Faltando menos de 24 h para o fim do prazo, o login que travou pode pedir mais dias (de 1 a 30) com o motivo. A Wellmix autoriza ou não, no bolsão. Autorizada, os dias somam ao fim do prazo. Sem resposta até o fim do prazo, o pedido vence do mesmo jeito.
6. **Fim do prazo.** Vencido o prazo sem a arte de todos os produtos, o pedido volta ao bolsão e a agência perde o acesso a ele. Essa agência fica 24 h sem poder travar o mesmo pedido; as outras podem na hora. O que ela já enviou continua no pedido.
7. **Quem fecha fica vinculada.** A agência que termina a arte e a arte final de todos os produtos do pedido fica vinculada a ele (`orders.agencyId`), e o login dela fica livre para outro pedido.

## Como foi lido (para o dono conferir)

- "SLA" é um prazo único por pedido, em dias corridos, igual para todas as agências. Não para enquanto a agência espera alguém (o selo da certificadora, por exemplo): para isso existe a postergação.
- "Fechar todos os produtos" é concluir a arte e, onde existe, a arte final com o selo de cada produto.
- "Um pedido por usuário por vez" é por login: uma agência com três logins trabalha até três pedidos.
- Enquanto o pedido está no bolsão, a arte continua aparecendo para a Wellmix (o Designer ou o analista do pedido) como já acontecia com o pedido sem agência. A Wellmix pode fazer a arte se nenhuma agência pegar.
- Se a arte de um pedido já fechado for reaberta, ela volta para a agência vinculada, sem prazo novo.

## Telas

- **Bolsão das agências** (`/app/orders/agency-pool`): para a agência, "Pedido com você" (prazo, andamento, pedir postergação), "No bolsão" (com "Iniciar trabalho") e o histórico dela. Para a Wellmix, todos os pedidos travados, com Autorizar e Não autorizar na postergação pedida, o bolsão e o histórico. A agência não abre o pedido do bolsão: vê o número, o grupo e quantos produtos têm arte por fazer.
- Atalhos: nas Pendências da agência (botão com a contagem), nas Pendências da Wellmix quando há postergação pedida, e no passo Artwork (`/app/flow/order/art`).
- No passo Artwork e na lista do passo, o aviso do pedido sem agência virou "No bolsão das agências" e leva ao bolsão.

## Avisos

- Trabalho iniciado: o analista do pedido (sem ele, a equipe Wellmix).
- Postergação pedida: o analista do pedido. Decisão: o login que pediu.
- Prazo vencido: o login que estava com o pedido e o analista do pedido.

## No código

| O quê                                                                       | Onde                                                                                                                                                                                |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras puras (prazo, janela de 24 h, bloqueio de 24 h, trabalho da agência) | `src/lib/agency-lock.ts`                                                                                                                                                            |
| Bolsão, trava, postergação, decisão e a passada do prazo                    | `src/lib/services/agency-lock.ts` (`agencyPoolView`, `startAgencyWork`, `requestAgencyExtension`, `decideAgencyExtension`, `sweepAgencyLocks`, `setOrderAgency`)                    |
| Ações                                                                       | `src/app/app/actions/agency-lock.ts`                                                                                                                                                |
| Tela                                                                        | `src/app/app/orders/agency-pool/page.tsx`                                                                                                                                           |
| Tabela                                                                      | `agency_locks` (uma linha por trava; nunca apagada, é o histórico)                                                                                                                  |
| Job                                                                         | `/api/jobs/agency-locks` (cron em `vercel.json`, minutos 7 e 37); a passada também corre ao abrir o bolsão e a cada ação                                                            |
| Textos                                                                      | `src/i18n/modules/agency-pool.ts`                                                                                                                                                   |
| Vínculo automático desligado                                                | `assignDefaultPartners` (`src/lib/services/requests.ts`), `FAMILY_AGENCY_APPLIES` (`src/lib/services/line-agency.ts`), `assignPartnerAction` recusa `agencyId` (`agency_pool_only`) |
| Testes                                                                      | `tests/unit/agency-lock.test.ts`, `tests/unit/line-agency.test.ts`; nos outros, `agencyTakesOrder` (`tests/unit/setup.ts`)                                                          |

Com a trava, o pedido ganha `orders.agencyId`, e tudo o que já lia esse campo (quem abre o pedido, Pendências, arte, conversa do produto, avisos) vale para a agência. Vencida a trava, o campo volta a ficar vazio.
