# Carga de teste

## A regra que vale hoje

- **O que é** (dono, 23/12/2026): itens de mentira parados em cada passo do portal (books, Pre-orders, cotações, pedidos, embarques, entregas, vendas), para haver pendência em todas as telas e perfis e dar para executar a ação e ver o item andar. Tudo leva **[TESTE]** no nome e é apagado e recolocado **a cada 2 horas**.
- **Só empresas de teste** (dono): os itens ficam em empresas e logins "[TESTE] …".
- **Agir como outro perfil** (dono): pela **Visão** do administrador. Nos itens de teste a ação grava como aquele perfil; nos de verdade a Visão continua só consulta. Os logins de teste não têm senha e ninguém entra com eles.
- **Quem vê** (dono, 24/12/2026): a equipe Wellmix vê todos os testes, e o administrador vê e age neles em qualquer Visão. O login de um parceiro de verdade só vê com a chave "Mostrar os testes aos usuários externos" ligada, e mesmo assim só o que as telas dele mostram (ex.: o bolsão das agências): o que é de uma empresa [TESTE] continua só com ela. A chave nasce desligada.
- **Onde**: Configurações → **Carga de teste** (`/app/settings/test-seed`), só o administrador. Ligar grava na hora; desligar apaga tudo o que é de teste; "Restaurar agora" refaz sem esperar. Nasce desligada.
- **Mesmo comportamento do real**: nenhuma regra de fluxo pula o teste. O que não acontece é sair do portal: nada vai ao Sankhya, não sai e-mail nem lembrete diário.
- **Fora das contas**: painel do dono, fluxo de caixa, dinheiro da Control Tower e o "no prazo" do Painel de SLA não contam testes.

<!-- fim da regra -->

## Como testar

1. Ligue a carga. Os itens aparecem nas Pendências e nas telas de sempre, para toda a equipe.
2. Do lado da Wellmix, use o seu login.
3. Do outro lado, escolha o perfil em **Visão**. A faixa amarela diz que a carga está ligada. Com ela, a Visão abre também as telas que a fase do go-live ainda não liberou.
4. O que for feito vale até a próxima restauração (minuto 13 das horas pares, UTC).

A **Transportadora** e o **Jurídico** não têm pendência: o portal não dá nenhum passo a eles, só telas de consulta.

A Agência só pega um trabalho por login (docs/AGENCY_POOL.md). Os que já nascem iniciados estão com dois colegas de teste, e a Visão da Agência continua livre para iniciar outro.

## Como funciona

- **A marca é o id** (`src/lib/test-seed/ids.ts`): `tst-<cadeia>-…`. Cada situação é uma cadeia. Não há coluna nova.
- **Quem cuida da marca é o banco** (`src/lib/db/test-scope.ts`, dentro do `CachedStore`), e não cada tela:
  - linha nova que cita um teste nasce de teste, na mesma cadeia, e `portalOnly` nos pedidos e produtos;
  - juntar um teste com um item de verdade é recusado (`test_item_mixed`);
  - login de fora só lê uma linha de teste com a chave ligada;
  - a Visão grava só em linha de teste (`profile_view_readonly` no resto).
- **Escolha automática de parceiro** (única agência, agente padrão, transportadora): `sameWorld(lista, id)`, para o teste ficar com o de teste e o real com o real. Código novo que escolhe um parceiro sozinho usa a mesma função.
- **O retrato** (`src/lib/test-seed/snapshot.data.ts`, gerado): as situações de `tests/unit/test-seed/scenarios.ts` são montadas pelos próprios serviços do portal, em memória, e guardadas prontas. A restauração só apaga e grava.
- **A restauração** (`src/lib/services/test-seed.ts`, cron `/api/jobs/test-seed`):
  - uma por vez, com trava;
  - apaga as linhas com id `tst-…` e os registros (Auditoria, avisos, leituras) que apontam para elas. As tabelas do sistema (a cópia do Sankhya, as traduções) ficam de fora, menos `settings` (guardou liberações até 24/12/2026): varrer a cópia do Sankhya parou a primeira carga por tempo, em 24/12/2026;
  - apaga os arquivos enviados nos testes, menos os que um documento de verdade também usa;
  - grava o retrato com as datas trazidas para hoje e refaz os resumos.

## Mudou o fluxo? Refaça o retrato

```bash
npm run test-seed:build
```

O retrato precisa ser refeito quando uma tela ganha um passo novo ou o formato de um dado muda. Situação nova é mais uma entrada em `scenarios.ts`. O teste `tests/unit/test-seed.test.ts` confere que o retrato cabe no esquema, que todo perfil tem pendência e que nada de verdade muda.

## O que saber

- **Numeração:** os itens do retrato usam números a partir de 990001. O que for criado durante um teste (ex.: um pedido novo) pega o próximo número de verdade e o devolve vazio na restauração: a sequência real pode ter buracos.
- **Auditoria:** o que foi feito nos testes sai com eles. Ligar, desligar e restaurar ficam registrados.
- **É o único modo de teste** (dono, 24/12/2026): o pedido de homologação #10000023 a #10000038 foi apagado, com cópia, e o botão "Criar a cópia de teste" do Cadastrar produto saiu (docs/LIMPEZA_GO_LIVE.md, seção 0).
