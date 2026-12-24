# Escopo

Portal Operacional de Importações da Wellmix. Organiza o caminho entre a Wellmix, os fornecedores na China, os parceiros (agência, certificadora, despachante, agente de carga, transportadora) e o cliente. **O Sankhya continua sendo o ERP**: o portal cuida do processo, dos documentos, dos prazos e de quem tem a vez.

Reescrito em 22/12/2026 com o processo de hoje. O texto do MVP (com RFQ, sinal do cliente e inspeção cega) está em docs/historico/EVOLUTION_PLAN.md.

## O caminho principal

| Bloco no menu        | Passos                                                                                                                                                    | O que acontece                                                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Backlog**          | Books → Seleção de itens → Pre-order → Cadastrar produto                                                                                                  | A planilha do fornecedor vira um Book; a Wellmix compara e escolhe; a Pre-order vai ao Supplier, que responde e negocia; o aprovado é cadastrado e vai ao Sankhya |
| **Backlog, Compras** | Trade Sales, Reposição → Estratégia de compra → Pre-order de compra                                                                                       | A demanda (do cliente ou do estoque) é cotada com os fornecedores e a vencedora entra na Pre-order                                                                |
| **Pedido**           | Pedidos → Contrato → Embalagem e Sinal (juntos) → Artwork pronto; Certificação à parte                                                                    | O pedido nasce como Master control, com uma Entrega por programação e, na origem book, cinco Amostras. O contrato leva as duas assinaturas                        |
| **Produção**         | Pré-produção → Inspeção (Entregas) ou Amostra (Amostras) → Solicitação de Container → Booking → Logística → Carregamento → Documentos de carga → Embarque | O relatório de inspeção é por produto; a Wellmix junta os pedidos inspecionados em containers cheios e envia ao agente de carga                                   |
| **Entrega**          | LPCO → Presença de carga → Canal → Logística → Nota fiscal → Entrega → Retorno → Armazenagem                                                              | Desembaraço, transporte e recebimento no Brasil                                                                                                                   |
| **Comercial**        | Estoque, Amostras, Ofertas, Venda do Estoque, Carteira, Painel comercial, Plano de ação Trade                                                             | A venda e o atendimento ao cliente                                                                                                                                |

A ordem dos marcos e do que cada um espera está em `src/lib/milestones.ts` (docs/MILESTONES.md); o menu, em docs/FLOW_MENU.md; de quem é a vez, em docs/TURNS.md. O que já está aberto à equipe e aos fornecedores segue a fase do go-live (docs/GO_LIVE.md).

## Papéis

O papel e as funções dizem quais telas cada login abre (docs/ACCESS.md, docs/PARTNER_ACCESS.md, docs/EQUIPE_ACESSOS.md).

| Papel                                      | Faz                                                                                                   | Nunca vê                                                                            |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Admin Wellmix                              | Tudo, inclusive Configurações e acessos                                                               |                                                                                     |
| Operador Wellmix                           | As telas das funções dele (Gerente de produto, Comprador, Cadastro, Planejamento, Comex, Financeiro…) | O que as funções não liberam (preço de compra, valores e margem são ações próprias) |
| Fornecedor (Supplier/Trading)              | Sobe books, responde Pre-orders, assina o contrato, envia embalagem, inspeção e dados da carga        | Cliente, valor de venda, outros fornecedores                                        |
| Factory                                    | Só age com a autorização da Wellmix (docs/SUPPLIER_PRIMACY.md)                                        | O mesmo do fornecedor                                                               |
| GP                                         | Sobe o book com a arte e valida a amostra e a inspeção (docs/GP_BOOK.md)                              | Nome do Supplier (e o Supplier não vê o dele)                                       |
| Agência e Designer da Wellmix              | Travam o pedido no bolsão e fazem a arte (docs/AGENCY_POOL.md)                                        | Valores e cliente                                                                   |
| OCP (certificadora)                        | Memorial, selo e registro (docs/CERTIFICATION.md)                                                     | Valores e cliente                                                                   |
| Agente de carga, Comex, Companhia marítima | Booking, carregamento e embarque (docs/FREIGHT_BOOKING.md)                                            | Valores comerciais                                                                  |
| Despachante                                | NCM dos itens (Mesa do NCM), desembaraço                                                              | Valores comerciais                                                                  |
| Transportador                              | Coleta e entrega no Brasil                                                                            | Valores comerciais e fornecedor                                                     |
| Cliente                                    | Encomendas, confirmação do pedido, acompanhamento                                                     | **Preço de compra**, fornecedor, margem                                             |
| Jurídico                                   | Multas                                                                                                |                                                                                     |

## Fora do escopo

Aplicativo nativo, integração aduaneira automática, raspagem de sites, microsserviços e motor BPMN genérico.
