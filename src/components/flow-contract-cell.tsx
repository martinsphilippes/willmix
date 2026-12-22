import { FileField } from "@/components/file-field";
import type { Translate } from "@/i18n";
import type { Order, Requirement, User } from "@/lib/db/schema";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { can } from "@/lib/auth/function-access";
import { ownsParty } from "@/lib/auth/profile-view";
import { contractDocumentReady } from "@/lib/purchase-rounds";
import {
  ORDER_SIGNED_SUPPLIER,
  ORDER_SIGNED_WELLMIX,
  isPurchaseFlow,
} from "@/lib/workflow/templates";
import { uploadSignedContractAction } from "@/app/app/actions/order-signature";
import { Td, Th } from "./ui";

/*
 * Contrato na linha do pedido (dono, 17/12/2026; docs/FLOW_MENU.md, "Contrato
 * antes da Embalagem"): com o pedido feito, o PDF e o Excel de qualquer
 * pedido filho e, na mesma linha, onde subir o contrato assinado e carimbado.
 * Só a Wellmix e o fornecedor do pedido (o contrato tem o preço de compra).
 */

export type ContractSignatures = Map<
  string,
  { wellmix: Requirement | null; supplier: Requirement | null }
>;

/** As assinaturas dos pedidos da tabela, numa leitura só. */
export async function loadContractSignatures(
  orderIds: string[],
): Promise<ContractSignatures> {
  const out: ContractSignatures = new Map();
  if (!orderIds.length) return out;
  const { getStore } = await import("@/lib/db");
  const rows = await getStore()
    .list("requirements", {
      filter: {
        orderId: orderIds,
        key: [ORDER_SIGNED_WELLMIX, ORDER_SIGNED_SUPPLIER],
      },
    })
    .catch(() => [] as Requirement[]);
  for (const id of orderIds)
    out.set(id, {
      wellmix:
        rows.find((r) => r.orderId === id && r.key === ORDER_SIGNED_WELLMIX) ??
        null,
      supplier:
        rows.find((r) => r.orderId === id && r.key === ORDER_SIGNED_SUPPLIER) ??
        null,
    });
  return out;
}

/** Quem vê pode abrir o contrato deste pedido (a Wellmix ou o fornecedor dele)? */
export function seesContract(user: User, order: Pick<Order, "supplierId">) {
  return (
    isWellmix(user) ||
    (user.role === "supplier" && ownsParty(user, order.supplierId))
  );
}

export function ContractHead({ t }: { t: Translate }) {
  return (
    <Th className="whitespace-nowrap" data-flow-contract-head="">
      {t("flow.contract.head")}
    </Th>
  );
}

export function ContractTd({
  t,
  user,
  order,
  signatures,
  back,
}: {
  t: Translate;
  user: User;
  order: Order;
  signatures: ContractSignatures;
  /** Endereço da tabela, para voltar depois do envio. */
  back: string;
}) {
  if (
    !isPurchaseFlow(order) ||
    !contractDocumentReady(order) ||
    !seesContract(user, order) ||
    order.status === "CANCELLED"
  )
    return (
      <Td className="text-zinc-400" data-flow-contract="">
        —
      </Td>
    );
  const sig = signatures.get(order.id) ?? { wellmix: null, supplier: null };
  const wellmixDone = sig.wellmix?.status === "done";
  const supplierDone = sig.supplier?.status === "done";
  const id = encodeURIComponent(order.id);
  // De quem é o envio agora: a Wellmix primeiro, depois o fornecedor (o
  // administrador também sobe o do fornecedor recebido por fora).
  const side: "wellmix" | "supplier" | "onBehalf" | null =
    sig.wellmix && !wellmixDone
      ? isWellmix(user) && can(user, "contract.sign")
        ? "wellmix"
        : null
      : sig.supplier && !supplierDone
        ? user.role === "supplier"
          ? "supplier"
          : isAdmin(user)
            ? "onBehalf"
            : null
        : null;
  const badge = (done: boolean, label: string, who: string) => (
    <span
      data-flow-contract-signed={done ? who : undefined}
      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
        done ? "bg-green-50 text-green-800" : "bg-zinc-100 text-zinc-600"
      }`}
    >
      {done ? "✓ " : ""}
      {label}
    </span>
  );
  return (
    <Td
      className="min-w-[15rem] whitespace-nowrap"
      data-flow-contract={order.id}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {/* rel="noopener" (sem noreferrer): o 1º download do passo vem
            pelo endereço de origem (docs/STEP_TOUCHES.md). */}
        <a
          href={`/api/orders/${id}/purchase-order`}
          rel="noopener"
          className="font-medium text-brand-700 underline"
          data-flow-contract-pdf=""
        >
          PDF
        </a>
        <a
          href={`/api/orders/${id}/purchase-order/xlsx`}
          rel="noopener"
          className="font-medium text-brand-700 underline"
          data-flow-contract-xlsx=""
        >
          Excel
        </a>
        {sig.wellmix
          ? badge(wellmixDone, t("flow.contract.wellmix"), "wellmix")
          : null}
        {sig.supplier
          ? badge(supplierDone, t("flow.contract.supplier"), "supplier")
          : null}
      </div>
      {side ? (
        <form
          action={uploadSignedContractAction}
          className="mt-1 flex items-center gap-1"
          data-flow-contract-upload={side}
        >
          <input type="hidden" name="orderId" value={order.id} />
          <input type="hidden" name="back" value={back} />
          {side === "onBehalf" ? (
            <input type="hidden" name="onBehalf" value="1" />
          ) : null}
          <FileField
            name="signedFile"
            required
            accept="application/pdf,image/jpeg,image/png,image/webp"
            aria-label={t(
              side === "onBehalf"
                ? "flow.contract.uploadSupplier"
                : "flow.contract.upload",
            )}
            className="max-w-[10rem] text-[11px] file:mr-1 file:rounded file:border file:border-zinc-300 file:bg-white file:px-1.5 file:py-0.5 file:text-[11px]"
          />
          <button
            type="submit"
            className="rounded bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-brand-700"
          >
            {t(
              side === "onBehalf"
                ? "flow.contract.sendSupplier"
                : "flow.contract.send",
            )}
          </button>
        </form>
      ) : null}
    </Td>
  );
}
