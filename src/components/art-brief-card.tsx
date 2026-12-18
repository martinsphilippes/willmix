import type { Translate } from "@/i18n";
import type { ArtBriefFile, ArtBriefView } from "@/lib/services/art-brief";
import { saveArtBriefAction } from "@/app/app/actions/art-brief";
import { SubmitButton } from "./submit-button";
import { Alert, Badge, Card, Table, Td, Textarea, Th, formatDate } from "./ui";

/*
 * Briefing da arte no passo Arte (dono, 04/12/2026, card H05; docs/ARTWORK.md,
 * "Briefing da arte"): o pedido da Wellmix à agência e, por produto, o que o
 * artista usa (faca, foto em alta, medidas, cores, EAN, selo e os prompts da
 * família). A Wellmix escreve; quem faz a arte lê.
 *
 * Duas partes (dono, 05/12/2026: "por que no bloco do Briefing temos que ver
 * novamente os produtos que já estão acima?"): `order`, só o pedido à
 * agência, na coluna da direita do pedido; `product`, na coluna da direita
 * da tela do produto, o mesmo pedido à agência e as regras da família dele,
 * sem a tabela (as medidas e cores ficam no quadro do material do produto).
 */

const size = (v: [number | null, number | null, number | null]) =>
  v.every((n) => n === null) ? null : v.map((n) => n ?? "—").join(" × ");

function Files({ files, t }: { files: ArtBriefFile[]; t: Translate }) {
  if (!files.length)
    return (
      <span className="text-xs text-zinc-400">{t("artBrief.noFile")}</span>
    );
  return (
    <ul className="flex flex-wrap gap-2">
      {files.map((f) => (
        <li key={f.id}>
          <a
            href={`/api/files/${f.id}`}
            target="_blank"
            rel="noopener"
            title={f.name}
            data-art-brief-file={f.id}
          >
            {f.mime?.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/files/${f.id}`}
                alt={f.name}
                className="h-14 w-14 rounded border border-zinc-200 object-cover"
              />
            ) : (
              <span className="text-sm text-brand-700 underline">{f.name}</span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function ArtBriefCard({
  t,
  orderId,
  view,
  returnTo,
  saved,
  part = "all",
  itemId = null,
}: {
  t: Translate;
  orderId: string;
  view: ArtBriefView;
  returnTo: string;
  saved: boolean;
  /** `order`: só o pedido à agência; `product`: o produto `itemId`. */
  part?: "all" | "order" | "product";
  itemId?: string | null;
}) {
  // Tabela dos produtos só no quadro inteiro (pedido sem a tela por
  // produto): no pedido e no produto ela repetia o que já está na tela
  // (dono, 05/12/2026: "sem tabela de produto, que não faz nenhum sentido").
  const products = part === "all" ? view.products : [];
  const promptSource =
    part === "product"
      ? view.products.filter((p) => p.itemId === itemId)
      : products;
  const canEdit = view.canEdit;
  // Prompts e regras de cada família, sem repetir.
  const prompts = new Map<
    string,
    { image: string | null; marketing: string | null; rules: string[] }
  >();
  for (const p of promptSource) {
    if (!p.imagePrompt && !p.marketingPrompt && !p.rules.length) continue;
    const key = JSON.stringify([p.imagePrompt, p.marketingPrompt, p.rules]);
    prompts.set(key, {
      image: p.imagePrompt,
      marketing: p.marketingPrompt,
      rules: p.rules,
    });
  }
  return (
    <div id="art-brief" className="scroll-mt-24" data-art-brief>
      <Card title={t("artBrief.title")}>
        {part === "all" ? (
          <p className="mb-3 text-sm text-zinc-600">{t("artBrief.hint")}</p>
        ) : null}
        {saved ? (
          <div className="mb-3">
            <Alert tone="success">{t("artBrief.saved")}</Alert>
          </div>
        ) : null}
        {view.selection.length ? (
          <section className="mb-4 space-y-2" data-art-brief-selection>
            <h3 className="text-sm font-semibold text-zinc-900">
              {t("artBrief.selection")}
            </h3>
            {view.selection.map((b, i) => (
              <div key={i} className="space-y-1">
                {b.product ? (
                  <p className="text-xs font-medium text-zinc-600">
                    {b.product}
                  </p>
                ) : null}
                <p className="whitespace-pre-wrap rounded-lg bg-zinc-50 p-3 text-sm text-zinc-800">
                  {b.text}
                </p>
              </div>
            ))}
          </section>
        ) : null}
        <section className="mb-4 space-y-2" data-art-brief-request>
          <h3 className="text-sm font-semibold text-zinc-900">
            {t("artBrief.request")}
          </h3>
          {canEdit ? (
            <form action={saveArtBriefAction} className="space-y-2">
              <input type="hidden" name="orderId" value={orderId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <Textarea
                name="text"
                rows={5}
                maxLength={8000}
                defaultValue={view.text ?? ""}
                placeholder={t("artBrief.request.placeholder")}
                data-art-brief-text
              />
              <SubmitButton variant="secondary">
                {t("artBrief.save")}
              </SubmitButton>
            </form>
          ) : view.text ? (
            <p
              className="whitespace-pre-wrap rounded-lg bg-zinc-50 p-3 text-sm text-zinc-800"
              data-art-brief-text
            >
              {view.text}
            </p>
          ) : (
            <p className="text-sm text-zinc-500">
              {t("artBrief.request.empty")}
            </p>
          )}
          {view.updatedAt ? (
            <p className="text-xs text-zinc-500">
              {t("artBrief.request.by", {
                who: view.updatedBy ?? "—",
                at: formatDate(view.updatedAt, t),
              })}
            </p>
          ) : null}
        </section>
        {products.length ? (
          <Table>
            <thead>
              <tr>
                <Th>{t("artBrief.col.product")}</Th>
                <Th>{t("artBrief.col.dieCut")}</Th>
                <Th>{t("artBrief.col.hd")}</Th>
                <Th>{t("artBrief.col.sizes")}</Th>
                <Th>{t("artBrief.col.colors")}</Th>
                <Th>{t("artBrief.col.seal")}</Th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const piece = size(p.pieceCm);
                const box = size(p.boxCm);
                return (
                  <tr key={p.itemId} data-art-brief-product={p.itemId}>
                    <Td>
                      <div className="font-medium text-zinc-900">{p.name}</div>
                      <div className="text-xs text-zinc-500">
                        {[
                          p.code,
                          p.ean ? t("artBrief.ean", { ean: p.ean }) : null,
                          p.material,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </div>
                    </Td>
                    <Td>
                      <Files files={p.dieCut} t={t} />
                    </Td>
                    <Td>
                      <Files files={p.hdPhotos} t={t} />
                    </Td>
                    <Td className="whitespace-nowrap text-xs">
                      <div>
                        {t("artBrief.piece")}: {piece ?? "—"}
                      </div>
                      <div>
                        {t("artBrief.box")}: {box ?? "—"}
                      </div>
                      {p.masterQty || p.innerQty ? (
                        <div className="text-zinc-500">
                          {t("artBrief.perBox", {
                            master: String(p.masterQty ?? "—"),
                            inner: String(p.innerQty ?? "—"),
                          })}
                        </div>
                      ) : null}
                    </Td>
                    <Td className="text-xs">
                      {[p.color, ...p.pantones].filter(Boolean).join(" · ") ||
                        "—"}
                    </Td>
                    <Td>
                      <Badge tone={p.seal ? "warning" : "neutral"}>
                        {t(p.seal ? "artBrief.seal.yes" : "artBrief.seal.no")}
                      </Badge>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : null}
        {prompts.size ? (
          <details className="mt-3" data-art-brief-prompts>
            <summary className="cursor-pointer text-sm font-medium text-zinc-800">
              {t("artBrief.prompts")}
            </summary>
            <div className="mt-2 space-y-3">
              {[...prompts.values()].map((p, i) => (
                <div
                  key={i}
                  className="space-y-1 rounded-lg bg-zinc-50 p-3 text-sm"
                >
                  {p.image ? (
                    <p>
                      <span className="font-medium">
                        {t("artBrief.prompt.image")}:{" "}
                      </span>
                      <span className="whitespace-pre-wrap">{p.image}</span>
                    </p>
                  ) : null}
                  {p.marketing ? (
                    <p>
                      <span className="font-medium">
                        {t("artBrief.prompt.marketing")}:{" "}
                      </span>
                      <span className="whitespace-pre-wrap">{p.marketing}</span>
                    </p>
                  ) : null}
                  {p.rules.length ? (
                    <div>
                      <span className="font-medium">
                        {t("artBrief.rules")}:
                      </span>
                      <ul className="ml-4 list-disc">
                        {p.rules.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </details>
        ) : null}
      </Card>
    </div>
  );
}
