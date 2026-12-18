import type { ReactNode } from "react";
import type { SupplierRequest } from "@/lib/db/schema";
import { ColorLines } from "@/components/color-lines";
import { FxFieldWatch } from "@/components/fx-field-watch";
import { colorTotals } from "@/lib/color-split";
import { SHEET_CURRENCIES, SHEET_INCOTERMS } from "@/lib/db/schema";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  answerTimes,
  canPostMessage,
  currentOffer,
  finalConditions,
  initialConditions,
  type ConditionsState,
  type RequestConditions,
  pendingProposal,
  supplierCanAnswer,
} from "@/lib/supplier-requests";
import { slaOf } from "@/lib/services/supplier-request-negotiation";
import {
  Badge,
  Card,
  Field,
  Input,
  LinkButton,
  Select,
  Table,
  Td,
  Textarea,
  Th,
  cx,
  linkClass,
  rowClass,
  type Tone,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { PhotoGallery } from "@/components/photo-gallery";
import { QuickDialog, QuickDialogClose } from "@/components/quick-dialog";
import {
  answerSupplierRequestAction,
  postSupplierRequestMessageAction,
  respondOfferAction,
  respondProposalAction,
} from "../../actions/supplier-requests";
import { SAMPLING_TONE, STATUS_TONE } from "./status";
import {
  SAMPLING_SLA_DAYS,
  samplingLate,
  samplingOf,
  supplierRequestStepHref,
  supplierRequestTurn,
} from "@/lib/supplier-request-sampling";
import type { Responsible } from "@/lib/request-responsible";
import {
  ResponsibleLogins,
  ResponsibleTip,
} from "@/components/request-responsible-tip";
import Link from "next/link";
import { variantText } from "@/components/request-variant";
import { StatusLink } from "@/components/status-link";
import { turnTone } from "@/lib/turn";
import { roundsDates } from "@/components/purchase-rounds";
import { dateTime } from "./negotiation";
import {
  ChatBubbleIcon,
  CheckIcon,
  OpenIcon,
  RefuseIcon,
  SwapIcon,
} from "./icons";
import { SlaDueToggle } from "./sla-due-toggle";
import {
  requestItemSpecs,
  type RequestBookSpecs,
} from "@/lib/supplier-request-specs";
import type { StepTouchCells } from "@/lib/services/step-touch";
import { StepTouchTds } from "@/components/step-touch-cells";

/*
 * O que se vê primeiro ao abrir uma solicitação (docs/SUPPLIER_REQUESTS.md,
 * "Tabela da solicitação"): os produtos pedidos ao mesmo fornecedor no mesmo
 * booking, uma informação por coluna, e as ações rápidas por linha, só com
 * ícones: mensagem e abrir a tela do produto e, para o fornecedor que ainda
 * responde, aprovar, renegociar ou recusar a oferta. O fornecedor responde
 * (só ele; a Wellmix não responde por ele).
 */

/*
 * Situação | Ações: as duas últimas colunas, fixas à direita na rolagem
 * horizontal (pedido do dono, 13/11/2026). A amostragem e o prazo (SLA)
 * saíram da Situação para colunas próprias, antes dela (uma informação por
 * coluna, dono, 06/12/2026). Cada coluna fixa precisa saber a
 * largura das que ficam à direita dela; por isso o conteúdo vai numa caixa de
 * largura certa (as variáveis abaixo, postas na moldura da tabela) e a coluna
 * mede sempre a caixa mais o respiro da célula (`--pin-pad`, o `px-2.5` do
 * <Td> dos dois lados). As duas fixam a partir de 1024px de tela (iPad
 * deitado, computador), quando sobra tabela para rolar ao lado do menu; em
 * tela menor (iPad em pé, celular) só as ações ficam fixas, como antes.
 */
const PIN_VARS = "[--pin-pad:1.25rem] [--pin-status:8.5rem]";
/*
 * As três primeiras colunas (foto, nº e produto) fixas à esquerda na rolagem
 * horizontal (dono, 26/11/2026), a partir de 768px (no celular elas
 * ocupariam a tela). A foto e o nº vão numa caixa de largura certa; o produto
 * fecha o conjunto com o fio e a sombra.
 */
const LEFT_VARS = "[--pin-photo:3rem] [--pin-number:4.5rem]";
/*
 * "Foto Marketing" (a arte da Wellmix, dono, 26/11/2026) entra fixa logo
 * depois da Foto quando a tabela tem itens de variação × embalagem; sem ela,
 * `--pin-mkt` é zero e o nº e o produto ficam onde estavam.
 */
const MKT_VARS = {
  on: "[--pin-mkt:calc(var(--pin-photo)_+_var(--pin-pad))]",
  off: "[--pin-mkt:0px]",
} as const;
const LEFT = {
  photo: "md:sticky md:left-0 md:z-10",
  photoMarketing:
    "md:sticky md:z-10 md:left-[calc(var(--pin-photo)_+_var(--pin-pad))]",
  number:
    "md:sticky md:z-10 md:left-[calc(var(--pin-photo)_+_var(--pin-pad)_+_var(--pin-mkt))]",
  item: "md:sticky md:z-10 md:left-[calc(var(--pin-photo)_+_var(--pin-number)_+_2*var(--pin-pad)_+_var(--pin-mkt))] md:shadow-[inset_-1px_0_0_var(--color-zinc-200),6px_0_6px_-6px_rgba(0,0,0,0.15)]",
} as const;
const leftPin = (c: string) =>
  c === "photo" || c === "photoMarketing" || c === "number" || c === "item"
    ? LEFT[c]
    : null;
/**
 * Caixa das ações (dono, 14/11/2026): só ícones, com 0,5rem entre eles. Dois
 * por linha (mensagem e abrir) ou, para o fornecedor que ainda responde,
 * três na segunda linha (aprovar, renegociar, recusar). Ícone de 1,75rem com
 * mouse e de 2rem no toque (celular, iPad). Antes os três eram botões com
 * texto empilhados e a caixa tinha 10,5rem.
 */
const PIN_ACTIONS = {
  icons: "[--pin-actions:4rem] pointer-coarse:[--pin-actions:4.5rem]",
  answers: "[--pin-actions:6.25rem] pointer-coarse:[--pin-actions:7rem]",
} as const;
/**
 * Botão só com ícone da coluna Ações: o desenho é um quadrado de 28px (o
 * mesmo da paginação das tabelas; 32px no toque) e a área de toque vai 4px
 * além dele para cada lado (o `after` invisível; 5px a partir de dentro da
 * borda de 1px): 36px com mouse, 40px no toque. Com 8px entre os botões, as
 * áreas de toque se encostam sem se sobrepor.
 */
const ICON_BUTTON =
  "relative h-7 w-7 shrink-0 gap-0 rounded-md p-0 text-xs shadow-none after:absolute after:-inset-[5px] pointer-coarse:h-8 pointer-coarse:w-8";
/** Cor de cada ação (a forma do ícone já distingue; a cor reforça). */
const ICON_TONE = {
  neutral:
    "border border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50",
  approve:
    "border border-emerald-300 bg-white text-emerald-700 hover:border-emerald-400 hover:bg-emerald-50",
  renegotiate:
    "border border-amber-300 bg-white text-amber-600 hover:border-amber-400 hover:bg-amber-50",
  refuse:
    "border border-red-300 bg-white text-red-700 hover:border-red-400 hover:bg-red-50",
} as const;
/** Dica do botão só com ícone: o nome e, embaixo, o que ele faz. */
const tooltip = (name: string, hint: string) => `${name}\n${hint}`;
const PIN = {
  // A borda esquerda do conjunto: um fio e uma sombra separam do que rola.
  status:
    "lg:sticky lg:z-10 lg:right-[calc(var(--pin-actions)_+_var(--pin-pad))] lg:shadow-[inset_1px_0_0_var(--color-zinc-200),-6px_0_6px_-6px_rgba(0,0,0,0.15)]",
  // Em tela menor a borda é das ações (as únicas fixas), como sempre foi.
  actions:
    "sticky right-0 z-10 shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)] lg:shadow-none",
};
/** Fundo opaco das células fixas; acompanha o realce da linha (`group/row`). */
const PIN_BG =
  "bg-white transition-colors group-hover/row:bg-[color-mix(in_srgb,var(--color-brand-50)_40%,white)]";
const PIN_BG_CURRENT = "bg-brand-50 group-hover/row:bg-brand-50";

const STATE_TONE: Record<ConditionsState, Tone> = {
  answer: "info",
  pending: "warning",
  accepted: "success",
  rejected: "danger",
  counter: "info",
};

export function SupplierRequestTable({
  rows,
  currentId,
  slaMinutes,
  samplingSlaDays = SAMPLING_SLA_DAYS,
  wellmix,
  legacy,
  bookSpecs,
  showPrice = true,
  responsible,
  headerActions,
  touches,
  t,
}: {
  rows: SupplierRequest[];
  currentId: string;
  slaMinutes: number;
  /** SLA da amostragem (dias). */
  samplingSlaDays?: number;
  wellmix: boolean;
  /**
   * Quem age na Vez de cada produto (só a Wellmix; o login só para o
   * administrador): `supplierRequestResponsibles`.
   */
  responsible?: Map<string, Responsible | null>;
  /** Respostas antigas (auditoria), para a 1ª e a última resposta. */
  legacy: Map<string, Array<{ at: string }>>;
  /** Ficha do item exato do Book (por solicitação): completa a cópia gravada. */
  bookSpecs?: Map<string, RequestBookSpecs>;
  /**
   * Preço e moeda (do booking e das condições): falso para a Wellmix sem
   * "Ver preço de compra" (dono, 15/11/2026; docs/LINHA_DE_VISAO.md, seção
   * 7). O fornecedor vê o dele.
   */
  showPrice?: boolean;
  /** No canto superior direito do quadro ("Necessita amostragem"). */
  headerActions?: ReactNode;
  /**
   * "1º acesso" e "1º download" de cada produto (dono, 17/12/2026;
   * docs/STEP_TOUCHES.md), por id da solicitação; sem o mapa (undefined), a
   * tabela não tem as duas colunas.
   */
  touches?: Map<string, StepTouchCells> | null;
  t: Translate;
}) {
  const showTouches = touches !== undefined;
  const intl = t.intl;
  const num = (n: number | null | undefined, digits = 4) =>
    n === null || n === undefined
      ? "—"
      : n.toLocaleString(intl, { maximumFractionDigits: digits });
  const decimal = intl.startsWith("pt") ? "," : ".";
  const raw = (n: number | null) =>
    n === null ? "" : String(n).replace(".", decimal);
  const k = (key: string) =>
    t(`supplierRequests.table.${key}` as DictionaryKey);
  // Item com embalagem modificada (variação × embalagem com N ≥ 2): a
  // tabela conta sets, não peças, e mostra as peças por set (dono,
  // 26/11/2026).
  const setMode = rows.some((r) => (r.variant?.units ?? 1) > 1);
  // Itens de variação × embalagem: a coluna "Foto Marketing" com a arte.
  const hasMarketing = rows.some((r) => r.variant);
  const before = [
    "photo",
    "number",
    "item",
    "factoryCode",
    "itemNumber",
    "material",
    "packageType",
    "measures",
    "capacity",
    "masterCartonQty",
    "innerQty",
    "cbmPerCarton",
    // "ETD": a data de cada programação (dono, 07/12/2026; antes
    // "Programações", com o número delas).
    "rounds",
    "perRound",
    "quantity",
    "totalCartons",
    "totalCbm",
    "bookingMoq",
    // Incoterm, "Moeda" e "Preço do book", nessa ordem (dono, 07/12/2026).
    "bookingIncoterm",
    "bookingCurrency",
    "bookingPrice",
    "needs",
    "canDo",
  ]
    .filter(
      (c) => showPrice || (c !== "bookingPrice" && c !== "bookingCurrency"),
    )
    .flatMap((c) =>
      setMode && c === "masterCartonQty"
        ? ["piecesPerSet", c]
        : hasMarketing && c === "photo"
          ? [c, "photoMarketing"]
          : [c],
    );
  /** Título da coluna: com sets, as que contavam peças contam sets. */
  const SET_COLS = new Set([
    "piecesPerSet",
    "masterCartonQty",
    "innerQty",
    "perRound",
    "quantity",
  ]);
  const colLabel = (c: string) =>
    setMode && SET_COLS.has(c)
      ? k(`set.col.${c}`)
      : c === "rounds"
        ? k("col.etd")
        : k(`col.${c}`);
  // Condições iniciais (primeira resposta) e finais (as que valem hoje).
  // Incoterm, moeda e preço, nessa ordem (dono, 07/12/2026).
  const conditionCols = [
    "incoterm",
    "currency",
    "price",
    "moq",
    "leadTime",
  ].filter((c) => showPrice || (c !== "price" && c !== "currency"));
  // Depois das condições; "Situação" fecha a tabela, com as ações. Uma
  // informação por coluna (dono, 06/12/2026): com quem está, a próxima
  // ação, a amostragem e o prazo (SLA) em colunas próprias.
  const after = [
    "turn",
    "nextAction",
    "openedAt",
    "firstAnswerAt",
    "lastAnswerAt",
    "sampling",
    "deadline",
  ];
  const nowrap = "whitespace-nowrap";
  // Só o fornecedor responde: enquanto pode, a linha tem as três respostas
  // (aprovar, renegociar, recusar) na segunda linha dos ícones.
  const canAnswerRow = (r: SupplierRequest) =>
    !wellmix && supplierCanAnswer(r.status);
  const actionSlots = rows.some(canAnswerRow) ? "answers" : "icons";

  /**
   * As colunas de condições de uma linha: as iniciais (do booking) e as
   * finais (a última proposta enviada, com a situação dela).
   */
  const conditionCells = (
    c: (RequestConditions & { state?: ConditionsState }) | null,
    group: "initial" | "final",
    /** Nulo na sublinha da programação: sem as marcas da linha do produto. */
    id: string | null,
  ) => {
    const final = group === "final";
    // A primeira coluna do grupo leva a borda (sem o preço, é o MOQ).
    const edge = (key: string) =>
      key === conditionCols[0] ? "border-l border-zinc-100" : undefined;
    const byKey: Record<string, ReactNode> = {
      price: (
        <Td
          key={`${group}-price`}
          className={cx(nowrap, edge("price"), "tabular-nums")}
          data-supplier-table-answer-price={
            final ? (id ?? undefined) : undefined
          }
          data-supplier-table-initial-price={
            final ? undefined : (id ?? undefined)
          }
        >
          {c ? num(c.price) : "—"}
        </Td>
      ),
      currency: (
        <Td key={`${group}-currency`} className={cx(nowrap, edge("currency"))}>
          {c?.currency ?? "—"}
        </Td>
      ),
      moq: (
        <Td
          key={`${group}-moq`}
          className={cx(nowrap, edge("moq"), "tabular-nums")}
        >
          {c ? num(c.moq, 0) : "—"}
        </Td>
      ),
      incoterm: (
        <Td
          key={`${group}-incoterm`}
          className={cx(nowrap, edge("incoterm"))}
          data-supplier-table-incoterm={final ? (id ?? undefined) : undefined}
        >
          {c?.incoterm ?? "—"}
        </Td>
      ),
      leadTime: (
        <Td
          key={`${group}-lead`}
          className={cx(nowrap, edge("leadTime"), "tabular-nums")}
        >
          {c ? num(c.leadTimeDays, 0) : "—"}
        </Td>
      ),
    };
    const cells = conditionCols.map((key) => byKey[key]);
    if (final)
      cells.push(
        <Td
          key="final-state"
          className={nowrap}
          data-supplier-table-final-state={
            c?.state ? (id ?? undefined) : undefined
          }
        >
          {c?.state ? (
            <Badge tone={STATE_TONE[c.state]}>{k(`state.${c.state}`)}</Badge>
          ) : (
            "—"
          )}
        </Td>,
      );
    return cells;
  };

  const bodies = rows.map((r, index) => {
    const it = r.item;
    const book = bookSpecs?.get(r.id) ?? null;
    // Cópia da solicitação; o que ela não guarda, do item do Book.
    const specs = requestItemSpecs(r, book);
    const name = specs.description ?? specs.productName ?? "—";
    // Na solicitação com vários produtos, cada linha é um produto dela
    // (2.1, 2.2…): nenhuma é "esta solicitação".
    const current = r.id === currentId && !r.batchId;
    const pending = !!pendingProposal(r.negotiation);
    // Só o fornecedor responde (a Wellmix não responde por ele).
    // Três respostas por produto: aprovar a oferta vigente,
    // renegociar (formulário já preenchido) ou recusar.
    const offer = canAnswerRow(r) ? currentOffer(r) : null;
    // Nome (com o preço) e explicação de aprovar: só na oferta que
    // dá para aprovar direto (a regra é de `currentOffer`).
    const approve = offer?.confirmable
      ? {
          name: t("supplierRequests.table.confirm", {
            price: [offer.conditions.currency, num(offer.conditions.price)]
              .filter(Boolean)
              .join(" "),
          }),
          hint: k(`confirmHint.${offer.source}`),
        }
      : null;
    const refuseHint = offer ? k(`refuseHint.${offer.source}`) : "";
    // Aprovar e recusar pedem confirmação (dono, 14/11/2026): a caixa
    // mostra o produto e as condições da oferta que valem agora.
    const offerSummary = offer ? (
      <div className="space-y-2" data-supplier-table-offer-summary>
        <p className="font-medium text-zinc-900">{name}</p>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-md border border-zinc-200 bg-zinc-50/70 p-2 text-xs">
          {(
            [
              ["incoterm", offer.conditions.incoterm ?? "—"],
              [
                "price",
                offer.conditions.price === null
                  ? "—"
                  : [offer.conditions.currency, num(offer.conditions.price)]
                      .filter(Boolean)
                      .join(" "),
              ],
              ["moq", num(offer.conditions.moq, 0)],
              ["leadTime", num(offer.conditions.leadTimeDays, 0)],
            ] as const
          ).map(([key, value]) => (
            <div key={key}>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                {k(`col.cond.${key}`)}
              </dt>
              <dd
                className="tabular-nums text-zinc-900"
                data-supplier-table-offer-summary-value={key}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    ) : null;
    // Aprovada: a amostragem (fotos e vídeos da amostra).
    const sampling = samplingOf(r);
    const pinBg = cx(PIN_BG, current && PIN_BG_CURRENT);
    // Vez: a negociação e, aprovada, a amostragem (dono, 24/11/2026).
    const turn = supplierRequestTurn(r);
    const who = responsible?.get(r.id) ?? null;
    const sla = slaOf(r, slaMinutes);
    const times = answerTimes(
      r,
      (legacy.get(r.id) ?? []).map((a) => a.at),
    );
    const yes = r.supplierCanDo === "yes";
    const href = `/app/supplier-requests/${r.id}?view=item`;
    const numberLabel =
      r.batchId && rows.length > 1
        ? `${r.number}.${index + 1}`
        : String(r.number);
    // Peças por set (1 sem embalagem modificada).
    const units = Math.max(1, r.variant?.units ?? 1);
    const rounds = r.schedule?.items ?? [];
    const photo = (
      <PhotoGallery
        photos={[
          ...(it.photoDocumentId
            ? [{ id: it.photoDocumentId, label: null }]
            : []),
        ]}
        name={name}
        className="h-12 w-12"
        labels={{
          title: k("photo"),
          close: k("close"),
          open: k("photoOpen"),
          count: t("supplierRequests.detail.title", {
            n: r.number,
          }),
          noPhoto: k("noPhoto"),
        }}
      />
    );
    // A arte da variação × embalagem, na coluna "Foto Marketing".
    const marketing = (
      <PhotoGallery
        photos={
          r.variant?.artDocumentId
            ? [
                {
                  id: r.variant.artDocumentId,
                  label: t("supplierRequests.variant.art"),
                },
              ]
            : []
        }
        name={name}
        className="h-12 w-12"
        labels={{
          title: k("col.photoMarketing"),
          close: k("close"),
          open: k("photoOpen"),
          count: t("supplierRequests.detail.title", {
            n: r.number,
          }),
          noPhoto: k("noPhoto"),
        }}
      />
    );
    const moqText =
      it.moq === null
        ? "—"
        : `${num(it.moq, 0)} ${units > 1 ? k("set.unit") : r.unit}`;
    const main = (
      <tr
        key={r.id}
        className={cx(rowClass, "group/row", current && "bg-brand-50/60")}
        data-supplier-table-row={r.id}
        data-current={current ? "1" : undefined}
      >
        <Td className={cx(pinBg, LEFT.photo)}>
          <div className="w-[var(--pin-photo)]">{photo}</div>
        </Td>
        {hasMarketing ? (
          <Td
            className={cx(pinBg, LEFT.photoMarketing)}
            data-supplier-table-marketing={r.id}
          >
            <div className="w-[var(--pin-photo)]">{marketing}</div>
          </Td>
        ) : null}
        <Td
          className={cx(nowrap, "tabular-nums font-medium", pinBg, LEFT.number)}
        >
          <div className="w-[var(--pin-number)] whitespace-normal">
            {/* O número e o nome abrem o produto nesta solicitação,
                      como o ícone de abrir (dono, 18/11/2026). */}
            <Link
              href={href}
              className="text-brand-700 hover:underline"
              data-supplier-table-number={r.id}
            >
              {numberLabel}
            </Link>
            {current ? (
              <span className="mt-1 block">
                <Badge tone="info">{k("current")}</Badge>
              </span>
            ) : null}
          </div>
        </Td>
        <Td className={cx(pinBg, LEFT.item)}>
          <Link
            href={href}
            className="block min-w-48 max-w-72 whitespace-normal font-medium text-zinc-900 hover:text-brand-700 hover:underline"
          >
            {name}
          </Link>
          {/* Cotação de um SKU da escolha (variação × embalagem):
                      o mesmo produto em várias linhas, cada uma o seu. */}
          {variantText(r.variant, t) ? (
            <span
              className="mt-0.5 block text-xs font-medium text-brand-800"
              data-supplier-table-variant={r.variant!.key}
            >
              {variantText(r.variant, t)}
            </span>
          ) : null}
          {/* Programação: os "Detalhes" abrem as sublinhas do produto
              (dono, 26/11/2026; o quadro com cores, função e pesos saiu). */}
          {rounds.length ? (
            <details
              className="group/specs mt-1 text-xs"
              data-supplier-table-details={r.id}
            >
              <summary className="inline-flex min-h-6 cursor-pointer list-none items-center gap-1 rounded font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600 [&::-webkit-details-marker]:hidden">
                {k("details")}
                <svg
                  aria-hidden
                  viewBox="0 0 20 20"
                  className="h-3.5 w-3.5 transition-transform group-open/specs:rotate-180"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 8l5 5 5-5" />
                </svg>
              </summary>
            </details>
          ) : null}
          {wellmix ? (
            <Link
              href={`/app/booking/lots/${r.bookingLotId}`}
              className="mt-0.5 inline-block text-xs font-medium text-brand-700 hover:underline"
              data-supplier-table-book={r.id}
            >
              {k("detail.book")}
            </Link>
          ) : null}
        </Td>
        <Td className={nowrap}>{it.factoryItemCode ?? "—"}</Td>
        <Td className={nowrap}>{it.itemNumber ?? "—"}</Td>
        <Td className={nowrap}>{specs.material ?? "—"}</Td>
        {/* Ficha técnica: a mesma que o Book mostra. */}
        <Td data-supplier-table-package={r.id}>
          <span className="block max-w-40 whitespace-normal">
            {specs.packageType ?? "—"}
          </span>
        </Td>
        <Td
          className={cx(nowrap, "tabular-nums")}
          data-supplier-table-measures={r.id}
        >
          {[specs.lengthCm, specs.widthCm, specs.heightCm].some(
            (n) => n !== null,
          )
            ? [specs.lengthCm, specs.widthCm, specs.heightCm]
                .map((n) => num(n, 2))
                .join(" × ")
            : "—"}
        </Td>
        <Td
          className={cx(nowrap, "tabular-nums")}
          data-supplier-table-capacity={r.id}
        >
          {typeof specs.capacity === "number"
            ? `${num(specs.capacity, 0)} ml`
            : (specs.capacity ?? "—")}
        </Td>
        {setMode ? (
          <Td
            className={cx(nowrap, "tabular-nums")}
            data-supplier-table-pieces-per-set={r.id}
          >
            {units.toLocaleString(intl)}
          </Td>
        ) : null}
        <Td
          className={cx(nowrap, "tabular-nums")}
          data-supplier-table-master={r.id}
        >
          {num(specs.masterCartonQty, 0)}
        </Td>
        <Td
          className={cx(nowrap, "tabular-nums")}
          data-supplier-table-inner={r.id}
        >
          {num(specs.innerQty, 0)}
        </Td>
        <Td
          className={cx(nowrap, "tabular-nums")}
          data-supplier-table-cbm={r.id}
        >
          {num(specs.cbmPerCarton)}
        </Td>
        {/* Programação de compra: o ETD de cada programação (dono,
            07/12/2026), as peças por programação e o total. */}
        <Td
          className={cx(nowrap, "tabular-nums")}
          data-supplier-table-rounds={r.id}
          data-supplier-table-etd={r.id}
        >
          <span title={roundsDates(r.schedule, t) ?? undefined}>
            {rounds.some((i) => i.expectedAt)
              ? rounds
                  .map((i) =>
                    i.expectedAt
                      ? new Date(`${i.expectedAt}T12:00:00`).toLocaleDateString(
                          intl,
                        )
                      : "—",
                  )
                  .join(" / ")
              : "—"}
          </span>
        </Td>
        <Td
          className={cx(nowrap, "tabular-nums")}
          data-supplier-table-per-round={r.id}
        >
          <span title={roundsDates(r.schedule, t) ?? undefined}>
            {r.schedule?.items.length
              ? r.schedule.items
                  .map((i) => i.quantity.toLocaleString(intl))
                  .join(" / ")
              : r.quantity.toLocaleString(intl)}
          </span>
        </Td>
        <Td className={cx(nowrap, "tabular-nums")}>
          {r.quantity.toLocaleString(intl)}
          {/* Variações de cor: uma linha por cor, somando o total. */}
          <ColorLines
            colors={colorTotals(r.colorPlan)}
            name={it.description ?? it.productName ?? ""}
            intl={intl}
          />
        </Td>
        <Td
          className={cx(nowrap, "tabular-nums")}
          data-supplier-table-total-cartons={r.id}
        >
          {num(specs.totalCartons, 0)}
        </Td>
        <Td
          className={cx(nowrap, "tabular-nums")}
          data-supplier-table-total-cbm={r.id}
        >
          <span
            title={specs.cbmFromMeasures ? k("cbmFromMeasures") : undefined}
          >
            {specs.cbmFromMeasures ? "≈ " : ""}
            {num(specs.totalCbm)}
          </span>
        </Td>
        <Td className={cx(nowrap, "tabular-nums")}>{moqText}</Td>
        <Td className={nowrap}>{it.incoterm ?? "—"}</Td>
        {showPrice ? (
          <>
            <Td className={nowrap}>{it.currency ?? "—"}</Td>
            <Td className={cx(nowrap, "tabular-nums")}>{num(it.price)}</Td>
          </>
        ) : null}
        <Td>
          <span
            className="block max-w-56 truncate text-xs text-zinc-600"
            title={r.needs ?? undefined}
          >
            {r.needs ?? "—"}
          </span>
        </Td>
        <Td className={nowrap}>
          <span
            data-supplier-table-answer-text={r.id}
            data-supplier-table-can-do={r.supplierCanDo ?? "waiting"}
          >
            {r.supplierCanDo ? (
              <Badge tone={yes ? "success" : "danger"}>
                {k(yes ? "canDoYes" : "canDoNo")}
              </Badge>
            ) : (
              <span className="text-zinc-500">{k("canDoWaiting")}</span>
            )}
          </span>
        </Td>
        {conditionCells(initialConditions(r), "initial", r.id)}
        {conditionCells(finalConditions(r), "final", r.id)}
        {/* Com quem está: a parte e quem age (o mesmo fato). */}
        <Td
          className="text-xs"
          data-supplier-table-turn={turn?.party ?? "none"}
          data-supplier-table-turn-step={turn?.step}
        >
          {turn ? (
            // O status leva ao lugar de agir (dono, 24/11/2026).
            <StatusLink
              tone={turnTone(turn.party)}
              href={supplierRequestStepHref(r.id, turn.step)}
            >
              {t(
                `supplierRequests.negotiation.turn.${turn.party}` as DictionaryKey,
              )}
            </StatusLink>
          ) : (
            "—"
          )}
          {/* Quem age: o nome e, no balão, o login (administrador). */}
          {turn && who ? (
            <ResponsibleTip r={who} t={t} className="mt-0.5 block max-w-40" />
          ) : null}
          {/* O login de quem envia, à vista (administrador; dono,
                      24/11/2026). */}
          {turn ? (
            <ResponsibleLogins r={who} t={t} className="max-w-40" />
          ) : null}
        </Td>
        {/* Próxima ação: com as mesmas palavras de Encomendas e das
            Pendências ("Carregar a amostragem"), o link para o lugar de
            agir (dono, 24/11/2026); a contraproposta pendente também é o
            que falta fazer. */}
        <Td className="text-xs" data-supplier-table-next={r.id}>
          {turn ? (
            <Link
              href={supplierRequestStepHref(r.id, turn.step)}
              className={cx(linkClass, "block max-w-40")}
              data-supplier-table-turn-action
            >
              {t(`reqList.next.${turn.step}` as DictionaryKey)}
            </Link>
          ) : null}
          {pending ? (
            <span
              className={cx("block max-w-40 text-amber-800", turn && "mt-0.5")}
              data-supplier-table-pending
            >
              {k(wellmix ? "proposalPendingWellmix" : "proposalPending")}
            </span>
          ) : null}
          {!turn && !pending ? "—" : null}
        </Td>
        <Td className={cx(nowrap, "text-xs tabular-nums")}>
          {dateTime(r.createdAt, t)}
        </Td>
        <Td className={cx(nowrap, "text-xs tabular-nums")}>
          {dateTime(times.first, t)}
        </Td>
        <Td className={cx(nowrap, "text-xs tabular-nums")}>
          {dateTime(times.last, t)}
        </Td>
        {/* Amostragem (aprovada): leva ao quadro dela no produto. */}
        <Td className={nowrap} data-supplier-table-sampling-cell={r.id}>
          {sampling ? (
            <Link
              href={`${href}#amostragem`}
              className="block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              data-supplier-table-sampling={sampling.status}
            >
              <Badge
                tone={SAMPLING_TONE[sampling.status]}
                className="rounded-md px-1.5 text-[11px] leading-tight whitespace-normal"
              >
                {t(`sampling.status.${sampling.status}` as DictionaryKey)}
                {samplingLate(sampling, samplingSlaDays)
                  ? ` · ${t("sampling.late")}`
                  : ""}
              </Badge>
            </Link>
          ) : (
            "—"
          )}
        </Td>
        {/* Prazo (SLA, só enquanto a solicitação está ativa): o selo e o
            "+" na mesma linha; a data e a hora do prazo ficam recolhidas
            até o "+" (que vira "−"). */}
        <Td className={nowrap} data-supplier-table-deadline={r.id}>
          {sla ? (
            <span
              className="block"
              data-supplier-request-sla={sla.late ? "late" : "ok"}
            >
              <SlaDueToggle
                due={dateTime(sla.dueAt, t)}
                late={sla.late}
                labels={{ show: k("slaShow"), hide: k("slaHide") }}
              >
                <span className="inline-flex" data-supplier-table-sla-badge>
                  <Badge tone={sla.late ? "danger" : "neutral"}>
                    {k(sla.late ? "late" : "onTime")}
                  </Badge>
                </span>
              </SlaDueToggle>
            </span>
          ) : (
            "—"
          )}
        </Td>
        {showTouches ? <StepTouchTds t={t} cells={touches?.get(r.id)} /> : null}
        {/* Situação: a situação geral do produto. */}
        <Td
          className={cx(pinBg, PIN.status)}
          data-supplier-table-pin="status"
          data-supplier-table-status={r.status}
        >
          <div className="w-[var(--pin-status)]">
            <span data-supplier-table-status-badge>
              <Badge tone={STATUS_TONE[r.status]}>
                {t(`supplierRequests.status.${r.status}` as DictionaryKey)}
              </Badge>
            </span>
          </div>
        </Td>
        <Td
          className={cx(pinBg, PIN.actions)}
          data-supplier-table-pin="actions"
        >
          {/* Duas linhas (dono, 14/11/2026), só ícones, à direita: em
                      cima mensagem e abrir o produto; embaixo, enquanto o
                      fornecedor responde, aprovar, renegociar e recusar.
                      Sem resposta possível, não há a segunda linha. */}
          <div
            className="flex w-[var(--pin-actions)] flex-col items-end gap-2"
            data-supplier-table-actions={r.id}
          >
            <div className="flex items-center justify-end gap-2">
              {canPostMessage(r.status) ? (
                <QuickDialog
                  label={<ChatBubbleIcon />}
                  hint={k("message")}
                  title={t("supplierRequests.table.messageTitle", {
                    n: r.number,
                  })}
                  closeLabel={k("close")}
                  className={cx(ICON_BUTTON, ICON_TONE.neutral)}
                  data-supplier-table-message={r.id}
                >
                  <form
                    action={postSupplierRequestMessageAction}
                    className="space-y-2"
                    data-supplier-table-message-form
                  >
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="view" value="table" />
                    <Field label={k("messageText")}>
                      <Textarea
                        name="text"
                        rows={3}
                        maxLength={4000}
                        required
                        data-supplier-table-message-text
                      />
                    </Field>
                    <SubmitButton
                      pendingText={k("sending")}
                      data-supplier-table-message-submit
                    >
                      {k("send")}
                    </SubmitButton>
                  </form>
                </QuickDialog>
              ) : null}
              <LinkButton
                href={href}
                className={cx(ICON_BUTTON, ICON_TONE.neutral)}
                title={k("open")}
                aria-label={k("open")}
                data-supplier-table-open={r.id}
              >
                <OpenIcon />
              </LinkButton>
            </div>
            {offer ? (
              <div
                className="flex items-center justify-end gap-2"
                data-supplier-table-offer={offer.source}
              >
                {approve ? (
                  <QuickDialog
                    label={<CheckIcon />}
                    hint={tooltip(approve.name, approve.hint)}
                    name={approve.name}
                    description={approve.hint}
                    title={t("supplierRequests.table.approveTitle", {
                      n: r.number,
                    })}
                    closeLabel={k("close")}
                    className={cx(ICON_BUTTON, ICON_TONE.approve)}
                    data-supplier-table-confirm={r.id}
                  >
                    {/* Só "Aprovar oferta" envia; "Cancelar", o "×" e
                                tocar fora fecham sem enviar nada. */}
                    <form
                      action={respondOfferAction}
                      className="space-y-3 text-sm"
                      data-supplier-table-confirm-form
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="view" value="table" />
                      <input type="hidden" name="action" value="confirm" />
                      <input type="hidden" name="offer" value={offer.token} />
                      {offerSummary}
                      <p className="text-xs text-zinc-600">{approve.hint}</p>
                      <div className="flex flex-wrap justify-end gap-2">
                        <QuickDialogClose
                          label={t("common.cancel")}
                          data-supplier-table-confirm-cancel={r.id}
                        />
                        <SubmitButton
                          className="bg-emerald-700 shadow-emerald-900/10 hover:bg-emerald-800 active:bg-emerald-900"
                          pendingText={k("sending")}
                          data-supplier-table-confirm-submit
                        >
                          <CheckIcon />
                          {k("approve")}
                        </SubmitButton>
                      </div>
                    </form>
                  </QuickDialog>
                ) : null}
                <QuickDialog
                  label={<SwapIcon />}
                  hint={tooltip(k("renegotiate"), k("renegotiateHint"))}
                  name={k("renegotiate")}
                  description={k("renegotiateHint")}
                  title={t("supplierRequests.table.renegotiateTitle", {
                    n: r.number,
                  })}
                  closeLabel={k("close")}
                  className={cx(ICON_BUTTON, ICON_TONE.renegotiate)}
                  data-supplier-table-answer-open={r.id}
                >
                  {/* Com contraproposta esperando: nova proposta; sem,
                              a resposta "faz" com as condições que ele editar. */}
                  <form
                    action={
                      pending
                        ? respondProposalAction
                        : answerSupplierRequestAction
                    }
                    className="space-y-2"
                    data-supplier-table-answer-form
                  >
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="view" value="table" />
                    {pending ? (
                      <input type="hidden" name="action" value="counter" />
                    ) : (
                      <input type="hidden" name="canDo" value="yes" />
                    )}
                    {/* Mantém o prazo vigente (muda na tela do produto). */}
                    <input
                      type="hidden"
                      name="leadTimeDays"
                      value={raw(
                        offer.conditions.leadTimeDays ?? r.supplierLeadTimeDays,
                      )}
                    />
                    <p className="text-xs text-zinc-500">
                      {k("renegotiateText")}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <Field
                        label={t("supplierRequests.detail.answer.incoterm")}
                      >
                        <Select
                          name="incoterm"
                          defaultValue={offer.conditions.incoterm ?? "FOB"}
                          data-supplier-table-answer-incoterm
                        >
                          {SHEET_INCOTERMS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field
                        label={t("supplierRequests.detail.answer.currency")}
                      >
                        <Select
                          name="currency"
                          defaultValue={offer.conditions.currency ?? "USD"}
                        >
                          {SHEET_CURRENCIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field
                        label={
                          units > 1
                            ? k("set.price")
                            : t("supplierRequests.detail.answer.price")
                        }
                      >
                        <Input
                          name="price"
                          inputMode="decimal"
                          required
                          defaultValue={raw(offer.conditions.price)}
                          data-supplier-table-answer-price-input
                        />
                        {/* Trocar a moeda converte o preço (dono, 21/11/2026). */}
                        <FxFieldWatch
                          price="price"
                          currency="currency"
                          locale={t.intl}
                        />
                      </Field>
                      <Field
                        label={
                          units > 1
                            ? k("set.moq")
                            : t("supplierRequests.detail.answer.moq")
                        }
                      >
                        <Input
                          name="moq"
                          inputMode="numeric"
                          defaultValue={raw(offer.conditions.moq)}
                          data-supplier-table-answer-moq
                        />
                      </Field>
                    </div>
                    <Field label={t("supplierRequests.detail.answer.note")}>
                      <Textarea
                        name={pending ? "text" : "note"}
                        rows={2}
                        maxLength={4000}
                        defaultValue={pending ? "" : (r.supplierNote ?? "")}
                      />
                    </Field>
                    <SubmitButton
                      pendingText={k("sending")}
                      data-supplier-table-answer="yes"
                    >
                      {k("renegotiateSend")}
                    </SubmitButton>
                  </form>
                </QuickDialog>
                <QuickDialog
                  label={<RefuseIcon />}
                  hint={tooltip(k("refuse"), refuseHint)}
                  name={k("refuse")}
                  description={refuseHint}
                  title={t("supplierRequests.table.refuseTitle", {
                    n: r.number,
                  })}
                  closeLabel={k("close")}
                  className={cx(ICON_BUTTON, ICON_TONE.refuse)}
                  data-supplier-table-refuse={r.id}
                >
                  {/* Só "Recusar oferta" envia (contorno vermelho, a
                              regra da marca para ação destrutiva). */}
                  <form
                    action={respondOfferAction}
                    className="space-y-3 text-sm"
                    data-supplier-table-refuse-form
                  >
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="view" value="table" />
                    <input type="hidden" name="action" value="refuse" />
                    <input type="hidden" name="offer" value={offer.token} />
                    {offerSummary}
                    <p className="text-xs text-zinc-600">{refuseHint}</p>
                    <div className="flex flex-wrap justify-end gap-2">
                      <QuickDialogClose
                        label={t("common.cancel")}
                        data-supplier-table-refuse-cancel={r.id}
                      />
                      <SubmitButton
                        variant="danger"
                        pendingText={k("sending")}
                        data-supplier-table-refuse-submit
                      >
                        <RefuseIcon />
                        {k("refuse")}
                      </SubmitButton>
                    </div>
                  </form>
                </QuickDialog>
              </div>
            ) : null}
          </div>
        </Td>
      </tr>
    );
    // Programação como sublinhas do produto (dono, 26/11/2026): a
    // mesma informação do item, com a quantidade da programação;
    // aparecem com os "Detalhes" do item abertos (globals.css).
    const subs = rounds.map((round) => {
      const roundSpecs = requestItemSpecs(
        { item: r.item, quantity: round.quantity, schedule: null },
        book,
      );
      const cells: Record<string, ReactNode> = {
        photo: (
          <Td key="photo" className={cx("bg-zinc-50", LEFT.photo)}>
            <div className="w-[var(--pin-photo)]">{photo}</div>
          </Td>
        ),
        photoMarketing: (
          <Td
            key="photoMarketing"
            className={cx("bg-zinc-50", LEFT.photoMarketing)}
          >
            <div className="w-[var(--pin-photo)]">{marketing}</div>
          </Td>
        ),
        number: (
          <Td
            key="number"
            className={cx(
              nowrap,
              "tabular-nums font-medium bg-zinc-50",
              LEFT.number,
            )}
            data-supplier-table-round-number
          >
            <div className="w-[var(--pin-number)] pl-2">
              {`${numberLabel}.${round.index}`}
            </div>
          </Td>
        ),
        item: (
          <Td key="item" className={cx("bg-zinc-50", LEFT.item)}>
            <span className="block min-w-48 max-w-72 whitespace-normal text-zinc-900">
              {name}
            </span>
            {variantText(r.variant, t) ? (
              <span className="mt-0.5 block text-xs font-medium text-brand-800">
                {variantText(r.variant, t)}
              </span>
            ) : null}
          </Td>
        ),
        factoryCode: (
          <Td key="factoryCode" className={nowrap}>
            {it.factoryItemCode ?? "—"}
          </Td>
        ),
        itemNumber: (
          <Td key="itemNumber" className={nowrap}>
            {it.itemNumber ?? "—"}
          </Td>
        ),
        material: (
          <Td key="material" className={nowrap}>
            {specs.material ?? "—"}
          </Td>
        ),
        packageType: (
          <Td key="packageType">
            <span className="block max-w-40 whitespace-normal">
              {specs.packageType ?? "—"}
            </span>
          </Td>
        ),
        measures: (
          <Td key="measures" className={cx(nowrap, "tabular-nums")}>
            {[specs.lengthCm, specs.widthCm, specs.heightCm].some(
              (n) => n !== null,
            )
              ? [specs.lengthCm, specs.widthCm, specs.heightCm]
                  .map((n) => num(n, 2))
                  .join(" × ")
              : "—"}
          </Td>
        ),
        capacity: (
          <Td key="capacity" className={cx(nowrap, "tabular-nums")}>
            {typeof specs.capacity === "number"
              ? `${num(specs.capacity, 0)} ml`
              : (specs.capacity ?? "—")}
          </Td>
        ),
        piecesPerSet: (
          <Td key="piecesPerSet" className={cx(nowrap, "tabular-nums")}>
            {units.toLocaleString(intl)}
          </Td>
        ),
        masterCartonQty: (
          <Td key="masterCartonQty" className={cx(nowrap, "tabular-nums")}>
            {num(specs.masterCartonQty, 0)}
          </Td>
        ),
        innerQty: (
          <Td key="innerQty" className={cx(nowrap, "tabular-nums")}>
            {num(specs.innerQty, 0)}
          </Td>
        ),
        cbmPerCarton: (
          <Td key="cbmPerCarton" className={cx(nowrap, "tabular-nums")}>
            {num(specs.cbmPerCarton)}
          </Td>
        ),
        rounds: (
          <Td
            key="rounds"
            className={cx(nowrap, "tabular-nums")}
            data-supplier-table-round-date
            data-supplier-table-round-etd
          >
            {round.expectedAt
              ? new Date(`${round.expectedAt}T12:00:00`).toLocaleDateString(
                  intl,
                )
              : "—"}
          </Td>
        ),
        perRound: (
          <Td key="perRound" className={cx(nowrap, "tabular-nums")}>
            {round.quantity.toLocaleString(intl)}
          </Td>
        ),
        quantity: (
          <Td
            key="quantity"
            className={cx(nowrap, "tabular-nums")}
            data-supplier-table-round-quantity
          >
            {round.quantity.toLocaleString(intl)}
          </Td>
        ),
        totalCartons: (
          <Td key="totalCartons" className={cx(nowrap, "tabular-nums")}>
            {num(roundSpecs.totalCartons, 0)}
          </Td>
        ),
        totalCbm: (
          <Td key="totalCbm" className={cx(nowrap, "tabular-nums")}>
            {roundSpecs.cbmFromMeasures ? "≈ " : ""}
            {num(roundSpecs.totalCbm)}
          </Td>
        ),
        bookingMoq: (
          <Td key="bookingMoq" className={cx(nowrap, "tabular-nums")}>
            {moqText}
          </Td>
        ),
        bookingPrice: (
          <Td key="bookingPrice" className={cx(nowrap, "tabular-nums")}>
            {num(it.price)}
          </Td>
        ),
        bookingCurrency: (
          <Td key="bookingCurrency" className={nowrap}>
            {it.currency ?? "—"}
          </Td>
        ),
        bookingIncoterm: (
          <Td key="bookingIncoterm" className={nowrap}>
            {it.incoterm ?? "—"}
          </Td>
        ),
        needs: (
          <Td key="needs">
            <span
              className="block max-w-56 truncate text-xs text-zinc-600"
              title={r.needs ?? undefined}
            >
              {r.needs ?? "—"}
            </span>
          </Td>
        ),
        canDo: (
          <Td key="canDo" className={nowrap}>
            {r.supplierCanDo ? (
              <Badge tone={yes ? "success" : "danger"}>
                {k(yes ? "canDoYes" : "canDoNo")}
              </Badge>
            ) : (
              <span className="text-zinc-500">{k("canDoWaiting")}</span>
            )}
          </Td>
        ),
      };
      return (
        <tr
          key={`${r.id}-${round.index}`}
          className="group/row bg-zinc-50 text-zinc-700"
          data-supplier-table-round={`${r.id}:${round.index}`}
        >
          {before.map((c) => cells[c])}
          {conditionCells(initialConditions(r), "initial", null)}
          {conditionCells(finalConditions(r), "final", null)}
          {after.map((c) => (
            <Td key={c} />
          ))}
          {showTouches ? (
            <>
              <Td />
              <Td />
            </>
          ) : null}
          <Td className={cx("bg-zinc-50", PIN.status)}>
            <div className="w-[var(--pin-status)]">
              <Badge tone={STATUS_TONE[r.status]}>
                {t(`supplierRequests.status.${r.status}` as DictionaryKey)}
              </Badge>
            </div>
          </Td>
          <Td className={cx("bg-zinc-50", PIN.actions)}>
            <div className="w-[var(--pin-actions)]" />
          </Td>
        </tr>
      );
    });
    return { key: r.id, main, subs };
  });
  const grouped = bodies.some((b) => b.subs.length > 0);

  return (
    <Card title={k("title")} actions={headerActions}>
      <div className="mb-3 space-y-1 text-xs text-zinc-500">
        <p>{k(wellmix ? "hintWellmix" : "hint")}</p>
        {/* Legenda das respostas com os mesmos ícones da coluna: no toque
            (celular, iPad) não há dica ao passar o mouse. */}
        {actionSlots === "answers" ? (
          <p
            className="flex flex-wrap items-center gap-x-2.5 gap-y-1"
            data-supplier-table-legend
          >
            <span>{k("hintAnswers")}</span>
            {(
              [
                ["approve", CheckIcon, "text-emerald-700"],
                ["renegotiate", SwapIcon, "text-amber-600"],
                ["refuse", RefuseIcon, "text-red-700"],
              ] as const
            ).map(([key, Icon, color]) => (
              <span key={key} className="inline-flex items-center gap-1">
                <Icon className={cx("h-3.5 w-3.5 shrink-0", color)} />
                {k(key)}
              </span>
            ))}
          </p>
        ) : null}
      </div>
      <Table
        className={cx(
          PIN_VARS,
          LEFT_VARS,
          MKT_VARS[hasMarketing ? "on" : "off"],
          PIN_ACTIONS[actionSlots],
        )}
      >
        <thead>
          <tr>
            {before.map((c) => (
              <Th
                key={c}
                className={cx(
                  nowrap,
                  leftPin(c) && cx("bg-zinc-50", leftPin(c)),
                )}
                rowSpan={2}
              >
                {colLabel(c)}
              </Th>
            ))}
            <Th
              className="border-l border-zinc-200 text-center"
              colSpan={conditionCols.length}
            >
              {k("col.initial")}
            </Th>
            <Th
              className="border-l border-zinc-200 text-center"
              colSpan={conditionCols.length + 1}
            >
              {k("col.final")}
            </Th>
            {after.map((c) => (
              <Th key={c} className={nowrap} rowSpan={2}>
                {k(`col.${c}`)}
              </Th>
            ))}
            {/* As duas colunas do passo (as de `StepTouchHeads`, aqui com as
                duas linhas do cabeçalho). */}
            {showTouches
              ? (["access", "download"] as const).map((kind) => (
                  <Th
                    key={kind}
                    className={nowrap}
                    rowSpan={2}
                    data-step-touch-head={kind}
                  >
                    <span title={t(`stepTouch.col.${kind}.hint`)}>
                      {t(`stepTouch.col.${kind}`)}
                    </span>
                  </Th>
                ))
              : null}
            <Th
              className={cx(nowrap, "bg-zinc-50", PIN.status)}
              rowSpan={2}
              data-supplier-table-pin="status"
            >
              {k("col.status")}
            </Th>
            <Th
              className={cx("bg-zinc-50 text-right", PIN.actions)}
              rowSpan={2}
              data-supplier-table-pin="actions"
            >
              {k("col.actions")}
            </Th>
          </tr>
          <tr>
            {["initial", "final"].flatMap((g) =>
              conditionCols.map((c, i) => (
                <Th
                  key={`${g}-${c}`}
                  className={cx(nowrap, i === 0 && "border-l border-zinc-200")}
                >
                  {k(`col.cond.${c}`)}
                </Th>
              )),
            )}
            <Th className={nowrap}>{k("col.cond.state")}</Th>
          </tr>
        </thead>
        {/* Com programação, cada produto e as suas programações num grupo
            (tbody) próprio, para as sublinhas abrirem com os Detalhes do
            item; sem programação, a tabela de sempre. */}
        {grouped ? (
          bodies.map((b) => (
            <tbody key={b.key} data-supplier-table-group={b.key}>
              {b.main}
              {b.subs}
            </tbody>
          ))
        ) : (
          <tbody>{bodies.map((b) => b.main)}</tbody>
        )}
      </Table>
    </Card>
  );
}
