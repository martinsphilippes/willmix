# Reuniões com o Well (Gestão do projeto → Reuniões)

Pedido do dono (07/12/2026): nas reuniões com o Well (Wellington, Wellmix) ele pede muita coisa e, mesmo gravando e transcrevendo depois, é difícil juntar tudo. A tela `/app/project-management/reunioes` ouve o Google Meet pelo navegador, transcreve e organiza os pedidos **durante** a chamada. No fim, Belgos e Well revisam juntos item a item, e só o que for incluído entra no quadro da Gestão do projeto (docs/PROJECT_MANAGEMENT.md).

Decisões do dono:

- captura pelo navegador;
- a melhor transcrição em tempo real disponível;
- sem aviso de LGPD;
- reuniões pelo Meet;
- a validação de cada item fica para o fim da chamada (incluir ou não, e o que fica para depois);
- tanto a Belgos quanto o Well aprovam;
- coluna e campos padrão sugeridos por nós (abaixo);
- resumo no fim, que o Well também vê;
- "tudo em tempo real sem tantos players externos".

## Fluxo

1. **Nova reunião → "Começar ao vivo"**: a reunião nasce em `live`.
2. **"Ouvir o Meet"** (Chrome no computador de quem conduz):
   - o Chrome pede uma aba; escolha a aba do Meet e marque **"Compartilhar áudio da guia"**;
   - opcionalmente, **"Meu microfone também"** grava a sua voz separada (use fone de ouvido, senão o microfone pega o som do Meet de novo).
3. **Captura** (`_components/use-capture.ts`, classe `CaptureEngine`):
   - cada fonte grava em pedaços de 12 s (`CHUNK_SECONDS`);
   - o `MediaRecorder` para e recomeça a cada pedaço, para cada arquivo webm/opus ficar completo;
   - pedaço em silêncio (RMS < 0,012) não sai do navegador;
   - os outros vão um por vez por fonte para `transcribeChunkAction`, com no máximo 4 MB;
   - o áudio não é guardado: só o texto.
4. **Transcrição** (`src/lib/integrations/transcription.ts`):
   - usa o mesmo AI Gateway da Vercel que o portal já usa para a IA, sem fornecedor novo: `POST https://ai-gateway.vercel.sh/v4/ai/transcription-model`;
   - modelos: `elevenlabs/scribe-v2` em português; se ele falhar, `openai/gpt-transcribe`;
   - credencial, na ordem:
     1. a credencial da IA das Configurações;
     2. `AI_GATEWAY_API_KEY`;
     3. o OIDC da Vercel em produção.
   - Sem credencial, o modo fica `manual`: dá para anotar à mão na caixa da conversa ou colar a transcrição.
   - Com a IA em MOCK, o modo é `mock`.
   - O que a transcrição inventa no silêncio ("Obrigado por assistir.") é descartado (`isNoise`).
5. **Organização pela IA**:
   - roda a cada ~20 s com trechos novos (`EXTRACT_EVERY_SECONDS`), ou no "Organizar agora";
   - fica em `runExtraction` (`src/lib/services/meetings.ts`), com o modelo das Configurações (`aiModel`);
   - a IA recebe os itens atuais, as histórias do quadro e os trechos novos, e devolve operações (`src/lib/meetings/extraction.ts`): `create`, `update`, `merge`, `drop` e `answer`;
   - o portal aplica as operações conferindo cada uma (`planExtraction`): item editado à mão ou já decidido não muda, e ajuste sem história válida vira pedido novo;
   - uma trava de 2 min (`extractLockUntil`) evita duas passadas ao mesmo tempo;
   - a ordem dos trechos é o `seq` (ms desde o início), dado na gravação.
6. **Itens**:
   - Pedidos novos (`story`);
   - Ajustes em histórias do quadro (`checklist`, com `targetActivityId`);
   - Decisões (`decision`);
   - Riscos e dependências (`risk`);
   - Dúvidas para perguntar antes de desligar (`question`, com a resposta).

   Ao vivo, cada item pode ser editado, descartado ou restaurado, e "+ Item" acrescenta à mão.
7. **"Encerrar e revisar"**:
   - pausa a captura e espera os pedaços que estão indo;
   - faz a última passada da IA (`final`);
   - a reunião vai para `review`.
8. **Revisão conjunta**: cada item tem três opções. Um clique vale pela decisão dos dois, e fica registrado quem decidiu e quando.
   - ✅ **Incluir no quadro**;
   - ❌ **Não considerar**, com o motivo;
   - ⏸ **Depois**.

   Filtros: A decidir, No quadro, Não considerar, Depois e Todos. "Voltar a ouvir" reabre o ao vivo.
9. **"Concluir reunião"**:
   - o que ninguém decidiu fica para Depois;
   - sai o **resumo** (`src/lib/meetings/summary.ts`), pronto para copiar e mandar pelo WhatsApp, com:
     - o que entrou no quadro;
     - as decisões;
     - os riscos;
     - o que não vamos considerar, com o motivo;
     - o que ficou para decidir depois;
     - as dúvidas com a resposta.
   - Uma decisão mudada depois atualiza o resumo.

**Colar a transcrição** (quadro "Colar transcrição" na lista): para a reunião que não foi ouvida ao vivo. O texto vira trechos e a IA organiza tudo; a reunião abre direto em revisão.

**Tempo real sem serviço extra**: as telas leem `meetingStateAction` a cada 3 s ao vivo e a cada 8 s depois, só com os trechos novos (`afterSeq`). Quem só acompanha, como o Well em outro computador, vê a conversa e os itens se atualizarem sozinhos.

## O que entra no quadro (`src/lib/meetings/board.ts`)

| Item | No quadro (`project_docs`) |
|---|---|
| Pedido novo | História nova (`atividades`, `PW-<n>`) na coluna **Backlog** |
| Ajuste | Item novo do checklist (`etapas`) da história escolhida; se ela estava em Validação ou Concluída, volta para **Em andamento** e soma um ajuste |
| Decisão | `registros` tipo `decisao` (responsável: wellington, data do dia) |
| Risco | `registros` tipo `risco` (impacto pela prioridade, status aberto) |
| Dúvida | Não entra; fica no resumo com a resposta |

Padrões da história (`BOARD_DEFAULTS`):

- solicitante `wellington`, responsável `time-portal`, status `backlog`;
- prioridade a que ele sinalizou, ou média;
- prazo só se ele citou;
- frente sugerida pela IA, ou Gestão;
- a fase mais usada nas histórias abertas;
- tag `reunião dd/mm`;
- descrição com o pedido, a fala exata e o minuto da reunião;
- uma linha no histórico dizendo de qual reunião veio.

A escrita não duplica: o item vira `included` antes de gravar, e a referência fica em `boardRef` (`atividades:PW-012`, `atividades:PW-003#it-…`, `registros:decisao-…`). Item incluído não é editado nem incluído de novo.

## Acesso

Quem vê a Gestão do projeto (`canSeeProjectManagement`): todo administrador e os e-mails de `PROJECT_MANAGEMENT_EMAILS`, que incluem os do Well. Fica fora do controle de telas, e a área está sempre liberada no go-live.

A subaba "Reuniões" entra no grupo do menu (`projectManagementNav`). A rota estática `reunioes` vence o `[tab]`; o iframe do quadro fica escondido nela e só carrega quando alguém abre o quadro (`project-frame.tsx`).

## Dados (`src/lib/db/schema.ts`)

- `pm_meetings`:
  - título e status (`live`, `review` ou `done`);
  - origem (`live` ou `paste`);
  - quem começou, início e fim;
  - `extractedSeq`, a trava, a última passada e o último erro;
  - o resumo.
- `pm_meeting_segments`: reunião, `seq` (único por reunião), quem fala (`wellmix` = áudio do Meet, `belgos` = microfone, `text` = anotação ou colado), texto e segundo da reunião.
- `pm_meeting_items`:
  - reunião, tipo, título, detalhe, fala e segundo;
  - frente, prioridade, prazo e história alvo;
  - status (`suggested`, `included`, `rejected`, `later` ou `discarded`);
  - quem decidiu e quando, o motivo e a resposta;
  - `boardRef`, `editedBy` e a posição.

## Arquivos

- Tela: `src/app/app/project-management/reunioes/`
  - `page.tsx`: lista, nova e colar;
  - `[id]/page.tsx` e `_components/meeting-room.tsx`: sala, revisão e resumo;
  - `_components/item-card.tsx`: cartões e formulário;
  - `_components/use-capture.ts`: captura.
- Ações: `src/app/app/actions/meetings.ts`.
- Serviço: `src/lib/services/meetings.ts`.
- Regras puras: `src/lib/meetings/` (extração, quadro e resumo).
- Textos: `src/i18n/modules/meetings.ts`.
- Testes: `tests/unit/meetings.test.ts` e `tests/e2e/meetings.spec.ts` (colar, IA simulada, incluir, recusar com motivo e fechar).

## Limites conhecidos

- A captura precisa de Chrome ou Edge no computador. O Safari e o Firefox não compartilham o áudio da aba.
- Cada pedaço tem ~12 s de atraso até virar texto, mais ~20 s até a IA organizar.
- Sem separar quem fala dentro do áudio do Meet: o Well e outros participantes saem como "Meet".
