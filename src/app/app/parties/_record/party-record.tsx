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
import {
  saveSupplierProductionStartAction,
  saveSupplierInvoiceDaysAction,
  saveSupplierTermsAction,
} from "../../actions/supplier-terms";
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
import { SubmitButton } from "@/components/submit-button";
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
import { updatePartyExtraAction } from "../../actions/catalog";
import { saveCustomerOperationAction } from "../../actions/vision";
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
  /* Erros do Grupo de produto (família) aparecem na seção dela (#families). */
  const familyError =
    typeof error === "string" &&
    (error.startsWith("family_") || error.startsWith("families_"));
  const accessError = userError ? partyError(t, error) : null;
  const errorText =
    termsError || userError || familyError ? null : partyError(t, error);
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
            {/* O login nasce no quadro de acesso desta tela: atalho à vista. */}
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
      {saved && saved !== "terms" && saved !== "user" ? (
        <Alert tone="success">
          {saved === "operation"
            ? t("operations.mode.saved")
            : t("catalog.saved")}
        </Alert>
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
      {/* Dois cartões por linha no iPad/desktop: cadastro e usuários à esquerda; modalidade e sourcing/banco à direita. */}
      <div className="mt-3 grid items-start gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <Card title={t("common.edit")}>
            <PartyForm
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
          {/* Acesso ao portal: o login nasce aqui, preso a este cadastro
              (o Booking traz para cá o fornecedor sem login). */}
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
              {accessError ? (
                <div className="mb-3">
                  <Alert tone="danger">{accessError}</Alert>
                </div>
              ) : null}
              {!users.some((u) => u.active) ? (
                <div className="mb-3" data-party-no-access>
                  <Alert tone="warning">
                    {isAdmin(user)
                      ? t("portalAccess.party.none")
                      : t("portalAccess.party.noneAsk")}
                  </Alert>
                </div>
              ) : null}
              <p className="mb-3 text-xs text-zinc-500">
                {t("portalAccess.party.linked", { name: party.name })}
              </p>
              {isAdmin(user) && accessProfile ? (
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
                {users.map((u) => (
                  <li
                    key={u.id}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <span className="min-w-0 break-words">
                      <span className="font-medium text-zinc-900">
                        {u.name}
                      </span>{" "}
                      <span className="text-zinc-500">
                        · {loginLabel(u.email)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      {u.active ? null : (
                        <Badge tone="neutral">
                          {t("portalAccess.party.inactive")}
                        </Badge>
                      )}
                      <Badge>
                        <span data-party-login-role>{roleName(u.role)}</span>
                      </Badge>
                    </span>
                  </li>
                ))}
                {users.length === 0 ? (
                  <li className="px-3 py-2 text-zinc-500">
                    {t("common.none")}
                  </li>
                ) : null}
              </ul>
              {!isAdmin(user) ? (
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
        <div className="min-w-0 space-y-4">
          {/* Visão de Produto: modalidade de operação do cliente (importação própria / via trade / outra) e RADAR. */}
          {isCustomer ? (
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
              <form
                action={saveCustomerOperationAction}
                className="@container space-y-3"
              >
                <input type="hidden" name="partyId" value={party.id} />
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
                          {t(`operations.operationMode.${m}` as DictionaryKey)}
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
                <SubmitButton variant="secondary">
                  {t("operations.mode.save")}
                </SubmitButton>
              </form>
            </Card>
          ) : null}
          <Card title={t("catalog.party.sourcing")}>
            <form
              action={updatePartyExtraAction}
              className="@container space-y-3"
            >
              <input type="hidden" name="id" value={party.id} />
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
              {ordersSupplier ? (
                <fieldset
                  id="bank"
                  className="scroll-mt-24 space-y-2 border-t border-zinc-100 pt-3"
                >
                  <legend className="text-sm font-semibold text-zinc-900">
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
              ) : null}
              <SubmitButton variant="secondary">
                {t("common.save")}
              </SubmitButton>
            </form>
          </Card>
          {ordersSupplier && isAdmin(user) ? (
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
              <form
                action={saveSupplierProductionStartAction}
                className="flex flex-wrap items-end gap-2"
                data-production-start-form
              >
                <input type="hidden" name="id" value={party.id} />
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
                <SubmitButton variant="secondary">
                  {t("common.save")}
                </SubmitButton>
              </form>
            </Card>
          ) : null}
          {ordersSupplier && isAdmin(user) ? (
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
                  <Alert tone="success">{t("supplierInvoice.saved")}</Alert>
                </div>
              ) : null}
              <form
                action={saveSupplierInvoiceDaysAction}
                className="flex flex-wrap items-end gap-2"
                data-invoice-days-form
              >
                <input type="hidden" name="id" value={party.id} />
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
                <SubmitButton variant="secondary">
                  {t("common.save")}
                </SubmitButton>
              </form>
            </Card>
          ) : null}
          {ordersSupplier && canOpen(user, "finance") ? (
            /* Condição de pagamento negociada com o fornecedor: os pedidos novos
               copiam; vira parcelas em Contas a pagar. Financeiro: só o admin. */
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
              <form action={saveSupplierTermsAction}>
                <input type="hidden" name="id" value={party.id} />
                <PaymentTermsEditor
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
              </form>
            </Card>
          ) : null}
        </div>
      </div>

      {quadros.visits ? (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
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
          {quadros.products ? (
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
          ) : null}
        </div>
      ) : null}

      {/* Grupo de produto (família) que o parceiro atende (dono, 18/11/2026;
          docs/PARTNER_FAMILIES.md): Fornecedor, Trading, Supplier e Factory
          entram na cotação de compra das linhas das famílias marcadas. */}
      {servesFamilies(party.type) && isWellmix(user) ? (
        <PartyFamiliesCard
          partyId={party.id}
          screen="parties"
          t={t}
          admin={isAdmin(user)}
          notice={typeof query.families === "string" ? query.families : null}
          error={typeof error === "string" ? error : null}
          synced={typeof query.n === "string" ? query.n : null}
        />
      ) : null}

      {/* Segunda Onda: certificações da fábrica (ISO, BSCI, auditorias). */}
      {quadros.certifications ? (
        <Card title={t("catalog.cert.party.title")} className="mt-4">
          <CertificationsSection
            entity="party"
            entityId={party.id}
            certs={certs}
            users={allUsers}
            user={user}
            t={t}
          />
        </Card>
      ) : null}
    </>
  );
}
