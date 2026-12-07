import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { canOpen } from "@/lib/auth/screens";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { servesFamilies } from "@/lib/party-families";
import { PartyFamiliesCard } from "@/components/party-families-card";
import { HoverZoomPhoto } from "@/components/hover-zoom-photo";
import {
  getStore,
  LOCALES,
  OPERATION_MODES,
  PAYMENT_TERM_BASES,
  RADAR_STATUSES,
  ROLES,
} from "@/lib/db";
import { parseTerms } from "@/lib/supplier-terms";
import { PaymentTermsEditor } from "@/components/payment-terms-editor";
import { paymentTermsTexts } from "@/components/supplier-terms-text";
import { savePartyRecordAction } from "../../actions/party-record";
import {
  changeLoginEmailAction,
  setPartnerLoginActiveAction,
} from "../../actions/access-state";
import { TabBar, TabInvalidOpener } from "@/components/tab-panels";
import { getSettings } from "@/lib/settings";
import { getT } from "@/i18n/server";
import { LOCALE_NAMES, type Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Badge,
  Card,
  Empty,
  Field,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Table,
  Td,
  Textarea,
  OpenLink,
  TextLink,
  Th,
  formatDate,
  formatMoney,
  rowClass,
} from "@/components/ui";
import { PartyForm } from "@/components/party-form";
import { loadRcaList, rcaCodeOf } from "@/lib/services/rca";
import {
  loginTypeLabel,
  partnerTypeName,
  partyTypeLabel,
  partyTypeValue,
} from "@/lib/partner-types";
import {
  getPartnerTypeCatalog,
  loginRoleOfParty,
} from "@/lib/services/partner-types";
import { FormDoneSignal, SubmitButton } from "@/components/submit-button";
import { listCertifications } from "@/lib/services/compliance";
import { radarProblem } from "@/lib/services/operations";
import { createUserAction } from "../../actions";
import {
  PORTAL_MIN_PASSWORD,
  suggestPassword,
} from "@/lib/services/portal-access";
import { loginLabel, suggestLoginName } from "@/lib/auth/login-id";
import { PartyProfile } from "@/components/party-profile";
import { AccessCopy } from "@/components/access-copy";
import { CertificationsSection } from "../../products/_components/certifications-section";
import { listSupplierProducts } from "@/lib/services/product-suppliers";
import { listColumns } from "@/lib/db/lookup";
import { pagePartyProducts, partyQuadros } from "@/lib/party-products";
import { catalogError } from "../../products/_components/shared";

/**
 * Visão de Produto (módulo operações): erros de saveCustomerOperationAction
 * (not_found, not_customer, invalid_input) traduzidos em operations.error.*;
 * os demais seguem o padrão do catálogo. Só entra quando o catálogo não tem o código.
 */
function partyError(t: Translate, code: string | string[] | undefined) {
  if (typeof code !== "string" || !code) return null;
  const catalogKey = `catalog.error.${code}` as DictionaryKey;
  const opKey = `operations.error.${code}` as DictionaryKey;
  if (t(catalogKey) === catalogKey && t(opKey) !== opKey) return t(opKey);
  return catalogError(t, code);
}

/** País da China como a ficha técnica e o cadastro escrevem (CN, China, 中国). */
const isChina = (country: string | null | undefined) =>
  /^(cn|china|中国)$/i.test((country ?? "").trim());

const roleForType: Record<string, string> = {
  customer: "customer",
  supplier: "supplier",
  agency: "agency",
  broker: "broker",
  shipping_line: "shipping_line",
  carrier: "carrier",
  legal: "legal",
  comex: "comex",
  logistics: "logistics",
  ocp: "ocp",
  marketing_agency: "marketing_agency",
};

/** Colunas dos produtos que o quadro Produtos da ficha mostra. */
const PRODUCT_COLUMNS = [
  "name",
  "sku",
  "supplierSku",
  "price",
  "currency",
  "moq",
  "primaryPhotoDocumentId",
] as const;

/** Formulário único da ficha em abas (dono, 06/12/2026). */
const FORM_ID = "party-record-form";

/** Parâmetros do endereço do cadastro (saved, error, login, rca, n). */
export type RecordQuery = Record<string, string | string[] | undefined>;

/**
 * O cadastro de um parceiro ou cliente (dados, condições, RCA, quadro de
 * acesso). Desde 17/11/2026 (docs/EQUIPE_ACESSOS.md, etapa 4) o mesmo
 * cadastro abre em dois endereços: o do parceiro em /app/parties/<id> e o do
 * cliente em /app/customers/<id>/edit (Cadastros → Clientes).
 */
export async function renderPartyRecord({
  id,
  query,
}: {
  id: string;
  query: RecordQuery;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "parties");
  // Preço de compra dos produtos do fornecedor: só com "Ver preço de compra"
  // (docs/LINHA_DE_VISAO.md).
  const seesPrice = canSeePurchasePrice(user);
  const {
    error,
    saved,
    login: savedLogin,
    rca: rcaNotice,
    n: rcaListed,
  } = query;
  const store = getStore();
  const party = await store.get("parties", id);
  if (!party) notFound();
  const t = await getT();
  // Quadros por tipo (dono, 07/12/2026; src/lib/party-products.ts): Produtos
  // da Trading/Supplier e do Fornecedor antigo, Visitas dos quatro tipos e
  // Certificações da Factory e do Fornecedor antigo.
  const quadros = partyQuadros(party.type);
  // Pode ser o fornecedor do pedido de compra (vence a cotação; Fornecedor,
  // Trading, Supplier e Factory, docs/PARTNER_FAMILIES.md): condição de
  // pagamento, início da produção e fatura também valem para ele.
  const ordersSupplier = servesFamilies(party.type);
  const isCustomer = party.type === "customer";
  const [users, visits, products, certs, allUsers, settings] =
    await Promise.all([
      store.list("users", { filter: { partyId: id } }),
      quadros.visits
        ? store.list("supplier_visits", {
            filter: { supplierId: id },
            orderBy: "visitedAt",
            direction: "desc",
          })
        : Promise.resolve([]),
      // Só as colunas do quadro: a Trading pode ter milhares de produtos.
      quadros.products
        ? listColumns(store, "products", PRODUCT_COLUMNS, {
            filter: { supplierId: id },
            orderBy: "name",
          })
        : Promise.resolve([]),
      quadros.certifications
        ? listCertifications("party", id)
        : Promise.resolve([]),
      store.list("users"),
      isCustomer ? getSettings() : Promise.resolve(null),
    ]);
  // RCA responsável do cliente (docs/CUSTOMER_RCA.md): a lista de
  // vendedores do Sankhya guardada no portal e o RCA atual.
  const rcaList = isCustomer ? await loadRcaList() : null;
  // Início da produção: o prazo deste fornecedor e o padrão das Configurações.
  const allSettings = await getSettings();
  const productionStart = {
    own: allSettings.productionStartDaysBySupplier?.[id] ?? null,
    fallback: allSettings.productionStartDays,
  };
  // Fatura ativa: dias depois dos documentos do embarque conferidos.
  const invoiceDays = {
    own: allSettings.invoiceDaysBySupplier?.[id] ?? null,
    fallback: allSettings.invoiceDays,
  };
  // Produtos que o fornecedor fornece: os em que é o principal e os em que
  // entrou pela cotação (cada um com o código, preço e MOQ dele).
  const links = quadros.products ? await listSupplierProducts(id) : [];
  const mainIds = new Set(products.map((p) => p.id));
  const extraIds = links
    .map((l) => l.productId)
    .filter((pid) => !mainIds.has(pid));
  const extraProducts = extraIds.length
    ? await listColumns(store, "products", PRODUCT_COLUMNS, {
        filter: { id: extraIds },
      })
    : [];
  const supplierProducts = [
    ...products.map((p) => ({
      product: p,
      main: true,
      code: p.supplierSku,
      price: p.price,
      currency: p.currency,
      moq: p.moq,
    })),
    ...links.flatMap((l) => {
      const p = extraProducts.find((x) => x.id === l.productId);
      return p
        ? [
            {
              product: p,
              main: false,
              code: l.supplierSku,
              price: l.price,
              currency: l.currency,
              moq: l.moq,
            },
          ]
        : [];
    }),
  ].sort((a, b) => a.product.name.localeCompare(b.product.name));
  // Quadro Produtos paginado (dono, 07/12/2026): 50 por vez, busca por nome,
  // SKU ou código do fornecedor (?pq=) e a página (?pp=).
  const productQuery = typeof query.pq === "string" ? query.pq.trim() : "";
  const productPage = pagePartyProducts(supplierProducts, {
    q: productQuery,
    page: Number(typeof query.pp === "string" ? query.pp : 1),
  });
  const productPageHref = (page: number) => {
    const qs = new URLSearchParams();
    if (productQuery) qs.set("pq", productQuery);
    if (page > 1) qs.set("pp", String(page));
    const text = qs.toString();
    return `?${text}#party-products`;
  };
  /* Erros da condição de pagamento aparecem no card dela (âncora #payment-terms). */
  const termsError = typeof error === "string" && error.startsWith("terms_");
  /* Erros da criação do login aparecem no quadro de acesso (âncora #access). */
  const userError = typeof error === "string" && error.startsWith("user_");
  const accessError = userError ? partyError(t, error) : null;
  // Com as abas (dono, 06/12/2026), o erro do Salvar único aparece no alto,
  // à vista de qualquer aba; o da condição e o do Grupo de produto também
  // ficam no quadro deles.
  const errorText = userError ? null : partyError(t, error);
  const currentTerms = ordersSupplier
    ? parseTerms(party.paymentTerms ?? null)
    : null;
  /* Modalidade de operação do cliente (RADAR): nada presumido; aviso só na importação própria sem RADAR.
     O serviço decide se há problema; o texto vem do dicionário (radar nulo = não informado, "none" = sem habilitação). */
  const radarIssue = isCustomer ? radarProblem(party) : null;
  const radarIssueText = radarIssue
    ? t(
        party.radar === null
          ? "operations.radarProblem.not_informed"
          : "operations.radarProblem.none",
      )
    : null;
  // Função do acesso: a do tipo deste cadastro (o servidor recusa as outras);
  // as da Wellmix continuam só para o administrador.
  // Perfil: cartão do fabricante mais recente e o responsável na Wellmix.
  const [profileCard] = quadros.visits
    ? await store
        .list("manufacturer_cards", {
          filter: { supplierId: id },
          orderBy: "createdAt",
          direction: "desc",
          limit: 1,
        })
        .catch(() => [])
    : [];
  const ownerName = party.ownerUserId
    ? (allUsers.find((u) => u.id === party.ownerUserId)?.name ?? null)
    : null;
  // Criar acesso: login sugerido pelo nome (sem e-mail) e senha sugerida.
  const loginSuggestion = suggestLoginName(
    party.name,
    party.storeNumber,
    allUsers.map((u) => u.email),
  );
  const passwordSuggestion = suggestPassword();
  // Tipos do formulário (docs/PARTNER_TYPES.md): os ativos de "Outros
  // parceiros" e o do próprio cadastro (cliente, fornecedor ou um inativo).
  const catalog = await getPartnerTypeCatalog();
  const ownValue = partyTypeValue(party);
  const typeOptions = [
    // Cliente e fornecedor continuam podendo trocar entre si, como antes.
    ...(["customer", "supplier"] as const).map((type) => ({
      value: type as string,
      label: t(`party.${type}`),
    })),
    ...catalog
      .filter((e) => e.active || e.value === ownValue)
      .map((e) => ({
        value: e.value,
        label: `${partnerTypeName(e, t.locale)}${e.active ? "" : ` ${t("partnerTypes.inactiveSuffix")}`}`,
      })),
  ];
  // O papel do login é o do tipo (os tipos novos entram como o Fornecedor).
  const loginRole = await loginRoleOfParty(party);
  // Perfil de telas dos logins deste cadastro (Gestão de telas).
  const typeEntry = catalog.find((e) => e.value === ownValue) ?? null;
  const accessProfile = loginRole
    ? {
        key: typeEntry?.profileKey ?? `role:${loginRole}`,
        label: typeEntry
          ? partnerTypeName(typeEntry, t.locale)
          : t(`role.${loginRole}` as DictionaryKey),
      }
    : null;
  // Nome do papel na lista de logins e no campo "Papel": os tipos que entram
  // como o Fornecedor (Trading, Factory...) mostram o nome do tipo.
  const roleName = (r: (typeof ROLES)[number]) =>
    loginTypeLabel(r, party, catalog, t.locale) ?? t(`role.${r}`);
  const roles = [
    ...ROLES.filter((r) => r === loginRole),
    ...ROLES.filter(
      (r) => isAdmin(user) && (r === "admin" || r === "operator"),
    ),
  ];

  // Ficha em abas com um Salvar só (dono, 06/12/2026; docs/EQUIPE_ACESSOS.md,
  // "Ficha em abas"): os campos do cadastro ficam num formulário só, gravado
  // pela barra fixa no pé; o que não é campo (gerar, desativar e reativar o
  // login, alterar o e-mail do login, visitas, produtos e certificações)
  // segue com o botão próprio dentro da aba.
  const admin = isAdmin(user);
  const showPayTab = ordersSupplier && (admin || canOpen(user, "finance"));
  const showFamilies = servesFamilies(party.type) && isWellmix(user);
  const tabs = [
    { id: "cadastro", label: t("partyTabs.tab.registrationAccess") },
    ...(isCustomer
      ? [{ id: "modalidade", label: t("partyTabs.tab.operation") }]
      : []),
    {
      id: "sourcing",
      label: ordersSupplier
        ? t("partyTabs.tab.sourcingBank")
        : t("partyTabs.tab.sourcing"),
    },
    ...(showPayTab
      ? [{ id: "pagamento", label: t("partyTabs.tab.payment") }]
      : []),
    ...(showFamilies
      ? [{ id: "familias", label: t("partyTabs.tab.families") }]
      : []),
    ...(quadros.visits
      ? [{ id: "visitas", label: t("partyTabs.tab.visits") }]
      : []),
    ...(quadros.products
      ? [{ id: "produtos", label: t("partyTabs.tab.products") }]
      : []),
    ...(quadros.certifications
      ? [{ id: "certificacoes", label: t("partyTabs.tab.certifications") }]
      : []),
  ];
  // Endereço desta ficha: os botões do login voltam para cá, na aba Acesso.
  const recordPath = isCustomer
    ? `/app/customers/${party.id}/edit`
    : `/app/parties/${party.id}`;
  const loginSaved =
    typeof saved === "string" &&
    ["user", "login_on", "login_off", "login_email"].includes(saved)
      ? saved
      : null;
  const param = (v: string | string[] | undefined) =>
    typeof v === "string" ? v : "";

  return (
    <>
      <PageHeader
        help={{ body: "help.party.body", steps: "help.catalog.party.steps" }}
        t={t}
        title={party.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge>{partyTypeLabel(party, catalog, t)}</Badge>
            {isCustomer && party.operationMode ? (
              <Badge tone={radarIssue ? "warning" : "info"}>
                {t(
                  `operations.mode.badge.${party.operationMode}` as DictionaryKey,
                )}
              </Badge>
            ) : null}
            {party.city || party.country ? (
              <span>
                {[party.city, party.country].filter(Boolean).join(", ")}
              </span>
            ) : null}
          </span>
        }
        actions={
          <>
            {/* O login nasce na aba Acesso desta tela: atalho à vista. */}
            {loginRole ? (
              <LinkButton
                href="#access"
                variant="primary"
                data-party-login-jump
              >
                {t("partnerAccess.login.create")}
              </LinkButton>
            ) : null}
            {party.type === "supplier" ? (
              <LinkButton href={`/app/account?supplier=${party.id}`}>
                {t("nav.account")}
              </LinkButton>
            ) : null}
          </>
        }
      />
      {saved && saved !== "terms" && !loginSaved ? (
        <div data-party-saved={typeof saved === "string" ? saved : ""}>
          <Alert tone="success">
            {saved === "operation"
              ? t("operations.mode.saved")
              : saved === "record"
                ? t("partyTabs.saved")
                : t("catalog.saved")}
          </Alert>
        </div>
      ) : null}
      {errorText ? <Alert tone="danger">{errorText}</Alert> : null}
      {rcaNotice === "listed" ? (
        <Alert tone="success">
          {t("rca.refreshed", {
            n: Number(typeof rcaListed === "string" ? rcaListed : 0) || 0,
          })}
        </Alert>
      ) : null}
      <PartyProfile
        party={party}
        users={users}
        ownerName={ownerName}
        productCount={quadros.products ? supplierProducts.length : null}
        card={profileCard ?? null}
        t={t}
      />

      <TabBar
        ariaLabel={t("partyTabs.label")}
        storageKey={`party:${party.id}`}
        tabs={tabs}
      />
      {/* Campo inválido numa aba escondida: abre a aba para o aviso aparecer. */}
      <TabInvalidOpener formId={FORM_ID} />

      {/* Cadastro e Acesso numa aba só, um bloco ao lado do outro (dono,
          07/12/2026): o formulário não desenha caixa (contents), e os
          painéis dele e o do acesso, que fica fora dele por ter os botões
          próprios, se arrumam na mesma grade; as outras abas ocupam as duas
          colunas. */}
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {/* ---- Um formulário só: as abas com campos do cadastro ---- */}
        <form
          id={FORM_ID}
          action={savePartyRecordAction}
          className="contents"
          data-party-record-form
        >
          {/* O Salvar fica fora do formulário: avisa o fim do envio. */}
          <FormDoneSignal />
          <input type="hidden" name="id" value={party.id} />

          <div data-tab-panel="cadastro" className="min-w-0 space-y-4">
            <Card title={t("partyTabs.tab.registration")}>
              <PartyForm
                embedded
                party={party}
                t={t}
                types={typeOptions}
                selected={partyTypeValue(party)}
                rca={
                  rcaList
                    ? {
                        current: rcaCodeOf(party),
                        sellers: rcaList.sellers,
                        syncedAt: rcaList.syncedAt,
                        demo: rcaList.demo,
                      }
                    : undefined
                }
              />
            </Card>
          </div>

          {/* Visão de Produto: modalidade de operação do cliente (importação própria / via trade / outra) e RADAR. */}
          {isCustomer ? (
            <div
              data-tab-panel="modalidade"
              hidden
              className="space-y-4 lg:col-span-2"
            >
              <Card title={t("operations.mode.title")}>
                <p className="mb-3 text-xs text-zinc-500">
                  {t("operations.mode.hint")}
                </p>
                {radarIssue ? (
                  <div className="mb-3">
                    <Alert tone="warning">
                      {t("operations.mode.warning", {
                        problem: radarIssueText ?? radarIssue,
                      })}
                      {settings && !settings.radarGateEnabled ? (
                        <span className="mt-1 block text-xs">
                          {t("operations.mode.gateOff")}
                        </span>
                      ) : null}
                    </Alert>
                  </div>
                ) : null}
                <div className="@container" data-party-operation>
                  <div className="grid gap-3 @sm:grid-cols-2">
                    <Field label={t("operations.mode.operationMode")}>
                      <Select
                        name="operationMode"
                        defaultValue={party.operationMode ?? ""}
                      >
                        <option value="">
                          {t("operations.mode.notInformed")}
                        </option>
                        {OPERATION_MODES.map((m) => (
                          <option key={m} value={m}>
                            {t(
                              `operations.operationMode.${m}` as DictionaryKey,
                            )}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field
                      label={t("operations.mode.radar")}
                      hint={t("operations.mode.radarHint")}
                    >
                      <Select name="radar" defaultValue={party.radar ?? ""}>
                        <option value="">
                          {t("operations.mode.notInformed")}
                        </option>
                        {RADAR_STATUSES.map((r) => (
                          <option key={r} value={r}>
                            {t(`operations.radar.${r}` as DictionaryKey)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <div className="min-w-0 @sm:col-span-2">
                      <Field
                        label={t("operations.mode.radarNotes")}
                        hint={t("operations.mode.radarNotesHint")}
                      >
                        <Textarea
                          name="radarNotes"
                          rows={2}
                          maxLength={2000}
                          defaultValue={party.radarNotes ?? ""}
                        />
                      </Field>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          ) : null}

          {/* Sourcing e banco: dois blocos lado a lado (dono, 07/12/2026). */}
          <div
            data-tab-panel="sourcing"
            hidden
            className="grid items-start gap-4 lg:col-span-2 lg:grid-cols-2"
          >
            <Card title={t("catalog.party.sourcing")}>
              <div className="@container space-y-3" data-party-sourcing>
                <div className="grid gap-3 @sm:grid-cols-2 @lg:grid-cols-6">
                  <div className="min-w-0 @lg:col-span-2">
                    <Field label={t("catalog.party.city")}>
                      <Input
                        name="city"
                        maxLength={80}
                        defaultValue={party.city ?? ""}
                      />
                    </Field>
                  </div>
                  <div className="min-w-0 @lg:col-span-4">
                    <Field label={t("catalog.party.contactName")}>
                      <Input
                        name="contactName"
                        maxLength={120}
                        defaultValue={party.contactName ?? ""}
                      />
                    </Field>
                  </div>
                  <div className="min-w-0 @sm:col-span-2 @lg:col-span-6">
                    <Field label={t("catalog.party.address")}>
                      <Input
                        name="address"
                        maxLength={255}
                        defaultValue={party.address ?? ""}
                      />
                    </Field>
                  </div>
                  <div className="min-w-0 @lg:col-span-3">
                    <Field label={t("catalog.party.wechat")}>
                      <Input
                        name="wechat"
                        maxLength={80}
                        defaultValue={party.wechat ?? ""}
                      />
                    </Field>
                  </div>
                  {ordersSupplier ? (
                    <div className="min-w-0 @lg:col-span-3">
                      <Field
                        label={t("catalog.party.storeNumber")}
                        hint={t("catalog.party.storeNumberHint")}
                      >
                        <Input
                          name="storeNumber"
                          maxLength={60}
                          placeholder={t("ph.party.storeNumber")}
                          defaultValue={party.storeNumber ?? ""}
                        />
                      </Field>
                    </div>
                  ) : null}
                </div>
              </div>
            </Card>
            {ordersSupplier ? (
              <Card title={t("supplierPay.bankTitle")}>
                <div className="@container">
                  <fieldset id="bank" className="scroll-mt-24 space-y-2">
                    <legend className="sr-only">
                      {t("supplierPay.bankTitle")}
                    </legend>
                    <p className="text-xs text-zinc-500">
                      {t("supplierPay.bankHint")}
                    </p>
                    <div className="grid gap-3 @sm:grid-cols-2 @lg:grid-cols-6">
                      <div className="min-w-0 @lg:col-span-3">
                        <Field label={t("supplierPay.field.bankBeneficiary")}>
                          <Input
                            name="bankBeneficiary"
                            maxLength={160}
                            defaultValue={party.bankBeneficiary ?? ""}
                          />
                        </Field>
                      </div>
                      <div className="min-w-0 @lg:col-span-3">
                        <Field label={t("supplierPay.field.bankName")}>
                          <Input
                            name="bankName"
                            maxLength={160}
                            defaultValue={party.bankName ?? ""}
                          />
                        </Field>
                      </div>
                      <div className="min-w-0 @lg:col-span-4">
                        <Field label={t("supplierPay.field.bankAccount")}>
                          <Input
                            name="bankAccount"
                            maxLength={80}
                            defaultValue={party.bankAccount ?? ""}
                            className="font-mono"
                          />
                        </Field>
                      </div>
                      <div className="min-w-0 @lg:col-span-2">
                        <Field label={t("supplierPay.field.bankSwift")}>
                          <Input
                            name="bankSwift"
                            maxLength={20}
                            defaultValue={party.bankSwift ?? ""}
                            className="font-mono uppercase"
                          />
                        </Field>
                      </div>
                      <div className="min-w-0 @sm:col-span-2 @lg:col-span-6">
                        <Field label={t("supplierPay.field.bankAddress")}>
                          <Input
                            name="bankAddress"
                            maxLength={255}
                            defaultValue={party.bankAddress ?? ""}
                          />
                        </Field>
                      </div>
                    </div>
                  </fieldset>
                </div>
              </Card>
            ) : null}
          </div>

          {showPayTab ? (
            <div
              data-tab-panel="pagamento"
              hidden
              className="grid items-start gap-4 lg:col-span-2 lg:grid-cols-2"
            >
              {/* Prazos e pagamento lado a lado (dono, 07/12/2026): a condição
                  de pagamento à esquerda e os dois prazos, um embaixo do
                  outro, à direita. */}
              {canOpen(user, "finance") ? (
                /* Condição de pagamento negociada com o fornecedor: os pedidos novos
                 copiam; vira parcelas em Contas a pagar. Gravar: só o admin
                 (para os outros, só consulta). */
                <div className="min-w-0">
                  <Card
                    title={
                      <span id="payment-terms" className="scroll-mt-24">
                        {t("payTerms.title")}
                      </span>
                    }
                  >
                    <p className="mb-3 text-xs leading-relaxed text-zinc-500">
                      {t("payTerms.hint")}
                    </p>
                    {saved === "terms" ? (
                      <div className="mb-3">
                        <Alert tone="success">{t("payTerms.saved")}</Alert>
                      </div>
                    ) : null}
                    {termsError ? (
                      <div className="mb-3">
                        <Alert tone="danger">{partyError(t, error)}</Alert>
                      </div>
                    ) : null}
                    {!currentTerms ? (
                      <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        {t("payTerms.empty")}
                      </p>
                    ) : null}
                    {admin ? (
                      <input type="hidden" name="termsForm" value="1" />
                    ) : null}
                    <fieldset disabled={!admin} className="min-w-0">
                      <PaymentTermsEditor
                        noSave
                        initial={currentTerms ?? []}
                        bases={PAYMENT_TERM_BASES}
                        texts={paymentTermsTexts(t)}
                        locale={t.intl}
                      >
                        <Field
                          label={t("payTerms.note")}
                          hint={t("payTerms.noteHint")}
                        >
                          <Textarea
                            name="paymentTermsNote"
                            maxLength={500}
                            rows={2}
                            defaultValue={party.paymentTermsNote ?? ""}
                            placeholder={t("payTerms.notePlaceholder")}
                          />
                        </Field>
                      </PaymentTermsEditor>
                    </fieldset>
                  </Card>
                </div>
              ) : null}
              {admin ? (
                <div className="min-w-0 space-y-4">
                  {admin ? (
                    /* Início da produção: dias depois do contrato assinado, por
                 fornecedor (só o administrador). Vazio: o padrão das Configurações. */
                    <Card
                      title={
                        <span id="production-start" className="scroll-mt-24">
                          {t("prodStart.title")}
                        </span>
                      }
                    >
                      <p className="mb-3 text-xs leading-relaxed text-zinc-500">
                        {t("prodStart.hint", {
                          days: String(productionStart.fallback),
                        })}
                      </p>
                      {saved === "production" ? (
                        <div className="mb-3">
                          <Alert tone="success">{t("prodStart.saved")}</Alert>
                        </div>
                      ) : null}
                      <div data-production-start-form>
                        <Field label={t("prodStart.label")}>
                          <Input
                            name="productionStartDays"
                            type="number"
                            step="1"
                            min="0"
                            max="365"
                            defaultValue={productionStart.own ?? ""}
                            placeholder={String(productionStart.fallback)}
                          />
                        </Field>
                      </div>
                    </Card>
                  ) : null}
                  {admin ? (
                    /* Fatura ativa (mapa R24): dias depois dos documentos do
                 embarque conferidos. Vazio: o padrão das Configurações. */
                    <Card
                      title={
                        <span id="invoice-days" className="scroll-mt-24">
                          {t("supplierInvoice.title")}
                        </span>
                      }
                    >
                      <p className="mb-3 text-xs leading-relaxed text-zinc-500">
                        {t("supplierInvoice.hint", {
                          days: String(invoiceDays.fallback),
                        })}
                      </p>
                      {saved === "invoice" ? (
                        <div className="mb-3">
                          <Alert tone="success">
                            {t("supplierInvoice.saved")}
                          </Alert>
                        </div>
                      ) : null}
                      <div data-invoice-days-form>
                        <Field label={t("supplierInvoice.label")}>
                          <Input
                            name="invoiceDays"
                            type="number"
                            step="1"
                            min="0"
                            max="365"
                            defaultValue={invoiceDays.own ?? ""}
                            placeholder={String(invoiceDays.fallback)}
                          />
                        </Field>
                      </div>
                    </Card>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Grupo de produto (família) que o parceiro atende (dono, 18/11/2026;
            docs/PARTNER_FAMILIES.md): Fornecedor, Trading, Supplier e Factory
            entram na cotação de compra das linhas das famílias marcadas. */}
          {showFamilies ? (
            <div data-tab-panel="familias" hidden className="lg:col-span-2">
              <PartyFamiliesCard
                embedded
                partyId={party.id}
                screen="parties"
                t={t}
                admin={admin}
                notice={
                  typeof query.families === "string" ? query.families : null
                }
                error={typeof error === "string" ? error : null}
                synced={typeof query.n === "string" ? query.n : null}
              />
            </div>
          ) : null}
        </form>

        {/* ---- Acesso ao portal: o login nasce aqui, preso a este cadastro
          (o Booking traz para cá o fornecedor sem login). Os logins só se
          gerenciam aqui (dono, 06/12/2026): criar, desativar e reativar e
          alterar o e-mail do login. ---- */}
        <div data-tab-panel="cadastro" className="min-w-0">
          <div id="access" className="scroll-mt-24" data-party-access>
            <Card title={t("partnerAccess.login.card")}>
              {saved === "user" ? (
                <div className="mb-3" data-party-access-saved>
                  <Alert tone="success">
                    {typeof savedLogin === "string" && savedLogin
                      ? t("portalAccess.saved.login", {
                          name: party.name,
                          login: savedLogin.slice(0, 254),
                        })
                      : t("portalAccess.saved", { name: party.name })}
                  </Alert>
                </div>
              ) : null}
              {loginSaved === "login_off" || loginSaved === "login_on" ? (
                <div className="mb-3" data-account-login-saved={loginSaved}>
                  <Alert tone="success">
                    {t(
                      loginSaved === "login_off"
                        ? "access.login.saved.off"
                        : "access.login.saved.on",
                      { name: param(savedLogin).slice(0, 120) },
                    )}
                  </Alert>
                </div>
              ) : null}
              {loginSaved === "login_email" ? (
                <div className="mb-3" data-account-login-saved="login_email">
                  <Alert tone="success">
                    {t("access.login.email.saved", {
                      name: param(query.who).slice(0, 120),
                      login: param(savedLogin).slice(0, 254),
                    })}
                  </Alert>
                </div>
              ) : null}
              {accessError ? (
                <div className="mb-3">
                  <Alert tone="danger">{accessError}</Alert>
                </div>
              ) : null}
              {!users.some((u) => u.active) ? (
                <div className="mb-3" data-party-no-access>
                  <Alert tone="warning">
                    {admin
                      ? t("portalAccess.party.none")
                      : t("portalAccess.party.noneAsk")}
                  </Alert>
                </div>
              ) : null}
              <p className="mb-3 text-xs text-zinc-500">
                {t("portalAccess.party.linked", { name: party.name })}
              </p>
              {admin && accessProfile ? (
                <p className="mb-3 text-sm" data-party-access-profile>
                  <Link
                    href={`/app/parties/access?profile=${encodeURIComponent(accessProfile.key)}`}
                    className="font-medium text-brand-700 underline"
                  >
                    {t("partnerAccess.configure")}
                  </Link>{" "}
                  <span className="text-zinc-600">
                    ·{" "}
                    {t("partnerAccess.partyProfile", {
                      profile: accessProfile.label,
                    })}
                  </span>
                </p>
              ) : null}
              <ul className="mb-3 divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 text-sm">
                {users.map((u) => {
                  // Login da equipe preso ao cadastro (administrador ou
                  // operador) não se desativa nem troca o e-mail por aqui.
                  const manageable =
                    admin && u.role !== "admin" && u.role !== "operator";
                  return (
                    <li
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2"
                    >
                      <span className="min-w-0 break-words">
                        <span className="font-medium text-zinc-900">
                          {u.name}
                        </span>{" "}
                        <span className="text-zinc-500">
                          · {loginLabel(u.email)}
                        </span>
                      </span>
                      <span
                        className="flex shrink-0 items-center gap-1"
                        data-account-login={u.id}
                        data-account-login-state={
                          u.active ? "active" : "inactive"
                        }
                      >
                        {u.active ? null : (
                          <Badge tone="neutral">
                            {t("portalAccess.party.inactive")}
                          </Badge>
                        )}
                        <Badge>
                          <span data-party-login-role>{roleName(u.role)}</span>
                        </Badge>
                        {/* Desativar e reativar o login: só o administrador
                          (docs/EQUIPE_ACESSOS.md, R7). */}
                        {manageable ? (
                          <form action={setPartnerLoginActiveAction}>
                            <input type="hidden" name="userId" value={u.id} />
                            <input
                              type="hidden"
                              name="active"
                              value={u.active ? "0" : "1"}
                            />
                            <input
                              type="hidden"
                              name="back"
                              value={`${recordPath}#access`}
                            />
                            <SubmitButton
                              variant="secondary"
                              className="px-2.5 py-1 text-xs"
                              confirmText={
                                u.active
                                  ? t("access.login.confirmOff", {
                                      name: u.name,
                                    })
                                  : undefined
                              }
                              data-account-login-toggle={
                                u.active ? "off" : "on"
                              }
                            >
                              {u.active
                                ? t("access.login.deactivate")
                                : t("access.login.reactivate")}
                            </SubmitButton>
                          </form>
                        ) : null}
                      </span>
                      {/* Alterar o e-mail do login (dono, 20/11/2026;
                        docs/EQUIPE_ACESSOS.md, seção 12): só o administrador.
                        A conta do Supabase Auth troca junto; a senha
                        continua e o login antigo deixa de entrar. */}
                      {manageable ? (
                        <details
                          className="w-full"
                          data-account-login-email={u.id}
                        >
                          <summary className="cursor-pointer text-xs font-medium text-brand-700 hover:text-brand-800">
                            {t("access.login.email.change")}
                          </summary>
                          <form
                            action={changeLoginEmailAction}
                            className="mt-2 flex flex-wrap items-end gap-2"
                          >
                            <input type="hidden" name="userId" value={u.id} />
                            <input
                              type="hidden"
                              name="back"
                              value={`${recordPath}#access`}
                            />
                            <div className="min-w-0 flex-1 basis-64">
                              <Field
                                label={t("access.login.email.new")}
                                hint={t("access.login.email.hint")}
                              >
                                <Input
                                  name="login"
                                  defaultValue={loginLabel(u.email)}
                                  required
                                  minLength={3}
                                  maxLength={254}
                                  autoComplete="off"
                                  autoCapitalize="none"
                                  spellCheck={false}
                                  data-account-login-email-input=""
                                />
                              </Field>
                            </div>
                            <SubmitButton
                              variant="primary"
                              className="px-2.5 py-1 text-xs"
                              confirmText={t("access.login.email.confirm", {
                                name: u.name,
                              })}
                              data-account-login-email-save=""
                            >
                              {t("access.login.email.save")}
                            </SubmitButton>
                          </form>
                        </details>
                      ) : null}
                    </li>
                  );
                })}
                {users.length === 0 ? (
                  <li className="px-3 py-2 text-zinc-500">
                    {t("common.none")}
                  </li>
                ) : null}
              </ul>
              {!admin ? (
                // Gerar login é dar acesso ao portal: só o administrador
                // (dono, 17/11/2026; docs/EQUIPE_ACESSOS.md, R5).
                <div data-party-access-admin-only>
                  <Alert tone="info">{t("portalAccess.adminOnly")}</Alert>
                </div>
              ) : !loginRole ? (
                // Tipo criado no painel: ainda sem classe de login (a criação
                // do acesso recusaria; docs/PARTNER_TYPES.md).
                <div data-party-no-login-class>
                  <Alert tone="info">{t("partnerTypes.noLogin")}</Alert>
                </div>
              ) : (
                <form
                  action={createUserAction}
                  className="@container space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3"
                >
                  <input type="hidden" name="partyId" value={party.id} />
                  <div className="grid gap-3 @sm:grid-cols-2 @lg:grid-cols-6">
                    <div className="min-w-0 @lg:col-span-3">
                      <Field label={t("common.name")}>
                        <Input
                          name="name"
                          defaultValue={
                            users.length
                              ? ""
                              : (party.contactName ?? party.name)
                          }
                          required
                        />
                      </Field>
                    </div>
                    <div className="min-w-0 @lg:col-span-3">
                      <Field
                        label={t("portalAccess.login.label")}
                        hint={t("portalAccess.login.hint")}
                      >
                        <Input
                          name="login"
                          defaultValue={loginSuggestion}
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          autoComplete="off"
                          maxLength={254}
                          required
                        />
                      </Field>
                    </div>
                    <div className="min-w-0 @lg:col-span-2">
                      <Field label={t("common.role")}>
                        <Select
                          name="role"
                          defaultValue={
                            loginRole ?? roleForType[party.type] ?? "customer"
                          }
                        >
                          {roles.map((r) => (
                            <option key={r} value={r}>
                              {roleName(r)}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    </div>
                    <div className="min-w-0 @lg:col-span-2">
                      <Field label={t("common.language")}>
                        <Select
                          name="locale"
                          defaultValue={isChina(party.country) ? "zh" : "pt"}
                        >
                          {LOCALES.map((l) => (
                            <option key={l} value={l}>
                              {LOCALE_NAMES[l]}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    </div>
                    <div className="min-w-0 @lg:col-span-2">
                      <Field
                        label={t("login.password")}
                        hint={t("portalAccess.password.hint", {
                          n: PORTAL_MIN_PASSWORD,
                        })}
                      >
                        <Input
                          name="password"
                          type="text"
                          minLength={PORTAL_MIN_PASSWORD}
                          maxLength={128}
                          defaultValue={passwordSuggestion}
                          autoComplete="off"
                          required
                        />
                      </Field>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {t("portalAccess.copy.hint")}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <AccessCopy
                      labels={{
                        copy: t("portalAccess.copy"),
                        copied: t("portalAccess.copied"),
                        empty: t("portalAccess.copy.empty"),
                        portal: t("portalAccess.copy.portal"),
                        login: t("portalAccess.login.label"),
                        password: t("login.password"),
                      }}
                    />
                    <SubmitButton variant="primary" data-party-access-create="">
                      + {t("portalAccess.create")}
                    </SubmitButton>
                  </div>
                </form>
              )}
            </Card>
          </div>
        </div>
      </div>

      {quadros.visits ? (
        <div data-tab-panel="visitas" hidden className="mt-4">
          <Card
            title={t("catalog.party.visits")}
            actions={
              <LinkButton href="/app/sourcing" className="px-3 py-1.5 text-xs">
                {t("nav.sourcing")}
              </LinkButton>
            }
          >
            {visits.length === 0 ? (
              <Empty>{t("catalog.party.visits.empty")}</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>{t("common.date")}</Th>
                    <Th>{t("catalog.party.visit.location")}</Th>
                    <Th>{t("common.status")}</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {visits.map((v) => (
                    <tr key={v.id} className={rowClass}>
                      <Td className="whitespace-nowrap">
                        <TextLink
                          href={`/app/sourcing/visits/${v.id}`}
                          className="text-zinc-900 no-underline hover:underline"
                        >
                          {formatDate(v.visitedAt, t)}
                        </TextLink>
                      </Td>
                      <Td>
                        {[v.factoryName, v.location, v.city]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                        {v.followUp ? (
                          <span className="block text-xs text-zinc-500">
                            {v.followUp}
                          </span>
                        ) : null}
                      </Td>
                      <Td>
                        <Badge tone={v.status === "done" ? "success" : "info"}>
                          {t(
                            `catalog.visitStatus.${v.status}` as DictionaryKey,
                          )}
                        </Badge>
                      </Td>
                      <Td className="whitespace-nowrap">
                        <OpenLink
                          href={`/app/sourcing/visits/${v.id}`}
                          label={t("catalog.party.visit.open")}
                        />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>
      ) : null}

      {quadros.products ? (
        <div data-tab-panel="produtos" hidden className="mt-4">
          <div
            id="party-products"
            data-party-products-total={supplierProducts.length}
          >
            <Card
              title={t("catalog.party.products.count", {
                n: supplierProducts.length.toLocaleString(t.intl),
              })}
              actions={
                <TextLink
                  href={`/app/products?supplier=${encodeURIComponent(party.id)}`}
                  className="text-xs"
                >
                  {t("catalog.party.products.catalog")}
                </TextLink>
              }
            >
              {supplierProducts.length > 0 ? (
                <form
                  method="get"
                  action="#party-products"
                  className="mb-3 flex flex-wrap items-center gap-2"
                >
                  <Input
                    type="search"
                    name="pq"
                    defaultValue={productQuery}
                    placeholder={t("catalog.party.products.search")}
                    aria-label={t("catalog.party.products.search")}
                    className="min-w-0 flex-1"
                    data-party-products-search
                  />
                  <SubmitButton className="px-3 py-1.5 text-xs">
                    {t("common.search")}
                  </SubmitButton>
                </form>
              ) : null}
              {productPage.rows.length === 0 ? (
                <Empty>
                  {supplierProducts.length === 0
                    ? t("catalog.party.products.empty")
                    : t("catalog.party.products.none")}
                </Empty>
              ) : (
                /* Uma informação por coluna (dono, 06/12/2026): Foto | Produto |
             SKU | Papel | Cód. fornecedor | Preço | MOQ, com a foto
             primeiro e o ícone de abrir o produto no fim. O preço segue
             só para quem vê o preço de compra (seesPrice). */
                <Table>
                  <thead>
                    <tr>
                      <Th className="w-14">
                        {t("catalog.party.products.photo")}
                      </Th>
                      <Th>{t("common.product")}</Th>
                      <Th>{t("catalog.party.products.sku")}</Th>
                      <Th>{t("common.role")}</Th>
                      <Th>{t("catalog.supplierSku")}</Th>
                      {seesPrice ? (
                        <Th className="text-right">{t("common.price")}</Th>
                      ) : null}
                      <Th className="text-right">{t("catalog.moq")}</Th>
                      <Th className="w-10">
                        <span className="sr-only">{t("common.actions")}</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {productPage.rows.map(
                      ({ product: p, main, code, price, currency, moq }) => (
                        <tr
                          key={p.id}
                          className={rowClass}
                          data-party-product={p.id}
                        >
                          <Td>
                            <HoverZoomPhoto
                              photoId={p.primaryPhotoDocumentId ?? null}
                            />
                          </Td>
                          <Td className="font-medium">
                            <TextLink
                              href={`/app/products/${p.id}`}
                              className="text-zinc-900"
                            >
                              {p.name}
                            </TextLink>
                          </Td>
                          <Td>
                            <span className="font-mono text-xs">
                              {p.sku || "—"}
                            </span>
                          </Td>
                          <Td>
                            {main
                              ? t("productSuppliers.partyRole.main")
                              : t("productSuppliers.partyRole.linked")}
                          </Td>
                          <Td>
                            <span className="font-mono text-xs">
                              {code || "—"}
                            </span>
                          </Td>
                          {seesPrice ? (
                            <Td className="whitespace-nowrap text-right tabular-nums">
                              {price !== null
                                ? formatMoney(price, currency, t)
                                : "—"}
                            </Td>
                          ) : null}
                          <Td className="text-right tabular-nums">
                            {moq !== null ? moq.toLocaleString(t.intl) : "—"}
                          </Td>
                          <Td>
                            <OpenLink
                              href={`/app/products/${p.id}`}
                              label={t("catalog.party.products.open")}
                            />
                          </Td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </Table>
              )}
              {productPage.pages > 1 ? (
                <nav
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600"
                  aria-label={t("catalog.party.products.pages")}
                  data-party-products-pager
                >
                  <span>
                    {t("catalog.party.products.pageOf", {
                      page: productPage.page,
                      pages: productPage.pages,
                      n: productPage.matched.toLocaleString(t.intl),
                    })}
                  </span>
                  <span className="flex items-center gap-2">
                    {productPage.page > 1 ? (
                      <TextLink
                        href={productPageHref(productPage.page - 1)}
                        data-party-products-prev
                      >
                        ‹ {t("catalog.party.products.prev")}
                      </TextLink>
                    ) : null}
                    {productPage.page < productPage.pages ? (
                      <TextLink
                        href={productPageHref(productPage.page + 1)}
                        data-party-products-next
                      >
                        {t("catalog.party.products.next")} ›
                      </TextLink>
                    ) : null}
                  </span>
                </nav>
              ) : null}
            </Card>
          </div>
        </div>
      ) : null}

      {/* Segunda Onda: certificações da fábrica (ISO, BSCI, auditorias). */}
      {quadros.certifications ? (
        <div data-tab-panel="certificacoes" hidden className="mt-4">
          <Card title={t("catalog.cert.party.title")}>
            <CertificationsSection
              entity="party"
              entityId={party.id}
              certs={certs}
              users={allUsers}
              user={user}
              t={t}
            />
          </Card>
        </div>
      ) : null}

      {/* Salvar sempre à vista, numa barra fixa no pé da tela (dono,
          06/12/2026), como na ficha do produto e nas Configurações: fica fora
          do formulário, ligado a ele pelo `form`. Um Salvar grava as abas
          Cadastro, Modalidade, Sourcing e banco, Prazos e pagamento e
          Grupo de produto. */}
      <div
        className="sticky bottom-0 z-10 -mx-4 mt-4 flex items-center justify-end gap-3 border-t border-zinc-200 bg-white/95 px-4 py-3 shadow-[0_-4px_12px_-6px_rgba(0,0,0,0.15)] backdrop-blur sm:mx-0 sm:rounded-t-lg sm:border sm:border-b-0"
        data-party-save-bar
      >
        <span className="hidden text-xs text-zinc-500 sm:inline">
          {t("partyTabs.saveHint")}
        </span>
        <SubmitButton form={FORM_ID} className="w-full py-3 sm:w-auto sm:py-2">
          {t("common.save")}
        </SubmitButton>
      </div>
    </>
  );
}
