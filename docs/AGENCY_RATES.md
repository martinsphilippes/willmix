# Preços das agências por embalagem

## A regra que vale hoje

Pedido do dono (30/12/2026): cada agência recebe uma tabela de Serviço (Situação da embalagem) por Tipo de embalagem, para dizer quanto cobra e em quanto tempo entrega, e a Wellmix vê o melhor de cada combinação, para compor a melhor oferta.

- **Onde**: Cadastros → **Preços das agências** (`/app/registry/agency-rates`) e o botão no cadastro da agência, em Equipe Externa. A agência abre pelo menu dela.
- **As linhas e as colunas vêm do Sankhya**: Situação da embalagem (`AD_SITUACAOEMB`) e Tipo da embalagem (`AD_CODTIPOEMB`), da cópia que o Cadastrar produto já usa. Opção nova no Sankhya aparece sozinha.
- **O valor e o SLA são do portal**, um por agência e combinação (`agency_rates`). O valor pode ser em R$, US$ ou RMB. O SLA são dois números: **X serviços em Y minutos**.
- **A agência só vê e grava a dela**, nunca a das outras. A Wellmix lê todas e não preenche por nenhuma (dono, 02/01/2027; docs/ACCESS.md, "O que é do parceiro, só ele registra").
- **Comparação** (só a Wellmix): por combinação preenchida, o melhor valor e o melhor SLA, com a agência; no alto, quantas combinações cada agência preencheu e em quantas é a melhor.

## Como se compara

- O melhor valor é o menor **em reais**, pela cotação do dia. Sem a cotação da moeda, o valor aparece e não disputa.
- O melhor SLA é o menor **tempo por serviço** (4 serviços em 60 minutos = 15 minutos cada).
- No empate, aparecem as duas agências.

## O que não é

A Tabela de preços dos serviços (`/app/partner-dashboards/prices`, docs/PARTNER_DASHBOARDS.md) é outra: a Wellmix a preenche para estimar o que deve às agências no Financeiro. Uma não alimenta a outra.

## No código

`src/lib/agency-rates.ts` (as contas), `src/lib/services/agency-rates.ts`, `src/app/app/actions/agency-rates.ts`, `src/app/app/registry/agency-rates/page.tsx`, textos `src/i18n/modules/agency-rates.ts`; tela de acesso `agencyRates`. Testes: `tests/unit/agency-rates.test.ts`, `tests/e2e/partner-dashboards.spec.ts`.
