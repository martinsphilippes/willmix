import { ActionError } from "./action-error";
import type { ReactNode } from "react";
import type { Order } from "@/lib/db";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { CUSTOMS_CHANNELS } from "@/lib/db/schema";
import {
  SEAL_REPLACED_REASON,
  parseChoice,
  type StepAssignee,
  type StepView,
} from "@/lib/services/import-flow";
import Link from "next/link";
import { ASSIGN_HREF } from "@/lib/assign-href";
import { DistributeLink } from "@/components/distribute-link";
import {
  submitImportStepAction,
  validateImportStepAction,
} from "@/app/app/actions/import-flow";
import {
  Alert,
  Badge,
  Card,
  Input,
  Select,
  Table,
  Td,
  Th,
  cx,
  formatDate,
  formatMoney,
  rowClass,
} from "./ui";
import { SubmitButton } from "./submit-button";
import { DirectFileInput } from "./sheet-file-input";
import { ReplaceStepFile } from "./replace-step-file";
import type { getT } from "@/i18n/server";

/*
 * Embarque e desembaraço (Fase D): os passos do processo de importação que o
 * usuário vê, com quem faz e quem valida. Cada um envia a sua parte (número,
 * data, canal, valor, arquivo); quem valida aprova ou recusa com motivo.
 */

type Translate = Awaited<ReturnType<typeof getT>>;

const fileClass =
  "block w-full text-sm text-zinc-700 file:mr-2 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-3 file:py-1.5 file:text-sm";

/** Papéis de empresa com nome próprio no dicionário (`role.*`). */
/**
 * "Quem faz" de um passo com o nome do papel ("Comex (assessoria)", "Agente
 * de carga"); o que não é papel de empresa (financeiro, Wellmix, funções
 * internas), pelo nome do ator com a inicial maiúscula. Também nos marcos do
 * pedido (coluna "Com quem está").
 */
export function stepActorLabel(t: Translate, a: string): string {
  if (PARTY_ROLES.has(a)) return t(`role.${a}` as DictionaryKey);
  const label = t(`importFlow.actor.${a}` as DictionaryKey);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const PARTY_ROLES = new Set([
  "supplier",
  "agency",
  "ocp",
  "broker",
  "comex",
  "logistics",
  "carrier",
  "customer",
  "marketing_agency",
]);

export function ImportFlowCard({
  t,
  order,
  steps,
  notice,
  error = null,
  names,
  title,
  anchor = "import-flow",
  hints = [],
  featured = [],
  featuredHint,
  returnTo,
  replaced = null,
  replaceFailed = null,
  guided = false,
  wellmix = false,
}: {
  /**
   * Quem vê é da Wellmix: na ação de outra empresa que ela pode registrar,
   * a linha diz "você registra no lugar dela" (regras de consistência,
   * docs/FLOW_MENU.md, regra 3).
   */
  wellmix?: boolean;
  /**
   * Tela do passo do menu (dono, 05/12/2026: "o nível de todas as ações do
   * pedido, necessárias naquele passo"): as ações em ordem, só as que já
   * podem ser feitas, cada uma com quem faz e o formulário; o que já foi
   * feito numa tabela embaixo. Sem isto, a tabela de sempre (detalhe do
   * pedido).
   */
  guided?: boolean;
  /** Documento do quadro do alto cujo arquivo acabou de ser substituído. */
  replaced?: string | null;
  /** Documento do quadro do alto cuja substituição falhou (o motivo é `error`). */
  replaceFailed?: string | null;
  /**
   * Tela do passo do menu (/app/flow/<bloco>/<passo>, docs/FLOW_MENU.md): a
   * ação volta para ela em vez do pedido.
   */
  returnTo?: string;
  t: Translate;
  order: Order;
  steps: StepView[];
  notice: string | null;
  /** Recusa da última ação deste cartão (o aviso aparece onde a pessoa está). */
  error?: string | null;
  names: Map<string, string>;
  /** Certificação (Fase F) usa o mesmo cartão com outro título e âncora. */
  title?: string;
  anchor?:
    | "import-flow"
    | "certification"
    | "container-origin"
    | "samples-flow"
    | "divergence-flow";
  /** Explicações do cartão (ex.: como anda o selo de certificação). */
  hints?: ReactNode[];
  /** Passos com quadro em destaque no alto (o envio deles sai da tabela). */
  featured?: string[];
  /** O que acontece ao enviar o passo em destaque. */
  featuredHint?: ReactNode;
}) {
  if (!steps.length) return null;
  const name = (id: string | null) => (id ? (names.get(id) ?? "—") : "—");
  const label = (key: string) => t(`importFlow.step.${key}` as DictionaryKey);
  // "Quem faz" com o nome do papel, como nos itens de etapa ("Comex
  // (assessoria)", "Agente de carga"); o que não é papel de empresa
  // (financeiro, Wellmix, funções internas), com a inicial maiúscula.
  const whoLabel = (a: string) => stepActorLabel(t, a);
  const done = steps.filter((s) => s.done).length;
  // Selo de certificação já enviado: quem aplica na arte baixa daqui também.
  const sealDoc =
    steps.find((s) => s.template.key === "cert_seal" && s.done)?.step
      ?.documentId ?? null;
  /* Visão interna (Wellmix): com quem está o passo aberto e o que falta
     designar, com o link de onde designar. */
  const assigneeLine = (a: StepAssignee) => (
    <span className="mt-1 block" data-import-assignee={a.via}>
      {/* A arte no bolsão das agências (D6b) não está com ninguém: só o
          aviso do bolsão, abaixo. */}
      {a.via === "pool"
        ? null
        : t(
            a.validating
              ? "certFlow.assignee.validate"
              : "certFlow.assignee.do",
            { name: a.label ?? t("certFlow.assignee.team") },
          )}
      {a.missing ? (
        <span
          className="mt-0.5 block font-medium text-amber-700"
          data-import-missing={a.missing}
        >
          {t(`certFlow.missing.${a.missing}` as DictionaryKey)}{" "}
          {a.missing === "analyst" ? (
            <DistributeLink t={t} />
          ) : (
            <Link
              href={ASSIGN_HREF[a.missing](order.id)}
              className="text-brand-700 underline"
            >
              {t(`certFlow.assign.${a.missing}` as DictionaryKey)}
            </Link>
          )}
        </span>
      ) : null}
    </span>
  );
  /* Formulário de envio de um passo (na linha da tabela ou no quadro em
     destaque do alto). */
  const submitForm = (
    tpl: StepView["template"],
    step: StepView["step"],
    /** Primeiro envio (quadro do alto sem arquivo): sempre "Enviar". */
    first = false,
  ) => (
    <form
      action={submitImportStepAction}
      className="flex flex-wrap items-end gap-2"
    >
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="key" value={tpl.key} />
      <input type="hidden" name="anchor" value={anchor} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
      {tpl.choices?.length ? (
        // Divergência: aceita / contesta / repõe; desconto, crédito, multa
        // ou sem valor.
        <Select
          name="choice"
          required
          aria-label={t("importFlow.choiceLabel")}
          defaultValue={parseChoice(tpl, step?.value).choice ?? tpl.choices[0]}
        >
          {tpl.choices.map((c) => (
            <option key={c} value={c}>
              {t(`importFlow.choice.${c}` as DictionaryKey)}
            </option>
          ))}
        </Select>
      ) : null}
      {tpl.input === "reply" || tpl.input === "outcome" ? (
        <Input
          name="value"
          required={tpl.input === "reply"}
          maxLength={180}
          defaultValue={parseChoice(tpl, step?.value).text ?? ""}
          placeholder={t(`importFlow.ph.${tpl.key}` as DictionaryKey)}
        />
      ) : null}
      {tpl.input === "outcome" ? (
        <>
          <input type="hidden" name="currency" value="BRL" />
          <Input
            name="amount"
            inputMode="decimal"
            placeholder={t("importFlow.amount")}
            defaultValue={step?.amount ?? ""}
          />
          <span className="w-full text-xs text-zinc-500">
            {t("importFlow.outcomeHint")}
          </span>
        </>
      ) : null}
      {tpl.input === "text" || tpl.input === "text_file" ? (
        <Input
          name="value"
          required
          maxLength={200}
          defaultValue={step?.value ?? ""}
          placeholder={t(`importFlow.ph.${tpl.key}` as DictionaryKey)}
        />
      ) : null}
      {/* Booking (dono, 21/12/2026): com o número, a data do agendamento e
          quantos containers; exigidos na entrega e no pedido de amostras. */}
      {tpl.key === "booking" ? (
        <>
          <label className="text-xs text-zinc-600">
            {t("importFlow.bookingDate")}
            <Input
              type="date"
              name="bookingDate"
              required={!!(order.sampleOrder || order.parentOrderId)}
              defaultValue={step?.bookingDate ?? ""}
              className="mt-0.5"
              data-booking-date
            />
          </label>
          <label className="text-xs text-zinc-600">
            {t("importFlow.containerCount")}
            <Input
              type="number"
              name="containerCount"
              min={1}
              max={999}
              required={!!(order.sampleOrder || order.parentOrderId)}
              defaultValue={step?.containerCount ?? ""}
              className="mt-0.5 w-24"
              data-booking-containers
            />
          </label>
        </>
      ) : null}
      {tpl.input === "file_text" ? (
        <Input
          name="value"
          maxLength={200}
          defaultValue={step?.value ?? ""}
          placeholder={t(`importFlow.ph.${tpl.key}` as DictionaryKey)}
        />
      ) : null}
      {tpl.input === "date" ? (
        <Input
          type="date"
          name="value"
          required
          defaultValue={
            step?.value?.slice(0, 10) ??
            steps.find((v) => v.template.key === tpl.key)?.suggested ??
            ""
          }
        />
      ) : null}
      {tpl.input === "channel" ? (
        <Select name="value" defaultValue={step?.value ?? "green"}>
          {CUSTOMS_CHANNELS.map((c) => (
            <option key={c} value={c}>
              {t(`importFlow.channel.${c}`)}
            </option>
          ))}
        </Select>
      ) : null}
      {tpl.input === "money_file" ? (
        <>
          {tpl.key === "origin_costs" ? (
            // Custos de origem (POP): na moeda em que a trading pagou.
            <Select
              name="currency"
              defaultValue={step?.currency ?? "USD"}
              aria-label={t("importFlow.costCurrency")}
            >
              {["USD", "RMB", "BRL"].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          ) : (
            <input type="hidden" name="currency" value="BRL" />
          )}
          <Input
            name="amount"
            inputMode="decimal"
            required
            placeholder={t("importFlow.amount")}
            defaultValue={step?.amount ?? ""}
          />
        </>
      ) : null}
      {[
        "file",
        "text_file",
        "file_text",
        "money_file",
        "reply",
        "outcome",
      ].includes(tpl.input) ? (
        // Arquivo grande (ex.: a arte com o selo) sobe direto
        // ao armazenamento; o formulário leva só o id. Na resposta do
        // fornecedor e no resultado do financeiro, opcional aqui (o serviço
        // confere: o resultado com valor exige o arquivo).
        <DirectFileInput
          name="file"
          required={
            !step?.documentId &&
            tpl.input !== "reply" &&
            tpl.input !== "outcome"
          }
          className={fileClass}
          label={t("importFlow.file")}
          uploadingLabel={t("requirement.file.uploading")}
          failedLabel={t("requirement.file.failed")}
          tooBigLabel={t("requirement.file.tooBig")}
          chosenLabel={t("importFlow.fileReady")}
        />
      ) : null}
      <SubmitButton
        className="px-2.5 py-1 text-xs"
        data-import-submit={tpl.key}
      >
        {t(
          !first &&
            (step?.status === "rejected" || step?.status === "submitted")
            ? "importFlow.resubmit"
            : "importFlow.submit",
        )}
      </SubmitButton>
    </form>
  );
  // Passo em destaque no alto do cartão (ex.: o selo, "Memorial (selo)").
  const tops = featured
    .map((key) => steps.find((s) => s.template.key === key))
    .filter((v): v is StepView => !!v);
  // Falha ao substituir o arquivo de um documento do alto: o motivo aparece
  // no quadro dele (não repete no alto do cartão).
  const failedTop =
    replaceFailed && tops.some((v) => v.template.key === replaceFailed)
      ? replaceFailed
      : null;
  const replaceLabels = {
    start: t("certFlow.replace.start"),
    chosen: t("certFlow.replace.chosen"),
    confirm: t("certFlow.replace.confirm"),
    cancel: t("certFlow.replace.cancel"),
    pending: t("certFlow.replace.pending"),
    uploading: t("requirement.file.uploading"),
    failed: t("certFlow.replace.uploadFailed"),
    tooBig: t("requirement.file.tooBig"),
  };
  const anyAssignee = steps.some((v) => !!v.assignee);
  const dash = <span className="text-zinc-400">—</span>;
  /** As informações de um passo, cada uma separada (tabela e tela do passo). */
  const fields = (view: StepView) => {
    const { template: tpl, step, ready, done: isDone, assignee } = view;
    const sent = !!step && step.status !== "pending";
    const choice =
      sent && step.value && tpl.choices?.length
        ? parseChoice(tpl, step.value)
        : null;
    const info =
      !sent || !step.value ? (
        dash
      ) : choice ? (
        <span data-import-choice={choice.choice ?? ""}>
          {choice.choice
            ? t(`importFlow.choice.${choice.choice}` as DictionaryKey)
            : null}
          {choice.choice && choice.text ? " · " : null}
          {choice.text}
        </span>
      ) : tpl.input === "channel" ? (
        t(`importFlow.channel.${step.value}` as DictionaryKey)
      ) : tpl.input === "date" ? (
        formatDate(step.value, t)
      ) : tpl.key === "booking" && (step.bookingDate || step.containerCount) ? (
        <span data-booking-info>
          {step.value}
          <span className="block text-xs text-zinc-500">
            {t("importFlow.bookingInfo", {
              date: step.bookingDate ? formatDate(step.bookingDate, t) : "—",
              n: String(step.containerCount ?? "—"),
            })}
          </span>
        </span>
      ) : (
        step.value
      );
    return {
      status: (
        <Badge
          tone={
            isDone
              ? "success"
              : step?.status === "rejected"
                ? "danger"
                : step?.status === "submitted"
                  ? "warning"
                  : "neutral"
          }
        >
          {t(
            `importFlow.status.${isDone ? "done" : (step?.status ?? "pending")}` as DictionaryKey,
          )}
        </Badge>
      ),
      reason:
        step?.status === "rejected" && step.rejectReason
          ? step.rejectReason === SEAL_REPLACED_REASON
            ? t("certFlow.sealReplaced")
            : step.rejectReason
          : dash,
      actor: whoLabel(tpl.actor),
      validator: tpl.validator ? whoLabel(tpl.validator) : dash,
      assignee: assignee ? assigneeLine(assignee) : dash,
      waiting: !ready && tpl.after ? label(tpl.after) : dash,
      info,
      amount:
        sent && step.amount !== null
          ? formatMoney(step.amount, step.currency ?? "BRL", t)
          : dash,
      file:
        sent && step.documentId ? (
          <a
            href={`/api/files/${step.documentId}`}
            className="text-brand-700 underline"
            data-import-file
          >
            {t("importFlow.file")}
          </a>
        ) : (
          dash
        ),
      sentBy: sent ? name(step.submittedByUserId) : dash,
      sentAt: sent ? formatDate(step.submittedAt, t) : dash,
      validatedBy:
        sent && step.validatedAt && step.status === "validated"
          ? name(step.validatedByUserId)
          : dash,
    };
  };
  /** A ação do passo: enviar, validar ou recusar (e os atalhos do envio). */
  const actionOf = ({
    template: tpl,
    step,
    canSubmit,
    canValidate,
  }: StepView) => (
    <>
      {tpl.key === "invoice_packing" && canSubmit ? (
        <a
          href={`/app/orders/${order.id}/invoice`}
          target="_blank"
          rel="noopener"
          className="mb-1 block text-brand-700 underline"
          data-invoice-generate
        >
          {t("importFlow.invoice.generate")}
        </a>
      ) : null}
      {/* Aplicar o selo: o arquivo do selo para baixar junto do envio. */}
      {tpl.key === "cert_seal_art" && canSubmit && sealDoc ? (
        <a
          href={`/api/files/${sealDoc}`}
          className="mb-1 block font-medium text-brand-700 underline"
          data-seal-download
        >
          {t("certFlow.sealDownload")}
        </a>
      ) : null}
      {canSubmit && !featured.includes(tpl.key) ? submitForm(tpl, step) : null}
      {canSubmit && featured.includes(tpl.key) ? (
        <a href={`#${anchor}-featured`} className="text-brand-700 underline">
          {t("certFlow.featured.goto")}
        </a>
      ) : null}
      {canValidate ? (
        <form
          action={validateImportStepAction}
          className={cx("flex flex-wrap items-end gap-2", canSubmit && "mt-2")}
        >
          <input type="hidden" name="orderId" value={order.id} />
          <input type="hidden" name="key" value={tpl.key} />
          <input type="hidden" name="anchor" value={anchor} />
          {returnTo ? (
            <input type="hidden" name="returnTo" value={returnTo} />
          ) : null}
          <Input
            name="reason"
            maxLength={1000}
            placeholder={t("importFlow.reasonPh")}
          />
          <SubmitButton
            name="decision"
            value="validated"
            className="px-2.5 py-1 text-xs"
            data-import-validate={tpl.key}
          >
            {t("importFlow.validate")}
          </SubmitButton>
          <SubmitButton
            name="decision"
            value="rejected"
            variant="danger"
            className="px-2.5 py-1 text-xs"
            data-import-reject={tpl.key}
          >
            {t("importFlow.reject")}
          </SubmitButton>
        </form>
      ) : null}
      {!canSubmit && !canValidate ? "—" : null}
    </>
  );
  const done_ = steps.filter((v) => v.done);
  const open_ = steps.filter((v) => !v.done && v.ready);
  const later_ = steps.filter((v) => !v.done && !v.ready);
  /** Uma ação aberta: o que é, quem faz, quem valida e o formulário. */
  const openBlock = (view: StepView) => {
    const { template: tpl, step, canSubmit, canValidate } = view;
    const f = fields(view);
    const sent = !!step && step.status === "submitted";
    return (
      <li
        key={tpl.key}
        id={`${anchor}-step-${tpl.key}`}
        className="scroll-mt-24 rounded-lg border border-zinc-200 p-3"
        data-import-step={tpl.key}
        data-import-status={step?.status ?? "pending"}
        data-step-action="open"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-zinc-900">{label(tpl.key)}</span>
          {step?.status === "rejected" || sent ? f.status : null}
        </div>
        <p className="mt-0.5 text-xs text-zinc-500" data-import-actor>
          {t("stepActions.by", { who: whoLabel(tpl.actor) })}
          {wellmix && canSubmit && !sent && PARTY_ROLES.has(tpl.actor)
            ? ` · ${t("stepActions.onBehalf")}`
            : null}
          {tpl.validator
            ? ` · ${t("stepActions.validator", { who: whoLabel(tpl.validator) })}`
            : null}
        </p>
        {view.assignee ? (
          <div className="text-xs text-zinc-600">{f.assignee}</div>
        ) : null}
        {step?.status === "rejected" && step.rejectReason ? (
          <p className="mt-1 text-xs text-red-700">
            {t("importFlow.rejectedReason", { reason: f.reason as string })}
          </p>
        ) : null}
        {sent ? (
          <p className="mt-1 text-xs text-zinc-600">
            {t("stepActions.sent", {
              who: f.sentBy as string,
              at: f.sentAt as string,
            })}{" "}
            {step.documentId ? f.file : null}
          </p>
        ) : null}
        <div className="mt-2">
          {canSubmit || canValidate ? (
            actionOf(view)
          ) : (
            <p className="text-sm text-zinc-600" data-step-action-waiting>
              {t("stepActions.waitingFor", {
                who: whoLabel(
                  sent && tpl.validator ? tpl.validator : tpl.actor,
                ),
              })}
            </p>
          )}
        </div>
      </li>
    );
  };
  /** O que já foi feito, uma informação por coluna. */
  const doneTable = (rows: StepView[]) => (
    <Table tools={false}>
      <thead>
        <tr>
          <Th>{t("importFlow.col.step")}</Th>
          <Th>{t("importFlow.col.info")}</Th>
          <Th className="text-right">{t("importFlow.col.amount")}</Th>
          <Th>{t("importFlow.col.file")}</Th>
          <Th>{t("importFlow.col.sentBy")}</Th>
          <Th>{t("importFlow.col.sentAt")}</Th>
          <Th>{t("importFlow.col.validatedBy")}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((view) => {
          const f = fields(view);
          return (
            <tr
              key={view.template.key}
              id={`${anchor}-step-${view.template.key}`}
              className={rowClass}
              data-import-step={view.template.key}
              data-import-status={view.step?.status ?? "pending"}
              data-step-action="done"
            >
              <Td className="font-medium text-zinc-900">
                {label(view.template.key)}
              </Td>
              <Td>{f.info}</Td>
              <Td className="whitespace-nowrap text-right tabular-nums">
                {f.amount}
              </Td>
              <Td className="whitespace-nowrap">{f.file}</Td>
              <Td className="whitespace-nowrap">{f.sentBy}</Td>
              <Td className="whitespace-nowrap">{f.sentAt}</Td>
              <Td className="whitespace-nowrap">{f.validatedBy}</Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
  return (
    <Card
      title={title ?? t("importFlow.title")}
      actions={
        <span className="text-sm text-zinc-500">
          {t("importFlow.progress", {
            done: String(done),
            total: String(steps.length),
          })}
        </span>
      }
    >
      <span id={anchor} className="block scroll-mt-24" />
      {notice ? (
        <div className="mb-3">
          <Alert tone="success">{notice}</Alert>
        </div>
      ) : null}
      {error && !failedTop ? (
        <div className="mb-3" data-import-error={anchor}>
          <ActionError t={t}>{error}</ActionError>
        </div>
      ) : null}
      {tops.length ? (
        <div
          id={`${anchor}-featured`}
          className={cx(
            "mb-3 scroll-mt-24 rounded-xl border-2 p-3",
            tops[0].done
              ? "border-emerald-300 bg-emerald-50/60"
              : "border-brand-400 bg-brand-50/60",
          )}
        >
          {featuredHint ? (
            <p className="mb-2 text-sm text-zinc-700">{featuredHint}</p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {tops.map((top) => {
              const key = top.template.key;
              // Documento já enviado (confirmado pelo servidor): o formulário
              // fica recolhido; quem pode troca o arquivo pelo botão compacto.
              const sent = !!top.step?.documentId;
              return (
                <div
                  key={key}
                  className="rounded-lg border border-zinc-200 bg-white p-3"
                  data-import-featured={key}
                  data-import-featured-state={sent ? "sent" : "empty"}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold text-zinc-900">
                      {label(key)}
                    </p>
                    <Badge tone={top.done ? "success" : "warning"}>
                      {t(
                        `importFlow.status.${top.done ? "done" : (top.step?.status ?? "pending")}` as DictionaryKey,
                      )}
                    </Badge>
                    {sent ? (
                      <a
                        href={`/api/files/${top.step!.documentId}`}
                        className="text-sm text-brand-700 underline"
                        data-import-featured-file
                      >
                        {t("importFlow.file")}
                      </a>
                    ) : null}
                  </div>
                  {sent && top.step?.value ? (
                    <p
                      className="mt-1 text-sm text-zinc-600"
                      data-import-featured-value
                    >
                      {t("certFlow.featured.number", {
                        value: top.step.value,
                      })}
                    </p>
                  ) : null}
                  {replaced === key && sent ? (
                    <p
                      className="mt-1 text-sm font-medium text-emerald-800"
                      role="status"
                      data-import-replaced={key}
                    >
                      {t("certFlow.replace.done")}
                    </p>
                  ) : null}
                  {failedTop === key && error ? (
                    <p
                      className="mt-1 text-sm font-medium text-red-700"
                      role="alert"
                      data-import-replace-failed={key}
                    >
                      {t("certFlow.replace.failed", { reason: error })}
                    </p>
                  ) : null}
                  {top.canSubmit ? (
                    sent ? (
                      <ReplaceStepFile
                        orderId={order.id}
                        stepKey={key}
                        anchor={anchor}
                        returnTo={returnTo}
                        labels={replaceLabels}
                      />
                    ) : (
                      <div className="mt-2">
                        {submitForm(top.template, top.step, true)}
                      </div>
                    )
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      {hints.map((hint, i) => (
        <div
          key={i}
          className="mb-3 text-sm text-zinc-600"
          data-import-hint={anchor}
        >
          {hint}
        </div>
      ))}
      {/* Um passo por linha, uma informação por coluna (dono, 05/12/2026):
          situação, motivo, quem faz, quem valida, com quem está, o que
          espera, o informado, o valor, o arquivo, quem enviou e quando, quem
          validou e a ação. Na tela do passo do menu (guided), as ações em
          ordem, só as que já podem ser feitas. */}
      {guided ? (
        <div className="space-y-3" data-import-flow data-step-actions>
          {open_.length ? (
            <ul className="space-y-3">{open_.map(openBlock)}</ul>
          ) : !later_.length && !done_.length ? (
            <p className="text-sm text-zinc-500">{t("stepActions.none")}</p>
          ) : null}
          {later_.length ? (
            <p
              className="text-xs text-zinc-500"
              data-step-actions-later={later_.length}
            >
              {t("stepActions.later", { n: String(later_.length) })}
            </p>
          ) : null}
          {done_.length ? (
            <div data-step-actions-done>
              <h3 className="mb-1 text-sm font-semibold text-zinc-700">
                {t("stepActions.done")}
              </h3>
              {doneTable(done_)}
            </div>
          ) : null}
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t("importFlow.col.step")}</Th>
              <Th>{t("importFlow.col.status")}</Th>
              <Th>{t("importFlow.col.reason")}</Th>
              <Th>{t("importFlow.col.actor")}</Th>
              <Th>{t("importFlow.col.validator")}</Th>
              {anyAssignee ? <Th>{t("importFlow.col.assignee")}</Th> : null}
              <Th>{t("importFlow.col.waiting")}</Th>
              <Th>{t("importFlow.col.info")}</Th>
              <Th className="text-right">{t("importFlow.col.amount")}</Th>
              <Th>{t("importFlow.col.file")}</Th>
              <Th>{t("importFlow.col.sentBy")}</Th>
              <Th>{t("importFlow.col.sentAt")}</Th>
              <Th>{t("importFlow.col.validatedBy")}</Th>
              <Th>{t("importFlow.col.action")}</Th>
            </tr>
          </thead>
          <tbody data-import-flow>
            {steps.map((view) => {
              const { template: tpl, step } = view;
              const f = fields(view);
              return (
                <tr
                  key={tpl.key}
                  id={`${anchor}-step-${tpl.key}`}
                  className={cx(rowClass, "scroll-mt-24")}
                  data-import-step={tpl.key}
                  data-import-status={step?.status ?? "pending"}
                >
                  <Td className="min-w-40 font-medium text-zinc-900">
                    {label(tpl.key)}
                  </Td>
                  <Td className="whitespace-nowrap">{f.status}</Td>
                  <Td className="max-w-56 text-xs text-red-700">{f.reason}</Td>
                  <Td className="whitespace-nowrap" data-import-actor>
                    {f.actor}
                  </Td>
                  <Td className="whitespace-nowrap">{f.validator}</Td>
                  {anyAssignee ? (
                    <Td className="min-w-36 text-xs text-zinc-600">
                      {f.assignee}
                    </Td>
                  ) : null}
                  <Td className="text-xs text-zinc-600">{f.waiting}</Td>
                  <Td className="min-w-32">{f.info}</Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {f.amount}
                  </Td>
                  <Td className="whitespace-nowrap">{f.file}</Td>
                  <Td className="whitespace-nowrap">{f.sentBy}</Td>
                  <Td className="whitespace-nowrap">{f.sentAt}</Td>
                  <Td className="whitespace-nowrap">{f.validatedBy}</Td>
                  <Td className="min-w-64">{actionOf(view)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
