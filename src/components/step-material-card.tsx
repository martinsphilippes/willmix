import { productNameText, type Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/dates";
import type { StepMaterial } from "@/lib/services/step-material";
import { ChatOpenButton } from "./chat-open-button";
import { PhotoGallery } from "./photo-gallery";
import { galleryProps } from "./photo-gallery-props";
import { ActionsTd, ActionsTh, ItemName } from "./table-parts";
import { Card, LinkButton, Table, Td, TextLink, Th, rowClass } from "./ui";

/*
 * Produtos, carga e arquivos do pedido na tela do passo (dono, 23/12/2026;
 * docs/FLOW_MENU.md): o que quem trabalha precisa consultar para preencher
 * o passo. Nunca o preço.
 */
export function StepMaterialCard({
  t,
  orderId,
  material,
  work = false,
}: {
  t: Translate;
  orderId: string;
  material: StepMaterial;
  /** O passo é o dos documentos de carga: o botão é a ação principal. */
  work?: boolean;
}) {
  const num = (v: number | null, digits = 0) =>
    v == null
      ? "—"
      : v.toLocaleString(t.intl, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        });
  /** O total só vale com o dado de todas as linhas. */
  const sum = (key: "pieces" | "cartons" | "cbm" | "netKg" | "grossKg") =>
    material.lines.every((l) => l[key] != null)
      ? material.lines.reduce((a, l) => a + (l[key] ?? 0), 0)
      : null;
  // Quem não abre as fotos internas do produto (comex, agente de carga…) fica
  // sem a coluna, em vez de uma fila de espaços vazios.
  const withPhoto = material.lines.some((l) => l.photoId);
  const right = "text-right tabular-nums";
  return (
    <div data-step-material={orderId}>
      <Card
        title={t("stepMaterial.title")}
        actions={
          material.shippingDocsHref ? (
            <LinkButton
              href={material.shippingDocsHref}
              variant={work ? "primary" : "secondary"}
              data-step-material-shipping-docs
            >
              {t("shippingDocs.open")}
            </LinkButton>
          ) : null
        }
      >
        <Table tools={false} dense>
          <thead>
            <tr>
              {withPhoto ? <Th>{t("stepProducts.col.photo")}</Th> : null}
              <Th>{t("flow.order.product")}</Th>
              <Th>{t("stepMaterial.ncm")}</Th>
              <Th className="text-right">{t("stepMaterial.pieces")}</Th>
              <Th className="text-right">{t("stepMaterial.cartons")}</Th>
              <Th className="text-right">{t("stepMaterial.cbm")}</Th>
              <Th className="text-right">{t("stepMaterial.net")}</Th>
              <Th className="text-right">{t("stepMaterial.gross")}</Th>
              <ActionsTh label={t("tableParts.actions")} />
            </tr>
          </thead>
          <tbody>
            {material.lines.map((l) => (
              <tr
                key={l.itemId}
                className={rowClass}
                data-step-material-item={l.itemId}
              >
                {withPhoto ? (
                  <Td>
                    <PhotoGallery
                      name={productNameText(t, l.name)}
                      className="h-10 w-10"
                      {...galleryProps(
                        t,
                        l.photoId
                          ? [{ documentId: l.photoId, kind: null }]
                          : [],
                      )}
                    />
                  </Td>
                ) : null}
                <Td>
                  <ItemName name={productNameText(t, l.name)} code={l.code} />
                </Td>
                <Td>{l.ncm ?? "—"}</Td>
                <Td className={right}>{num(l.pieces)}</Td>
                <Td className={right}>{num(l.cartons)}</Td>
                <Td className={right}>{num(l.cbm, 4)}</Td>
                <Td className={right}>{num(l.netKg, 2)}</Td>
                <Td className={right}>{num(l.grossKg, 2)}</Td>
                <ActionsTd>
                  <ChatOpenButton
                    target={{ orderId, orderItemId: l.itemId }}
                    label={`${t("chat.openItem")}: ${productNameText(t, l.name)}`}
                  />
                </ActionsTd>
              </tr>
            ))}
            {material.lines.length > 1 ? (
              <tr className="font-medium" data-step-material-total>
                {withPhoto ? <Td /> : null}
                <Td>{t("stepMaterial.total")}</Td>
                <Td />
                <Td className={right}>{num(sum("pieces"))}</Td>
                <Td className={right}>{num(sum("cartons"))}</Td>
                <Td className={right}>{num(sum("cbm"), 4)}</Td>
                <Td className={right}>{num(sum("netKg"), 2)}</Td>
                <Td className={right}>{num(sum("grossKg"), 2)}</Td>
                <ActionsTd>{null}</ActionsTd>
              </tr>
            ) : null}
          </tbody>
        </Table>
        <p className="mt-2 text-xs text-zinc-500">
          {t(
            material.fromPackingList
              ? "stepMaterial.fromPackingList"
              : "stepMaterial.calculated",
          )}
        </p>
        {material.facts.length ? (
          <>
            <h3 className="mt-4 text-sm font-semibold text-zinc-900">
              {t("stepMaterial.trip")}
            </h3>
            <dl className="mt-1.5 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {material.facts.map((f) => (
                <div key={f.key} data-step-material-fact={f.key}>
                  <dt className="text-xs text-zinc-500">
                    {t(`stepMaterial.fact.${f.key}` as DictionaryKey)}
                  </dt>
                  <dd className="text-zinc-900">
                    {f.value == null
                      ? t("buyerDelivery.noAddress")
                      : f.kind === "date"
                        ? formatDate(f.value, t)
                        : f.kind === "port"
                          ? t(`delivery.port.${f.value}` as DictionaryKey)
                          : f.value}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        ) : null}
        <h3 className="mt-4 text-sm font-semibold text-zinc-900">
          {t("stepMaterial.files")}
        </h3>
        {material.files.length ? (
          <ul className="mt-1.5 space-y-1 text-sm">
            {material.files.map((f) => (
              <li key={f.id} data-step-material-file={f.key}>
                {t(
                  (f.source === "shipping"
                    ? `stepMaterial.file.${f.key}`
                    : `importFlow.step.${f.key}`) as DictionaryKey,
                )}
                :{" "}
                <TextLink href={`/api/files/${f.id}`} target="_blank">
                  {f.name}
                </TextLink>
                {f.at ? (
                  <span className="text-zinc-500">
                    {" "}
                    · {formatDate(f.at, t)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-sm text-zinc-500">
            {t("stepMaterial.noFiles")}
          </p>
        )}
      </Card>
    </div>
  );
}
