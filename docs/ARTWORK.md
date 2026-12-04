# Artes do pedido e tabela de preços (Fase F)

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
