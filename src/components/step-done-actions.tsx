import Link from "next/link";
import type { Requirement } from "@/lib/db";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { DateBounds } from "@/lib/workflow/engine";
import { addStepPhotosAction, clearRequirementAction } from "@/app/app/actions";
import { PhotoInput } from "./photo-input";
import { ConfirmDeleteButton } from "./confirm-delete-button";
import { QuickDialog } from "./quick-dialog";
import { RequirementForm } from "./requirement-form";

/*
 * Editar e limpar uma linha do "Já feito" na tela do passo (dono,
 * 17/12/2026; docs/FLOW_MENU.md, "Editar e limpar o que já foi feito"):
 * - Editar abre o formulário da própria ação com o que foi informado (o
 *   valor novo substitui o atual; o arquivo novo vira a versão seguinte); o
 *   item com tela própria (o MOQ e o prazo no Die Cut, o contrato…) leva até
 *   ela;
 * - Limpar volta a ação para as abertas, sem o que foi informado;
 * - "+" (só a faca e a foto em alta) acrescenta fotos ao item, como anexos
 *   próprios (pedido do dono de 14/11/2026, que ficava no quadro Die Cut).
 * Só aparecem para quem ainda pode refazer a ação (quem fica de fora vê a
 * coluna vazia).
 */

const ICON =
  "relative inline-flex h-7 w-7 shrink-0 items-center justify-center gap-0 rounded-full p-0 shadow ring-1 ring-zinc-300 after:absolute after:-inset-[4px]";

function PencilIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-4 w-4"
    >
      <path d="M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4" />
    </svg>
  );
}

export function StepDoneActions({
  t,
  requirement,
  label,
  orderId,
  returnTo,
  edit,
  clear,
  addPhotos = false,
  dateBounds,
}: {
  t: Translate;
  requirement: Requirement;
  /** O nome da ação, já traduzido (título da caixa de edição). */
  label: string;
  orderId: string;
  /** A tela do passo (o envio volta para ela). */
  returnTo: string;
  /**
   * "form": o formulário da ação numa caixa; `{ href, label }`: a tela
   * própria do item; nulo: sem editar (a confirmação, por exemplo).
   */
  edit: "form" | { href: string; label: DictionaryKey } | null;
  clear: boolean;
  /** "+" de fotos a mais no item (a faca e a foto em alta). */
  addPhotos?: boolean;
  dateBounds?: DateBounds;
}) {
  if (!edit && !clear && !addPhotos) return null;
  const editText = t("stepActions.edit");
  return (
    <>
      {addPhotos ? (
        <form
          action={addStepPhotosAction}
          className="inline-flex"
          data-step-done-add={requirement.key}
        >
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="requirementId" value={requirement.id} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <PhotoInput
            name="file"
            multiple
            capture={false}
            maxDimension={requirement.type === "file" ? 2400 : 1600}
            quality={requirement.type === "file" ? 0.88 : 0.82}
            autoSubmit
            compact
            plus
            direct
            label={t("stepActions.addPhoto")}
            pendingLabel={t("requirement.sending")}
            uploadingLabel={t("photo.uploading")}
            failedLabel={t("photo.failed")}
          />
        </form>
      ) : null}
      {edit === "form" ? (
        <QuickDialog
          label={<PencilIcon />}
          hint={editText}
          name={editText}
          title={t("stepActions.editTitle", { action: label })}
          closeLabel={t("stepActions.close")}
          size="lg"
          className={`${ICON} border-0 text-zinc-700`}
          data-step-done-edit={requirement.key}
        >
          <div className="@container space-y-2">
            <p className="text-xs text-zinc-500">
              {t(
                requirement.type === "file" || requirement.type === "photo"
                  ? "stepActions.editFileHint"
                  : "stepActions.editHint",
              )}
            </p>
            <RequirementForm
              requirement={requirement}
              orderId={orderId}
              t={t}
              returnTo={returnTo}
              defaultValue={
                requirement.type === "approval" ||
                requirement.type === "confirm"
                  ? null
                  : requirement.value
              }
              dateBounds={dateBounds}
            />
          </div>
        </QuickDialog>
      ) : edit ? (
        <Link
          href={edit.href}
          title={`${editText}: ${t(edit.label)}`}
          aria-label={`${editText}: ${t(edit.label)}`}
          className={`${ICON} bg-white text-zinc-700 hover:bg-zinc-50`}
          data-step-done-edit={requirement.key}
          data-step-done-edit-own=""
        >
          <PencilIcon />
        </Link>
      ) : null}
      {clear ? (
        <form
          action={clearRequirementAction}
          className="inline-flex"
          data-step-done-clear={requirement.key}
        >
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="requirementId" value={requirement.id} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <ConfirmDeleteButton
            label={t("stepActions.clear")}
            confirmText={t("stepActions.clearConfirm", { action: label })}
            className="h-7! w-7!"
          />
        </form>
      ) : null}
    </>
  );
}
