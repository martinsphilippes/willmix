import { FileField } from "@/components/file-field";
import Link from "next/link";
import type { Translate } from "@/i18n";
import type { Order, Requirement, User } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { can } from "@/lib/auth/function-access";
import { ownsParty } from "@/lib/auth/profile-view";
import { isOrderOpen } from "@/lib/order-status";
import { childKindLabel, childSortKey } from "@/lib/order-kind";
import { isRoundsParent } from "@/lib/purchase-rounds";
import {
  ORDER_SIGNED_SUPPLIER,
  ORDER_SIGNED_WELLMIX,
} from "@/lib/workflow/templates";
import { uploadSignedContractAction } from "@/app/app/actions/order-signature";
import { Empty, OpenLink, Table, Td, Th, formatDate, rowClass } from "./ui";
import { SituationHeads } from "./order-standard-cells";
import { CompletionTd, SlaTd, TurnTd } from "./situation-cells";
import { ActionsTd, ActionsTh } from "./table-parts";
import { stepSituations } from "@/lib/services/step-situation";
import { EMPTY_SITUATION, type StepSituation } from "@/lib/step-situation";
import { partyOfRole, type TurnParty } from "@/lib/turn";

/*
 * Passo Contrato (dono, 18/12/2026: "não tem tela de trabalho para baixar e
 * carregar o contrato assinado"): uma linha por contrato (cada entrega e
 * cada amostra do Master control, também as em espera, e o pedido sem
 * filhos), com o que importa no passo: o Master control, o contrato, o
 * fornecedor, as duas assinaturas, o PDF e o Excel, o envio do assinado e
 * carimbado na própria linha e o atalho para a página do contrato. Só a
 * Wellmix e o fornecedor do pedido (o contrato tem o preço de compra).
 */

type Side = "wellmix" | "supplier" | "onBehalf";

export interface ContractRow {
  order: Order;
  parent: Order | null;
  supplierName: string;
  wellmix: Requirement | null;
  supplier: Requirement | null;
  /** O que quem vê pode enviar agora; nulo: nada a fazer. */
  side: Side | null;
  /** Completude, com quem está e prazo (dono, 24/12/2026). */
  situation: StepSituation;
}

/** Contratos dos pedidos de compra abertos que quem vê enxerga. */
export async function loadContractRows(user: User): Promise<ContractRow[]> {
  const wellmix = isWellmix(user);
  if (!wellmix && user.role !== "supplier") return [];
  const store = getStore();
  const orders = (
    await store.list("orders", { filter: { flow: "supplier_request" } })
  ).filter(
    (o) =>
      isOrderOpen(o.status) &&
      !isRoundsParent(o) &&
      (wellmix || ownsParty(user, o.supplierId)),
  );
  if (!orders.length) return [];
  const reqs = await store.list("requirements", {
    filter: {
      orderId: orders.map((o) => o.id),
      key: [ORDER_SIGNED_WELLMIX, ORDER_SIGNED_SUPPLIER],
    },
  });
  const parentIds = [
    ...new Set(
      orders.map((o) => o.parentOrderId).filter((x): x is string => !!x),
    ),
  ];
  const parents = parentIds.length
    ? await store.list("orders", { filter: { id: parentIds } })
    : [];
  const supplierIds = [...new Set(orders.map((o) => o.supplierId))];
  const parties = supplierIds.length
    ? await store.list("parties", { filter: { id: supplierIds } })
    : [];
  const signer = wellmix && can(user, "contract.sign");
  const situations = await stepSituations(
    "order/contract",
    orders.map((o) => o.id),
    partyOfRole(user.role),
  );
  const rows: ContractRow[] = [];
  for (const order of orders) {
    const w = reqs.find(
      (r) => r.orderId === order.id && r.key === ORDER_SIGNED_WELLMIX,
    );
    const s = reqs.find(
      (r) => r.orderId === order.id && r.key === ORDER_SIGNED_SUPPLIER,
    );
    if (!w && !s) continue;
    const wDone = w?.status === "done";
    const sDone = !s || s.status === "done";
    // Contrato assinado pelos dois: sai da lista do passo.
    if (wDone && sDone) continue;
    const side: Side | null = !wDone
      ? signer
        ? "wellmix"
        : null
      : !sDone
        ? !wellmix
          ? "supplier"
          : isAdmin(user)
            ? "onBehalf"
            : null
        : null;
    rows.push({
      order,
      parent: parents.find((p) => p.id === order.parentOrderId) ?? null,
      supplierName: parties.find((p) => p.id === order.supplierId)?.name ?? "—",
      wellmix: w ?? null,
      supplier: s ?? null,
      side,
      situation: situations.get(order.id) ?? EMPTY_SITUATION,
    });
  }
  return rows.sort(
    (a, b) =>
      (a.parent?.number ?? a.order.number) -
        (b.parent?.number ?? b.order.number) ||
      childSortKey(a.order) - childSortKey(b.order),
  );
}

/** Pendência de quem vê: a assinatura dele (o administrador pelo fornecedor não conta). */
export const contractRowIsMine = (r: ContractRow) =>
  r.side === "wellmix" || r.side === "supplier";

export function ContractDesk({
  t,
  rows,
  back,
  viewer,
}: {
  t: Translate;
  rows: ContractRow[];
  /** Quem vê, para o "Aguardando você". */
  viewer: TurnParty | null;
  /** Endereço da tela, para voltar depois do envio. */
  back: string;
}) {
  if (!rows.length) return <Empty>{t("contractDesk.empty")}</Empty>;
  const sig = (r: Requirement | null) =>
    !r ? (
      "—"
    ) : r.status === "done" ? (
      <span className="font-medium text-green-800">
        ✓ {formatDate(r.submittedAt, t)}
      </span>
    ) : (
      <span className="text-amber-700">{t("contractDesk.pending")}</span>
    );
  return (
    <Table>
      <thead>
        <tr>
          <Th>{t("contractDesk.master")}</Th>
          <Th>{t("contractDesk.contract")}</Th>
          <Th>{t("contractDesk.supplier")}</Th>
          <Th>{t("contractDesk.wellmix")}</Th>
          <Th>{t("contractDesk.supplierSign")}</Th>
          <SituationHeads t={t} omit={["step"]} />
          <Th>{t("contractDesk.files")}</Th>
          <Th>{t("contractDesk.upload")}</Th>
          <ActionsTh label={t("tableParts.actions")} />
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const id = encodeURIComponent(row.order.id);
          return (
            <tr
              key={row.order.id}
              className={rowClass}
              data-contract-row={row.order.id}
              data-contract-side={row.side ?? ""}
            >
              <Td className="whitespace-nowrap">
                {row.parent ? (
                  <a
                    href={`/app/orders/${encodeURIComponent(row.parent.id)}`}
                    className="text-brand-700 underline"
                  >
                    #{row.parent.number}
                  </a>
                ) : (
                  "—"
                )}
              </Td>
              <Td className="whitespace-nowrap font-medium text-zinc-900">
                {/* O nº do contrato abre a página dele, como o ícone (P16). */}
                <Link
                  href={`/app/orders/${id}/purchase-order`}
                  className="hover:text-brand-700 hover:underline"
                  data-contract-number=""
                >
                  #{row.order.number}
                </Link>
                {row.parent ? (
                  <span className="ml-1 text-xs font-normal text-zinc-500">
                    {childKindLabel(t, row.order)}
                  </span>
                ) : null}
              </Td>
              <Td className="max-w-[14rem] truncate">{row.supplierName}</Td>
              <Td className="whitespace-nowrap">{sig(row.wellmix)}</Td>
              <Td className="whitespace-nowrap">{sig(row.supplier)}</Td>
              <TurnTd
                t={t}
                party={row.situation.party}
                viewer={viewer}
                href={`/app/orders/${id}/purchase-order`}
              />
              <SlaTd t={t} dueAt={row.situation.dueAt} />
              <CompletionTd t={t} c={row.situation.completion} />
              <Td className="whitespace-nowrap">
                {/* rel="noopener" (sem noreferrer): o 1º download do passo
                    vem pelo endereço de origem (docs/STEP_TOUCHES.md). */}
                <a
                  href={`/api/orders/${id}/purchase-order`}
                  rel="noopener"
                  className="font-medium text-brand-700 underline"
                  data-contract-pdf=""
                >
                  PDF
                </a>
                <span className="mx-1 text-zinc-300">|</span>
                <a
                  href={`/api/orders/${id}/purchase-order/xlsx`}
                  rel="noopener"
                  className="font-medium text-brand-700 underline"
                  data-contract-xlsx=""
                >
                  Excel
                </a>
              </Td>
              <Td className="min-w-[16rem]">
                {row.side ? (
                  <form
                    action={uploadSignedContractAction}
                    className="flex items-center gap-1"
                    data-contract-upload={row.side}
                  >
                    <input type="hidden" name="orderId" value={row.order.id} />
                    <input type="hidden" name="back" value={back} />
                    {row.side === "onBehalf" ? (
                      <input type="hidden" name="onBehalf" value="1" />
                    ) : null}
                    <FileField
                      name="signedFile"
                      required
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      aria-label={t(
                        row.side === "onBehalf"
                          ? "flow.contract.uploadSupplier"
                          : "flow.contract.upload",
                      )}
                      className="max-w-[11rem] text-[11px] file:mr-1 file:rounded file:border file:border-zinc-300 file:bg-white file:px-1.5 file:py-0.5 file:text-[11px]"
                    />
                    <button
                      type="submit"
                      className="whitespace-nowrap rounded bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-brand-700"
                    >
                      {t(
                        row.side === "onBehalf"
                          ? "flow.contract.sendSupplier"
                          : "flow.contract.send",
                      )}
                    </button>
                  </form>
                ) : (
                  <span className="text-xs text-zinc-500">
                    {t(
                      row.wellmix?.status !== "done"
                        ? "contractDesk.waitWellmix"
                        : "contractDesk.waitSupplier",
                    )}
                  </span>
                )}
              </Td>
              <ActionsTd>
                <OpenLink
                  href={`/app/orders/${id}/purchase-order`}
                  label={t("contractDesk.open")}
                  data-contract-open=""
                />
              </ActionsTd>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
