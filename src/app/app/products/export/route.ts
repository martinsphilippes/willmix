import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isWellmix } from "@/lib/auth/permissions";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { canOpen } from "@/lib/auth/screens";
import { getStore } from "@/lib/db";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { listLinksForProducts } from "@/lib/services/product-suppliers";
import {
  inProductFilter,
  matchesProduct,
  readProductFilter,
  readProductOrder,
  readProductSort,
  sortProducts,
  sortProductsBy,
} from "@/lib/services/product-list";
import {
  productSheetStates,
  sheetSortValue,
} from "@/lib/services/product-sheet-state";
import { productNameText } from "@/i18n";
import { awaitingApproval } from "@/lib/product-approval";
import { SANKHYA_SUPPLIER_TYPES } from "@/lib/sankhya-supplier";

export const dynamic = "force-dynamic";

/**
 * Produtos ativos em CSV, com a mesma busca e filtros da tela. Só a Wellmix
 * com a tela Produtos (os mesmos dados que a tabela já mostra).
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isWellmix(user) || !canOpen(user, "products"))
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  const t = await getT();
  // Preço de compra: só com "Ver preço de compra" (docs/LINHA_DE_VISAO.md);
  // sem ela, as colunas Preço e Moeda saem vazias.
  const seesPrice = canSeePurchasePrice(user);
  const sp = request.nextUrl.searchParams;
  const filter = readProductFilter({
    q: sp.get("q") ?? undefined,
    line: sp.get("line") ?? undefined,
    supplier: sp.get("supplier") ?? undefined,
  });
  const store = getStore();
  const [all, lines, suppliers] = await Promise.all([
    store.list("products", { orderBy: "name" }),
    store.list("product_lines", { orderBy: "name" }),
    store.list("parties", { filter: { type: [...SANKHYA_SUPPLIER_TYPES] } }),
  ]);
  const active = all.filter((p) => p.active);
  const links = await listLinksForProducts(active.map((p) => p.id));
  const supplierName = (id: string | null) =>
    id ? (suppliers.find((s) => s.id === id)?.name ?? "") : "";
  const filtered = sortProducts(
    active.filter(
      (p) =>
        inProductFilter(
          p,
          filter,
          new Set(
            links.filter((l) => l.productId === p.id).map((l) => l.supplierId),
          ),
        ) && matchesProduct(p, supplierName(p.supplierId), filter.q),
    ),
    readProductOrder({ order: sp.get("order") ?? undefined }),
  );
  // A mesma ordem da tela (seletor e coluna clicada; dono, 06/12/2026); o
  // preço só ordena para quem o vê.
  const sort = readProductSort(
    { sort: sp.get("sort") ?? undefined, dir: sp.get("dir") ?? undefined },
    { seesPrice },
  );
  const sheets =
    sort?.key === "sheet"
      ? await productSheetStates(
          store,
          filtered.map((p) => p.id),
        )
      : null;
  const rows = sortProductsBy(filtered, sort, (p, key) => {
    switch (key) {
      case "name":
        return productNameText(t, p.name);
      case "approval":
        return awaitingApproval(p) ? p.approvalStatus : null;
      case "category":
        return p.category;
      case "sku":
        return p.sku;
      case "supplierSku":
        return p.supplierSku;
      case "line":
        return lines.find((l) => l.id === p.lineId)?.name;
      case "price":
        return seesPrice ? p.price : null;
      case "moq":
        return p.moq;
      case "boxQty":
        return p.masterBoxQty;
      case "cbm":
        return p.cbm;
      case "material":
        return p.material;
      case "color":
        return p.color;
      case "supplier":
        return supplierName(p.supplierId);
      case "source":
        return p.source
          ? t(`catalog.source.${p.source}` as DictionaryKey)
          : null;
      case "sheet":
        return sheetSortValue(sheets?.get(p.id));
    }
  });
  const cell = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const out = [t("prodList.csv.header")];
  for (const p of rows)
    out.push(
      [
        p.name,
        p.sku,
        p.category,
        p.supplierSku,
        lines.find((l) => l.id === p.lineId)?.name ?? "",
        supplierName(p.supplierId),
        // Até 4 casas (5,1392 não vira 5,14); pelo menos 2, como antes.
        seesPrice ? p.currency : "",
        seesPrice && p.price !== null
          ? p.price.toFixed(4).replace(/0{1,2}$/, "")
          : "",
        p.moq,
        p.masterBoxQty,
        p.cbm,
        p.material,
        p.color,
        p.notes,
        p.ncm,
        p.source ? t(`catalog.source.${p.source}` as DictionaryKey) : "",
      ]
        .map(cell)
        .join(";"),
    );
  const today = new Date().toISOString().slice(0, 10);
  return new NextResponse(`﻿${out.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="produtos-${today}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
