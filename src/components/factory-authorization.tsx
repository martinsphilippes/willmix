import type { Translate } from "@/i18n";
import type { FactoryAuthScope } from "@/lib/db";
import { setFactoryAuthorizationAction } from "@/app/app/actions/factory-authorization";
import { Badge, Card } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { SearchSelect } from "./search-select";

/*
 * Autorização da Factory (dono, 04/12/2026; docs/SUPPLIER_PRIMACY.md): quem
 * age do lado do fornecedor é o Supplier; a Factory, mesmo com login, só
 * consulta, a menos que a Wellmix a autorize no book, no item ou no produto.
 * Cada linha mostra a situação e, para quem pode autorizar, o botão.
 */

export interface FactoryAuthorizationRow {
  partyId: string;
  label: string;
  scope: FactoryAuthScope;
  refId: string;
  on: boolean;
}

export function FactoryAuthorizationCard({
  rows,
  canEdit,
  back,
  t,
}: {
  rows: FactoryAuthorizationRow[];
  canEdit: boolean;
  /** Para onde a ação volta (a própria tela). */
  back: string;
  t: Translate;
}) {
  if (!rows.length) return null;
  return (
    <Card title={t("supplierPrimacy.factory.title")} dense>
      <div data-factory-authorization className="space-y-2 text-sm">
        <p className="text-xs text-zinc-600">
          {t("supplierPrimacy.factory.hint")}
        </p>
        {rows.map((row) => (
          <div
            key={`${row.partyId}:${row.scope}:${row.refId}`}
            className="flex flex-wrap items-center gap-2"
            data-factory-authorization-row={row.partyId}
            data-factory-authorization-scope={row.scope}
            data-factory-authorized={row.on ? "1" : "0"}
          >
            <span className="font-medium">{row.label}</span>
            <Badge tone={row.on ? "success" : "neutral"}>
              {t(
                row.on
                  ? "supplierPrimacy.factory.on"
                  : "supplierPrimacy.factory.off",
              )}
            </Badge>
            {canEdit ? (
              <form action={setFactoryAuthorizationAction}>
                <input type="hidden" name="partyId" value={row.partyId} />
                <input type="hidden" name="scope" value={row.scope} />
                <input type="hidden" name="refId" value={row.refId} />
                <input type="hidden" name="on" value={row.on ? "0" : "1"} />
                <input type="hidden" name="back" value={back} />
                <SubmitButton
                  variant={row.on ? "secondary" : "primary"}
                  className="px-2 py-1 text-xs"
                  data-factory-authorization-toggle
                >
                  {t(
                    row.on
                      ? "supplierPrimacy.factory.revoke"
                      : "supplierPrimacy.factory.authorize",
                  )}
                </SubmitButton>
              </form>
            ) : null}
          </div>
        ))}
      </div>
    </Card>
  );
}

/**
 * Factories autorizadas para um produto do catálogo (aba Compra e
 * fornecedores): as autorizadas, cada uma com "Tirar a autorização", e a
 * escolha de mais uma, para quem pode autorizar.
 */
export function ProductFactoryAuthorization({
  productId,
  authorized,
  factories,
  canEdit,
  t,
}: {
  productId: string;
  authorized: Array<{ id: string; name: string }>;
  /** As Factories ativas do cadastro (para escolher). */
  factories: Array<{ id: string; name: string }>;
  canEdit: boolean;
  t: Translate;
}) {
  const back = `/app/products/${productId}`;
  const free = factories.filter((f) => !authorized.some((a) => a.id === f.id));
  return (
    <Card title={t("supplierPrimacy.factory.products")} dense>
      <div data-product-factory-authorization className="space-y-2 text-sm">
        <p className="text-xs text-zinc-600">
          {t("supplierPrimacy.factory.productsHint")}
        </p>
        {authorized.length ? null : (
          <p className="text-zinc-500">{t("supplierPrimacy.factory.none")}</p>
        )}
        {authorized.map((f) => (
          <div
            key={f.id}
            className="flex flex-wrap items-center gap-2"
            data-factory-authorization-row={f.id}
            data-factory-authorized="1"
          >
            <span className="font-medium">{f.name}</span>
            <Badge tone="success">{t("supplierPrimacy.factory.on")}</Badge>
            {canEdit ? (
              <form action={setFactoryAuthorizationAction}>
                <input type="hidden" name="partyId" value={f.id} />
                <input type="hidden" name="scope" value="product" />
                <input type="hidden" name="refId" value={productId} />
                <input type="hidden" name="on" value="0" />
                <input type="hidden" name="back" value={back} />
                <SubmitButton
                  variant="secondary"
                  className="px-2 py-1 text-xs"
                  data-factory-authorization-toggle
                >
                  {t("supplierPrimacy.factory.revoke")}
                </SubmitButton>
              </form>
            ) : null}
          </div>
        ))}
        {canEdit && free.length ? (
          <form
            action={setFactoryAuthorizationAction}
            className="flex flex-wrap items-center gap-2"
          >
            <input type="hidden" name="scope" value="product" />
            <input type="hidden" name="refId" value={productId} />
            <input type="hidden" name="on" value="1" />
            <input type="hidden" name="back" value={back} />
            <SearchSelect
              plain
              name="partyId"
              required
              defaultValue=""
              aria-label={t("supplierPrimacy.factory.pick")}
              className="rounded-lg border border-zinc-300 px-2 py-1 text-sm"
              data-product-factory-pick
            >
              <option value="" disabled>
                {t("supplierPrimacy.factory.pick")}
              </option>
              {free.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </SearchSelect>
            <SubmitButton className="px-2 py-1 text-xs">
              {t("supplierPrimacy.factory.authorize")}
            </SubmitButton>
          </form>
        ) : null}
      </div>
    </Card>
  );
}
