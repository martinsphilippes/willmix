"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { invalidTarget, parseSheet } from "./sheet-form";
import { requireUser, run, str } from "./helpers";

/** Opção do seletor para o nome antigo digitado à mão (fornecedor não cadastrado). */
const LEGACY_SUPPLIER = "__legacy__";

/*
 * Ficha de compra mestre do produto (cadastro). Só os campos presentes no
 * formulário mudam; o serviço ainda descarta o que o papel não pode editar.
 * A ficha de compra do pedido (/app/orders/<id>/purchase-sheet, com o salvar,
 * as fotos, o "cadastrar o produto com a ficha", o "atualizar o cadastro" e
 * a quantidade pela programação) saiu em 21/12/2026 (D7b de
 * docs/LIMPEZA_GO_LIVE.md).
 */

/** Ficha de compra mestre do produto (cadastro): só Wellmix. */
export async function saveProductSheetAction(form: FormData) {
  const user = await requireUser();
  const productId = z.string().min(1).max(64).parse(str(form, "productId"));
  await run(`/app/products/${productId}`, async () => {
    assertScreen(user, "products");
    const {
      saveProductSheet,
      getProductSheet,
      productSheetDraft,
      withProductColumns,
    } = await import("@/lib/services/product-sheet");
    const { input, invalid } = parseSheet(form);
    // Preço de compra: editar exige ver (dono, 15/11/2026;
    // docs/LINHA_DE_VISAO.md). Sem a permissão, fica o gravado.
    if (!canSeePurchasePrice(user)) {
      delete input.price;
      delete input.currency;
    }
    // Fornecedor escolhido entre os cadastrados: vira o principal do produto
    // e o nome vem do cadastro (o texto digitado não vale).
    const supplierId = z.string().max(64).parse(str(form, "supplierId"));
    const chosen =
      supplierId && supplierId !== LEGACY_SUPPLIER ? supplierId : null;
    // O bloco Fornecedor salvo é do escolhido? (decide a escrita de volta no cadastro)
    let blockIsChosen = false;
    if (chosen) {
      const { getStore } = await import("@/lib/db");
      const { setMainSupplier } =
        await import("@/lib/services/product-suppliers");
      const store = getStore();
      const product = await store.get("products", productId);
      const [previousParty, previousMaster] = await Promise.all([
        product?.supplierId ? store.get("parties", product.supplierId) : null,
        getProductSheet(productId),
      ]);
      // O que a tela mostrava antes de salvar (ficha mestre ou rascunho do produto).
      const draft = product ? productSheetDraft(product, previousParty) : null;
      const shown =
        previousMaster && draft
          ? withProductColumns(previousMaster, draft)
          : (previousMaster ?? draft);
      const { party, changed, link } = await setMainSupplier(
        user,
        productId,
        chosen,
      );
      input.supplierName = party.name.slice(0, 160);
      if (changed) {
        // Trocou o principal: campo que veio igual ao que a tela mostrava é
        // do fornecedor anterior e passa a ser o do escolhido (cadastro e
        // vínculo dele); o que o usuário digitou fica.
        const own: Record<string, string | number | null> = {
          location: party.city?.slice(0, 80) ?? null,
          supplierStore: party.storeNumber?.slice(0, 60) ?? null,
          supplierPhone: party.phone?.slice(0, 40) ?? null,
          factoryItemCode: link?.supplierSku?.slice(0, 60) ?? null,
          price: link?.price ?? null,
          currency: sheetCurrencyOf(link?.currency),
          moq: link?.moq ?? null,
        };
        const bag = input as Record<string, unknown>;
        // Sem principal antes (e sem nome de outro fornecedor na ficha), o
        // que está no formulário não é de outro fornecedor: fica. Campo vazio
        // é completado pelo vínculo do escolhido (preço e moeda juntos).
        const prevName = previousMaster?.supplierName?.trim() || null;
        const nobodys =
          !product?.supplierId && (!prevName || prevName === party.name);
        if (nobodys) {
          if (!sameValue(bag.price, null) || own.price === null) {
            delete own.price;
            delete own.currency;
          }
          if (!sameValue(bag.moq, null) || own.moq === null) delete own.moq;
          // Bloco digitado sem fornecedor: só o que o cadastro tem substitui.
          for (const key of [
            "location",
            "supplierStore",
            "supplierPhone",
            "factoryItemCode",
          ])
            if (own[key] === null) delete own[key];
        }
        for (const [key, value] of Object.entries(own)) {
          const before = (shown as Record<string, unknown> | null)?.[key];
          if (sameValue(bag[key], before) || bag[key] === undefined)
            bag[key] = value;
        }
        blockIsChosen = true;
      } else {
        blockIsChosen =
          !previousMaster || previousMaster.supplierName === party.name;
      }
    }
    const { sheet, missing } = await saveProductSheet(user, productId, input);
    if (chosen && blockIsChosen) {
      const { syncMainSupplierLink } =
        await import("@/lib/services/product-suppliers");
      const { fillRecordsFromSheet } =
        await import("@/lib/services/sheet-records");
      // Código do principal no vínculo dele; o que faltar no cadastro do
      // fornecedor (cidade, loja, telefone) é gravado nele.
      await syncMainSupplierLink(
        user,
        { supplierId: chosen, supplierSku: null },
        { supplierId: chosen, supplierSku: sheet.factoryItemCode },
        productId,
      );
      await fillRecordsFromSheet(user, chosen, productId, sheet);
    }
    if (invalid.length)
      return invalidTarget(`/app/products/${productId}#product-sheet`, invalid);
    return `/app/products/${productId}?sheet=${missing.length ? `partial&at=${Date.now()}` : "complete"}#product-sheet`;
  });
}

/** Mesmo valor do formulário e do banco (texto vazio = nulo; "CNY" = "RMB"). */
function sameValue(a: unknown, b: unknown) {
  const norm = (v: unknown) => {
    if (v === undefined || v === null) return null;
    if (typeof v === "string") {
      const s = v.trim();
      return s === "" ? null : s.toUpperCase() === "CNY" ? "RMB" : s;
    }
    return v;
  };
  return norm(a) === norm(b);
}

function sheetCurrencyOf(c: string | null | undefined) {
  const v = (c ?? "").toUpperCase();
  if (v === "CNY" || v === "RMB") return "RMB";
  return v === "USD" || v === "BRL" || v === "EUR" ? v : null;
}
