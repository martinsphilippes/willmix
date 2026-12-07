# Tipos de parceiro administráveis

Pedido do dono (11/11/2026): quatro tipos novos em Outros parceiros (**Trading, Factory, Supplier e GP**), criar outros tipos pelo painel sem mexer no código, usuários com login em cada um e a Gestão de telas (docs/PARTNER_ACCESS.md). Decisão do dono: esses tipos são **parceiros à parte**: não entram em cotação, booking nem pedido como fornecedor.

**Desde 18/11/2026** (dono; docs/PARTNER_FAMILIES.md): Trading, Supplier e Factory **entram na cotação de compra** (B13) pelas famílias que atendem (seção "Grupo de produto (família)" no cadastro, a mesma do Fornecedor). Se um deles vence, vira o fornecedor da solicitação ao fornecedor e do pedido de compra. Booking como fornecedor e pedido fora da cotação seguem como antes.

**Desde 26/11/2026** (dono): Supplier e Trading são **um tipo só, "Supplier/Trading"** ("são a mesma coisa na verdade"). Veja a seção "Supplier/Trading" abaixo. Onde este documento fala de Trading ou de Supplier, vale o Supplier/Trading.

**Desde 03/12/2026** (dono): Fornecedor, Trading e Factory vêm do Sankhya. O tipo é o `TIPO_FORNECEDOR` da view de fornecedores (docs/SANKHYA.md, "Fornecedores"; enquanto vier vazio, o tipo do portal fica), e em Equipe Externa cada um tem a sua aba, com os demais tipos em Outros (docs/EQUIPE_ACESSOS.md, seção 3.1). Os cadastros de teste desses três tipos sem código do Sankhya saem (cópia em `backup_partners_20261203`).

**Desde 03/12/2026, à tarde** (técnico do Sankhya e dono): o tipo vem da coluna `COD_TIPO_FORNECEDOR` da `VW_AD_FORNECEDOR_WELL`, com os valores FABRICA, TRADING ou SUPPLIER. O cadastro classifica no portal, e Supplier/Trading e Factory vão ao Sankhya com o `AD_TIPOFORN` (docs/EQUIPE_ACESSOS.md, seção 3.1).

## Supplier/Trading (26/11/2026)

Pedido do dono: juntar os tipos Trading e Supplier. O que havia para um passa a valer para o outro, sem diferença, com um nome só: **Supplier/Trading**.

- **Chave que fica: `trading`.** O Supplier (`supplier_partner`) só aparecia junto com o Trading no código. O Trading tinha coisas a mais: a vez ("Aguardando Supplier/Trading", `src/lib/turn.ts`), o convite de book (`INVITE_PARTNER_TYPES`) e o perfil de telas `type:trading`. Com a chave `trading`, os antigos Supplier ganham essas coisas.
- **Nome.** É "Supplier/Trading" em pt, en e zh, nos filtros, no formulário, no cadastro, embaixo do nome do login e na vez. Os textos que listavam "Trading, Factory, Supplier, GP" passam a dizer "Supplier/Trading, Factory, GP". Os textos de fluxo que falam da trading como papel no negócio (amostras, divergência, EXW) não mudaram.
- **Catálogo.** Os tipos em destaque passam a ser Supplier/Trading, Factory e GP (`FEATURED_PARTY_TYPES`). O `supplier_partner` sai do catálogo e não é mais oferecido.
- **Chave antiga.** `supplier_partner` continua na lista de tipos do esquema, porque a evolução é aditiva. Ela vale como `trading` (`canonicalPartyType` e `LEGACY_PARTY_TYPES` em `src/lib/party-types.ts`) em vários lugares:
  - no valor do tipo de um cadastro (`partyTypeValue`), no rótulo e no filtro;
  - no perfil de telas do login (`partyProfileKey`);
  - na gravação do formulário (`resolvePartyType`);
  - no link `/app/parties/new?type=supplier_partner`;
  - na planilha, onde "supplier_partner", "Trading" e "Supplier/Trading" caem no tipo unificado. Na planilha, "supplier" continua sendo o Fornecedor.
- **Telas.** O perfil `type:trading` já tinha as mesmas telas do padrão do Supplier: as do Fornecedor mais o Booking. Nenhum login ganhou nem perdeu tela.
- **Dados (26/11/2026).** Os 3 cadastros Supplier passaram para `trading`: NINGBO HOME-IN, YIWU SEAWAY e Passinha, cada um com o seu login. A troca ficou na auditoria (`party.type_merge`, com os cadastros antes).
- **Mescla dos duplicados (mesmo dia).** A NINGBO HOME-IN (62387) e a YIWU SEAWAY (54134) estavam duas vezes, como Trading e como Fornecedor. Viraram um cadastro só, mantido o que tinha os pedidos e o login (docs/SANKHYA.md, "Fornecedor trocado de tipo no portal").

## O que mudou

| Onde                                     | O que                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cadastros → Outros parceiros             | Os filtros vêm do catálogo: os tipos ativos e os inativos que ainda têm cadastro (com "(inativo)"). Desde 14/11/2026, Parceiros tem três abas (desde 15/11/2026 dentro de Equipe Acessos e Parceiros, nos mesmos endereços) (Cadastros, Tipos de parceiro, Acessos externos) e o filtro é uma lista com busca; a busca de parceiros segue num campo só (o da tabela nas listas curtas, o do quadro de filtros nas longas). |
| Novo parceiro (`/app/parties/new`)       | Aberto por Outros parceiros: só os tipos de lá, **nenhum marcado** (antes vinha "Fornecedor", padrão do formulário compartilhado com Clientes e Fornecedores). Aberto por `?type=customer` ou `?type=supplier`: só esse tipo, já marcado.                                                                                                                                                                                  |
| Atalho **+ Novo tipo** no formulário     | Só o administrador. Cria o tipo, volta ao formulário com ele selecionado e com o que já estava digitado (rascunho num cookie do servidor por 5 minutos; e-mail e telefone não vão para o endereço).                                                                                                                                                                                                                        |
| Tipos de parceiro (`/app/parties/types`) | Aba de Parceiros: tabela compacta (tipo com identificador e origem, situação, login permitido, parceiros, Configurar telas) e busca. **+ Novo tipo** abre um painel lateral; **Editar**, **Renomear** e **Inativar/Reativar** ficam no menu ⋯ de cada linha (administrador). Quem abre Cadastros vê a lista.                                                                                                               |
| Cadastro do parceiro                     | O tipo mostrado e o do formulário saem do catálogo. O tipo inativo continua no cadastro que já o tinha.                                                                                                                                                                                                                                                                                                                    |
| Importar CSV                             | A coluna do tipo aceita a chave legada (`customer`, `supplier`, `agency`…) e o nome em qualquer idioma. Tipo desconhecido, ambíguo (dois tipos com o mesmo nome) ou inativo: a linha fica com o erro e não entra. A importação só cadastra; **nunca cria login**.                                                                                                                                                          |

## Regras

1. **Catálogo** (`partnerTypeCatalog`): os quatro em destaque (Trading, Factory, Supplier, GP; vêm primeiro nos filtros e no formulário), os oito de sempre (agência, despachante, companhia marítima, transportador, jurídico, comex, agente de carga, OCP) e os criados no painel. "Supplier" tem a chave `supplier_partner`, porque `supplier` é a do Fornecedor (no CSV, `supplier` continua sendo o Fornecedor). Nada é gravado para os de fábrica até alguém renomear ou inativar um deles: a migração é a própria leitura, pode rodar quantas vezes for.
2. **Identificador estável** (`key`): nos de fábrica é o próprio tipo; nos criados sai do nome na criação (`empresa_de_inspecao`) e não muda ao renomear.
3. **Tipo criado no painel**: o cadastro fica com `parties.type = "partner"` e `parties.partnerTypeId` apontando para a linha. No formulário e no filtro o valor é `custom:<id>`.
4. **Renomear um tipo de fábrica** muda o nome nas telas de parceiros (lista, formulário, cadastro, tela de tipos). As outras telas que citam o papel (ex.: "Despachante" no pedido) continuam com o nome de fábrica.
5. **Inativar**: o tipo some das novas atribuições (`partner_type_inactive`) e continua legível nos cadastros que já o usam.
6. **Nomes únicos**: dois tipos não têm o mesmo nome em nenhum idioma, sem contar acento e caixa (`partner_type_name_taken`).
7. **Quem**: ler, a Wellmix com a tela Cadastros; criar e alterar, só o administrador (o serviço confere). Auditoria: `partner_type.create` e `partner_type.update`, com antes e depois.
8. **Login** (`loginRoleOfParty`): os tipos de sempre entram com o papel de sempre. Trading, Factory, Supplier e GP entram **como o Fornecedor entra** (papel `supplier`, com o perfil de telas do próprio tipo: `type:trading`…). O tipo criado no painel tem a caixa "Os usuários deste tipo podem ter login" (marcada na criação pela tela de tipos; o atalho do formulário cria sem login): com ela, entra como os quatro; sem ela, o cadastro mostra o aviso em vez do formulário de acesso e o servidor recusa (`user_role_mismatch`).
9. **Dados**: o login vê só os registros da própria empresa (`partyId`). Como esses tipos não são escolhidos como fornecedor em nenhuma operação, **as telas abrem vazias** até existir um vínculo deles com pedidos (decisão pendente: como uma Trading ou um GP é ligado a um pedido). Exceções já resolvidas: a **Cotação de compra** (desde 18/11/2026, pelas famílias marcadas no cadastro; docs/PARTNER_FAMILIES.md) e o **Booking**. Quando a Wellmix marca o parceiro como responsável por um booking, a Trading vê esse booking na tela Booking, que vem aberta no perfil dela (docs/BOOKING.md, "Booking do Trading").
10. **Gerar login de acesso** (pedido do dono, 11/11/2026): o login nasce no quadro "Logins de acesso ao portal" do cadastro do parceiro (nome, login, senha sugerida, idioma). Para ficar à vista: botão **Gerar login de acesso** no topo do cadastro, coluna "Login de acesso" na lista de Outros parceiros (quantos logins tem, ou o link para gerar) e, depois de cadastrar um parceiro novo, a tela já abre nesse quadro.
11. **Novo parceiro a partir de um filtro**: com um tipo filtrado na lista, o botão já abre o formulário com ele marcado.
12. **Situação**: o cadastro novo nasce **ativo** (correção de 11/11/2026: nascia inativo, porque a caixa de status só existe na edição, e ficava fora das listas de escolha, como a do responsável pelo booking). Desativar é na edição do cadastro.
13. **Nome que aparece no login** (achado do dono, 12/11/2026: o login da Trading aparecia como "Fornecedor"): quem entra com o papel do Fornecedor mas é de outro tipo (Trading, Factory, Supplier, GP ou tipo criado no painel) mostra o **nome do tipo**, com o nome que o administrador deu e no idioma de quem lê: embaixo do nome no pé do menu, no cartão da conta e, na ficha do parceiro, na lista de logins e no campo "Papel" (`loginTypeLabel`; no servidor, `partnerTypeLabelOf`). O papel gravado continua `supplier`; só o nome mostrado muda. O Fornecedor de verdade e os outros papéis continuam com o nome do papel.
14. **Mudar só o que veio** (menu ⋯, 14/11/2026; `updatePartnerType`): Renomear grava só os nomes; Inativar/Reativar, só a situação; Editar, nomes, descrição e (nos criados no painel) o login. O resto vem do que está gravado no servidor, então nenhum campo some por não estar no formulário. Num tipo de fábrica ainda sem nome próprio, o inglês e o chinês gravados são os de fábrica (`editableTypeNames`), para o "Agency" não virar "Agência" ao inativar.
15. **Ligação com Acessos externos** (dono, 16/11/2026): embaixo da tabela, a explicação de que **Parceiros** conta cadastros de empresa, não logins (para o administrador, com o link para Acessos externos, onde ficam os logins ativos e as telas). No painel **Editar** e **Renomear** de um tipo com perfil de telas, o link **Configurar telas** leva ao perfil dele (`profileHref`); o caminho de volta é o "Editar tipo" de Acessos externos.

## Banco

- Tabela nova `partner_types`: `key` (único), `builtin` (tipo de fábrica a que a linha se refere; nulo nos criados), `name`, `nameEn`, `nameZh`, `description`, `active`, `loginClass` ("supplier" = com login), `createdByUserId`, `updatedByUserId`.
- `parties.partnerTypeId` (novo, opcional; só é enviado quando há o que gravar) e os valores `trading`, `factory`, `supplier_partner`, `gp` e `partner` em `parties.type`. Os quatro novos não precisam de linha no banco: existem no código, como os oito de sempre (a migração é a leitura; pode rodar quantas vezes for).
- Antes de publicar o esquema, o portal lê só os tipos de fábrica e os cadastros continuam salvando.

## Onde está

| Parte        | Arquivo                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| Regras puras | `src/lib/partner-types.ts`, `src/lib/party-types.ts`, `src/lib/party-draft.ts`                          |
| Serviço      | `src/lib/services/partner-types.ts`                                                                     |
| Ações        | `src/app/app/actions/partner-types.ts`; `savePartyAction` em `src/app/app/actions.ts`                   |
| Telas        | `src/app/app/parties/` (lista, `new`, `types`, `[id]`), `src/components/party-form.tsx`                 |
| Importação   | `src/lib/services/import.ts`, `src/lib/services/import-batches.ts`                                      |
| Textos       | `src/i18n/modules/partner-types.ts`                                                                     |
| Testes       | `tests/unit/partner-types.test.ts`, `tests/unit/party-types.test.ts`, `tests/e2e/partner-types.spec.ts` |

## Seletor DEMO

O seletor **DEMO** do cabeçalho não é simulação: faz um **login de verdade** na conta escolhida com a senha de demonstração, que ia na página para o navegador de qualquer usuário logado. Decisão do dono (11/11/2026): **desligado em produção** com banco de verdade (`demoAccountsEnabled`), mesmo com `NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=1`. Continua no modo memória (desenvolvimento, testes e demonstração).

## O que ficou para as próximas etapas

- **Vínculo com a operação**: como Trading, Factory, Supplier e GP são ligados a um pedido fora da cotação de compra (a cotação já os convida pelas famílias e a vencedora vira o fornecedor da solicitação e do pedido de compra, docs/PARTNER_FAMILIES.md; os outros fluxos não os escolhem).
  - **Estratégia de Compra por produto** (dono, 18/11/2026; docs/PURCHASE_DEMAND.md): Trading, Supplier e Factory (não o GP) aparecem para cotar pelas famílias marcadas no cadastro ("Grupo de produto (família)"), recebem e respondem pelo portal e podem vencer como o Fornecedor.
- **Acesso** (docs/PARTNER_ACCESS.md, "Ainda não"): ações por tela, escopo por registro, campos protegidos, exceções por empresa e por usuário, herança, vigência, vínculo de um login com mais de uma empresa, delegação, simulação.
- **Acordos comerciais e comissões**: não construído. Levantamento do que existe para base e gatilho:
  - Valores do pedido: custo (`fobTotal`) e venda (`sellPrice`), com moeda e câmbio; item com quantidade e preço unitário. A linha de produto está no pedido; por item, só pelo produto.
  - Eventos com data (`emitProcessEvent`): pedido criado, sinal confirmado, contrato assinado, início e fim de cada etapa, pedido encerrado, faturado e cancelado. A inspeção por item, o fechamento do recebimento e as confirmações de pagamento têm data, mas não disparam evento.
  - Pagamentos: recebimentos do cliente e pagamentos ao fornecedor, parciais, com confirmação; telas Financeiro e Contas a pagar. O Sankhya não devolve a baixa de forma contínua (liquidação seria registrada à mão).
  - Não existe comissão, devolução por item nem nota de crédito. (O Superplan tinha percentuais de comissão só na simulação; a tela saiu em 24/11/2026.)
  - Decisões do dono antes de construir: sobre que base cada percentual incide (venda, custo, recebido, margem); quem são os primeiros beneficiários e em que evento a comissão nasce e é liberada; se a liquidação vai para Contas a pagar.
