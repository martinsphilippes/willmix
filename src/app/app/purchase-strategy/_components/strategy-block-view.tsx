import { partyPickerLabels } from "@/components/party-picker-labels";
import {
  partnerLoginTexts,
  preOrderPrice,
} from "@/components/replenishment-panels";
import {
  compositionLabels,
  occupancyGateLabels,
} from "@/components/order-terms-labels";
import { ItemName } from "@/components/table-parts";
import type { StepTouchPlain } from "@/components/step-touch-plain";
import { Alert, Empty, PageHeader, Table, Td, Th } from "@/components/ui";
import { productNameText, type Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { getT } from "@/i18n/server";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { isAdmin } from "@/lib/auth/permissions";
import { brasiliaDay, formatDate } from "@/lib/dates";
import type { User } from "@/lib/db";
import type { StrategyBlockPlan } from "@/lib/db/schema";
import {
  RECIPIENT_ISSUES,
  RECIPIENT_WARNINGS,
} from "@/lib/purchase-recipients";
import { PORTAL_MIN_PASSWORD } from "@/lib/services/portal-access";
import { productFaces } from "@/lib/services/product-faces";
import { canChooseStrategy } from "@/lib/services/purchase-strategy";
import { referenceContainer } from "@/lib/services/request-occupancy";
import {
  blockContents,
  blockHref,
  blockRecipients,
  waitingBlocks,
  type StrategyBlock,
} from "@/lib/services/strategy-blocks";
import { getSettings } from "@/lib/settings";
import { blockDates, blockPieces } from "@/lib/strategy-blocks";
import type { PartnerLoginSetup, RecipientTexts } from "./recipient-row";
import { StrategyBlockEditor, type StrategyBlockTexts } from "./strategy-block";
import { touchCells, touchHeads, type TouchTexts } from "./strategy-card";
import type { StrategySituation } from "./strategy-view";

/*
 * A Estratégia de compra em blocos (dono, 23/12/2026;
 * docs/PURCHASE_DEMAND.md, "Reposição em blocos por fornecedor e família"):
 * a lista dos blocos e a tela de um bloco.
 */

/** Os textos do destinatário (o card da solicitação e o bloco). */
export const recipientTexts = (t: Translate): RecipientTexts => ({
  checking: t("strategy.recipients.checking"),
  logins: t("strategy.recipients.logins"),
  ok: t("strategy.recipients.ok"),
  issues: Object.fromEntries(
    RECIPIENT_ISSUES.map((i) => [i, t(`strategy.issue.${i}` as DictionaryKey)]),
  ),
  warnings: Object.fromEntries(
    RECIPIENT_WARNINGS.map((w) => [
      w,
      t(`strategy.warning.${w}` as DictionaryKey),
    ]),
  ),
  fix: t("strategy.issue.fix"),
});

/** Gerar o login do parceiro na tela: só o administrador (EQUIPE_ACESSOS.md). */
export const partnerLoginSetup = (
  user: User,
  t: Translate,
): PartnerLoginSetup | null =>
  isAdmin(user)
    ? {
        minPassword: PORTAL_MIN_PASSWORD,
        texts: partnerLoginTexts(t, PORTAL_MIN_PASSWORD),
      }
    : null;

/** "Bloco Ningbo · Utilidades", nas Enviadas e no resultado do envio. */
export const planTitle = (
  plan: Pick<StrategyBlockPlan, "supplierName" | "familyName">,
  t: Translate,
) =>
  t("strategyBlock.sent", {
    supplier: plan.supplierName ?? t("strategyBlock.noSupplier"),
    family: plan.familyName ?? t("strategyBlock.noFamily"),
  });

/** As solicitações do bloco (o lote), a chave do 1º acesso e 1º download. */
export const blockSubjects = (block: StrategyBlock) => [
  ...new Set(block.demands.map((d) => d.groupId ?? d.id)),
];

/** O 1º acesso e o 1º download do bloco: os mais antigos das reposições. */
export function firstTouch(touches: StepTouchPlain[]): StepTouchPlain {
  const oldest = (kind: "access" | "download") =>
    touches
      .flatMap((x) => (x[kind] ? [x[kind]] : []))
      .sort((a, b) => a.at.localeCompare(b.at))[0] ?? null;
  return { access: oldest("access"), download: oldest("download") };
}

export interface StrategyBlockListRow {
  key: string;
  supplierName: string | null;
  familyName: string | null;
  products: number;
  rounds: number;
  first: string | null;
  last: string | null;
  demands: number;
  pieces: number;
  cartons: number | null;
  cbm: number | null;
  containers: number | null;
  subjectIds: string[];
}

export async function strategyBlockRows(
  user: User,
  blocks: readonly StrategyBlock[],
): Promise<StrategyBlockListRow[]> {
  if (!blocks.length) return [];
  const [contents, settings] = await Promise.all([
    blockContents(user, blocks),
    getSettings(),
  ]);
  const container = referenceContainer([], settings.containerTypes);
  return blocks.map((b) => {
    const { demands, products } = contents.get(b.key)!;
    const dates = blockDates(demands);
    const pieces = blockPieces(demands, dates);
    let total = 0;
    let cartons = 0;
    let cbm = 0;
    // Produto sem a caixa ou o CBM: o total do bloco não fecha ("—").
    let known = true;
    for (const p of products) {
      const list = pieces.get(p.productId) ?? [];
      total += list.reduce((s, n) => s + n, 0);
      if (!p.masterQty || !p.cbmPerCarton) {
        known = false;
        continue;
      }
      const boxes = list.reduce(
        (s, n) => s + Math.ceil(n / p.masterQty! - 1e-9),
        0,
      );
      cartons += boxes;
      cbm += boxes * p.cbmPerCarton;
    }
    const dated = dates.filter(Boolean);
    return {
      key: b.key,
      supplierName: b.supplierName,
      familyName: b.family?.name ?? null,
      products: products.length,
      rounds: dates.length,
      first: dated[0] ?? null,
      last: dated.at(-1) ?? null,
      demands: demands.length,
      pieces: total,
      cartons: known ? cartons : null,
      cbm: known ? cbm : null,
      containers: known && container ? cbm / container.capacityCbm : null,
      subjectIds: blockSubjects(b),
    };
  });
}

export function StrategyBlocksTable({
  t,
  rows,
  touchTexts,
  touchOf,
  situation,
}: {
  t: Translate;
  rows: StrategyBlockListRow[];
  touchTexts: TouchTexts;
  touchOf: (row: StrategyBlockListRow) => StepTouchPlain;
  situation: StrategySituation;
}) {
  if (!rows.length) return <Empty>{t("strategyBlock.empty")}</Empty>;
  const num = (n: number | null, digits = 0) =>
    n === null
      ? "—"
      : n.toLocaleString(t.intl, { maximumFractionDigits: digits });
  return (
    <Table data-strategy-blocks={rows.length} tableClassName="min-w-[64rem]">
      <thead>
        <tr>
          <Th>{t("strategyBlock.supplier")}</Th>
          <Th>{t("strategyBlock.family")}</Th>
          <Th className="text-right">{t("strategyBlock.products")}</Th>
          <Th className="text-right">{t("strategyBlock.rounds")}</Th>
          <Th>{t("strategyBlock.first")}</Th>
          <Th>{t("strategyBlock.last")}</Th>
          <Th className="text-right">{t("strategyBlock.demands")}</Th>
          <Th className="text-right">{t("strategyTable.pieces")}</Th>
          <Th className="text-right">{t("strategyBlock.boxes")}</Th>
          <Th className="text-right">{t("strategyTable.cbm")}</Th>
          <Th className="text-right">{t("strategyBlock.containers")}</Th>
          {situation.heads.map((head) => (
            <Th key={head}>{head}</Th>
          ))}
          {touchHeads(touchTexts).map((head, i) => (
            <Th key={i}>{head}</Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} data-strategy-block-link={r.key}>
            <Td className="min-w-48">
              <ItemName
                name={r.supplierName ?? t("strategyBlock.noSupplier")}
                href={blockHref(r.key)}
              />
            </Td>
            <Td>{r.familyName ?? t("strategyBlock.noFamily")}</Td>
            <Td className="text-right tabular-nums">{num(r.products)}</Td>
            <Td className="text-right tabular-nums">{num(r.rounds)}</Td>
            <Td data-sort={r.first ?? ""}>
              {r.first ? formatDate(r.first, t) : "—"}
            </Td>
            <Td data-sort={r.last ?? ""}>
              {r.last ? formatDate(r.last, t) : "—"}
            </Td>
            <Td className="text-right tabular-nums">{num(r.demands)}</Td>
            <Td className="text-right tabular-nums">{num(r.pieces)}</Td>
            <Td className="text-right tabular-nums">{num(r.cartons)}</Td>
            <Td className="text-right tabular-nums">{num(r.cbm, 2)}</Td>
            <Td className="text-right tabular-nums">{num(r.containers, 2)}</Td>
            {(situation.cells[r.key] ?? []).map((value, i) => (
              <Td key={`s${i}`} className="whitespace-nowrap">
                {value}
              </Td>
            ))}
            {touchCells(touchOf(r)).map((value, i) => (
              <Td key={i} className="whitespace-nowrap">
                {value}
              </Td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/** A tela de um bloco: produtos × programações, containers e destinatários. */
export async function StrategyBlockPage({
  user,
  blockKey,
}: {
  user: User;
  blockKey: string;
}) {
  const t = await getT();
  const block = (await waitingBlocks()).find((b) => b.key === blockKey);
  if (!block)
    return (
      <div>
        <PageHeader title={t("strategy.title")} />
        <div data-strategy-block-gone>
          <Alert tone="warning">{t("strategyBlock.gone")}</Alert>
        </div>
      </div>
    );
  const [contents, recipients, settings, faces] = await Promise.all([
    blockContents(user, [block]),
    blockRecipients(block, t),
    getSettings(),
    productFaces(block.demands.map((d) => d.productId!)),
  ]);
  const { demands, products } = contents.get(block.key)!;
  const dates = blockDates(demands);
  const pieces = blockPieces(demands, dates);
  const seesPrice = canSeePurchasePrice(user);
  const priceOf = (productId: string) => {
    if (!seesPrice) return null;
    const list = new Set(
      block.demands
        .filter((d) => d.productId === productId && d.preOrder?.unitPrice)
        .map((d) => preOrderPrice(d.preOrder!, t)),
    );
    return [...list].join(" · ") || null;
  };
  const texts: StrategyBlockTexts = {
    ...recipientTexts(t),
    product: t("consultaContainers.product"),
    price: t("strategyBlock.price"),
    share: t("consultaContainers.share"),
    shareOf: t("consultaContainers.shareOf", { product: "{product}" }),
    varies: t("consultaContainers.shareVaries"),
    roundN: t("consultaContainers.roundN", { n: "{n}" }),
    noDate: t("strategyBlock.noDate"),
    include: t("strategyBlock.include", { round: "{round}" }),
    dateOf: t("strategyBlock.dateOf", { round: "{round}" }),
    past: t("strategyBlock.past"),
    demandsN: t("strategyBlock.demandsN", { n: "{n}" }),
    cartons: t("consultaContainers.cartons"),
    pieces: t("consultaContainers.pieces"),
    noBox: t("strategyBlock.noBox"),
    total: t("consultaContainers.total"),
    cbm: t("consultaContainers.cbm"),
    containers: t("consultaContainers.containers", {
      n: "{n}",
      code: "{code}",
    }),
    hint: t("strategyBlock.hint"),
    firstDate: t("strategyBlock.firstDate"),
    interval: t("strategyBlock.interval"),
    applyDates: t("strategyBlock.applyDates"),
    partial: t("strategyBlock.partial", { list: "{list}" }),
    outside: t("strategyBlock.outside"),
    recipientsTitle: t("strategyBlock.recipientsTitle"),
    supplierBadge: t("strategyBlock.supplierBadge"),
    markAll: t("strategyBlock.markAll", { n: "{n}" }),
    unmarkAll: t("strategy.recipients.clear"),
    noSupplier: t("strategyBlock.noSupplierHint"),
    others: t("strategyBlock.others", { n: "{n}" }),
    added: t("strategy.recipients.added"),
    search: t("strategy.recipients.search"),
    missingRecipient: t("strategyBlock.missing"),
    noOkRecipient: t("strategyBlock.noOk"),
    nothing: t("strategyBlock.nothing"),
    summary: t("strategyBlock.summary", {
      products: "{products}",
      rounds: "{rounds}",
      demands: "{demands}",
      left: "{left}",
    }),
    note: t("strategy.note"),
    submit: t("strategyBlock.submit"),
    working: t("strategyBlock.working"),
    picker: partyPickerLabels(t, true),
    intl: t.intl,
  };
  return (
    <div>
      <PageHeader
        title={`${block.supplierName ?? t("strategyBlock.noSupplier")} · ${block.family?.name ?? t("strategyBlock.noFamily")}`}
        subtitle={t("strategyBlock.subtitle")}
      />
      <StrategyBlockEditor
        blockKey={block.key}
        demands={demands}
        dates={dates}
        today={brasiliaDay(new Date())}
        container={referenceContainer([], settings.containerTypes)}
        rows={products
          .map((p) => ({
            productId: p.productId,
            name: productNameText(t, p.name),
            sku: faces.get(p.productId)?.sku ?? null,
            photoId: faces.get(p.productId)?.photoId ?? null,
            price: priceOf(p.productId),
            masterQty: p.masterQty,
            cbmPerCarton: p.cbmPerCarton,
            pieces: pieces.get(p.productId) ?? dates.map(() => 0),
          }))
          .sort((a, b) => a.name.localeCompare(b.name, t.intl))}
        supplierId={block.supplierId}
        otherIds={recipients.otherIds}
        checks={Object.fromEntries(recipients.checks)}
        canChoose={canChooseStrategy(user)}
        partnerLogin={partnerLoginSetup(user, t)}
        texts={texts}
        composition={compositionLabels(t)}
        gate={{
          ...occupancyGateLabels(t),
          blockedText: t("strategy.error.container_occupancy"),
        }}
      />
    </div>
  );
}
