import type { Requirement } from "@/lib/db";
import type { Translate } from "@/i18n";
import { ORDER_SIGN_SEND } from "@/lib/workflow/templates";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  decideRequirementAction,
  submitRequirementAction,
} from "@/app/app/actions";
import { Input, Textarea } from "./ui";
import { SubmitButton } from "./submit-button";
import { PhotoInput } from "./photo-input";
import { FileAutoInput } from "./file-auto-input";
import { BoundedDateInput } from "./bounded-date-input";
import type { DateBounds } from "@/lib/workflow/engine";
import { MoneyInput } from "./money-input";
import { CURRENCIES } from "@/lib/currencies";
import { isMoneyRequirement, parseMoneyValue } from "@/lib/workflow/money";
import { REJECT_NOTE_MIN } from "@/lib/workflow/reject-note";
import { formatDate } from "@/lib/dates";
import { baseKeyOf, LANE_KEYS } from "@/lib/purchase-lanes";

/**
 * Formulário inline de um requisito, conforme o tipo. Só renderizado para quem pode preencher.
 * `action` e `defaultValue` são opcionais (usados pela "nova medição" da inspeção:
 * reenvio de um requisito já concluído com o valor atual pré-preenchido).
 * Larguras por container query (`@sm:`, `@xl:`…): o `<ul>` dos itens da etapa é o
 * container; em cartão estreito os campos ocupam a largura, em cartão largo
 * ficam compactos ao lado do rótulo.
 */
export function RequirementForm({
  requirement,
  orderId,
  t,
  action,
  defaultValue,
  dateBounds,
  returnTo,
}: {
  requirement: Requirement;
  orderId: string;
  t: Translate;
  action?: (form: FormData) => Promise<void>;
  defaultValue?: string | null;
  /** Data: limites vindos das outras datas do pedido (chegada ≥ embarque…). */
  dateBounds?: DateBounds;
  /**
   * Quadro Die Cut do pedido ("die-cut") ou tela do passo do menu
   * (/app/flow/<bloco>/<passo>, docs/FLOW_MENU.md): o envio volta para ele,
   * não para o pedido.
   */
  returnTo?: string;
}) {
  // Tela do passo: vai em todo formulário (o Die Cut só usa foto e arquivo).
  const flowBack =
    returnTo && returnTo.startsWith("/app/flow/") ? (
      <input type="hidden" name="returnTo" value={returnTo} />
    ) : null;
  if (requirement.type === "approval") {
    // Aprovar com observação opcional; reprovar abre o motivo, obrigatório
    // com pelo menos 10 letras (dono, 05/12/2026: "cliquei em reprovar e nem
    // sei o que aconteceu"), que volta a quem enviou.
    const hiddenIds = (
      <>
        <input type="hidden" name="orderId" value={orderId} />
        <input type="hidden" name="requirementId" value={requirement.id} />
        {flowBack}
      </>
    );
    return (
      <div className="space-y-2" data-requirement-decide={requirement.key}>
        <form
          action={decideRequirementAction}
          className="flex flex-wrap items-center gap-1.5"
        >
          {hiddenIds}
          <Input
            name="note"
            placeholder={t("common.note")}
            className="w-full max-w-xs @3xl:w-48"
          />
          <SubmitButton name="decision" value="approve" variant="primary">
            {t("common.approve")}
          </SubmitButton>
        </form>
        <details className="group rounded-lg border border-red-200 bg-white">
          <summary
            className="cursor-pointer list-none px-3 py-1.5 text-sm font-medium text-red-700 [&::-webkit-details-marker]:hidden"
            data-requirement-reject-open
          >
            {t("common.reject")}…
          </summary>
          <form
            action={decideRequirementAction}
            className="space-y-2 border-t border-red-100 p-3"
          >
            {hiddenIds}
            <input type="hidden" name="decision" value="reject" />
            <label className="block text-xs font-medium text-zinc-700">
              {t("requirement.reject.label")}
              <Textarea
                name="note"
                required
                minLength={REJECT_NOTE_MIN}
                maxLength={2000}
                rows={3}
                placeholder={t("requirement.reject.placeholder")}
                className="mt-1"
                data-requirement-reject-note
              />
            </label>
            <p className="text-xs text-zinc-500">
              {t("requirement.reject.hint", { n: String(REJECT_NOTE_MIN) })}
            </p>
            <SubmitButton variant="danger" data-requirement-reject>
              {t("requirement.reject.confirm")}
            </SubmitButton>
          </form>
        </details>
      </div>
    );
  }

  // Foto e arquivo enviam sozinhos ao escolher (cancelar a escolha não trava nada).
  // A foto usa a mesma lógica da foto do produto: câmera ou galeria, reduzida no
  // aparelho e, se ainda for grande, sobe direto ao armazenamento. Requisito de
  // arquivo (arte, documentos) aceita as duas coisas: foto ou arquivo (PDF, AI…).
  if (requirement.type === "photo" || requirement.type === "file") {
    const target = (
      <>
        <input type="hidden" name="orderId" value={orderId} />
        <input type="hidden" name="requirementId" value={requirement.id} />
        {returnTo ? (
          <input type="hidden" name="returnTo" value={returnTo} />
        ) : null}
      </>
    );
    // Requisito de arquivo: os dois botões ocupam a largura no celular.
    const wide = requirement.type === "file" ? "w-full @sm:w-auto" : undefined;
    const photo = (
      <form
        action={action ?? submitRequirementAction}
        className={`flex flex-wrap items-center gap-1.5 ${wide ?? ""}`}
      >
        {target}
        <PhotoInput
          name="file"
          multiple={false}
          // Documento ou arte fotografados precisam continuar legíveis.
          maxDimension={requirement.type === "file" ? 2400 : 1600}
          quality={requirement.type === "file" ? 0.88 : 0.82}
          autoSubmit
          compact
          direct
          label={t("requirement.photo.add")}
          pendingLabel={t("requirement.sending")}
          uploadingLabel={t("photo.uploading")}
          failedLabel={t("photo.failed")}
          className={wide}
        />
      </form>
    );
    if (requirement.type === "photo") return photo;
    // O vídeo da amostra: só vídeo, sem o botão de foto (dono, 23/12/2026).
    const video = baseKeyOf(requirement.key) === LANE_KEYS.sampleVideo;
    return (
      <div
        className="flex w-full flex-col gap-1.5 @sm:flex-row @sm:flex-wrap @sm:items-start @3xl:w-auto @3xl:justify-end"
        data-requirement-upload=""
      >
        {video ? null : photo}
        <form
          action={action ?? submitRequirementAction}
          className={`flex flex-wrap items-center gap-1.5 ${wide}`}
        >
          {target}
          <FileAutoInput
            name="file"
            accept={video ? "video/*" : undefined}
            label={t(video ? "requirement.video.add" : "requirement.file.add")}
            pendingLabel={t("requirement.sending")}
            uploadingLabel={t("requirement.file.uploading")}
            tooBigLabel={t("requirement.file.tooBig")}
            serverOnlyLabel={t("requirement.file.serverOnly")}
            failedLabel={t("requirement.file.failed")}
            className={wide}
          />
        </form>
      </div>
    );
  }

  const submit = (
    <SubmitButton pendingText="...">
      {requirement.key === ORDER_SIGN_SEND
        ? t("orderSign.send.submit")
        : requirement.type === "confirm"
          ? t("common.confirm")
          : t("common.send")}
    </SubmitButton>
  );
  return (
    <form
      action={action ?? submitRequirementAction}
      className="flex flex-wrap items-center gap-1.5"
      data-requirement-form={requirement.key}
    >
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="requirementId" value={requirement.id} />
      {flowBack}
      {isMoneyRequirement(requirement) ? (
        <MoneyInput
          locale={t.intl}
          name="amount"
          currencyName="currency"
          required
          labels={Object.fromEntries([
            ["currency", t("common.currency")],
            ...CURRENCIES.map((c) => [
              c,
              t(`currency.name.${c}` as DictionaryKey),
            ]),
          ])}
          defaultCurrency={parseMoneyValue(defaultValue)?.currency ?? "BRL"}
          defaultAmount={parseMoneyValue(defaultValue)?.amount ?? null}
        />
      ) : requirement.type === "number" ? (
        <Input
          name="value"
          type="number"
          step="any"
          required
          defaultValue={defaultValue ?? undefined}
          className="w-32"
        />
      ) : null}

      {requirement.type === "text" ? (
        <Textarea
          name="value"
          required
          defaultValue={defaultValue ?? undefined}
          // Divide a linha com o botão; em cartão largo, largura fixa ao lado do rótulo.
          className="min-h-8! min-w-40 flex-1 @xl:w-64 @xl:flex-none"
          rows={1}
        />
      ) : null}
      {requirement.type === "confirm" ? (
        <input type="hidden" name="value" value="confirmed" />
      ) : null}
      {requirement.type === "date" ? (
        // Limites das outras datas do pedido (chegada nunca antes do embarque):
        // o calendário bloqueia os dias de fora e o aviso aparece na hora.
        <BoundedDateInput
          name="value"
          min={dateBounds?.min}
          max={dateBounds?.max}
          minMessage={boundMessage(t, dateBounds?.minError, dateBounds?.min)}
          maxMessage={boundMessage(t, dateBounds?.maxError, dateBounds?.max)}
          defaultValue={defaultValue ?? undefined}
          className="w-40"
        >
          {submit}
        </BoundedDateInput>
      ) : (
        submit
      )}
    </form>
  );
}

/** "A previsão de chegada não pode ser antes da data de embarque (21/10/2026)." */
function boundMessage(
  t: Translate,
  code: string | undefined,
  day: string | undefined,
): string | undefined {
  if (!code || !day) return undefined;
  const text = t(`orders.error.${code}` as DictionaryKey);
  const date = formatDate(day, t);
  return t("orders.error.boundWithDate", {
    text: text.replace(/[.。]$/, ""),
    date,
  });
}
