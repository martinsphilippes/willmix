import Link from "next/link";
import type { SupplierRequest } from "@/lib/db";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Translate } from "@/i18n";
import {
  REGISTRATION_FIELDS,
  REGISTRATION_SECTIONS,
  hasName,
  nameKey,
} from "@/lib/product-registration";
import { Badge, formatDate, linkClass } from "@/components/ui";

/*
 * Ficha do produto → aba "Cadastro no Sankhya" (dono, 29/11/2026): tudo o
 * que foi gravado na tela Cadastrar produto (os campos enviados ao Sankhya),
 * só para consulta, por seção e só o que tem valor. A edição continua em
 * Cadastrar produto (o atalho do alto).
 */
export function SankhyaRegistration({
  request,
  sankhyaCode,
  sku,
  canOpen,
  t,
}: {
  request: SupplierRequest;
  sankhyaCode: string | null;
  sku: string | null;
  /** Abre a tela Cadastrar produto (quem tem a tela). */
  canOpen: boolean;
  t: Translate;
}) {
  const reg = request.registration;
  const values = reg?.values ?? {};
  const shown = (id: string): string | null => {
    const field = REGISTRATION_FIELDS.find((f) => f.id === id);
    if (!field) return null;
    const v = values[id]?.trim() ?? "";
    const name = hasName(field) ? (values[nameKey(id)]?.trim() ?? "") : "";
    if (field.type === "yesno")
      return v === "S" ? t("productRegistration.yes") : null;
    if (field.type === "multi") return name || v || null;
    if (!v) return name || null;
    return name && name !== v ? `${v} - ${name}` : v;
  };
  const sections = REGISTRATION_SECTIONS.map((section) => ({
    section,
    rows: REGISTRATION_FIELDS.filter((f) => f.section === section)
      .map((f) => ({ id: f.id, value: shown(f.id) }))
      .filter((r): r is { id: string; value: string } => !!r.value),
  })).filter((s) => s.rows.length);
  return (
    <div className="space-y-3" data-product-sankhya-registration>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm">
        <span>
          <span className="text-zinc-500">CODPROD</span>{" "}
          <span className="font-medium text-zinc-900">
            {sankhyaCode ?? "—"}
          </span>
        </span>
        <span>
          <span className="text-zinc-500">
            {t("productRegistration.field.supplierRef")}
          </span>{" "}
          <span className="font-medium text-zinc-900">{sku ?? "—"}</span>
        </span>
        {reg?.sendStatus ? (
          <Badge
            tone={
              reg.sendStatus === "done"
                ? "success"
                : reg.sendStatus === "error"
                  ? "danger"
                  : "warning"
            }
          >
            {t(`productRegistration.lastSend.${reg.sendStatus}`)}
            {reg.sentAt ? ` · ${formatDate(reg.sentAt, t)}` : ""}
          </Badge>
        ) : null}
        {canOpen ? (
          <Link
            href={`/app/product-registration/${request.id}`}
            className={`ml-auto ${linkClass}`}
            data-product-registration-link
          >
            {t("productRegistration.goRegistration")}
          </Link>
        ) : null}
      </div>
      {reg?.sendStatus === "error" && reg.sendDetail ? (
        <p className="text-xs text-red-700">{reg.sendDetail}</p>
      ) : null}
      {sections.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {sections.map(({ section, rows }) => (
            <section
              key={section}
              className="rounded-lg border border-zinc-200 bg-white p-3"
              data-product-sankhya-section={section}
            >
              <h3 className="mb-2 text-sm font-semibold text-zinc-900">
                {t(`productRegistration.section.${section}` as DictionaryKey)}
              </h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
                {rows.map((row) => (
                  <div key={row.id} className="min-w-0">
                    <dt className="truncate text-xs text-zinc-500">
                      {t(
                        `productRegistration.field.${row.id}` as DictionaryKey,
                      )}
                    </dt>
                    <dd className="break-words text-zinc-900">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      ) : (
        <p className="text-sm text-zinc-600">{t("productTabs.sankhyaEmpty")}</p>
      )}
    </div>
  );
}
