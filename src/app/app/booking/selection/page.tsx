import type {
  ColorPlan,
  RequestSchedule,
  SelectionPacking,
} from "@/lib/db/schema";
import type { Translate } from "@/i18n";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { LiveSearch } from "@/components/live-search";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { can, canSeePurchasePrice } from "@/lib/auth/function-access";
import {
  bestCostItem,
  priceInUsd,
  sheetQuantity,
  similarQuery,
} from "@/lib/supplier-requests";
import {
  jointConsultasFor,
  listSelectionItems,
  type SelectionRow,
} from "@/lib/services/supplier-requests";
import {
  JointConsultaPanel,
  SelectionJointProvider,
  type JointConsultaView,
} from "@/components/joint-consulta";
import { compositionLabels } from "@/components/order-terms-labels";
import {
  SELECTION_DIMENSIONS,
  SELECTION_TABS,
  filtersToParams,
  formatMeasure,
  groupForBlock,
  parseGroupIds,
  parseSelectionFilters,
  parseSelectionTab,
  searchSuggestions,
  suggestBlocks,
  type SelectionTab,
} from "@/lib/booking-selection";
import { DateRangePicker } from "@/components/date-range-picker";
import { BasketRelease, SelectionBasket } from "@/components/selection-basket";
import { AutoSubmit } from "@/components/auto-submit";
import { getFxRates } from "@/lib/services/fx";
import { overCartonLimit, pieceWeightOf, weightOf } from "@/lib/carton-weight";
import { getSettings } from "@/lib/settings";
import { cbmFromDimensions } from "@/lib/logistics/cbm";
import { getT } from "@/i18n/server";
import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";
import {
  Alert,
  Badge,
  Card,
  Empty,
  Field,
  LinkButton,
  PageHeader,
  Select,
  Textarea,
  cx,
  formatDate,
  formatMoney,
  linkClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { SelectionQuantity } from "@/components/selection-quantity";
import {
  generateLabels,
  purchaseScheduleLabels,
} from "@/components/generate-labels";
import { SelectionVariations } from "@/components/selection-variations";
import { colorsOf } from "@/lib/color-split";
import {
  cancelSelectionDraftAction,
  openGroupRequestsAction,
  saveSelectionGroupAction,
} from "../../actions/supplier-requests";
import { SelectionDraftAutosave } from "@/components/selection-draft-autosave";
import { parseRequestSchedule } from "@/lib/workflow/request-schedule";
import { MAX_PURCHASE_ROUNDS } from "@/lib/purchase-rounds";
import { listSelectionGroups } from "@/lib/services/selection-groups";
import { SupplierNoLoginAlert } from "@/components/supplier-no-login";
import { canOpenLink } from "@/lib/auth/phase";
import { consultaDesk } from "@/lib/services/consulta-desk";
import { consultaScheduleLabels } from "@/components/consulta-schedule-labels";
import { RequestedConsultaFilter } from "./_components/requested-consulta-filter";
import { ConsultaScheduleTools } from "@/components/consulta-schedule-tools";
import { mostCommon } from "@/lib/consulta-rounds";
import { partiesWithoutLogin } from "@/lib/services/portal-access";
import { TableTools } from "@/components/table-tools";
import { SelectionAiPrompts } from "@/components/selection-ai-prompts";
import {
  RequestedGroups,
  type RequestedGroupCard,
  type RequestedGroupStats,
} from "./_components/requested-groups";
import { RefusedItems } from "./_components/refused-items";
import { defaultPrompts, effectivePrompts } from "@/lib/ai-references";
import { getMediaAdapter } from "@/lib/integrations/openai-media";
import { SuggestInput } from "@/components/suggest-input";
import {
  BookingItemForecast,
  bookingItemCost,
} from "@/components/booking-item-forecast";
import { CellText } from "@/components/cell-text";
import { stepTouchCells, stepTouchHistory } from "@/lib/services/step-touch";
import { StepTouchHeads, StepTouchTds } from "@/components/step-touch-cells";
import { StepTouchHistoryCard } from "@/components/step-touch-history";

/*
 * Seleção de itens (docs/SUPPLIER_REQUESTS.md): duas abas.
 * - Itens: os itens dos bookings (rascunho incluído) com filtros de status,
 *   intervalo de datas, fornecedor e origem e a busca por qualquer campo;
 *   cada linha entra na cesta (uma a uma ou todas as da tela) e "Agrupar"
 *   leva os marcados, de vários fornecedores, para a aba Seleção.
 * - Seleção: o grupo para comparar e os blocos sugeridos de itens parecidos
 *   pelo nome. A Wellmix marca o escolhido e as alternativas e abre a
 *   solicitação ao fornecedor do escolhido (o booking precisa estar fechado).
 * Nada de produto, cliente ou estoque nasce aqui.
 */

const FORM = "selection-form";
/** Painel "Prompts de IA para o fornecedor" (omitido por ora; dono, 26/11/2026). */
const SHOW_AI_PROMPTS = false;
/** "Gravar e gerar com IA" espera a OpenAI (duas imagens e a ficha). */
export const maxDuration = 300;

export default async function BookingSelectionPage({
  searchParams,
}: PageProps<"/app/booking/selection">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/booking/selection");
  requireScreen(user, "booking");
  // Preço do Book: só com "Ver preço de compra" (dono, 15/11/2026;
  // docs/LINHA_DE_VISAO.md); sem ela, as colunas de preço não vão à tela.
  // A previsão de preço do Sankhya (custo por peça, sinal, venda prevista e
  // o "melhor custo") segue a mesma permissão: sai do preço.
  const seesPrice = canSeePurchasePrice(user);
  // Só a Wellmix: o login externo com a tela Booking vê só os bookings dele.
  if (!isWellmix(user)) redirect("/app/booking");
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.slice(0, 200) : "";
  const error = typeof query.error === "string" ? query.error : "";
  // Itens → Seleção → Blocos Sugeridos → Com Solicitação Aberta.
  const tab = parseSelectionTab(query.tab);
  // Sem o filtro de status (dono, 26/11/2026): o `status` de links antigos
  // não vale mais.
  const filters = { ...parseSelectionFilters(query), statuses: [] };
  const groupIds = parseGroupIds(query.ids);
  const t = await getT();
  // Seleção em andamento (dono, 26/11/2026): o rascunho do login. Com ele,
  // a aba Seleção abre nele; outra seleção espera ele ser concluído ou
  // cancelado.
  const { loadSelectionDraft } = await import("@/lib/services/selection-draft");
  const draft = await loadSelectionDraft(user).catch(() => null);
  const draftHref = draft
    ? `/app/booking/selection?tab=selection&ids=${draft.ids.join(",")}`
    : null;
  if (tab === "selection" && draft && !groupIds.length) redirect(draftHref!);
  const draftOpen =
    !!draft &&
    tab === "selection" &&
    draft.ids.length === groupIds.length &&
    draft.ids.every((id) => groupIds.includes(id));
  const blockedByDraft =
    !!draft && tab === "selection" && groupIds.length > 0 && !draftOpen;
  const restore = draftOpen ? restoreFromDraft(draft!.values) : null;
  const { canSuperviseBooks, myBookingLocks } =
    await import("@/lib/services/booking-lots");
  const [booksSupervisor, myLocks] = await Promise.all([
    canSuperviseBooks(user),
    myBookingLocks(user),
  ]);
  // Referências por IA (painel ao lado de "Gravar a escolha do grupo").
  const aiGenerated =
    typeof query.ai === "string" && /^\d{1,2}$/.test(query.ai)
      ? Number(query.ai)
      : null;
  const aiError =
    typeof query.aiError === "string" && /^[a-z_]{1,40}$/.test(query.aiError)
      ? query.aiError
      : null;
  const [result, group, fx, savedGroups, settings] = await Promise.all([
    // Itens e Blocos Sugeridos: só os itens não trabalhados dos books
    // fechados, sem o filtro de status (dono, 26/11/2026).
    // Recusados (dono, 08/12/2026): os itens recusados de todos os books
    // fechados (o book todo trabalhado já não tem trava).
    tab === "refused"
      ? listSelectionItems(user, q, {
          filters,
          refusedOnly: true,
          workable: false,
        })
      : listSelectionItems(user, q, { filters, pendingOnly: true }),
    groupIds.length
      ? listSelectionItems(user, "", { ids: groupIds, workable: true })
      : Promise.resolve(null),
    getFxRates(),
    tab !== "items" && tab !== "refused"
      ? listSelectionGroups(user)
      : Promise.resolve([]),
    getSettings(),
  ]);
  const aiDefaults = defaultPrompts(settings);
  const aiMedia = getMediaAdapter(settings);
  const containerTypes = settings.containerTypes.map((c) => ({
    code: c.code,
    capacityCbm: c.capacityCbm,
  }));
  const usd = fx.rates.USD ?? null;
  const rmb = fx.rates.RMB ?? null;
  const rmbPerUsd = usd && rmb ? usd / rmb : null;

  const errorKey = [`supplierRequests.error.${error}`, `common.${error}`].find(
    (k) => k in dictionaries.pt,
  ) as DictionaryKey | undefined;
  const errorText = !error
    ? null
    : errorKey
      ? t(errorKey)
      : fallbackError(t, error);

  const intl = t.intl;
  const num = (n: number | null, digits = 4) =>
    n === null
      ? "—"
      : n.toLocaleString(intl, { maximumFractionDigits: digits });
  const col = (k: string) =>
    t(`supplierRequests.selection.col.${k}` as DictionaryKey);
  // Célula sem o dado: "—" só nela (uma informação por coluna).
  const dash = "—";
  const listRows = result?.rows ?? [];
  const groupRows = group?.rows ?? [];
  // A tabela de comparação: na aba Seleção, o grupo; na aba Itens, a lista
  // (as abas dos blocos e das solicitações abertas não têm essa tabela).
  const rows =
    tab === "selection" ? groupRows : tab === "items" ? listRows : [];
  // 1º acesso e 1º download de cada item na Seleção (dono, 17/12/2026;
  // docs/STEP_TOUCHES.md): as duas colunas da tabela (Itens, Seleção e
  // Recusados) e, na aba Seleção, o histórico do passo dos itens do grupo.
  const touchIds = (tab === "refused" ? listRows : rows).map((r) => r.item.id);
  const [touches, touchHistory] = await Promise.all([
    touchIds.length
      ? stepTouchCells({
          user,
          subject: "booking_item",
          subjectIds: touchIds,
          stepIds: ["new-product/selection"],
        }).catch(() => null)
      : Promise.resolve(null),
    tab === "selection" && groupRows.length
      ? stepTouchHistory({
          user,
          stepId: "new-product/selection",
          subject: "booking_item",
          subjectIds: groupRows.map((r) => r.item.id),
        }).catch(() => [])
      : Promise.resolve([]),
  ]);
  const best = seesPrice ? bestCostItem(rows.map((r) => r.item)) : null;
  const blocks =
    (tab === "blocks" || tab === "requested") && result
      ? suggestBlocks(
          result.all.map((r) => ({
            item: r.item,
            supplierId: r.supplierLabel || null,
          })),
        )
      : [];
  const rowById = new Map((result?.all ?? []).map((r) => [r.item.id, r]));
  // Escolha gravada do grupo aberto: volta preenchida. Desde 08/12/2026
  // também a já enviada à Consulta (refazer a Seleção atualiza a consulta).
  const current =
    tab === "selection" && groupIds.length
      ? groupForBlock(
          groupIds,
          savedGroups
            .map((e) => e.group)
            .filter(
              (g) =>
                g.status === "saved" ||
                (g.status === "requested" && !g.demandIds?.length),
            ),
        )
      : null;
  // Os itens da Consulta desta escolha (refazer a Seleção os atualiza).
  const revisable = new Set(
    current?.status === "requested"
      ? (current.supplierRequestIds ??
          (current.supplierRequestId ? [current.supplierRequestId] : []))
      : [],
  );
  const currentConsulta =
    current?.status === "requested"
      ? (savedGroups.find((e) => e.group.id === current.id)?.request ?? null)
      : null;
  // O escolhido na tela: o do rascunho ou o da escolha gravada.
  const chosenNow = restore?.chosen ?? current?.chosenItemId ?? null;
  // Consulta conjunta (dono, 07/12/2026): para cada item do grupo, a consulta
  // aberta do Supplier e da família do book dele, que o item vai integrar.
  const jointRaw =
    tab === "selection" && groupRows.length
      ? await jointConsultasFor(user, groupRows)
      : {};
  const consultas: Record<string, JointConsultaView> = Object.fromEntries(
    Object.entries(jointRaw).map(([id, c]) => [
      id,
      {
        ...c,
        rows: c.rows.map((r) => ({
          ...r,
          statusText: t(`supplierRequests.status.${r.status}` as DictionaryKey),
        })),
      },
    ]),
  );
  const itemNames = Object.fromEntries(
    groupRows.map(({ item }) => [
      item.id,
      item.description ?? item.productName ?? item.factoryItemCode ?? item.id,
    ]),
  );
  // Blocos sugeridos com a escolha de cada um; depois, as escolhas de grupos
  // montados à mão (que não batem com nenhum bloco).
  const blockCards = blocks.map((b) => ({
    key: b.ids.join(","),
    label: b.label.join(" ") || "—",
    ids: b.ids,
    suppliers: b.suppliers as number | null,
    entry:
      savedGroups.find(
        (e) =>
          e.group ===
          groupForBlock(
            b.ids,
            savedGroups.map((x) => x.group),
          ),
      ) ?? null,
  }));
  const usedGroups = new Set(blockCards.map((c) => c.entry?.group.id));
  const cards = [
    ...blockCards,
    ...savedGroups
      .filter((e) => !usedGroups.has(e.group.id))
      .map((e) => ({
        key: e.group.id,
        label:
          e.chosen?.description ??
          e.chosen?.productName ??
          e.chosen?.factoryItemCode ??
          "—",
        ids: e.group.itemIds,
        suppliers: null as number | null,
        entry: e as (typeof savedGroups)[number] | null,
      })),
  ];
  // Blocos Sugeridos: em cima os resolvidos (esperando a solicitação),
  // depois os blocos por resolver, em cartões. Com Solicitação Aberta: os
  // que já têm solicitação, em lista compacta (uma linha por grupo).
  const cardSections = (["saved", "pending"] as const).map((key) => ({
    key,
    cards: cards.filter((c) => (c.entry?.group.status ?? "pending") === key),
  }));
  const blockCount = cardSections.reduce((n, sec) => n + sec.cards.length, 0);
  const requestedCards = cards.flatMap((c): RequestedGroupCard[] =>
    c.entry?.group.status === "requested" ? [{ ...c, entry: c.entry }] : [],
  );
  // Essa lista não depende do filtro da tela: os itens dos grupos que a
  // busca, os filtros ou o limite da lista deixaram de fora são lidos à
  // parte (só quando faltam), para a linha aberta mostrar o grupo inteiro.
  const requestedMissing =
    tab === "requested"
      ? [
          ...new Set(
            requestedCards.flatMap((c) => [...c.ids, ...c.entry.group.itemIds]),
          ),
        ].filter((id) => !rowById.has(id))
      : [];
  const requestedExtra = requestedMissing.length
    ? await listSelectionItems(user, "", { ids: requestedMissing })
    : null;
  const requestedRows = new Map(rowById);
  for (const r of requestedExtra?.all ?? []) requestedRows.set(r.item.id, r);
  const savedCount = savedGroups.filter(
    (e) => e.group.status === "saved",
  ).length;
  const savedNotice = query.saved === "1";
  const openedCount =
    typeof query.opened === "string" ? Number(query.opened) || 0 : null;
  // Book do parceiro (dono, 26/11/2026): demandas mandadas à Estratégia.
  const strategyCount =
    typeof query.strategy === "string" ? Number(query.strategy) || 0 : 0;
  const failedCount =
    typeof query.failed === "string" ? Number(query.failed) || 0 : 0;
  const why = typeof query.why === "string" ? query.why : "";
  const whyKey = `supplierRequests.error.${why}`;
  const whyText =
    failedCount && whyKey in dictionaries.pt
      ? t(whyKey as DictionaryKey)
      : null;
  // Fornecedores sem login: a solicitação aberta a eles fica parada.
  const rowSuppliers = new Map(
    rows
      .filter((r) => r.supplier)
      .map((r) => [r.supplier!.id, r.supplier!.name] as const),
  );
  const noLoginIds = await partiesWithoutLogin([...rowSuppliers.keys()]);
  const noLogin = [...noLoginIds]
    .map((id) => ({ id, name: rowSuppliers.get(id) ?? id }))
    .sort((a, b) => a.name.localeCompare(b.name));
  // Quem recusou, na aba Recusados.
  const refusedBy =
    tab === "refused"
      ? [
          ...new Set(
            listRows
              .map((r) =>
                r.item.refusedAt
                  ? r.item.refusedByUserId
                  : r.item.workedByUserId,
              )
              .filter((id): id is string => !!id),
          ),
        ]
      : [];
  const refusedNames = new Map<string, string>();
  if (refusedBy.length) {
    const { listByIds } = await import("@/lib/db/lookup");
    const { getStore } = await import("@/lib/db");
    for (const u of await listByIds(getStore(), "users", refusedBy))
      refusedNames.set(u.id, u.name);
  }
  const th =
    "border-b border-zinc-200 bg-zinc-50/80 px-2 py-2 text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap text-zinc-500";
  const td =
    "border-b border-zinc-100 px-2 py-2 align-top text-[13px] text-zinc-800";
  // Comprimento, Largura e Altura, uma coluna cada (dono, 18/11/2026), com
  // as divisórias verticais discretas da tabela do Book em volta e entre elas.
  const dimKeys = new Set<string>(SELECTION_DIMENSIONS.map((d) => d.key));
  const dimDivider = (key: string) =>
    key === "height"
      ? "border-x border-x-zinc-200/70"
      : "border-l border-l-zinc-200/70";

  const filterParams = filtersToParams(filters, q);
  // Cada aba leva os filtros; a Seleção leva também o grupo aberto.
  const tabHref = (k: SelectionTab) => {
    const p = new URLSearchParams(filterParams);
    if (k !== "items") p.set("tab", k);
    if (k === "selection" && groupIds.length) p.set("ids", groupIds.join(","));
    const qs = p.toString();
    return qs ? `/app/booking/selection?${qs}` : "/app/booking/selection";
  };
  const groupHref = (ids: string[]) => {
    const p = new URLSearchParams(filterParams);
    p.set("tab", "selection");
    p.set("ids", ids.join(","));
    return `/app/booking/selection?${p.toString()}`;
  };
  // Gestão das consultas (dono, 10/12/2026; refeita no mesmo dia: a lista
  // continua uma linha por escolha, com os números da consulta somados por
  // escolha): 1ª programação, programações, caixas, CBM e containers, e o
  // filtro pela consulta, que abre os ajustes de data e intervalo dela.
  const desk =
    tab === "requested" && requestedCards.length
      ? await consultaDesk(
          user,
          requestedCards.map((c) => c.entry),
        ).catch((error: unknown) => {
          console.error("consultaDesk", error);
          return null;
        })
      : null;
  const capacity = desk?.container?.capacityCbm ?? null;
  const requestIdsOf = (g: RequestedGroupCard["entry"]["group"]) =>
    g.supplierRequestIds?.length
      ? g.supplierRequestIds
      : g.supplierRequestId
        ? [g.supplierRequestId]
        : [];
  const groupStats = new Map<string, RequestedGroupStats>();
  for (const c of requestedCards) {
    const g = c.entry.group;
    const ids = new Set(requestIdsOf(g));
    const own = (desk?.rows ?? []).filter((r) => ids.has(r.id));
    const firsts = own
      .map((r) => r.firstDate)
      .filter((d): d is string => !!d)
      .sort();
    const cbm = own.some((r) => r.cbm !== null)
      ? own.reduce((n, r) => n + (r.cbm ?? 0), 0)
      : null;
    const cartons = own.some((r) => r.cartons !== null)
      ? own.reduce((n, r) => n + (r.cartons ?? 0), 0)
      : null;
    groupStats.set(g.id, {
      consultaNumber: own[0]?.consultaNumber ?? c.entry.request?.number ?? null,
      firstDate: firsts[0] ?? g.schedule?.firstDate ?? null,
      rounds:
        Math.max(0, ...own.map((r) => r.rounds)) ||
        (g.schedule?.items.length ?? 0),
      intervalDays:
        mostCommon(
          own.map((r) => r.intervalDays).filter((v): v is number => v !== null),
        ) ??
        g.schedule?.intervalDays ??
        null,
      cartons,
      cbm,
      containers: cbm !== null && capacity ? cbm / capacity : null,
    });
  }
  const consultaNumbers = [
    ...new Set(
      [...groupStats.values()]
        .map((s) => s.consultaNumber)
        .filter((n): n is number => n !== null),
    ),
  ].sort((x, y) => y - x);
  const consultaPick =
    typeof query.consulta === "string" &&
    consultaNumbers.includes(Number(query.consulta))
      ? Number(query.consulta)
      : null;
  const shownRequested =
    consultaPick === null
      ? requestedCards
      : requestedCards.filter(
          (c) =>
            groupStats.get(c.entry.group.id)?.consultaNumber === consultaPick,
        );
  const consultaHref = (n: number | null) => {
    const p = new URLSearchParams(filterParams);
    p.set("tab", "requested");
    if (n !== null) p.set("consulta", String(n));
    return `/app/booking/selection?${p.toString()}`;
  };
  // A consulta escolhida inteira (também os produtos de fora das escolhas):
  // os totais e os ajustes de data e intervalo de todos os itens dela.
  const pickedRows =
    consultaPick === null
      ? []
      : (desk?.rows ?? []).filter((r) => r.consultaNumber === consultaPick);
  const pickedCbm = pickedRows.reduce((n, r) => n + (r.cbm ?? 0), 0);
  const picked = pickedRows.length
    ? {
        number: consultaPick!,
        anchorId: pickedRows[0].anchorId,
        products: pickedRows.length,
        cartons: pickedRows.reduce((n, r) => n + (r.cartons ?? 0), 0),
        cbm: pickedCbm,
        containers: capacity ? pickedCbm / capacity : null,
        firstDate: mostCommon(
          pickedRows.map((r) => r.firstDate).filter((d): d is string => !!d),
        ),
        intervalDays: mostCommon(
          pickedRows
            .map((r) => r.intervalDays)
            .filter((v): v is number => v !== null),
        ),
        editable: pickedRows.some((r) => r.editable),
      }
    : null;
  const rescheduled = /^(\d{1,3})-(\d{1,3})$/.exec(
    typeof query.rescheduled === "string" ? query.rescheduled : "",
  );
  const suggestions = result
    ? searchSuggestions(
        result.all.flatMap((r) => [
          r.item.description,
          r.item.productName,
          r.item.factoryItemCode,
          r.item.material,
          r.item.packageType,
          r.supplierLabel,
          r.lot.origin,
        ]),
      )
    : [];
  const filtered =
    !!q ||
    !!filters.from ||
    !!filters.to ||
    !!filters.supplierId ||
    !!filters.origin ||
    !!filters.lotNumber;

  /**
   * Tabela dos itens. Na aba Itens (`basket`) ela só agrupa: sem "Escolher",
   * sem "Alternativa" e sem o quadro de abrir a solicitação (decisão do dono:
   * a solicitação abre só na aba Seleção, com o grupo).
   */
  // A busca da tela aparece fora das abas Seleção e Com Solicitação Aberta.
  const pageSearch = !(tab === "requested" || tab === "selection");
  const comparison = (list: SelectionRow[], basket: boolean) => {
    const costHint = (
      <p className="text-xs text-zinc-500" data-selection-cost-hint>
        {t("supplierRequests.selection.costHint")}
      </p>
    );
    const table = (
      <TableTools
        className=""
        tableClassName="min-w-0"
        // Uma busca só por tela (dono, 21/12/2026, P3): com a busca da tela
        // à vista (Itens, Blocos Sugeridos e Recusados), a tabela não tem a
        // dela; na aba Seleção, sem a busca da tela, a tabela segue com a dela.
        searchable={!pageSearch}
        data-selection-items=""
      >
        <thead>
          <tr>
            <th className={th}>
              {basket ? (
                <input
                  type="checkbox"
                  data-basket-all
                  aria-label={t("supplierRequests.selection.pickAll")}
                  title={t("supplierRequests.selection.pickAll")}
                />
              ) : null}
            </th>
            {/* Sem a coluna "Alternativa" (dono, 13/11/2026): os outros itens
                do grupo já são as alternativas do escolhido. */}
            {[
              ...(basket ? [] : ["choose"]),
              "photo",
              // Uma informação por coluna (dono, 06/12/2026): o código da
              // fábrica e a cor saem do Item; a origem, do Fornecedor; a
              // situação e a data, do Book; o Incoterm, do Preço; a caixa
              // vira Master | Inner; a embalagem sai do Material.
              "item",
              "factoryCode",
              "color",
              "supplier",
              "origin",
              "booking",
              "bookStatus",
              "bookDate",
              ...(seesPrice ? ["incoterm", "price", "priceUsd"] : []),
              "moq",
              "master",
              "inner",
              "cbm",
              // Peso da caixa master (dono, 09/12/2026).
              "cartonWeight",
              // No lugar de "Medidas (cm)": Comprimento | Largura | Altura.
              ...SELECTION_DIMENSIONS.map((d) => d.key),
              "capacity",
              "material",
              "packaging",
              "sheetQty",
              ...(seesPrice ? ["costPiece", "forecast"] : []),
              "situation",
            ].map((k) => (
              <th
                key={k}
                className={cx(th, dimKeys.has(k) && dimDivider(k))}
                data-selection-dim={dimKeys.has(k) ? k : undefined}
                title={
                  k === "cartonWeight" ? t("packing.weight.hint") : undefined
                }
              >
                <CellText max="">
                  {k === "cartonWeight"
                    ? t("packing.weight.col.carton")
                    : col(k)}
                </CellText>
              </th>
            ))}
            {/* 1º acesso e 1º download do item (dono, 17/12/2026;
                docs/STEP_TOUCHES.md), no fim da tabela. */}
            <StepTouchHeads t={t} />
          </tr>
        </thead>
        <tbody>
          {list.map(({ item, lot, supplier, supplierLabel, activeRequest }) => {
            const a = item.analysis;
            const cost = bookingItemCost(a);
            const draft = lot.status === "draft";
            // Refazer a Seleção (dono, 08/12/2026): a consulta aberta pela
            // própria escolha não trava o item (gravar atualiza a consulta).
            const busy =
              (!!activeRequest && !revisable.has(activeRequest.id)) || draft;
            const priceUsd = priceInUsd(item.price, item.currency, rmbPerUsd);
            const similar = similarQuery(item);
            // Peso da caixa master: o bruto por peça (sem ele, o líquido) ×
            // as peças da caixa; em vermelho acima do limite das Configurações.
            const piece = pieceWeightOf(item);
            const cartonKg = weightOf(piece, item.masterCartonQty);
            const heavy = overCartonLimit(
              cartonKg,
              settings.cartonWeightLimitKg,
            );
            return (
              <tr
                key={item.id}
                className={cx(
                  "transition hover:bg-brand-50/40",
                  item.id === best && "bg-emerald-50/50",
                )}
                data-selection-item={item.id}
              >
                <td className={cx(td, "text-center")}>
                  {basket ? (
                    <input
                      type="checkbox"
                      value={item.id}
                      data-basket-item
                      aria-label={`${t("supplierRequests.selection.pick")} ${item.description ?? item.factoryItemCode ?? ""}`}
                    />
                  ) : null}
                </td>
                {basket ? null : (
                  <>
                    <td className={cx(td, "text-center")}>
                      {/* Botão "Escolher" (dono, 14/11/2026): o rádio
                          `chosen` fica dentro dele, escondido; o clique marca
                          o vencedor (o destaque e o recolher dos demais são
                          do CSS) e "Gravar escolha" grava. */}
                      <label
                        className={cx(
                          "inline-flex cursor-pointer items-center justify-center rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition",
                          "border-brand-300 bg-white text-brand-700 hover:bg-brand-50",
                          "has-[:checked]:border-brand-600 has-[:checked]:bg-brand-600 has-[:checked]:text-white",
                          "has-[:disabled]:cursor-not-allowed has-[:disabled]:border-zinc-200 has-[:disabled]:bg-zinc-50 has-[:disabled]:text-zinc-400",
                          "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600",
                        )}
                        title={
                          draft
                            ? t("supplierRequests.selection.draftHint")
                            : t("colors.chooseHint")
                        }
                        data-selection-choose-button={item.id}
                      >
                        <input
                          type="radio"
                          name="chosen"
                          value={item.id}
                          disabled={busy}
                          defaultChecked={!busy && chosenNow === item.id}
                          className="peer sr-only"
                          aria-label={`${col("choose")} ${item.description ?? item.factoryItemCode ?? ""}`}
                          data-selection-choose={item.id}
                        />
                        <span className="peer-checked:hidden">
                          {t("colors.choose")}
                        </span>
                        <span className="hidden peer-checked:inline">
                          ✓ {t("colors.chosen")}
                        </span>
                      </label>
                    </td>
                  </>
                )}
                <td className={td}>
                  {item.photoDocumentId ? (
                    <a
                      href={`/api/files/${item.photoDocumentId}`}
                      target="_blank"
                      rel="noopener"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- arquivo privado servido por /api/files com sessão */}
                      <img
                        src={`/api/files/${item.photoDocumentId}`}
                        alt=""
                        loading="lazy"
                        className="h-12 w-12 rounded border border-zinc-200 object-cover"
                      />
                    </a>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>
                <td className={td}>
                  <span className="block max-w-64 min-w-44 whitespace-normal font-medium">
                    {item.description ?? item.productName ?? "—"}
                  </span>
                  {similar ? (
                    <Link
                      href={`/app/booking/selection?q=${encodeURIComponent(similar)}`}
                      className={cx(linkClass, "text-xs")}
                      data-selection-similar={item.id}
                    >
                      {t("supplierRequests.selection.similar")}
                    </Link>
                  ) : null}
                  {/* "Abrir cotação" = marcar só este item e "Agrupar para
                      seleção" (dono, 26/11/2026): abre a aba Seleção com o
                      item sozinho, para seguir com a solicitação ao
                      fornecedor. */}
                  {basket && lot.status !== "cancelled" ? (
                    <Link
                      href={groupHref([item.id])}
                      className={cx(linkClass, "ml-2 text-xs")}
                      title={t("supplierRequests.selection.openAloneHint")}
                      data-selection-invite={item.id}
                    >
                      {t("supplierRequests.selection.openAlone")}
                    </Link>
                  ) : null}
                </td>
                <td className={cx(td, "whitespace-nowrap")}>
                  <CellText>{item.factoryItemCode || dash}</CellText>
                </td>
                <td className={td}>
                  <span className="block max-w-36 whitespace-normal">
                    {item.colorAssortment || dash}
                  </span>
                </td>
                <td className={td}>
                  <span className="block max-w-40 min-w-28 whitespace-normal">
                    {supplierLabel || "—"}
                  </span>
                  {/* "Sem login" só qualifica o fornecedor: fica como selo. */}
                  {supplier && noLoginIds.has(supplier.id) ? (
                    <span data-selection-no-login={supplier.id}>
                      <Badge tone="warning">{t("portalAccess.none")}</Badge>
                    </span>
                  ) : null}
                </td>
                <td className={td}>
                  <CellText>{lot.origin || dash}</CellText>
                </td>
                <td className={cx(td, "whitespace-nowrap")}>
                  <Link
                    href={`/app/booking/lots/${lot.id}`}
                    className={linkClass}
                  >
                    nº {lot.number}
                  </Link>
                </td>
                <td className={cx(td, "whitespace-nowrap")}>
                  {lot.status !== "closed" ? (
                    <span data-selection-lot-status={lot.status}>
                      <Badge tone={draft ? "warning" : "neutral"}>
                        {t(`bookingLots.status.${lot.status}` as DictionaryKey)}
                      </Badge>
                    </span>
                  ) : (
                    t("bookingLots.status.closed")
                  )}
                </td>
                <td className={cx(td, "whitespace-nowrap")}>
                  <CellText>{formatDate(lot.bookingDate, t)}</CellText>
                </td>
                {seesPrice ? (
                  <>
                    <td className={cx(td, "whitespace-nowrap")}>
                      <CellText>{item.incoterm || dash}</CellText>
                    </td>
                    <td className={cx(td, "whitespace-nowrap tabular-nums")}>
                      <CellText>
                        {item.currency ?? ""} {num(item.price)}
                      </CellText>
                    </td>
                    <td className={cx(td, "whitespace-nowrap tabular-nums")}>
                      <CellText>
                        {priceUsd === null ? "—" : `US$ ${num(priceUsd, 3)}`}
                      </CellText>
                    </td>
                  </>
                ) : null}
                <td className={cx(td, "tabular-nums")}>
                  <CellText>{num(item.moq, 0)}</CellText>
                </td>
                <td className={cx(td, "tabular-nums")}>
                  <CellText>{num(item.masterCartonQty, 0)}</CellText>
                </td>
                <td className={cx(td, "tabular-nums")}>
                  <CellText>
                    {item.innerQty ? num(item.innerQty, 0) : dash}
                  </CellText>
                </td>
                <td className={cx(td, "tabular-nums")}>
                  <CellText>{num(item.cbmPerCarton)}</CellText>
                </td>
                <td
                  className={cx(
                    td,
                    "whitespace-nowrap tabular-nums",
                    heavy && "bg-red-50 font-semibold text-red-700",
                  )}
                  title={
                    heavy
                      ? t("packing.weight.over", {
                          limit: num(settings.cartonWeightLimitKg, 2),
                        })
                      : undefined
                  }
                  data-selection-carton-weight
                  data-weight-over={heavy || undefined}
                >
                  {cartonKg === null ? (
                    dash
                  ) : (
                    <>
                      {t("packing.weight.value", { kg: num(cartonKg, 2) })}
                      <span className="ml-1 text-[11px] font-normal text-zinc-500">
                        {t(`packing.weight.kind.${piece!.kind}`)}
                      </span>
                    </>
                  )}
                </td>
                {/* Uma medida por célula, do seu campo, com as casas gravadas;
                    sem valor, "—" só nela. A ordem da tabela lê o número da
                    célula (ausentes sempre no fim). */}
                {SELECTION_DIMENSIONS.map((d) => (
                  <td
                    key={d.key}
                    className={cx(
                      td,
                      dimDivider(d.key),
                      "whitespace-nowrap tabular-nums",
                    )}
                    data-selection-dim={d.key}
                  >
                    <CellText>{formatMeasure(item[d.field], intl)}</CellText>
                  </td>
                ))}
                <td className={cx(td, "tabular-nums")}>
                  <CellText>
                    {item.capacityMl === null && item.sizeText
                      ? item.sizeText
                      : num(item.capacityMl, 0)}
                  </CellText>
                </td>
                <td className={td}>
                  <span className="block max-w-36 whitespace-normal">
                    {item.material ?? "—"}
                  </span>
                </td>
                <td className={td}>
                  <span className="block max-w-36 whitespace-normal">
                    {item.packageType || dash}
                  </span>
                </td>
                <td className={cx(td, "tabular-nums")}>
                  <CellText>{num(sheetQuantity(item), 0)}</CellText>
                </td>
                {seesPrice ? (
                  <>
                    <td
                      className={cx(td, "whitespace-nowrap tabular-nums")}
                      data-sort={cost ?? ""}
                      data-selection-cost={item.id}
                    >
                      {cost !== null ? (
                        <span className="flex flex-col items-start gap-0.5">
                          <span className="text-sm font-semibold text-zinc-900">
                            {formatMoney(cost, "BRL", t)}
                          </span>
                          {item.id === best ? (
                            <Badge tone="success">
                              {t("supplierRequests.selection.best")}
                            </Badge>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                    <td className={td}>
                      <BookingItemForecast analysis={a} t={t} />
                    </td>
                  </>
                ) : null}
                <td className={td}>
                  {activeRequest ? (
                    <Link
                      href={`/app/supplier-requests/${activeRequest.id}`}
                      className={linkClass}
                    >
                      {t("supplierRequests.selection.inRequest", {
                        n: activeRequest.number,
                      })}
                    </Link>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>
                <StepTouchTds t={t} cells={touches?.get(item.id)} />
              </tr>
            );
          })}
        </tbody>
      </TableTools>
    );
    if (basket)
      return (
        <div className="space-y-4" data-selection-list>
          {costHint}
          {table}
        </div>
      );
    return (
      <form
        id={FORM}
        action={saveSelectionGroupAction}
        className="space-y-4"
        data-selection-form
      >
        <SelectionJointProvider
          formId={FORM}
          names={itemNames}
          consultas={consultas}
        >
          <BasketRelease formId={FORM} />
          <input type="hidden" name="filters" value={filterParams.toString()} />
          <input
            type="hidden"
            name="group"
            value={list.map((r) => r.item.id).join(",")}
          />
          {costHint}
          {currentConsulta && !restore ? (
            <Alert tone="info">
              <span data-selection-revise={currentConsulta.number}>
                {t("consultaTerms.selection.notice", {
                  n: currentConsulta.number,
                })}
              </span>
            </Alert>
          ) : null}
          {table}
          {/* Vencedor marcado: a barra com "Rever opções" e o card "Variações"
            (cores do Book do item) logo abaixo dele (dono, 14/11/2026). */}
          <SelectionVariations
            items={list.map(({ item, supplierLabel }) => ({
              id: item.id,
              name:
                item.description ??
                item.productName ??
                item.factoryItemCode ??
                item.id,
              colors: colorsOf(item.colorAssortment),
              carton: item.masterCartonQty,
              // Embalagens e variações (dono, 26/11/2026): a tabela de uma
              // linha igual ao vencedor (preço só com "Ver preço de compra").
              photo: item.photoDocumentId,
              supplier: supplierLabel,
              price: seesPrice ? item.price : null,
              currency: item.currency,
              incoterm: item.incoterm,
              priceUsd: seesPrice
                ? priceInUsd(item.price, item.currency, rmbPerUsd)
                : null,
              moq: item.moq,
              cbm:
                item.cbmPerCarton ??
                cbmFromDimensions(item.lengthCm, item.widthCm, item.heightCm),
              dims: SELECTION_DIMENSIONS.map((d) =>
                formatMeasure(item[d.field], intl),
              ) as [string, string, string],
              capacity:
                item.capacityMl === null && item.sizeText
                  ? item.sizeText
                  : num(item.capacityMl, 0),
              material: item.material,
              weight: pieceWeightOf(item),
            }))}
            weightLimit={settings.cartonWeightLimitKg}
            chosenItemId={chosenNow}
            savedColors={
              restore ? null : (current?.colorPlan?.included ?? null)
            }
            savedPacking={restore?.packing ?? current?.packing ?? null}
            draftArts={restore?.arts ?? null}
            seesPrice={seesPrice}
            packLabels={packingLabels(t)}
            labels={{
              intl,
              chosen: t("colors.chosen"),
              collapsed: t("colors.collapsed", { n: "{n}" }),
              review: t("colors.review"),
              reviewHint: t("colors.reviewHint"),
              title: t("colors.card.title"),
              hint: t("colors.card.hint"),
              include: t("colors.card.include", { color: "{color}" }),
              excluded: t("colors.card.excluded"),
              count: t("colors.card.count", { n: "{n}", total: "{total}" }),
              pieces: t("colors.card.pieces", { n: "{n}" }),
              line: t("colors.line", {
                product: "{product}",
                color: "{color}",
              }),
              cartons: t("colors.card.cartons"),
              cartonsOf: t("colors.card.cartonsOf", { color: "{color}" }),
              none: t("colors.none"),
              calc: t("colors.card.calc"),
              calcHint: t("colors.card.calcHint"),
              calcPercent: t("colors.card.calcPercent"),
              calcPick: t("colors.card.calcPick", { color: "{color}" }),
              calcCol: t("colors.card.calcCol"),
              calcNone: t("colors.card.calcNone"),
              allInclude: t("colors.card.allInclude"),
              allCalc: t("colors.card.allCalc"),
            }}
          />

          {/* Briefing da arte para a agência (dono, 17/12/2026): saiu do
            passo Embalagem e vem logo abaixo de "Variações". */}
          <div data-selection-art-brief>
            <Card title={t("selection.artBrief.title")}>
              <p className="mb-3 text-sm text-zinc-600">
                {t("selection.artBrief.hint")}
              </p>
              <Textarea
                name="artBrief"
                rows={5}
                maxLength={8000}
                placeholder={t("selection.artBrief.placeholder")}
                defaultValue={
                  restore?.artBrief ?? current?.artBrief ?? undefined
                }
                data-selection-art-brief-text
              />
            </Card>
          </div>

          {/* A escolha em cima e os prompts de IA logo abaixo: cada cartão ocupa
            a largura toda da área de conteúdo (pedido do dono, 13/11/2026). */}
          <div className="space-y-4" data-selection-choice-cards>
            <Card title={t("supplierRequests.selection.form.title")}>
              <p className="mb-3 text-sm text-zinc-600">
                {t("supplierRequests.selection.form.body")}
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                <SelectionQuantity
                  label={t("supplierRequests.selection.form.quantity")}
                  hint={t("supplierRequests.selection.form.quantityHint")}
                  scheduledHint={t("purchaseRounds.form.quantityOff")}
                  defaultQuantity={
                    restore ? restore.quantity : (current?.quantity ?? null)
                  }
                  schedule={
                    restore ? restore.schedule : (current?.schedule ?? null)
                  }
                  chosenItemId={chosenNow}
                  cartonWeightLimit={{
                    kg: settings.cartonWeightLimitKg,
                    block: settings.cartonWeightLimitMode === "block",
                  }}
                  containerTypes={containerTypes}
                  items={list.map(({ item }) => ({
                    id: item.id,
                    masterCartonQty: item.masterCartonQty,
                    cbmPerCarton:
                      item.cbmPerCarton ??
                      cbmFromDimensions(
                        item.lengthCm,
                        item.widthCm,
                        item.heightCm,
                      ),
                    sheetQty: sheetQuantity(item),
                    colors: colorsOf(item.colorAssortment),
                    // "Resultado da programação" (dono, 15/11/2026): a caixa
                    // inner e o peso líquido do Book, que é por peça (kg); o
                    // bruto (G.W./PC, 16/11/2026) também.
                    innerQty: item.innerQty,
                    netWeight: {
                      value: item.netWeightPcKg,
                      unit: "kg",
                      basis: "piece" as const,
                    },
                    grossWeight: {
                      value: item.grossWeightPcKg,
                      unit: "kg",
                      basis: "piece" as const,
                    },
                  }))}
                  savedColors={
                    restore ? null : (current?.colorPlan?.included ?? null)
                  }
                  colorLabels={{
                    title: t("colors.preview.title"),
                    hint: t("colors.preview.hint"),
                    single: t("colors.preview.single"),
                    round: t("colors.preview.round", {
                      n: "{n}",
                      date: "{date}",
                    }),
                    subtotal: t("colors.preview.subtotal"),
                    total: t("colors.preview.total"),
                    color: t("colors.preview.color"),
                    pieces: t("colors.preview.pieces"),
                    cartons: t("colors.preview.cartons"),
                    adjust: t("colors.adjust", {
                      pieces: "{pieces}",
                      where: "{where}",
                      carton: "{carton}",
                      down: "{down}",
                      up: "{up}",
                    }),
                    adjustWhere: t("colors.adjustWhere", { n: "{n}" }),
                    none: t("colors.none"),
                    custom: t("colors.card.custom"),
                    reset: t("colors.card.reset"),
                    cbm: t("colors.preview.cbm"),
                    containers: t("colors.preview.containers", {
                      container: "{container}",
                    }),
                    occupancy: t("colors.preview.occupancy", {
                      container: "{container}",
                    }),
                  }}
                  savedCartons={
                    restore ? restore.cartons : savedCartonsOf(current, list)
                  }
                  gen={generateLabels(t)}
                  labels={purchaseScheduleLabels(t, intl)}
                />
                <div className="md:col-span-3">
                  <Field
                    label={t("supplierRequests.selection.form.needs")}
                    hint={t("supplierRequests.selection.form.needsHint")}
                  >
                    <Textarea
                      name="needs"
                      rows={3}
                      maxLength={4000}
                      defaultValue={
                        restore?.needs ?? current?.needs ?? undefined
                      }
                      data-selection-needs
                    />
                  </Field>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <SubmitButton
                  pendingText={t("supplierRequests.selection.form.pending")}
                  data-selection-submit
                >
                  {t("supplierRequests.selection.form.submit")}
                </SubmitButton>
                {/* Rascunho automático da seleção em andamento. */}
                <SelectionDraftAutosave
                  ids={groupIds.length ? groupIds : list.map((r) => r.item.id)}
                  restored={draftOpen}
                  savedText={t("selectionDraft.saved", { time: "{time}" })}
                />
              </div>
            </Card>
            {/* "Prompts de IA para o fornecedor" fora da tela por ora (dono,
              26/11/2026): o painel e a geração continuam no código e voltam
              com `SHOW_AI_PROMPTS`. */}
            {SHOW_AI_PROMPTS ? (
              <SelectionAiPrompts
                prompts={effectivePrompts(current?.aiPrompts, aiDefaults)}
                assets={current?.aiAssets}
                mode={aiMedia.mode}
                models={{ image: aiMedia.imageModel, text: aiMedia.textModel }}
                generated={aiGenerated}
                error={aiError}
                t={t}
              />
            ) : null}
          </div>
          <JointConsultaPanel
            formId={FORM}
            consultas={consultas}
            composition={compositionLabels(t)}
            labels={{
              title: t("jointConsulta.title", { n: "{n}" }),
              hint: t("jointConsulta.hint"),
              none: t("jointConsulta.none"),
              open: t("jointConsulta.open"),
              product: t("jointConsulta.product"),
              situation: t("jointConsulta.situation"),
              pieces: t("jointConsulta.pieces"),
              cartons: t("jointConsulta.cartons"),
              cbm: t("jointConsulta.cbm"),
              intl,
            }}
          />
        </SelectionJointProvider>
      </form>
    );
  };

  return (
    <>
      <PageHeader
        t={t}
        title={t("supplierRequests.selection.title")}
        subtitle={t("supplierRequests.selection.subtitle")}
        actions={
          <>
            <LinkButton href="/app/booking">
              {t("bookingLots.backToList")}
            </LinkButton>
            <LinkButton href="/app/supplier-requests">
              {t("nav.supplierRequests")}
            </LinkButton>
          </>
        }
      />
      {errorText ? (
        <div className="mb-3">
          <Alert tone="danger">{errorText}</Alert>
        </div>
      ) : null}
      {/* O analista só trabalha itens dos books travados para ele (dono,
          25/11/2026): sem nenhum, a lista vem vazia e o aviso leva aos Books. */}
      {!booksSupervisor && !myLocks.length ? (
        <div className="mb-3" data-selection-no-lock>
          <Alert tone="warning">
            {t("bookWork.selection.noLock")}{" "}
            <Link href="/app/booking" className={linkClass}>
              {t("bookWork.selection.goBooks")}
            </Link>
          </Alert>
        </div>
      ) : null}
      {savedNotice ? (
        <div className="mb-3" data-selection-saved>
          <Alert tone="success">{t("supplierRequests.selection.saved")}</Alert>
        </div>
      ) : null}
      {draft && tab !== "selection" ? (
        <div
          className="mb-3 flex flex-wrap items-center gap-2"
          data-selection-draft-banner={draft.ids.length}
        >
          <Alert tone="info">
            {t("selectionDraft.banner", { n: draft.ids.length })}{" "}
            <Link href={draftHref!} className={linkClass}>
              {t("selectionDraft.continue")}
            </Link>
          </Alert>
          <form action={cancelSelectionDraftAction}>
            <input type="hidden" name="next" value={tabHref(tab)} />
            <SubmitButton
              variant="ghost"
              title={t("selectionDraft.cancelHint")}
              data-selection-draft-cancel
            >
              {t("selectionDraft.cancel")}
            </SubmitButton>
          </form>
        </div>
      ) : null}
      {draftOpen && query.saved !== "1" ? (
        <div className="mb-3" data-selection-draft-restored>
          <Alert tone="info">{t("selectionDraft.restored")}</Alert>
        </div>
      ) : null}
      {query.cancelled === "1" ? (
        <div className="mb-3" data-selection-draft-cancelled>
          <Alert tone="success">{t("selectionDraft.cancelled")}</Alert>
        </div>
      ) : null}
      {strategyCount ? (
        <div className="mb-3" data-selection-strategy={strategyCount}>
          <Alert tone="success">
            {t("supplierRequests.selection.toStrategy", { n: strategyCount })}{" "}
            {canOpenLink(user, "purchaseStrategy") ? (
              <Link href="/app/purchase-strategy" className={linkClass}>
                {t("supplierRequests.selection.toStrategyLink")}
              </Link>
            ) : null}
          </Alert>
        </div>
      ) : null}
      {openedCount !== null ? (
        <div className="mb-3" data-selection-opened={openedCount}>
          <Alert tone={failedCount ? "warning" : "success"}>
            {t("supplierRequests.selection.opened", { n: openedCount })}
            {failedCount
              ? ` ${t("supplierRequests.selection.openFailed", { n: failedCount })}${whyText ? ` ${whyText}` : ""}`
              : ""}
          </Alert>
        </div>
      ) : null}
      {noLogin.length ? (
        <div className="mb-3">
          <SupplierNoLoginAlert
            suppliers={noLogin}
            canCreate={isAdmin(user)}
            t={t}
            title="supplierRequests.noLogin.selection"
          />
        </div>
      ) : null}
      {result === null ? (
        <Alert tone="warning">
          {t("supplierRequests.selection.schemaMissing")}
        </Alert>
      ) : (
        <div className="space-y-4">
          {/* Quatro abas numa linha; na tela estreita, a linha rola de lado. */}
          <div className="overflow-x-auto">
            <nav
              className="flex w-max min-w-full gap-1 border-b border-zinc-200"
              data-selection-tabs
            >
              {SELECTION_TABS.map((k) => (
                <Link
                  key={k}
                  href={tabHref(k)}
                  className={cx(
                    "-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold transition",
                    tab === k
                      ? "border-brand-600 text-brand-700"
                      : "border-transparent text-zinc-500 hover:text-zinc-800",
                  )}
                  aria-current={tab === k ? "page" : undefined}
                  data-selection-tab={k}
                >
                  {t(`supplierRequests.selection.tab.${k}` as DictionaryKey)}
                </Link>
              ))}
            </nav>
          </div>

          {/* Os filtros valem para Itens e Blocos Sugeridos. A Seleção é a aba
              de trabalho de uma seleção já definida (dono, 26/11/2026) e a
              lista Com Solicitação Aberta não depende deles. */}
          {!pageSearch ? null : (
            <Card>
              <form method="get" className="space-y-3" data-selection-search>
                {tab !== "items" ? (
                  <input type="hidden" name="tab" value={tab} />
                ) : null}
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-64 flex-1">
                    <Field label={t("supplierRequests.selection.search")}>
                      <SuggestInput
                        name="q"
                        type="search"
                        defaultValue={q}
                        options={suggestions}
                        placeholder={t(
                          "supplierRequests.selection.searchPlaceholder",
                        )}
                        maxLength={200}
                      />
                    </Field>
                    <LiveSearch />
                  </div>
                  <Field label={t("supplierRequests.selection.filter.period")}>
                    <DateRangePicker
                      from={filters.from}
                      to={filters.to}
                      locale={t.intl}
                      labels={{
                        placeholder: t(
                          "supplierRequests.selection.filter.anyDate",
                        ),
                        apply: t("supplierRequests.selection.filter.apply"),
                        clear: t(
                          "supplierRequests.selection.filter.clearDates",
                        ),
                        last7: t("supplierRequests.selection.filter.last7"),
                        last30: t("supplierRequests.selection.filter.last30"),
                        thisMonth: t(
                          "supplierRequests.selection.filter.thisMonth",
                        ),
                        lastMonth: t(
                          "supplierRequests.selection.filter.lastMonth",
                        ),
                        previous: t(
                          "supplierRequests.selection.filter.previous",
                        ),
                        next: t("supplierRequests.selection.filter.next"),
                      }}
                    />
                  </Field>
                  <Field
                    label={t("supplierRequests.selection.filter.supplier")}
                  >
                    <Select
                      search
                      name="supplier"
                      defaultValue={filters.supplierId ?? ""}
                      data-auto-submit
                      data-selection-filter-supplier
                    >
                      <option value="">
                        {t("supplierRequests.selection.filter.all")}
                      </option>
                      {result.suppliers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t("supplierRequests.selection.filter.origin")}>
                    <Select
                      search
                      name="origin"
                      defaultValue={filters.origin ?? ""}
                      data-auto-submit
                      data-selection-filter-origin
                    >
                      <option value="">
                        {t("supplierRequests.selection.filter.all")}
                      </option>
                      {result.origins.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {/* Nº do book (dono, 26/11/2026): trabalhar um book inteiro. */}
                  <Field label={t("supplierRequests.selection.filter.book")}>
                    <Select
                      search
                      name="book"
                      defaultValue={
                        filters.lotNumber ? String(filters.lotNumber) : ""
                      }
                      data-auto-submit
                      data-selection-filter-book
                    >
                      <option value="">
                        {t("supplierRequests.selection.filter.all")}
                      </option>
                      {result.books.map((b) => (
                        <option key={b.number} value={b.number}>
                          {t(
                            tab === "refused"
                              ? "selectionRefuse.bookOption"
                              : "supplierRequests.selection.filter.bookOption",
                            {
                              n: b.number,
                              supplier: b.supplier || "—",
                              pending: b.pending,
                            },
                          )}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-zinc-500">
                    {tab === "refused"
                      ? t("selectionRefuse.filterHint")
                      : t("supplierRequests.selection.filter.pendingOnly")}
                  </span>
                  <span className="ml-auto flex gap-2">
                    <SubmitButton variant="secondary">
                      {t("supplierRequests.selection.filter")}
                    </SubmitButton>
                    {filtered ? (
                      <LinkButton
                        href={
                          tab === "items"
                            ? "/app/booking/selection"
                            : `/app/booking/selection?tab=${tab}`
                        }
                        variant="ghost"
                      >
                        {t("supplierRequests.selection.clear")}
                      </LinkButton>
                    ) : null}
                  </span>
                </div>
                <AutoSubmit />
              </form>
              <p className="mt-2 text-xs text-zinc-500" data-selection-count>
                {result.total > listRows.length
                  ? t("supplierRequests.selection.truncated", {
                      shown: listRows.length,
                      n: result.total,
                    })
                  : t("supplierRequests.selection.count", { n: result.total })}
              </p>
            </Card>
          )}

          {tab === "items" ? (
            listRows.length ? (
              <>
                <p className="text-sm text-zinc-600">
                  {t("supplierRequests.selection.pickHint")}
                </p>
                {comparison(listRows, true)}
                <SelectionBasket
                  pageKey={filterParams.toString()}
                  labels={{
                    count: t("supplierRequests.selection.basket.count"),
                    group: t("supplierRequests.selection.basket.group"),
                    clear: t("supplierRequests.selection.basket.clear"),
                    limit: t("supplierRequests.selection.basket.limit"),
                  }}
                  // Recusar na Seleção (dono, 08/12/2026): os marcados vão
                  // para a aba Recusados.
                  refuseLabels={{
                    action: t("selectionRefuse.action"),
                    pending: t("selectionRefuse.pending"),
                    ask: t("selectionRefuse.ask"),
                    offline: t("bookingLots.bulk.offline"),
                  }}
                />
              </>
            ) : (
              <Empty>
                {filtered
                  ? t("supplierRequests.selection.empty")
                  : t("supplierRequests.selection.noItems")}
              </Empty>
            )
          ) : tab === "selection" ? (
            blockedByDraft ? (
              // Outra seleção em andamento: conclui ou cancela antes.
              <div className="space-y-3" data-selection-draft-blocked>
                <Alert tone="warning">
                  {t("selectionDraft.blocked", { n: draft!.ids.length })}
                </Alert>
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={draftHref!} data-selection-draft-continue>
                    {t("selectionDraft.continue")}
                  </LinkButton>
                  <form action={cancelSelectionDraftAction}>
                    <input
                      type="hidden"
                      name="next"
                      value={groupHref(groupIds)}
                    />
                    <SubmitButton
                      variant="secondary"
                      title={t("selectionDraft.cancelHint")}
                      data-selection-draft-cancel
                    >
                      {t("selectionDraft.cancel")}
                    </SubmitButton>
                  </form>
                </div>
              </div>
            ) : groupIds.length ? (
              <>
                <Card
                  title={t("supplierRequests.selection.group.title", {
                    n: groupRows.length,
                    suppliers: new Set(
                      groupRows.map((r) => r.supplierLabel || r.item.id),
                    ).size,
                  })}
                >
                  <div data-selection-group-view={groupRows.length}>
                    {groupRows.length ? (
                      comparison(groupRows, false)
                    ) : (
                      <Empty>
                        {t("supplierRequests.selection.group.empty")}
                      </Empty>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <Link href={tabHref("items")} className={linkClass}>
                      {t("supplierRequests.selection.group.back")}
                    </Link>
                    {/* Cancelar: o rascunho some e a seleção fica livre. */}
                    <form action={cancelSelectionDraftAction}>
                      <SubmitButton
                        variant="ghost"
                        title={t("selectionDraft.cancelHint")}
                        data-selection-draft-cancel-this
                      >
                        {t("selectionDraft.cancelThis")}
                      </SubmitButton>
                    </form>
                  </div>
                </Card>
                {/* Histórico do passo Seleção (dono, 17/12/2026;
                  docs/STEP_TOUCHES.md): a 1ª vez de cada login em cada item
                  do grupo, com o nome do item. */}
                {groupRows.length ? (
                  <StepTouchHistoryCard
                    t={t}
                    entries={touchHistory}
                    nameOf={(e) => itemNames[e.subjectId]}
                  />
                ) : null}
              </>
            ) : (
              // Sem grupo aberto: os caminhos para abrir um.
              <div className="space-y-3" data-selection-group-none>
                <Empty>{t("supplierRequests.selection.groupNone")}</Empty>
                <div className="flex flex-wrap justify-center gap-2">
                  <LinkButton href={tabHref("blocks")}>
                    {t("supplierRequests.selection.tab.blocks")}
                  </LinkButton>
                  <LinkButton href={tabHref("items")}>
                    {t("supplierRequests.selection.tab.items")}
                  </LinkButton>
                </div>
              </div>
            )
          ) : tab === "blocks" ? (
            <>
              <span id="blocks" className="block scroll-mt-24" />
              <Card title={t("supplierRequests.selection.blocks.title")}>
                <p className="mb-3 text-sm text-zinc-600">
                  {t("supplierRequests.selection.blocks.hint")}
                </p>
                {blockCount ? (
                  <form
                    action={openGroupRequestsAction}
                    data-selection-open-form
                  >
                    <input
                      type="hidden"
                      name="filters"
                      value={filterParams.toString()}
                    />
                    <div
                      className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3"
                      data-selection-open-bar={savedCount}
                    >
                      <span className="mr-auto text-sm text-zinc-700">
                        {savedCount
                          ? t("supplierRequests.selection.open.ready", {
                              n: savedCount,
                            })
                          : t("supplierRequests.selection.open.none")}
                      </span>
                      <SubmitButton
                        name="scope"
                        value="marked"
                        variant="secondary"
                        disabled={!savedCount}
                        pendingText={t(
                          "supplierRequests.selection.form.pending",
                        )}
                        data-selection-open-marked
                      >
                        {t("supplierRequests.selection.open.marked")}
                      </SubmitButton>
                      <SubmitButton
                        name="scope"
                        value="all"
                        disabled={!savedCount}
                        pendingText={t(
                          "supplierRequests.selection.form.pending",
                        )}
                        data-selection-open-all
                      >
                        {t("supplierRequests.selection.open.all", {
                          n: savedCount,
                        })}
                      </SubmitButton>
                    </div>
                    <div className="space-y-5" data-selection-blocks>
                      {cardSections.map((section) =>
                        section.cards.length ? (
                          <section
                            key={section.key}
                            data-selection-section={section.key}
                          >
                            <h3 className="mb-2 text-sm font-semibold text-zinc-800">
                              {t(
                                `supplierRequests.selection.section.${section.key}`,
                                { n: section.cards.length },
                              )}
                            </h3>
                            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                              {section.cards.map((b) => {
                                const g = b.entry?.group ?? null;
                                const saved = g?.status === "saved";
                                // O ganhador primeiro, para aparecer sempre.
                                const ids = g
                                  ? [
                                      g.chosenItemId,
                                      ...b.ids.filter(
                                        (i) => i !== g.chosenItemId,
                                      ),
                                    ]
                                  : b.ids;
                                return (
                                  <div
                                    key={b.key}
                                    className={cx(
                                      "min-w-0 rounded-xl border p-3",
                                      g
                                        ? "border-emerald-300 bg-emerald-50/40"
                                        : "border-zinc-200",
                                    )}
                                    data-selection-block={b.ids.length}
                                    data-selection-resolved={
                                      g?.status ?? undefined
                                    }
                                  >
                                    <div className="mb-2 flex flex-wrap items-center gap-2">
                                      {saved ? (
                                        <input
                                          type="checkbox"
                                          name="groups"
                                          value={g!.id}
                                          defaultChecked
                                          className="h-5 w-5"
                                          aria-label={t(
                                            "supplierRequests.selection.open.mark",
                                          )}
                                          data-selection-group-mark={g!.id}
                                        />
                                      ) : null}
                                      <span className="font-semibold capitalize text-zinc-900">
                                        {b.label}
                                      </span>
                                      <Badge tone="info">
                                        {b.suppliers === null
                                          ? t(
                                              "supplierRequests.selection.blocks.sizeManual",
                                              { n: b.ids.length },
                                            )
                                          : t(
                                              "supplierRequests.selection.blocks.size",
                                              {
                                                n: b.ids.length,
                                                suppliers: b.suppliers,
                                              },
                                            )}
                                      </Badge>
                                      {saved ? (
                                        <Badge tone="success">
                                          {t(
                                            "supplierRequests.selection.resolved",
                                          )}
                                        </Badge>
                                      ) : null}
                                    </div>
                                    <ul className="mb-3 space-y-1 text-[13px] text-zinc-700">
                                      {ids.slice(0, 6).map((id) => {
                                        const item =
                                          rowById.get(id)?.item ??
                                          (b.entry?.chosen?.id === id
                                            ? b.entry.chosen
                                            : null);
                                        if (!item) return null;
                                        const winner = g?.chosenItemId === id;
                                        const usdPrice = priceInUsd(
                                          item.price,
                                          item.currency,
                                          rmbPerUsd,
                                        );
                                        // Tudo dentro do card (dono, 15/11/2026: o
                                        // preço do escolhido vazava da borda): o
                                        // item, o fornecedor e o preço numa linha,
                                        // que encolhe com reticências; no escolhido,
                                        // o resumo (peças, programações, cores)
                                        // embaixo, quebrando a linha.
                                        return (
                                          <li
                                            key={id}
                                            className={cx(
                                              winner &&
                                                "rounded-md bg-emerald-100 px-1.5 py-1 font-semibold text-emerald-900",
                                            )}
                                            data-selection-winner={
                                              winner || undefined
                                            }
                                          >
                                            <div className="flex items-center gap-2">
                                              <span className="min-w-0 flex-1 truncate">
                                                {winner ? "✓ " : ""}
                                                {item.description ??
                                                  item.productName ??
                                                  "—"}
                                              </span>
                                              <span
                                                className={cx(
                                                  "min-w-0 max-w-[45%] truncate",
                                                  winner
                                                    ? "font-medium"
                                                    : "text-zinc-500",
                                                )}
                                              >
                                                {rowById.get(id)
                                                  ?.supplierLabel || "—"}
                                              </span>
                                              <span className="min-w-20 shrink-0 text-right whitespace-nowrap tabular-nums">
                                                {usdPrice === null || !seesPrice
                                                  ? "—"
                                                  : `US$ ${num(usdPrice, 3)}`}
                                              </span>
                                            </div>
                                            {winner ? (
                                              <p
                                                className="mt-0.5 text-xs [overflow-wrap:anywhere]"
                                                data-selection-winner-summary
                                              >
                                                {t(
                                                  "supplierRequests.selection.winner",
                                                  {
                                                    qty: g!.quantity.toLocaleString(
                                                      intl,
                                                    ),
                                                  },
                                                )}
                                                {g!.schedule?.items.length
                                                  ? ` · ${t(
                                                      "purchaseRounds.summary.short",
                                                      {
                                                        rounds:
                                                          g!.schedule.items
                                                            .length,
                                                        days: g!.schedule
                                                          .intervalDays,
                                                      },
                                                    )}`
                                                  : null}
                                                {g!.colorPlan?.rows.length
                                                  ? ` · ${t("colors.byColor")}: ${g!.colorPlan.rows
                                                      .map(
                                                        (r) =>
                                                          `${r.color} ${r.quantity.toLocaleString(intl)}`,
                                                      )
                                                      .join(", ")}`
                                                  : null}
                                              </p>
                                            ) : null}
                                          </li>
                                        );
                                      })}
                                      {ids.length > 6 ? (
                                        <li className="text-xs text-zinc-500">
                                          {t(
                                            "supplierRequests.selection.blocks.more",
                                            {
                                              n: ids.length - 6,
                                            },
                                          )}
                                        </li>
                                      ) : null}
                                    </ul>
                                    <LinkButton
                                      href={groupHref(b.ids)}
                                      data-selection-block-open
                                    >
                                      {g
                                        ? t(
                                            "supplierRequests.selection.blocks.reopen",
                                          )
                                        : t(
                                            "supplierRequests.selection.blocks.open",
                                          )}
                                    </LinkButton>
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        ) : null,
                      )}
                    </div>
                  </form>
                ) : blockCards.length ? (
                  // Os blocos dos filtros já têm solicitação aberta: estão
                  // na outra aba.
                  <div
                    className="space-y-3"
                    data-selection-blocks-requested={blockCards.length}
                  >
                    <Empty>
                      {t("supplierRequests.selection.blocks.allRequested")}
                    </Empty>
                    <div className="flex justify-center">
                      <LinkButton href={tabHref("requested")}>
                        {t("supplierRequests.selection.tab.requested")}
                      </LinkButton>
                    </div>
                  </div>
                ) : (
                  <Empty>{t("supplierRequests.selection.blocks.empty")}</Empty>
                )}
              </Card>
            </>
          ) : tab === "refused" ? (
            <Card>
              <RefusedItems
                t={t}
                rows={listRows}
                total={result.total}
                userNames={refusedNames}
                filtered={filtered}
                touches={touches}
              />
            </Card>
          ) : (
            <>
              <span id="requested" className="block scroll-mt-24" />
              {rescheduled ? (
                <Alert tone="success">
                  {t("consultaSchedule.saved", {
                    n: rescheduled[1],
                    single: rescheduled[2],
                  })}
                </Alert>
              ) : null}
              <Card>
                {requestedCards.length ? (
                  <section data-selection-section="requested">
                    <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
                      <h3 className="text-sm font-semibold text-zinc-800">
                        {t("supplierRequests.selection.section.requested", {
                          n: shownRequested.length,
                        })}
                      </h3>
                      {consultaNumbers.length ? (
                        <RequestedConsultaFilter
                          label={t("consultaDesk.filter")}
                          value={
                            consultaPick === null ? "" : String(consultaPick)
                          }
                          options={[
                            {
                              value: "",
                              label: t("consultaDesk.all"),
                              href: consultaHref(null),
                            },
                            ...consultaNumbers.map((n) => ({
                              value: String(n),
                              label: t("consultaDesk.consultaN", { n }),
                              href: consultaHref(n),
                            })),
                          ]}
                        />
                      ) : null}
                    </div>
                    {picked ? (
                      <div
                        className="mb-3 grid gap-2"
                        data-consulta-picked={picked.number}
                      >
                        <p className="text-sm text-zinc-700">
                          <Link
                            href={`/app/supplier-requests/${picked.anchorId}`}
                            className={linkClass}
                          >
                            {t("consultaDesk.consultaN", { n: picked.number })}
                          </Link>
                          {": "}
                          <span data-consulta-picked-summary>
                            {t("consultaDesk.summary", {
                              n: picked.products,
                              cartons: picked.cartons.toLocaleString(t.intl),
                              cbm: picked.cbm.toLocaleString(t.intl, {
                                maximumFractionDigits: 2,
                              }),
                            })}
                            {picked.containers !== null
                              ? ` · ${t("consultaDesk.containersN", {
                                  n: picked.containers.toLocaleString(t.intl, {
                                    maximumFractionDigits: 2,
                                  }),
                                  type: desk?.container?.code ?? "",
                                })}`
                              : ""}
                          </span>
                        </p>
                        {picked.editable &&
                        can(user, "supplierRequest.decide") ? (
                          <ConsultaScheduleTools
                            anchorId={picked.anchorId}
                            back={consultaHref(picked.number)}
                            firstDate={picked.firstDate}
                            intervalDays={picked.intervalDays}
                            labels={consultaScheduleLabels(t)}
                          />
                        ) : null}
                      </div>
                    ) : consultaNumbers.length &&
                      can(user, "supplierRequest.decide") ? (
                      <p className="mb-2 text-xs text-zinc-500">
                        {t("consultaDesk.pickToAdjust")}
                      </p>
                    ) : null}
                    <RequestedGroups
                      t={t}
                      cards={shownRequested}
                      stats={groupStats}
                      containerCode={desk?.container?.code ?? null}
                      rows={requestedRows}
                      rmbPerUsd={rmbPerUsd}
                      hrefOf={groupHref}
                      canOpenOrders={canOpenLink(user, "orders")}
                      canOpenStrategy={canOpenLink(user, "purchaseStrategy")}
                      showPrice={seesPrice}
                    />
                  </section>
                ) : (
                  <Empty>
                    {t("supplierRequests.selection.requestedEmpty")}
                  </Empty>
                )}
              </Card>
            </>
          )}
        </div>
      )}
    </>
  );
}

/**
 * Caixas por cor da escolha gravada, quando foram digitadas (plano
 * `custom`): as peças de cada cor ÷ as peças por caixa master do vencedor.
 */
function savedCartonsOf(
  group:
    | {
        chosenItemId: string;
        colorPlan?: ColorPlan | null;
        packing?: SelectionPacking | null;
      }
    | null
    | undefined,
  list: SelectionRow[],
): Record<string, number> | null {
  // Embalagens e variações: as caixas de cada combinação, da caixa final.
  const packing = group?.packing;
  if (packing) {
    if (!packing.custom) return null;
    const per =
      packing.carton ??
      list.find((r) => r.item.id === group!.chosenItemId)?.item.masterCartonQty;
    if (!per || per < 1) return null;
    return Object.fromEntries(
      packing.lines.map((l) => [l.key, Math.round(l.quantity / per)]),
    );
  }
  const plan = group?.colorPlan;
  if (!plan?.custom) return null;
  const per = list.find((r) => r.item.id === group!.chosenItemId)?.item
    .masterCartonQty;
  if (!per || per < 1) return null;
  return Object.fromEntries(
    plan.rows.map((r) => [r.color, Math.round(r.quantity / per)]),
  );
}

/** Textos do card de embalagens e variações (chaves `packing.*`). */
function packingLabels(t: Translate) {
  const col = (k: string) =>
    t(`supplierRequests.selection.col.${k}` as DictionaryKey);
  return {
    alter: t("packing.alter"),
    alterHint: t("packing.alterHint"),
    alteredTitle: t("packing.altered.title"),
    undo: t("packing.undo"),
    add: t("packing.add"),
    addHint: t("packing.addHint"),
    packsTitle: t("packing.packs.title"),
    colUnits: t("packing.col.units"),
    remove: t("packing.remove"),
    packName: t("packing.packName", { n: "{n}" }),
    parentAltered: t("packing.parent.altered", { n: "{n}" }),
    parentItem: t("packing.parent.item"),
    errorUnits: t("packing.error.units"),
    errorDivide: t("packing.error.divide", { n: "{n}", carton: "{carton}" }),
    errorRepeat: t("packing.error.repeat"),
    errorCarton: t("packing.error.carton"),
    optionUnit: t("packing.option.unit"),
    optionPack: t("packing.option.pack", { n: "{n}" }),
    perCarton: t("packing.option.perCarton", { n: "{n}" }),
    mix: t("packing.mix"),
    mixHint: t("packing.mixHint"),
    variationAdd: t("packing.variation.add"),
    variationPlaceholder: t("packing.variation.placeholder"),
    variationRemove: t("packing.variation.remove"),
    variationCustom: t("packing.variation.custom"),
    variationRepeat: t("packing.variation.repeat"),
    variationsHint: t("packing.variations.hint"),
    count: t("packing.count", { n: "{n}" }),
    cellCartonsOf: t("packing.cell.cartonsOf", { combo: "{combo}" }),
    cellUnits: t("packing.cell.units", { n: "{n}" }),
    art: t("packing.art"),
    artAdd: t("packing.art.add", { combo: "{combo}" }),
    artRemove: t("packing.art.remove"),
    artRow: t("packing.art.row"),
    artUploading: t("packing.art.uploading"),
    artFailed: t("packing.art.failed"),
    combo: t("packing.combo", { variation: "{variation}", pack: "{pack}" }),
    unitOnly: t("packing.unitOnly"),
    bookCarton: t("packing.bookCarton", { n: "{n}" }),
    priceCol: t("packing.price.col"),
    priceHint: t("packing.price.hint", { price: "{price}" }),
    priceOf: t("packing.price.of", { variation: "{variation}" }),
    priceError: t("packing.price.error"),
    pantoneCol: t("packing.pantone.col"),
    pantoneHint: t("packing.pantone.hint"),
    pantoneOf: t("packing.pantone.of", { variation: "{variation}" }),
    pantonePlaceholder: t("packing.pantone.placeholder"),
    displayLabel: t("packing.display.label"),
    displayHint: t("packing.display.hint"),
    col: {
      photo: col("photo"),
      item: col("item"),
      supplier: col("supplier"),
      price: col("price"),
      priceUsd: col("priceUsd"),
      moq: col("moq"),
      box: col("box"),
      cbm: col("cbm"),
      length: col("length"),
      width: col("width"),
      height: col("height"),
      capacity: col("capacity"),
      material: col("material"),
    },
    weight: {
      carton: t("packing.weight.col.carton"),
      pack: t("packing.weight.col.pack"),
      gross: t("packing.weight.kind.gross"),
      net: t("packing.weight.kind.net"),
      value: t("packing.weight.value", { kg: "{kg}" }),
      book: t("packing.weight.book", { kg: "{kg}" }),
      hint: t("packing.weight.hint"),
      over: t("packing.weight.over", { limit: "{limit}" }),
    },
  };
}

/**
 * A seleção em andamento como estava (rascunho; dono, 26/11/2026): o
 * escolhido, a quantidade, a programação, o que a Wellmix precisa, as
 * embalagens e variações e as caixas digitadas por combinação.
 */
function restoreFromDraft(values: Record<string, string[]>) {
  const one = (key: string) => values[key]?.[0] ?? null;
  const chosen = one("chosen");
  const form = new FormData();
  for (const [key, list] of Object.entries(values))
    for (const v of list) form.append(key, v);
  let schedule: RequestSchedule | null = null;
  try {
    schedule = parseRequestSchedule(form, "", MAX_PURCHASE_ROUNDS);
  } catch {
    schedule = null;
  }
  const json = <T,>(key: string): T | null => {
    const raw = one(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  };
  const input = chosen
    ? json<Omit<SelectionPacking, "cbm" | "lines">>(`packing.${chosen}`)
    : null;
  const packing: SelectionPacking | null = input
    ? { ...input, cbm: null, lines: [] }
    : null;
  const cartons = chosen
    ? json<Record<string, number>>(`colorCartons.${chosen}`)
    : null;
  const quantity = Number(one("quantity") ?? "");
  // As artes registradas (dono, 26/11/2026): `artKeep.<combinação>` → documento.
  const arts: Record<string, string> = {};
  for (const [key, list] of Object.entries(values))
    if (key.startsWith("artKeep.") && list[0])
      arts[key.slice("artKeep.".length)] = list[0];
  return {
    chosen,
    arts,
    quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : null,
    schedule,
    needs: one("needs"),
    artBrief: one("artBrief"),
    packing,
    cartons,
  };
}
