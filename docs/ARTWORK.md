# Artes do pedido e tabela de preços (Fase F)

## Um processo só (dono, 05/12/2026; vale por cima de tudo abaixo)

Pergunta do dono ao ver o pedido snk-t113068 ainda com a "Arte da embalagem" do pedido inteiro e a "Aprovação da arte pelo fornecedor": "como pode fazer um processo novo, tela nova e ainda existir um processo antigo?! A empresa é uma só!". E: "a agência só pode começar a fazer a arte depois de ter o die cut".

- **Todo pedido tem a arte por produto**, o pedido de compra, o clássico e o vindo do Sankhya. Para cada produto do pedido: o fornecedor manda o **die cut** e a **foto em alta** (passo Material de arte), quem faz a arte (a agência do pedido; sem ela, o designer da Wellmix) envia a **arte** e a Wellmix **valida** (aprova ou devolve com o comentário). O pedido clássico nasce assim (`artLaneRequirements` em `src/lib/purchase-lanes.ts`, usada por `src/lib/workflow/templates.ts`); sem produtos, fica a arte do pedido inteiro, já sem a aprovação do fornecedor.
- **A arte espera só o die cut do produto** (`prerequisitesOf("art__<item>") = ["die_cut__<item>"]`). A foto em alta continua pedida ao fornecedor, mas não segura a arte. O marco Arte não espera mais o marco Material de arte inteiro (`src/lib/milestones.ts`); o aviso "faca (die cut) recebida" sai para quem faz a arte quando o die cut do produto chega.
- **Saíram**: a arte do pedido inteiro (`art`), a aprovação da arte pelo fornecedor (`art_approval`) e a aprovação do material de arte pelo Comprador (`approval_art_material`). O pedido de compra novo não nasce com a do Comprador. Lista em `RETIRED_ART_KEYS`.
- **Pedidos já abertos** (os 15 do Sankhya parados na Arte em 05/12/2026): o pedido com a arte do pedido inteiro por fazer ganha a arte por produto, e os três itens antigos pendentes deixam de ser obrigatórios, com a nota "Substituído pela arte por produto", e saem das telas (`isRetiredInspectionItem`); o concluído fica como histórico, nada é apagado (`adoptArtLanes`/`adoptAllArtLanes` em `src/lib/services/art-lanes.ts`). Corre ao abrir Pedido → Arte ou Material de arte (a lista e o pedido) e todo dia no job `/api/jobs/reminders` (passo `artLanes`).
- **Documento do pedido**: o "Enviar para assinatura" pede a arte de todos os produtos enviada (`signSendBlockers`); trocar a agência no pedido passa a arte ainda não enviada de cada produto para quem faz agora (`reassignOrderArt`).

Testes: `tests/unit/art-lanes.test.ts` e `tests/unit/packaging.test.ts`.

## Quem aprova a arte (dono, 04/12/2026; vale por cima)

O fornecedor manda o Die Cut e a foto em alta; a agência faz a arte; o **Marketing da Wellmix** aprova ou comenta para a agência aprimorar até aprovar. O **fornecedor não aprova a arte** (recebe a arte aprovada para produzir) e a agência não fala direto com o fornecedor: tudo passa pela Wellmix. O Marketing é a função Designer, que em produção é a única com a ação "Validar a arte" (Equipe → Funções e acessos); o padrão do código ainda dá a ação a quem abre Pedidos, usado só no modo memória e nos testes. Mapa P5 e P5? revistos no mesmo dia.

## Briefing da arte (dono, 04/12/2026, card H05)

"Tudo que fizer sentido para facilitar o trabalho do artista, além do chat." No passo Arte (`/app/flow/order/art/<pedido>`), o quadro **Briefing da arte** (`#art-brief`) junta o que o artista usa:

- **Pedido da Wellmix à agência**: texto livre (textos, idiomas, logos, referências, o que evitar, prazo), gravado em `orders.artBrief` (`{text, updatedAt, updatedByUserId}`) com quem escreveu e quando. Só a Wellmix (com a tela Pedidos) escreve; gravar avisa quem faz a arte (o designer do pedido ou a agência, `artMakerRoute`); texto vazio apaga.
- **Por produto do pedido**: a faca (die cut) e a foto em alta que o fornecedor mandou (miniaturas que abrem o arquivo), código, EAN e material, medidas da peça e da caixa master com as peças por caixa, cor e Pantone, se a arte leva o selo da certificação (o item tem o certificado na raia).
- **Prompts e regras da família** (descrição para imagem, marketing e as regras), recolhidos.

Abre para a Wellmix e para quem faz a arte do pedido (`canFixArt`); o fornecedor e outras agências não abrem. Dúvidas vão pela conversa da tela do passo (docs/CHAT_IDENTITY.md, "Conversa nas telas de trabalho dos passos"). Código: `src/lib/services/art-brief.ts`, `src/components/art-brief-card.tsx`, `src/app/app/actions/art-brief.ts`; teste `tests/unit/art-brief.test.ts`.

## Cartão "Artes" no pedido

Visível para a Wellmix, para o designer do pedido e para a agência do pedido.

- **Designer**:
  - a Wellmix escolhe alguém da equipe com a função **Designer** (Equipe → Funções) ou um login da agência do pedido;
  - a pessoa é avisada.
- **Não conformidade por SKU**:
  - a Wellmix aponta, em cada item do pedido, o que está errado na arte (com arquivo, se quiser);
  - quem faz a arte recebe o aviso e a pendência "Corrigir a arte" e envia a correção (texto e a arte nova, que fica visível para quem trabalha no pedido, inclusive o fornecedor que imprime). Quem faz a arte: o designer do pedido; sem ele, a agência quando é ela quem faz a arte; senão quem tem a função Designer; senão o analista do pedido (docs/CERTIFICATION.md, seção 13);
  - quem apontou recebe a pendência "Conferir a correção da arte" (sem a ação "Validar a arte", quem valida a arte do pedido) e aceita ou reabre com o motivo; aceitar e reabrir exigem a ação "Validar a arte" (Equipe → Funções e acessos; o administrador sempre);
  - as pendências abrem direto na linha da não conformidade (`#artwork-issue-<id>`);
  - tudo vai para a auditoria (`artwork.*`).
- **Quem faz a arte** (visão da Wellmix): o cartão mostra com quem ficam as correções e a aplicação do selo; sem designer com a arte feita pela Wellmix, o aviso pede para escolher o designer.
- **Baixar todas as artes**:
  - um zip com a versão mais nova de cada arte, faca, etiqueta, arquivo de gráfica e foto de embalagem do pedido e do briefing de embalagem, mais o selo de certificação do pedido (docs/CERTIFICATION.md), quando já foi enviado;
  - só entra o que o usuário pode abrir;
  - o zip é gerado em fluxo, sem carregar tudo na memória.

## Tabela de preços

Em Marketing → **Tabela de preços** (só a Wellmix): cada produto ativo com:

- o último preço praticado (valor ao cliente ÷ quantidade da última solicitação com fornecedor escolhido);
- o pedido mínimo, o FOB unitário e a data.

Baixa em CSV (separador ";"), com proteção contra fórmula no Excel.
