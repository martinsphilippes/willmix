import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Badge,
  Card,
  DescriptionList,
  Field,
  Input,
  Select,
  TextLink,
  Textarea,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { getStore } from "@/lib/db";
import {
  executeQuery,
  loadRecords,
  type SankhyaRow,
} from "@/lib/integrations/sankhya-client";
import {
  SANKHYA_SECRET_FIELDS,
  erpMissing,
  getSankhyaConfigStatus,
  getSankhyaErpSettings,
} from "@/lib/integrations/sankhya-settings";
import {
  saveSankhyaCredentialsAction,
  saveSankhyaErpAction,
  testSankhyaAuthAction,
} from "../../actions/sankhya-integration";
import { Outcome as OutcomeView, ResultTable, attempt, one } from "./_shared";

/*
 * Aba Integração Sankhya (só o administrador; docs/SANKHYA.md):
 * 1. credenciais (cifradas; a tela só mostra o final de cada uma);
 * 2. teste de autenticação;
 * 3. códigos do ERP usados nos envios de pedido (configuração em uso);
 * 4. SQL somente leitura no banco do Sankhya.
 * As consultas de exemplo, o pedido de teste e "O que o Sankhya exige"
 * saíram em 03/12/2026 (dono: a integração está em produção, não em teste),
 * junto com a aba Explorar dados (só o SQL ficou, aqui).
 * Leituras rodam no servidor ao desenhar (GET); escritas são Server Actions.
 */

type Params = Record<string, string | string[] | undefined>;

const BASE = "/app/settings/sankhya";

/**
 * Opções das listas da parte 3, lidas do ERP. A primeira leitura também testa
 * a conexão: se falhar (credencial errada), as outras nem são pedidas.
 */
async function erpOptions() {
  const empty = {
    companies: [] as SankhyaRow[],
    tops: [] as SankhyaRow[],
    payment: [] as SankhyaRow[],
    buyers: [] as SankhyaRow[],
    currencies: [] as SankhyaRow[],
  };
  const first = await attempt(() =>
    loadRecords({ entity: "Empresa", fields: "CODEMP, NOMEFANTASIA" }),
  );
  if (first.error !== null) return empty;
  const list = async (sql: string) =>
    (await attempt(() => executeQuery(sql))).data?.rows ?? [];
  const [tops, payment, buyers, currencies] = await Promise.all([
    list(
      "SELECT DISTINCT CODTIPOPER, DESCROPER FROM TGFTOP WHERE TIPMOV = 'O' ORDER BY CODTIPOPER",
    ),
    list(
      "SELECT DISTINCT CODTIPVENDA, DESCRTIPVENDA FROM TGFTPV ORDER BY CODTIPVENDA",
    ),
    list(
      "SELECT CODVEND, APELIDO FROM TGFVEN WHERE ATIVO = 'S' ORDER BY CODVEND",
    ),
    list("SELECT CODMOEDA, NOMEMOEDA FROM TSIMOE ORDER BY CODMOEDA"),
  ]);
  return { companies: first.data.rows, tops, payment, buyers, currencies };
}

/**
 * Código do ERP escolhido na lista com busca do portal, "Código - Nome"
 * (dono, 16/12/2026; regra das listas de 05/12/2026). O formulário manda só
 * o código; um código gravado fora da lista continua valendo. Sem lista
 * (conexão falhou), o código digitado, como antes.
 */
function CodeField({
  name,
  value,
  rows,
  code,
  label,
}: {
  name: string;
  value: string;
  rows: SankhyaRow[] | undefined;
  code: string;
  label: string;
}) {
  if (!rows?.length)
    return <Input name={name} inputMode="numeric" defaultValue={value} />;
  const codes = rows.map((row) => String(row[code] ?? "").trim());
  return (
    <Select search name={name} defaultValue={value}>
      <option value="">—</option>
      {value && !codes.includes(value) ? (
        <option value={value}>{value}</option>
      ) : null}
      {rows.map((row, i) =>
        codes[i] ? (
          <option key={`${codes[i]}-${i}`} value={codes[i]}>
            {`${codes[i]} - ${String(row[label] ?? "").trim()}`}
          </option>
        ) : null,
      )}
    </Select>
  );
}

const anchor = (id: string) => <div id={id} className="scroll-mt-4" />;

function parseRows(raw: string): SankhyaRow[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? (value as SankhyaRow[]) : [];
  } catch {
    return [];
  }
}

export async function IntegrationTab({ t, q }: { t: Translate; q: Params }) {
  const [status, erp, conditions] = await Promise.all([
    getSankhyaConfigStatus(),
    getSankhyaErpSettings(),
    getStore()
      .list("payment_conditions")
      .then((rows) =>
        rows.filter((c) => c.active).sort((a, b) => a.code - b.code),
      )
      .catch(() => []),
  ]);
  const ready = status.config !== null;

  const it = one(q.it);
  const at = one(q.at);
  const error = one(q.error);
  const detail = one(q.detail);

  /** Aviso de erro na parte onde ele aconteceu. */
  const errorAt = (part: string) => {
    if (!error || at !== part) return null;
    const own = `sankhyaInt.error.${error}` as DictionaryKey;
    const text = t(own, { detail: detail || "—" });
    return (
      <Alert tone="danger">
        {text !== own
          ? text
          : t("sankhya.error", { code: error, detail: detail || "—" })}
      </Alert>
    );
  };

  // SQL somente leitura (GET ?sql=…#sql).
  const sql = one(q.sql);

  const [options, sqlResult] = ready
    ? await Promise.all([
        erpOptions(),
        sql ? attempt(() => executeQuery(sql)) : null,
      ])
    : [null, null];

  const missingErp = [
    ...new Set([...erpMissing(erp, "order"), ...erpMissing(erp, "quote")]),
  ];
  const fmt = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleString(t.intl, { timeZone: "America/Sao_Paulo" })
      : "—";
  const codeValue = (v: number | null) => (v == null ? "" : String(v));

  return (
    <div className="grid gap-4">
      {/* 1. Credenciais */}
      <Card title={t("sankhyaInt.cred")}>
        {anchor("credentials")}
        <p className="mb-3 text-sm text-zinc-600">
          {t("sankhyaInt.cred.hint")}
        </p>
        {it === "credentials" ? (
          <Alert tone="success">{t("sankhyaInt.cred.saved")}</Alert>
        ) : null}
        {errorAt("credentials")}
        {!status.canStoreSecrets ? (
          <Alert tone="warning">{t("sankhyaInt.cred.noKey")}</Alert>
        ) : null}
        <p className="mb-3 text-sm">
          {ready ? (
            <Badge tone="success">
              {t("sankhyaInt.cred.ready", { base: status.config!.baseUrl })}
            </Badge>
          ) : (
            <Badge tone="warning">
              {t("sankhyaInt.cred.missing", {
                fields: status.missing
                  .map((f) => t(`sankhyaInt.cred.field.${f}` as DictionaryKey))
                  .join(", "),
              })}
            </Badge>
          )}
        </p>
        <form action={saveSankhyaCredentialsAction} className="grid gap-3">
          <Field
            label={t("sankhyaInt.cred.environment")}
            hint={t("sankhyaInt.cred.envHint")}
          >
            <Select name="environment" defaultValue={status.environment}>
              <option value="production">
                {t("sankhyaInt.cred.env.production")}
              </option>
              <option value="sandbox">
                {t("sankhyaInt.cred.env.sandbox")}
              </option>
            </Select>
          </Field>
          <div className="grid gap-3 md:grid-cols-3">
            {SANKHYA_SECRET_FIELDS.map((field) => {
              const source = status.sources[field];
              const sourceText =
                source === "screen"
                  ? t("sankhyaInt.cred.source.screen", {
                      hint: status.hints[field],
                    })
                  : source === "env"
                    ? t("sankhyaInt.cred.source.env", {
                        env: status.envNames[field],
                        hint: status.hints[field],
                      })
                    : t(`sankhyaInt.cred.source.${source}` as DictionaryKey);
              return (
                <div key={field} className="grid gap-1">
                  <Field
                    label={t(`sankhyaInt.cred.field.${field}` as DictionaryKey)}
                    hint={sourceText}
                  >
                    <Input
                      name={field}
                      type="password"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={
                        source === "missing" ? "" : t("sankhyaInt.cred.keep")
                      }
                      disabled={!status.canStoreSecrets}
                      data-sankhya-secret={field}
                    />
                  </Field>
                  {source === "screen" || source === "unreadable" ? (
                    <label className="flex items-center gap-2 text-xs text-zinc-600">
                      <input type="checkbox" name="clear" value={field} />
                      {t("sankhyaInt.cred.clear")}
                    </label>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton pendingText="…">
              {t("sankhyaInt.cred.save")}
            </SubmitButton>
            {status.updatedAt ? (
              <span className="text-xs text-zinc-500">
                {t("sankhyaInt.cred.updated", { at: fmt(status.updatedAt) })}
              </span>
            ) : null}
          </div>
        </form>
      </Card>

      {/* 2. Autenticação */}
      <Card title={t("sankhyaInt.auth")}>
        {anchor("auth")}
        <p className="mb-3 text-sm text-zinc-600">
          {t("sankhyaInt.auth.hint")}
        </p>
        {errorAt("auth")}
        {it === "auth" ? (
          <div className="mb-3 grid gap-3">
            <Alert tone="success">
              {t("sankhyaInt.auth.ok", { base: one(q.base) })}
            </Alert>
            <DescriptionList
              items={[
                [
                  t("sankhyaInt.auth.authMs"),
                  t("sankhyaInt.auth.ms", { n: one(q.authMs) }),
                ],
                [
                  t("sankhyaInt.auth.totalMs"),
                  t("sankhyaInt.auth.ms", { n: one(q.ms) }),
                ],
                [
                  t("sankhyaInt.auth.expires"),
                  t("sankhyaInt.auth.seconds", { n: one(q.expires) }),
                ],
                [
                  t("sankhyaInt.auth.tokenLength"),
                  t("sankhyaInt.auth.chars", { n: one(q.tokenLength) }),
                ],
              ]}
            />
            <h3 className="text-sm font-semibold text-zinc-800">
              {t("sankhyaInt.auth.companies", { total: one(q.total) || "—" })}
            </h3>
            <ResultTable
              t={t}
              table={{
                columns: ["CODEMP", "NOMEFANTASIA"],
                rows: parseRows(one(q.companies)),
              }}
            />
          </div>
        ) : null}
        {ready ? (
          <form action={testSankhyaAuthAction}>
            <SubmitButton variant="secondary" pendingText="…">
              {t("sankhyaInt.auth.run")}
            </SubmitButton>
          </form>
        ) : (
          <p className="text-sm text-zinc-500">{t("sankhyaInt.needConfig")}</p>
        )}
      </Card>

      {/* 3. Códigos do ERP (o que ainda se escolhe; TOPs em Processos) */}
      <Card title={t("sankhyaInt.erp")}>
        {anchor("erp")}
        <p className="mb-3 text-sm text-zinc-600">{t("sankhyaInt.erp.hint")}</p>
        {it === "erp" ? (
          <Alert tone="success">{t("sankhyaInt.erp.saved")}</Alert>
        ) : null}
        {errorAt("erp")}
        {missingErp.length ? (
          <Alert tone="warning">
            {t("sankhyaInt.erp.missing", { fields: missingErp.join(", ") })}
          </Alert>
        ) : null}
        <form action={saveSankhyaErpAction} className="grid gap-3">
          <div className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("sankhyaInt.erp.q3")}
              hint={t("sankhyaInt.erp.paymentFromTable")}
            >
              {conditions.length ? (
                <Select
                  search
                  name="codTipVenda"
                  defaultValue={codeValue(erp.codTipVenda)}
                >
                  <option value="">—</option>
                  {conditions.map((c) => (
                    <option key={c.id} value={String(c.code)}>
                      {`${c.code} - ${c.name}`}
                    </option>
                  ))}
                </Select>
              ) : (
                <CodeField
                  name="codTipVenda"
                  value={codeValue(erp.codTipVenda)}
                  rows={options?.payment}
                  code="CODTIPVENDA"
                  label="DESCRTIPVENDA"
                />
              )}
            </Field>
            <Field
              label={t("sankhyaInt.erp.erpNumberField")}
              hint={t("sankhyaInt.erp.erpNumberFieldHint")}
            >
              <Select name="erpNumberField" defaultValue={erp.erpNumberField}>
                <option value="NUNOTA">NUNOTA</option>
                <option value="NUMNOTA">NUMNOTA</option>
              </Select>
            </Field>
            <Field label={t("sankhyaInt.erp.currency")}>
              <Select name="currency" defaultValue={erp.currency}>
                {["USD", "BRL", "CNY", "EUR"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={t("sankhyaInt.erp.codMoeda")}
              hint={t("sankhyaInt.erp.codMoedaHint")}
            >
              <CodeField
                name="codMoeda"
                value={codeValue(erp.codMoeda)}
                rows={options?.currencies}
                code="CODMOEDA"
                label="NOMEMOEDA"
              />
            </Field>
          </div>
          <p className="text-sm text-zinc-700">
            {t("sankhyaInt.erp.topsFromProcess", {
              quote: codeValue(erp.topQuote) || "—",
              order: codeValue(erp.topOrder) || "—",
            })}{" "}
            <TextLink href="/app/settings/sankhya?tab=process#rules">
              {t("sankhyaInt.tab.process")}
            </TextLink>
            {" · "}
            {t("sankhyaInt.erp.volumeFixed")}
          </p>
          <details className="rounded-lg border border-zinc-200 px-3 py-2">
            <summary className="cursor-pointer text-sm font-semibold text-zinc-800">
              {t("sankhyaInt.erp.fixed", {
                emp: codeValue(erp.codEmp) || "—",
                nat: codeValue(erp.codNat) || "—",
                cr: codeValue(erp.codCenCus) || "—",
                proj: codeValue(erp.codProj) || "—",
                vend: codeValue(erp.codVend) || "—",
              })}
            </summary>
            <p className="my-2 text-xs text-zinc-500">
              {t("sankhyaInt.erp.fixedHint")}
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label={t("sankhyaInt.erp.q1")}>
                <CodeField
                  name="codEmp"
                  value={codeValue(erp.codEmp)}
                  rows={options?.companies}
                  code="CODEMP"
                  label="NOMEFANTASIA"
                />
              </Field>
              <Field label={t("sankhyaInt.erp.q4vend")}>
                <CodeField
                  name="codVend"
                  value={codeValue(erp.codVend)}
                  rows={options?.buyers}
                  code="CODVEND"
                  label="APELIDO"
                />
              </Field>
              <Field label={t("sankhyaInt.erp.codNat")}>
                <Input
                  name="codNat"
                  inputMode="numeric"
                  defaultValue={codeValue(erp.codNat)}
                />
              </Field>
              <Field label={t("sankhyaInt.erp.codCenCus")}>
                <Input
                  name="codCenCus"
                  inputMode="numeric"
                  defaultValue={codeValue(erp.codCenCus)}
                />
              </Field>
              <Field label={t("sankhyaInt.erp.codProj")}>
                <Input
                  name="codProj"
                  inputMode="numeric"
                  defaultValue={codeValue(erp.codProj)}
                />
              </Field>
            </div>
          </details>
          <p className="text-xs text-zinc-500">
            {t("sankhyaInt.erp.ordersOff")}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton pendingText="…">
              {t("sankhyaInt.erp.save")}
            </SubmitButton>
            {erp.updatedAt ? (
              <span className="text-xs text-zinc-500">
                {t("sankhyaInt.erp.updated", { at: fmt(erp.updatedAt) })}
              </span>
            ) : null}
          </div>
        </form>
      </Card>

      {/* SQL somente leitura (antes na aba Explorar, que saiu em 03/12/2026) */}
      <Card title={t("sankhya.sql")}>
        {anchor("sql")}
        <p className="mb-3 text-sm text-zinc-600">{t("sankhya.sql.hint")}</p>
        {ready ? (
          <form method="get" action={`${BASE}#sql`} className="grid gap-2">
            <Textarea
              name="sql"
              defaultValue={sql}
              className="min-h-28 font-mono text-xs"
              placeholder="SELECT CODPROD, DESCRPROD FROM TGFPRO WHERE ATIVO = 'S'"
            />
            <div>
              <SubmitButton variant="secondary" pendingText="…">
                {t("sankhya.sql.run")}
              </SubmitButton>
            </div>
          </form>
        ) : (
          <p className="text-sm text-zinc-500">{t("sankhyaInt.needConfig")}</p>
        )}
        {sqlResult ? (
          <div className="mt-3">
            <OutcomeView t={t} result={sqlResult} />
          </div>
        ) : null}
      </Card>
    </div>
  );
}
