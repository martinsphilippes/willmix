"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ALL_BOOKS_FOLDER,
  bookFolders,
  bookingLotPreparing,
  booksInFolder,
  NO_SUPPLIER_FOLDER,
  searchBookingLots,
  sortBookingLots,
  type BookingLotRow,
  type BookingLotSortKey,
} from "@/lib/booking-lots";
import {
  bookClock,
  bookClockText,
  durationText,
  type BookClockLabels,
  type BookClockStage,
} from "@/lib/booking-locks";
import {
  Badge,
  cx,
  Empty,
  inputClass,
  linkClass,
  OpenLink,
  Td,
  Th,
  type Tone,
} from "@/components/ui";
import { TableTools } from "@/components/table-tools";
import { ClampText } from "@/components/clamp-text";
import { CompletionBar } from "@/components/situation-cells";
import { turnTone } from "@/lib/turn";
import { StepTouchPlainValue } from "@/components/step-touch-plain";
import {
  lockBookingLotAction,
  unlockBookingAction,
} from "../../actions/booking-lots";

/*
 * Tabela dos bookings já carregados: a busca filtra por qualquer campo
 * enquanto se digita, e cada cabeçalho ordena (clicar de novo inverte). Tudo
 * no navegador: a lista inteira vem do servidor.
 *
 * A mesma tabela na lista do fornecedor (`variant="partner"`, dono,
 * 07/12/2026), sem as colunas internas da Wellmix.
 *
 * Linha fina (dono, 24/11/2026, com o print do Supplier em sete linhas): letra
 * menor e cada célula numa linha só; o texto longo (Supplier, Fábrica,
 * Origem, Planilha, Responsável) corta com "…" e o "ver mais" ao
 * lado abre o texto inteiro ("ver menos" fecha), com o texto também na dica.
 */

export interface BookingLotsTableLabels {
  search: string;
  searchPlaceholder: string;
  /** "{n} de {total} bookings". */
  count: string;
  noMatch: string;
  /** As pastas por Supplier (só na lista da Wellmix). */
  folders: {
    root: string;
    hint: string;
    all: string;
    allTitle: string;
    none: string;
    count: string;
    one: string;
    items: string;
    drafts: string;
    last: string;
  };
  sortBy: string;
  /** "ver mais" e "ver menos" do texto longo numa linha. */
  more: string;
  less: string;
  /** Nome do ícone de abrir (OpenLink). */
  open: string;
  signal: { viable: string; below: string; loss: string; missing: string };
  cols: Record<BookingLotSortKey, string>;
  /** A dica dos títulos "1º acesso" e "1º download" (quem conta e quem foi). */
  touchHints: { firstAccess: string; firstDownload: string };
  /** Títulos das colunas que não ordenam: a data do prazo e as ações. */
  heldDue: string;
  actions: string;
  /** Travar, liberar, "Livre" e os selos do prazo. */
  lock: string;
  unlock: string;
  free: string;
  slaOk: string;
  slaLate: string;
  /**
   * O prazo explicado ("Faltam {t}", "até {d}"…), com os marcadores; e o
   * balão: "Com {name} há {time}." e o do feito.
   */
  clock: BookClockLabels & { heldBy: string; doneHint: string };
}

/** Cor de cada situação do prazo: o ponto e o texto principal. */
const CLOCK_TONE: Record<BookClockStage, { dot: string; text: string }> = {
  ok: { dot: "bg-emerald-500", text: "text-emerald-700" },
  soon: { dot: "bg-amber-500", text: "text-amber-700" },
  late: { dot: "bg-red-500", text: "text-red-700" },
  done: { dot: "", text: "text-zinc-600" },
};

/** A pasta de um Supplier, como num drive. */
const FolderIcon = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    className="mt-0.5 size-8 shrink-0 text-amber-400"
    fill="currentColor"
  >
    <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h3.6c.7 0 1.3.3 1.8.7l1.2 1.3h6.4A2.5 2.5 0 0 1 21 8.5v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17z" />
  </svg>
);

/**
 * A hora de agora, andando a cada 30 s. Começa na hora em que o servidor leu
 * a lista: a primeira pintura sai igual no servidor e no navegador.
 */
function useNow(start: number, everyMs = 30_000): number {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

/**
 * As três primeiras colunas fixas (Nº, Supplier, Status): largura fixa e o
 * deslocamento à esquerda de cada uma, somando as anteriores.
 */
const FROZEN: Partial<Record<ColumnKey, string>> = {
  number: "sticky left-0 z-10 w-14 min-w-14 max-w-14",
  supplier: "sticky left-14 z-10 w-44 min-w-44 max-w-44",
  status:
    "sticky left-58 z-10 w-32 min-w-32 max-w-32 shadow-[6px_0_8px_-6px_rgba(0,0,0,0.18)]",
};

const STATUS_TONE: Record<BookingLotRow["status"], Tone> = {
  // Em preenchimento pelo parceiro: a Wellmix não lista (só por completude).
  preparing: "neutral",
  draft: "warning",
  closed: "info",
  in_progress: "brand",
  done: "success",
  cancelled: "neutral",
};

/** Colunas que não ordenam: a data do prazo e as ações. */
type ColumnKey = BookingLotSortKey | "heldDue" | "actions";

/*
 * Dono, 25/11/2026: Supplier na 2ª coluna e Fábrica depois (antes
 * "Fornecedor" trazia a fábrica e "Loja / Supplier" misturava o código da
 * fábrica com o Supplier); as três primeiras ficam fixas ao rolar para o
 * lado.
 *
 * Uma informação por coluna (dono, 07/12/2026; docs/FLOW_MENU.md, "Tabelas
 * dos passos", regra 1): a pessoa da trava, como está travado (pelo tipo ou
 * pelo book) e o prazo (quanto falta) e a data dele em colunas próprias; a
 * Loja separada da Fábrica; o Incoterm; a completude (o percentual, logo
 * depois do prazo) e os itens trabalhados em duas colunas; cada sinal da previsão na sua coluna; "Travar",
 * "Liberar" e o ícone de abrir na coluna Ações, no fim.
 */
const COLUMNS: Array<{ key: ColumnKey; numeric?: boolean }> = [
  { key: "number", numeric: true },
  { key: "supplier" },
  { key: "status" },
  // Com quem está e o prazo, logo depois do status (à vista sem rolar a
  // tabela para o lado).
  { key: "holder" },
  { key: "lockScope" },
  { key: "heldMinutes", numeric: true },
  { key: "heldDue" },
  { key: "workedPct", numeric: true },
  { key: "origin" },
  { key: "factory" },
  { key: "factoryStore" },
  { key: "itemType" },
  { key: "incoterm" },
  { key: "date" },
  { key: "fileName" },
  { key: "itemCount", numeric: true },
  { key: "workedCount", numeric: true },
  { key: "pendingItems", numeric: true },
  { key: "viable", numeric: true },
  { key: "below", numeric: true },
  { key: "loss", numeric: true },
  { key: "missing", numeric: true },
  { key: "owner" },
  { key: "createdAt" },
  // 1º acesso e 1º download do passo Book (dono, 17/12/2026;
  // docs/STEP_TOUCHES.md): também na lista do fornecedor (a 1ª vez da
  // empresa dele), antes das Ações.
  { key: "firstAccess" },
  { key: "firstDownload" },
  { key: "actions" },
];

/** As duas colunas da 1ª vez: a marca de cada uma (a mesma do padrão). */
const TOUCH_KIND = {
  firstAccess: "access",
  firstDownload: "download",
} as const;

/**
 * Visão do fornecedor (Supplier/Trading, Factory, Fornecedor; dono,
 * 07/12/2026): as mesmas colunas, sem as internas da Wellmix (trava, data do
 * prazo, incompletos, previsão de preço e responsável). "Com quem está" e
 * "Prazo" dizem de quem é a vez (dono, 24/12/2026), sem o nome da pessoa.
 */
const PARTNER_HIDDEN = new Set<ColumnKey>([
  "lockScope",
  "heldDue",
  "pendingItems",
  "viable",
  "below",
  "loss",
  "missing",
  "owner",
]);

const SIGNAL_KEYS = ["viable", "below", "loss", "missing"] as const;
const SIGNAL_TONE: Record<(typeof SIGNAL_KEYS)[number], Tone> = {
  viable: "success",
  below: "warning",
  loss: "danger",
  missing: "neutral",
};

export function BookingLotsTable({
  rows,
  labels,
  showSignals = true,
  slaHours = 0,
  renderedAt = 0,
  variant = "wellmix",
  statusTone,
  defaultSort = { key: "number", dir: "desc" },
  folder,
}: {
  rows: BookingLotRow[];
  labels: BookingLotsTableLabels;
  /** Prazo do book travado (horas, Configurações). */
  slaHours?: number;
  /** A hora em que o servidor leu a lista (ms): o relógio do prazo parte dela. */
  renderedAt?: number;
  /**
   * Sinais da previsão de preço: falso sem "Ver preço de compra" (dono, 15/11/2026;
   * docs/LINHA_DE_VISAO.md, seção 7).
   */
  showSignals?: boolean;
  /**
   * "partner": a lista do fornecedor (sem as colunas internas, sem travar e
   * com as marcas `data-partner-booking*` nas linhas).
   */
  variant?: "wellmix" | "partner";
  /** Cor do status, por cima da padrão (o fornecedor tem as palavras dele). */
  statusTone?: Partial<Record<BookingLotRow["status"], Tone>>;
  /** Ordem inicial; nulo mantém a ordem do servidor até clicar num título. */
  defaultSort?: { key: BookingLotSortKey; dir: "asc" | "desc" } | null;
  /**
   * Pastas por Supplier, como num drive (dono, 30/12/2026): `null` mostra as
   * pastas, a chave abre uma delas e "all" traz todos numa lista. Sem a
   * propriedade (a lista do fornecedor), só a tabela.
   */
  folder?: string | null;
}) {
  const partner = variant === "partner";
  const columns = COLUMNS.filter(
    (c) =>
      !(partner && PARTNER_HIDDEN.has(c.key)) &&
      (showSignals || !(SIGNAL_KEYS as readonly ColumnKey[]).includes(c.key)),
  );
  const now = useNow(renderedAt);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{
    key: BookingLotSortKey;
    dir: "asc" | "desc";
  } | null>(defaultSort);
  // Na raiz, a busca procura em todas as pastas; numa pasta, só nela.
  const scope = useMemo(
    () => (folder ? booksInFolder(rows, folder) : rows),
    [rows, folder],
  );
  const shown = useMemo(() => {
    const found = searchBookingLots(scope, query);
    return sort ? sortBookingLots(found, sort.key, sort.dir) : found;
  }, [scope, query, sort]);
  const folders = useMemo(
    () => (folder === undefined ? [] : bookFolders(rows)),
    [rows, folder],
  );
  const tiles = folder === null && !query.trim();
  const folderName = (key: string, name: string) =>
    key === NO_SUPPLIER_FOLDER ? labels.folders.none : name;
  const opened = folder ? folders.find((f) => f.key === folder) : undefined;
  const toggle = (key: BookingLotSortKey) =>
    setSort((s) =>
      s?.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : {
            key,
            dir: columns.find((c) => c.key === key)?.numeric ? "desc" : "asc",
          },
    );

  const muted = <span className="text-zinc-400">—</span>;
  /** Texto longo numa linha só, com "ver mais" quando não cabe. */
  const clamp = (text: string, width: string) =>
    text ? (
      <ClampText
        text={text}
        lines={1}
        more={labels.more}
        less={labels.less}
        className={width}
      />
    ) : (
      muted
    );
  const plain = (text: string) =>
    text ? <span className="whitespace-nowrap">{text}</span> : muted;
  const clockOf = (row: BookingLotRow) =>
    partner
      ? null
      : bookClock(
          { since: row.heldSince, workDoneAt: row.workDoneAt },
          slaHours,
          now,
        );
  const href = (row: BookingLotRow) => `/app/booking/lots/${row.id}`;
  const cell = (row: BookingLotRow, key: ColumnKey) => {
    // Book do fornecedor ainda não enviado: sem número e sem o trabalhado.
    const preparing = bookingLotPreparing(row.status);
    switch (key) {
      case "number":
        return preparing ? (
          muted
        ) : (
          <Link href={href(row)} className={linkClass}>
            {row.number}
          </Link>
        );
      case "status":
        // Numa linha só ("Em andamento" quebrava em duas).
        return (
          <Badge
            tone={statusTone?.[row.status] ?? STATUS_TONE[row.status]}
            className="whitespace-nowrap"
          >
            {row.statusLabel}
          </Badge>
        );
      case "supplier":
        return clamp(row.supplier, "max-w-[10rem]");
      case "factory":
        return clamp(row.factory, "max-w-[11rem]");
      case "factoryStore":
        return plain(row.factoryStore);
      case "origin":
        return clamp(row.origin, "max-w-[8rem]");
      case "itemType":
        return clamp(row.itemType, "max-w-[8rem]");
      case "incoterm":
        return plain(row.incoterm);
      case "owner":
        return clamp(row.owner, "max-w-[9rem]");
      case "date":
        return plain(row.dateText);
      case "createdAt":
        return plain(row.createdText);
      case "firstAccess":
      case "firstDownload":
        return (
          <StepTouchPlainValue
            kind={TOUCH_KIND[key]}
            value={
              key === "firstAccess" ? row.touch?.access : row.touch?.download
            }
          />
        );
      case "fileName":
        return clamp(row.fileName, "max-w-[11rem]");
      case "workedCount":
        // Itens trabalhados na Seleção de itens (o total é a coluna Itens).
        return preparing ? muted : String(row.workedCount);
      case "workedPct":
        // Completude: os itens trabalhados; na lista do fornecedor, enquanto
        // ele preenche, os itens com tudo o que o book pede e o envio.
        return (
          <span
            {...(partner
              ? { "data-partner-booking-worked": row.completion?.percent ?? 0 }
              : { "data-booking-lot-worked": row.completion?.percent ?? 0 })}
          >
            <CompletionBar c={row.completion} />
          </span>
        );
      case "holder":
        // O fornecedor vê de quem é a vez: "Aguardando você" ou "Aguardando
        // Wellmix".
        if (partner)
          return row.turn ? (
            <span
              data-row-turn={row.turn.party}
              data-row-turn-you={row.turn.you ? "" : undefined}
            >
              <Badge tone={turnTone(row.turn.party)}>{row.turn.text}</Badge>
            </span>
          ) : (
            muted
          );
        // Com quem está: a pessoa ou "Livre" (Travar e Liberar ficam em Ações).
        return (
          <span
            className="whitespace-nowrap"
            data-booking-lot-holder={row.lockId ?? "free"}
          >
            {row.lockId ? (
              row.holder || "—"
            ) : (
              <span className="text-zinc-500">{labels.free}</span>
            )}
          </span>
        );
      case "lockScope":
        return row.lockId ? plain(row.lockScope) : muted;
      case "heldMinutes": {
        const due = row.due ? (
          <span className="whitespace-nowrap" data-row-sla={row.due.state}>
            {row.due.node}
          </span>
        ) : (
          muted
        );
        if (partner) return due;
        // Quanto falta, quanto está atrasado ou há quanto tempo está feito
        // (dono, 24/11/2026); no balão, o prazo e há quanto tempo está com a
        // pessoa. A data fica na coluna seguinte (dono, 07/12/2026).
        const clock = clockOf(row);
        // Sem trava, o prazo da atividade do book (dono, 24/12/2026).
        if (!clock) return due;
        const text = bookClockText(clock, labels.clock);
        const tone = CLOCK_TONE[clock.stage];
        const title =
          clock.stage === "done"
            ? labels.clock.doneHint
            : `${clock.stage === "late" ? labels.slaLate : labels.slaOk} · ${labels.clock.heldBy
                .replace("{name}", row.holder || "—")
                .replace("{time}", durationText(clock.elapsed))}`;
        return (
          <span
            className="inline-flex items-center gap-1.5 whitespace-nowrap"
            title={title}
            data-booking-sla={clock.stage}
          >
            {clock.stage === "done" ? (
              <span aria-hidden className="text-[11px] text-emerald-600">
                ✓
              </span>
            ) : (
              <span
                aria-hidden
                className={cx("size-1.5 shrink-0 rounded-full", tone.dot)}
              />
            )}
            <span className={cx("font-medium", tone.text)}>{text.main}</span>
          </span>
        );
      }
      case "heldDue": {
        // "até 24/11 21:37", "venceu 24/11 21:37" ou "em 24/11 21:37".
        const clock = clockOf(row);
        if (!clock) return muted;
        return (
          <span
            className="whitespace-nowrap tabular-nums text-zinc-600"
            data-booking-sla-at
            data-booking-sla-stage={clock.stage}
          >
            {bookClockText(clock, labels.clock).at}
          </span>
        );
      }
      case "pendingItems":
        return row.pendingItems ? (
          <Badge tone="warning">{row.pendingItems}</Badge>
        ) : (
          muted
        );
      case "viable":
      case "below":
      case "loss":
      case "missing":
        // Um sinal da previsão por coluna (antes, os quatro selos juntos).
        return row[key] > 0 ? (
          <span title={labels.signal[key]} data-booking-lot-signal={key}>
            <Badge tone={SIGNAL_TONE[key]}>{row[key]}</Badge>
          </span>
        ) : (
          muted
        );
      case "actions":
        // Abrir (o ícone) e, na Wellmix, Travar ou Liberar.
        return (
          <span className="flex items-center justify-end gap-2 whitespace-nowrap">
            {partner ? null : row.lockId ? (
              // A trava pelo tipo é liberada na faixa de cima (vale para
              // todos os books do tipo).
              row.lockCanRelease && !row.lockByType ? (
                <form action={unlockBookingAction}>
                  <input type="hidden" name="lockId" value={row.lockId} />
                  <input type="hidden" name="folder" value={folder ?? ""} />
                  <button
                    type="submit"
                    className={cx(linkClass, "text-xs")}
                    data-booking-unlock-row
                  >
                    {labels.unlock}
                  </button>
                </form>
              ) : null
            ) : // Só depois do rascunho (dono, 24/11/2026).
            ["closed", "in_progress", "done"].includes(row.status) ? (
              <form action={lockBookingLotAction}>
                <input type="hidden" name="lotId" value={row.id} />
                <input type="hidden" name="folder" value={folder ?? ""} />
                <button
                  type="submit"
                  className={cx(linkClass, "text-xs")}
                  data-booking-lock-row
                >
                  {labels.lock}
                </button>
              </form>
            ) : null}
            <OpenLink
              href={href(row)}
              label={labels.open}
              data-booking-lot-open={row.id}
            />
          </span>
        );
      default: {
        // Os números (os textos têm o seu caso, numa linha só).
        const v: unknown = row[key];
        return v === "" || v === null || v === undefined ? muted : String(v);
      }
    }
  };

  return (
    <div
      className="space-y-2"
      {...(partner ? {} : { "data-booking-lots": "" })}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex w-full max-w-md flex-col gap-1 text-xs font-medium text-zinc-700">
          {labels.search}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels.searchPlaceholder}
            className={inputClass}
            data-booking-lots-search
          />
        </label>
        <span className="text-xs text-zinc-500" data-booking-lots-count>
          {labels.count
            .replace("{n}", String(shown.length))
            .replace("{total}", String(scope.length))}
        </span>
      </div>
      {folder === undefined ? null : (
        <div
          className="flex flex-wrap items-center justify-between gap-2 text-sm"
          data-book-folder-path={folder ?? ""}
        >
          {folder ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Link
                href="/app/booking"
                className={linkClass}
                data-book-folders-root
              >
                {labels.folders.root}
              </Link>
              <span aria-hidden className="text-zinc-400">
                /
              </span>
              <span
                className="truncate font-medium text-zinc-900"
                data-no-translate
              >
                {folder === ALL_BOOKS_FOLDER
                  ? labels.folders.allTitle
                  : opened
                    ? folderName(opened.key, opened.name)
                    : folder}
              </span>
            </span>
          ) : (
            <span className="text-xs text-zinc-500">{labels.folders.hint}</span>
          )}
          {folder === ALL_BOOKS_FOLDER ? null : (
            <Link
              href={`/app/booking?folder=${ALL_BOOKS_FOLDER}`}
              className={cx(linkClass, "text-xs")}
              data-book-folders-all
            >
              {labels.folders.all}
            </Link>
          )}
        </div>
      )}
      {tiles ? (
        <ul
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          data-book-folders={folders.length}
        >
          {folders.map((f) => (
            <li key={f.key}>
              <Link
                href={`/app/booking?folder=${encodeURIComponent(f.key)}`}
                className="flex h-full items-start gap-3 rounded-xl border border-zinc-200 bg-white p-3 transition hover:border-brand-300 hover:bg-brand-50/40"
                data-book-folder={f.key}
              >
                <FolderIcon />
                <span className="min-w-0 flex-1">
                  <span
                    className="line-clamp-2 text-sm font-semibold text-zinc-900"
                    title={folderName(f.key, f.name)}
                    data-no-translate
                  >
                    {folderName(f.key, f.name)}
                  </span>
                  <span className="mt-0.5 block text-xs text-zinc-600">
                    {f.books === 1
                      ? labels.folders.one
                      : labels.folders.count.replace("{n}", String(f.books))}
                    {" · "}
                    {labels.folders.items.replace("{n}", String(f.items))}
                  </span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    {f.drafts ? (
                      <Badge tone="warning">
                        {labels.folders.drafts.replace("{n}", String(f.drafts))}
                      </Badge>
                    ) : null}
                    {f.lastText
                      ? labels.folders.last.replace("{date}", f.lastText)
                      : null}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : shown.length ? (
        <TableTools
          dense
          tableClassName={partner ? "min-w-[80rem]" : "min-w-[108rem]"}
          sortable={false}
          searchable={false}
        >
          <thead>
            <tr>
              {columns.map(({ key, numeric }) => {
                if (key === "heldDue" || key === "actions")
                  return (
                    <Th
                      key={key}
                      className={cx(key === "actions" && "text-right")}
                    >
                      {key === "actions" ? labels.actions : labels.heldDue}
                    </Th>
                  );
                const active = sort?.key === key;
                const touch =
                  key === "firstAccess" || key === "firstDownload" ? key : null;
                return (
                  <Th
                    key={key}
                    data-step-touch-head={touch ? TOUCH_KIND[touch] : undefined}
                    aria-sort={
                      active
                        ? sort?.dir === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    className={cx(numeric && "text-right", FROZEN[key])}
                  >
                    <button
                      type="button"
                      onClick={() => toggle(key)}
                      title={labels.sortBy.replace("{col}", labels.cols[key])}
                      className={cx(
                        "inline-flex items-center gap-1 uppercase hover:text-brand-700",
                        active && "text-brand-700",
                      )}
                      data-booking-lots-sort={key}
                    >
                      {touch ? (
                        <span title={labels.touchHints[touch]}>
                          {labels.cols[key]}
                        </span>
                      ) : (
                        labels.cols[key]
                      )}
                      <span aria-hidden className="text-[10px]">
                        {active ? (sort?.dir === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                    </button>
                  </Th>
                );
              })}
            </tr>
          </thead>
          <tbody {...(partner ? { "data-partner-booking-list": "" } : {})}>
            {shown.map((row) => (
              <tr
                key={row.id}
                className="group transition hover:bg-brand-50/40"
                {...(partner
                  ? {
                      "data-partner-booking": row.id,
                      "data-partner-booking-status": row.status,
                    }
                  : { "data-booking-lot-row": row.id })}
              >
                {columns.map(({ key, numeric }) => (
                  <Td
                    key={key}
                    className={cx(
                      "h-9 align-middle leading-snug",
                      (numeric || key === "actions") &&
                        "text-right tabular-nums",
                      FROZEN[key] &&
                        cx(FROZEN[key], "bg-white group-hover:bg-brand-50"),
                    )}
                    data-booking-frozen={FROZEN[key] ? key : undefined}
                  >
                    {cell(row, key)}
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </TableTools>
      ) : (
        <Empty>{labels.noMatch}</Empty>
      )}
    </div>
  );
}
