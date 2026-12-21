import { LiveSearch } from "@/components/live-search";
import { AutoSubmit } from "@/components/auto-submit";
import type { CSSProperties } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { getStore } from "@/lib/db";
import { indexBy, listByIds, listColumns } from "@/lib/db/lookup";
import { PartyPicker } from "@/components/party-picker";
import { partyPickerLabels } from "@/components/party-picker-labels";
import {
  productSheetStates,
  sheetSortValue,
} from "@/lib/services/product-sheet-state";
import { SortTh } from "@/components/server-table";
import { getT } from "@/i18n/server";
import { productNameText } from "@/i18n";
import {
  listLinksForProducts,
  listLinksForSupplier,
} from "@/lib/services/product-suppliers";
import { variantsByProduct } from "@/lib/services/product-variants";
import { referenceVariant } from "@/lib/variants";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Badge,
  Button,
  Empty,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Table,
  Td,
  TextLink,
  OpenLink,
  Th,
  cx,
  formatMoney,
  rowClass,
} from "@/components/ui";
import {
  deleteProductsAction,
  purgeProductsAction,
  restoreProductsAction,
} from "../actions/products";
import { isAdmin } from "@/lib/auth/permissions";
import { BulkDeleteBar, BulkSelectAll } from "@/components/bulk-delete";
import { pinnedColumns } from "@/components/pinned-columns";
import { ActionsTd, ActionsTh } from "@/components/table-parts";
import { PhotoGallery } from "@/components/photo-gallery";
import { galleryProps } from "@/components/photo-gallery-props";
import {
  inProductFilter,
  matchesProduct,
  productPage,
  productPhotoList,
  productSortParam,
  readProductFilter,
  readProductOrder,
  readProductSort,
  sortProducts,
  sortProductsBy,
  type ProductSortKey,
} from "@/lib/services/product-list";
import { awaitingApproval } from "@/lib/product-approval";
import {
  MAIN_SUPPLIER_TYPES,
  SANKHYA_SUPPLIER_TYPES,
} from "@/lib/sankhya-supplier";

const BULK_FORM = "products-bulk";

/** Origem do produto: manual, sourcing (visita na China) ou importação de planilha. */
const sourceTone = {
  manual: "neutral",
  sourcing: "brand",
  import: "info",
} as const;

export default async function ProductsPage({
  searchParams,
}: PageProps<"/app/products">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "products");
  // Preço de compra: só com "Ver preço de compra" (docs/LINHA_DE_VISAO.md).
  const seesPrice = canSeePurchasePrice(user);
  const sp = await searchParams;
  const { error, view, deleted, restored, purged, blocked } = sp;
  const filter = readProductFilter(sp);
  // Ordem da lista inteira (nome ou mais recentes primeiro), antes das páginas.
  const order = readProductOrder(sp);
  // Clique no cabeçalho: ordena o catálogo filtrado inteiro, antes das
  // páginas (dono, 06/12/2026); o preço só para quem vê o preço de compra.
  const sort = readProductSort(sp, { seesPrice });
  const sortValue = productSortParam(sort);
  const filtering = !!(filter.q || filter.lineId || filter.supplierId);
  const showDeleted = view === "deleted";
  // Produtos novos aguardando a aprovação (ou recusados): lista à parte, nem
  // ativos nem excluídos (docs/NEW_PRODUCT.md).
  const showApproval = view === "approval";
  const viewParam = showDeleted ? "deleted" : showApproval ? "approval" : null;
  const t = await getT();
  const store = getStore();
  const [allProducts, lines, suppliers] = await Promise.all([
    // Só as colunas da busca, dos filtros e da ordem (desempenho, 05/12/2026):
    // a linha inteira (com a cópia do ERP) vem só para a página mostrada.
    listColumns(
      store,
      "products",
      [
        "name",
        "sku",
        "supplierSku",
        "category",
        "notes",
        "specification",
        "active",
        "approvalStatus",
        "lineId",
        "supplierId",
        // As colunas que ordenam pelo cabeçalho (dono, 06/12/2026).
        "price",
        "moq",
        "masterBoxQty",
        "cbm",
        "material",
        "color",
        "source",
      ],
      { orderBy: "name" },
    ),
    store.list("product_lines", { orderBy: "name" }),
    // Fornecedores: só id e nome (nome na coluna e na busca); o filtro
    // escolhe por busca (~5,7 mil fornecedores não cabem numa lista).
    // Trading, Supplier e Factory também (src/lib/sankhya-supplier.ts).
    listColumns(store, "parties", ["name"], {
      filter: { type: [...SANKHYA_SUPPLIER_TYPES] },
    }),
  ]);
  // Excluídos (inativos) ficam fora da lista, em "Ver excluídos"; os novos
  // aguardando a aprovação, em "Aguardando aprovação".
  const deletedCount = allProducts.filter(
    (p) => !p.active && !awaitingApproval(p),
  ).length;
  const approvalCount = allProducts.filter((p) => awaitingApproval(p)).length;
  const listed = allProducts.filter((p) =>
    showApproval
      ? awaitingApproval(p)
      : showDeleted
        ? !p.active && !awaitingApproval(p)
        : p.active,
  );
  const supplierNames = new Map(suppliers.map((s) => [s.id, s.name]));
  const supplierName = (id: string | null) =>
    id ? (supplierNames.get(id) ?? "—") : "—";
  // Filtro por fornecedor: também os produtos em que ele é vinculado (uma
  // consulta pelo fornecedor, não pelos produtos todos).
  const linkedToFilter = new Set(
    filter.supplierId
      ? (await listLinksForSupplier(filter.supplierId)).map((l) => l.productId)
      : [],
  );
  const filterSupplier: ReadonlySet<string> = new Set(
    filter.supplierId ? [filter.supplierId] : [],
  );
  const noSupplier: ReadonlySet<string> = new Set();
  // Busca e filtros (linha, fornecedor principal ou vinculado) pela URL, no
  // catálogo inteiro; depois a ordem pedida (seletor "Ordem") e, por cima, a
  // coluna clicada no cabeçalho (dono, 06/12/2026), tudo antes das páginas.
  const filtered = sortProducts(
    listed.filter(
      (p) =>
        inProductFilter(
          p,
          filter,
          linkedToFilter.has(p.id) ? filterSupplier : noSupplier,
        ) && matchesProduct(p, supplierName(p.supplierId), filter.q),
    ),
    order,
  );
  const lineNames = new Map(lines.map((l) => [l.id, l.name]));
  // Ficha do catálogo filtrado inteiro, só quando a ordem é pela Ficha.
  const sortSheets =
    sort?.key === "sheet"
      ? await productSheetStates(
          store,
          filtered.map((p) => p.id),
        )
      : null;
  const products = sortProductsBy(filtered, sort, (p, key: ProductSortKey) => {
    switch (key) {
      case "name":
        return productNameText(t, p.name);
      case "approval":
        return awaitingApproval(p)
          ? t(
              p.approvalStatus === "rejected"
                ? "productApproval.badge.rejected"
                : "productApproval.badge.pending",
            )
          : null;
      case "category":
        return p.category;
      case "sku":
        return p.sku;
      case "supplierSku":
        return p.supplierSku;
      case "line":
        return p.lineId ? lineNames.get(p.lineId) : null;
      case "price":
        // readProductSort já recusa o preço sem "Ver preço de compra".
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
        return p.supplierId ? supplierNames.get(p.supplierId) : null;
      case "source":
        return p.source
          ? t(`catalog.source.${p.source}` as DictionaryKey)
          : null;
      case "sheet":
        return sheetSortValue(sortSheets?.get(p.id));
    }
  });
  // Uma página por vez: ficha, fotos, variações e vínculos só dos produtos
  // mostrados (o cadastro tem dezenas de milhares de produtos).
  const paging = productPage(products.length, sp.page);
  const pageIds = products.slice(paging.start, paging.end).map((p) => p.id);
  const fullById = indexBy(await listByIds(store, "products", pageIds), "id");
  const visible = pageIds
    .map((id) => fullById.get(id))
    .filter((p): p is NonNullable<typeof p> => !!p);
  const visibleIds = visible.map((p) => p.id);
  // Outros fornecedores de cada produto (além do principal), numa consulta.
  const links = await listLinksForProducts(visibleIds);
  const listQuery = () => {
    const q = new URLSearchParams();
    if (filter.q) q.set("q", filter.q);
    if (filter.lineId) q.set("line", filter.lineId);
    if (filter.supplierId) q.set("supplier", filter.supplierId);
    const out = q.toString();
    return out ? `?${out}` : "";
  };
  /** Ordem pedida (seletor e coluna) no endereço: páginas, "Limpar" e CSV. */
  const withOrder = (q: URLSearchParams) => {
    if (order !== "name") q.set("order", order);
    if (sortValue) q.set("sort", sortValue);
    return q;
  };
  /**
   * Endereço com a ordem de outra coluna (nula: sem ordem de coluna): mantém
   * a busca, os filtros, a ordem do seletor e a lista, e volta à página 1.
   */
  const sortHref = (value: string | null) => {
    const q = new URLSearchParams(listQuery());
    if (order !== "name") q.set("order", order);
    if (value) q.set("sort", value);
    if (viewParam) q.set("view", viewParam);
    const out = q.toString();
    return `/app/products${out ? `?${out}` : ""}`;
  };
  const exportQuery = (() => {
    const out = withOrder(new URLSearchParams(listQuery())).toString();
    return out ? `?${out}` : "";
  })();
  /** Endereço de outra página, com a busca, os filtros, a ordem e "Ver excluídos". */
  const pageHref = (n: number) => {
    const q = withOrder(new URLSearchParams(listQuery()));
    if (viewParam) q.set("view", viewParam);
    if (n > 1) q.set("page", String(n));
    const out = q.toString();
    return `/app/products${out ? `?${out}` : ""}`;
  };
  /** "Limpar": tira a busca e os filtros; a ordem e a lista escolhidas ficam. */
  const clearHref = (() => {
    const q = withOrder(new URLSearchParams());
    if (viewParam) q.set("view", viewParam);
    const out = q.toString();
    return `/app/products${out ? `?${out}` : ""}`;
  })();
  // Fotos dos produtos (uma consulta): as 5 da ficha contam para "completa".
  const productPhotos = visibleIds.length
    ? await store.list("product_photos", {
        filter: { productId: visibleIds },
      })
    : [];
  // Ficha mestre de cada produto da página: completa, parcial ou sem ficha
  // (a mesma regra da ordem pela coluna Ficha).
  const sheetStates =
    sortSheets ?? (await productSheetStates(store, visibleIds, productPhotos));
  const masterState = (productId: string) =>
    sheetStates.get(productId) ?? "none";
  // Variações ativas (uma consulta): preço "a partir de" e selo "N variações".
  const variants = await variantsByProduct(visibleIds);
  const otherSuppliers = (p: { id: string; supplierId: string | null }) => [
    ...new Set(
      links
        .filter((l) => l.productId === p.id && l.supplierId !== p.supplierId)
        .map((l) => l.supplierId),
    ),
  ];
  // Seleção, Foto e Nome fixos à esquerda na rolagem (dono, 06/12/2026).
  const pin = pinnedColumns(["1rem", "2.5rem", "12rem"]);
  /** Cabeçalho que ordena o catálogo filtrado inteiro (seta da ordem ativa). */
  const sortTh = (
    label: string,
    column: ProductSortKey,
    extra: { className?: string; style?: CSSProperties } = {},
  ) => (
    <SortTh
      label={label}
      column={column}
      sort={sort}
      href={sortHref}
      t={t}
      className={extra.className}
      style={extra.style}
    />
  );

  return (
    <>
      <PageHeader
        help={{
          body: "help.products.body",
          steps: "help.catalog.products.steps",
        }}
        t={t}
        title={t("products.title")}
        actions={
          <div className="flex flex-wrap gap-2">
            {/* Novo produto: a ficha completa em branco (dono, 17/11/2026). */}
            <LinkButton
              href="/app/products/new"
              variant="primary"
              data-product-new
            >
              + {t("prodList.new")}
            </LinkButton>
            {/* A importação genérica saiu (dono, 21/12/2026, D7a): fica a
                da ficha técnica. */}
            <LinkButton
              href="/app/products/import"
              variant="primary"
              data-products-import-sheet
            >
              {t("sheetImport.title")}
            </LinkButton>
          </div>
        }
      />
      {error ? (
        <Alert tone="danger">
          {error === "nothing_deleted" ||
          error === "nothing_restored" ||
          error === "nothing_purged" ||
          error === "purge_blocked"
            ? t(`productDelete.error.${error}` as DictionaryKey)
            : error === "product_name_placeholder"
              ? t("productName.error.product_name_placeholder")
              : t("common.error")}
        </Alert>
      ) : null}
      {deleted ? (
        <Alert tone="success">
          {t("productDelete.done", { n: Number(deleted) || 0 })}
        </Alert>
      ) : null}
      {purged ? (
        <Alert tone="success">
          {t("productDelete.purged", { n: Number(purged) || 0 })}
        </Alert>
      ) : null}
      {blocked ? (
        <Alert tone="warning">
          {t("productDelete.blocked", { n: Number(blocked) || 0 })}
        </Alert>
      ) : null}
      {restored ? (
        <Alert tone="success">
          {t("productDelete.restored", { n: Number(restored) || 0 })}
        </Alert>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {showDeleted || showApproval ? (
          <>
            <h2 className="text-base font-semibold text-zinc-900">
              {showApproval
                ? t("productApproval.listTitle")
                : t("productDelete.deletedTitle")}
            </h2>
            <TextLink href="/app/products" className="ml-auto">
              {t("productDelete.showActive")}
            </TextLink>
          </>
        ) : (
          <span className="ml-auto flex flex-wrap items-center gap-3">
            {approvalCount > 0 ? (
              <TextLink
                href="/app/products?view=approval"
                data-products-show-approval
              >
                {t("productApproval.showList", { n: approvalCount })}
              </TextLink>
            ) : null}
            {deletedCount > 0 ? (
              <TextLink
                href="/app/products?view=deleted"
                data-products-show-deleted
              >
                {t("productDelete.showDeleted", { n: deletedCount })}
              </TextLink>
            ) : null}
          </span>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {/* Até o notebook (iPad, celular) a busca ocupa a linha inteira e o
            total e o "Exportar" descem; antes ela ficava espremida ao lado. */}
        <form
          method="get"
          action="/app/products"
          className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:flex-1"
          data-product-search
        >
          {viewParam ? (
            <input type="hidden" name="view" value={viewParam} />
          ) : null}
          {/* A ordem da coluna clicada fica ao buscar e filtrar. */}
          {sortValue ? (
            <input type="hidden" name="sort" value={sortValue} />
          ) : null}
          {/* A busca da tela (dono, 17/11/2026): procura no catálogo inteiro,
              não só na página; a tabela não tem outra caixa de busca. */}
          <span className="relative w-full max-w-md">
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="m20 20-4.2-4.2" />
            </svg>
            <Input
              type="search"
              name="q"
              defaultValue={filter.q}
              placeholder={t("prodList.search")}
              aria-label={t("prodList.search")}
              className="w-full border-zinc-400 pl-8"
              data-product-search-input
            />
          </span>
          <LiveSearch />
          <Select
            search
            name="line"
            defaultValue={filter.lineId}
            aria-label={t("catalog.line")}
            className="w-auto"
          >
            <option value="">{t("prodList.allLines")}</option>
            {lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
          {/* Vazio = todos os fornecedores, como a opção da lista antiga. */}
          <PartyPicker
            name="supplier"
            type="supplier"
            alsoTypes={MAIN_SUPPLIER_TYPES.filter((x) => x !== "supplier")}
            initial={
              filter.supplierId
                ? {
                    id: filter.supplierId,
                    name: supplierNames.get(filter.supplierId) ?? "—",
                  }
                : null
            }
            ariaLabel={t("common.supplier")}
            labels={{
              ...partyPickerLabels(t),
              placeholder: t("prodList.allSuppliers"),
            }}
            className="w-full sm:w-64"
          />
          {/* Ordem da lista inteira; trocar já aplica (o "Buscar" também vale). */}
          <Select
            name="order"
            // A de sempre (nome) vai vazia: o endereço fica como antes.
            defaultValue={order === "name" ? "" : order}
            aria-label={t("prodList.order.label")}
            title={t("prodList.order.label")}
            className="w-auto"
            data-auto-submit
            data-product-order
          >
            <option value="">{t("prodList.order.name")}</option>
            <option value="recent">{t("prodList.order.recent")}</option>
          </Select>
          <AutoSubmit />
          <Button type="submit" variant="primary">
            {t("prodList.searchButton")}
          </Button>
          {filtering ? (
            <TextLink href={clearHref}>{t("prodList.clear")}</TextLink>
          ) : null}
        </form>
        <span className="text-sm text-zinc-500" data-product-total>
          {t("prodList.total", { n: products.length })}
        </span>
        {!viewParam ? (
          <LinkButton
            href={`/app/products/export${exportQuery}`}
            data-product-export
          >
            {t("prodList.export")}
          </LinkButton>
        ) : null}
      </div>
      <div className="mt-4">
        <div className="min-w-0">
          {/* Aguardando aprovação: nada a excluir ou restaurar em lote (a
              aprovação é na ficha de cada um). */}
          {products.length > 0 && !showApproval ? (
            <BulkDeleteBar
              formId={BULK_FORM}
              action={
                showDeleted ? restoreProductsAction : deleteProductsAction
              }
              primaryTone={showDeleted ? "neutral" : "danger"}
              extra={
                showDeleted && isAdmin(user)
                  ? {
                      action: purgeProductsAction,
                      label: t("productDelete.purgeSelected"),
                      confirmText: t("productDelete.confirmPurge"),
                    }
                  : undefined
              }
              labels={{
                selectAll: t("productDelete.selectAll"),
                clear: t("productDelete.clear"),
                selected: t("productDelete.selected"),
                deleteSelected: showDeleted
                  ? t("productDelete.restoreSelected")
                  : t("productDelete.deleteSelected"),
                confirmMany: showDeleted
                  ? t("productDelete.confirmRestore")
                  : t("productDelete.confirmMany"),
              }}
            />
          ) : null}
          {products.length === 0 ? (
            <Empty>{filtering ? t("prodList.empty") : t("common.none")}</Empty>
          ) : (
            // Uma página do catálogo (50): a busca e as páginas são as da
            // tela, no catálogo inteiro. Sem a busca e as páginas da tabela,
            // que só olhavam os 50 desta página (dono, 17/11/2026). Clicar no
            // cabeçalho ordena o catálogo filtrado inteiro, no servidor, e
            // volta à página 1 (dono, 06/12/2026; `?sort=coluna|-coluna`).
            <Table searchable={false} paginated={false} sortable={false}>
              <thead>
                <tr>
                  {/* Seleção, Foto e Nome fixos na rolagem; uma informação
                      por coluna (dono, 06/12/2026; docs/FLOW_MENU.md,
                      "Tabelas dos passos", regra 1). */}
                  <Th className={pin.cell(0, true)} style={pin.style(0)}>
                    <div style={pin.box(0)}>
                      <BulkSelectAll
                        formId={BULK_FORM}
                        label={t("productDelete.selectAll")}
                      />
                    </div>
                  </Th>
                  <Th className={pin.cell(1, true)} style={pin.style(1)}>
                    {t("prodList.col.photo")}
                  </Th>
                  {sortTh(t("common.name"), "name", {
                    className: pin.cell(2, true),
                    style: pin.style(2),
                  })}
                  {sortTh(t("prodList.col.approval"), "approval")}
                  <Th>{t("prodList.col.variants")}</Th>
                  {sortTh(t("prodList.col.category"), "category")}
                  {sortTh(t("prodList.col.sku"), "sku")}
                  {sortTh(t("prodList.col.supplierSku"), "supplierSku")}
                  {sortTh(t("catalog.line"), "line")}
                  {seesPrice
                    ? sortTh(t("common.price"), "price", {
                        className: "text-right",
                      })
                    : null}
                  {sortTh(t("catalog.moq"), "moq", { className: "text-right" })}
                  {sortTh(t("prodList.col.boxQty"), "boxQty", {
                    className: "text-right",
                  })}
                  {sortTh(t("prodList.col.cbm"), "cbm", {
                    className: "text-right",
                  })}
                  {sortTh(t("prodList.col.materialOnly"), "material")}
                  {sortTh(t("prodList.col.color"), "color")}
                  <Th>{t("prodList.col.notes")}</Th>
                  {sortTh(t("common.supplier"), "supplier")}
                  <Th>{t("prodList.col.otherSuppliers")}</Th>
                  {sortTh(t("catalog.source"), "source")}
                  {sortTh(t("productSheet.column"), "sheet")}
                  <ActionsTh label={t("tableParts.actions")} />
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr
                    key={p.id}
                    className={cx(rowClass, pin.row)}
                    data-product-row={p.id}
                  >
                    <Td className={pin.cell(0)} style={pin.style(0)}>
                      <div style={pin.box(0)}>
                        {showApproval ? null : (
                          <input
                            type="checkbox"
                            name="ids"
                            value={p.id}
                            form={BULK_FORM}
                            aria-label={`${t("productDelete.selectOne")}: ${productNameText(t, p.name)}`}
                            className="h-4 w-4 accent-brand-600"
                            data-product-select={p.id}
                          />
                        )}
                      </div>
                    </Td>
                    <Td className={pin.cell(1)} style={pin.style(1)}>
                      <div style={pin.box(1)}>
                        <PhotoGallery
                          name={productNameText(t, p.name)}
                          {...galleryProps(
                            t,
                            productPhotoList(p, productPhotos),
                          )}
                        />
                      </div>
                    </Td>
                    <Td
                      className={cx(pin.cell(2), "font-medium")}
                      style={pin.style(2)}
                    >
                      <div style={pin.box(2)} className="whitespace-normal">
                        <TextLink
                          href={`/app/products/${p.id}`}
                          className="text-zinc-900"
                          title={t("catalog.open")}
                        >
                          {productNameText(t, p.name)}
                        </TextLink>
                        {/* Código Wellmix em cinza abaixo do nome (P17). */}
                        {p.sku ? (
                          <span className="block font-mono text-xs font-normal text-zinc-500">
                            {p.sku}
                          </span>
                        ) : null}
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {awaitingApproval(p) ? (
                        <span
                          data-product-approval-badge={p.approvalStatus ?? ""}
                        >
                          <Badge
                            tone={
                              p.approvalStatus === "rejected"
                                ? "danger"
                                : "warning"
                            }
                          >
                            {t(
                              p.approvalStatus === "rejected"
                                ? "productApproval.badge.rejected"
                                : "productApproval.badge.pending",
                            )}
                          </Badge>
                        </span>
                      ) : (
                        "—"
                      )}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {(variants.get(p.id)?.length ?? 0) > 0 ? (
                        <span
                          data-product-variants={variants.get(p.id)!.length}
                        >
                          <Badge tone="brand">
                            {t("productVariants.count", {
                              n: variants.get(p.id)!.length,
                            })}
                          </Badge>
                        </span>
                      ) : (
                        "—"
                      )}
                    </Td>
                    <Td>
                      <span
                        className="block max-w-40 truncate"
                        title={p.category ?? undefined}
                      >
                        {p.category ?? "—"}
                      </span>
                    </Td>
                    <Td>
                      <span className="whitespace-nowrap font-mono text-xs text-zinc-700">
                        {p.sku ?? "—"}
                      </span>
                    </Td>
                    <Td>
                      <span className="font-mono text-xs text-zinc-700">
                        {p.supplierSku ?? "—"}
                      </span>
                    </Td>
                    <Td>{lines.find((l) => l.id === p.lineId)?.name ?? "—"}</Td>
                    {seesPrice ? (
                      <Td className="whitespace-nowrap text-right tabular-nums">
                        {/* Com variações: o preço é o da variação de referência, "a partir de". */}
                        {(() => {
                          const list = variants.get(p.id) ?? [];
                          const ref = referenceVariant(list);
                          if (ref && ref.price !== null)
                            return (
                              <span data-product-price-from>
                                {t("productVariants.from", {
                                  price: formatMoney(
                                    ref.price,
                                    ref.currency,
                                    t,
                                  ),
                                })}
                              </span>
                            );
                          return p.price !== null
                            ? formatMoney(p.price, p.currency, t)
                            : "—";
                        })()}
                      </Td>
                    ) : null}
                    <Td className="text-right tabular-nums">{p.moq ?? "—"}</Td>
                    <Td className="whitespace-nowrap text-right tabular-nums">
                      {p.masterBoxQty !== null
                        ? t("prodList.boxQty", { n: p.masterBoxQty })
                        : "—"}
                    </Td>
                    <Td className="whitespace-nowrap text-right tabular-nums">
                      {p.cbm !== null
                        ? p.cbm.toLocaleString(t.intl, {
                            maximumFractionDigits: 4,
                          })
                        : "—"}
                    </Td>
                    <Td>
                      <span
                        className="block max-w-40 truncate"
                        title={p.material ?? undefined}
                      >
                        {p.material || "—"}
                      </span>
                    </Td>
                    <Td>
                      <span
                        className="block max-w-32 truncate"
                        title={p.color ?? undefined}
                      >
                        {p.color || "—"}
                      </span>
                    </Td>
                    <Td>
                      <span
                        className="block max-w-48 truncate"
                        title={p.notes ?? undefined}
                      >
                        {p.notes ?? "—"}
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {supplierName(p.supplierId)}
                    </Td>
                    <Td>
                      {(() => {
                        // Os outros fornecedores vinculados, pelo nome (sem
                        // nome conhecido, só quantos são).
                        const others = otherSuppliers(p);
                        if (others.length === 0) return "—";
                        const names = others
                          .map((id) => supplierNames.get(id))
                          .filter((n): n is string => !!n);
                        const text =
                          names.length === others.length
                            ? names.join(", ")
                            : t("productSuppliers.moreTitle", {
                                n: others.length,
                              });
                        return (
                          <span
                            className="block max-w-48 truncate"
                            title={text}
                            data-product-other-suppliers={others.length}
                          >
                            {text}
                          </span>
                        );
                      })()}
                    </Td>
                    <Td>
                      {p.source ? (
                        <Badge tone={sourceTone[p.source]}>
                          {t(`catalog.source.${p.source}` as DictionaryKey)}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </Td>
                    <Td>
                      {masterState(p.id) === "complete" ? (
                        <Badge tone="success">
                          {t("productSheet.badge.complete")}
                        </Badge>
                      ) : masterState(p.id) === "partial" ? (
                        <Badge tone="warning">
                          {t("productSheet.badge.partial")}
                        </Badge>
                      ) : (
                        t("productSheet.badge.none")
                      )}
                    </Td>
                    <ActionsTd>
                      <OpenLink
                        href={`/app/products/${p.id}`}
                        label={t("prodList.open")}
                        data-product-open={p.id}
                      />
                    </ActionsTd>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {paging.pages > 1 ? (
            <nav
              className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-600"
              aria-label={t("prodList.page.label")}
              data-product-pager={paging.page}
              data-product-pages={paging.pages}
            >
              <span>
                {t("prodList.page.showing", {
                  from: paging.start + 1,
                  to: paging.end,
                  n: products.length,
                })}
              </span>
              <span className="flex items-center gap-2">
                {paging.page > 1 ? (
                  <LinkButton
                    href={pageHref(paging.page - 1)}
                    data-product-page-prev
                  >
                    {t("prodList.page.prev")}
                  </LinkButton>
                ) : null}
                <span>
                  {t("prodList.page.of", {
                    page: paging.page,
                    pages: paging.pages,
                  })}
                </span>
                {paging.page < paging.pages ? (
                  <LinkButton
                    href={pageHref(paging.page + 1)}
                    data-product-page-next
                  >
                    {t("prodList.page.next")}
                  </LinkButton>
                ) : null}
              </span>
            </nav>
          ) : null}
        </div>
      </div>
    </>
  );
}
