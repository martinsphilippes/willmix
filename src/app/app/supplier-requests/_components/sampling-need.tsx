import type { ReactNode } from "react";
import type { Translate } from "@/i18n";
import { SubmitButton } from "@/components/submit-button";
import { InfoTip } from "@/components/info-tip";

/*
 * "Necessita amostragem" da consulta (dono, 27/11/2026): só a Wellmix marca;
 * o padrão é desmarcado. Marcada, o fornecedor vê e envia a amostra; sem a
 * marca, a amostragem não aparece para ele e nada espera a amostra. Quem não
 * pode mudar vê só a situação.
 *
 * Um toggle simples (dono, 30/11/2026): na Consulta, no canto superior
 * direito de "Produtos desta solicitação"; a explicação fica na dica.
 */
function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
        on ? "bg-brand-600" : "bg-zinc-300"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition ${
          on ? "translate-x-4" : "translate-x-0.5"
        }`}
      />
    </span>
  );
}

export function SamplingNeedForm({
  need,
  canChange,
  action,
  fields,
  t,
}: {
  need: boolean;
  canChange: boolean;
  action: (form: FormData) => Promise<void>;
  /** Campos escondidos da ação (id da solicitação ou da cotação, volta). */
  fields: ReactNode;
  t: Translate;
}) {
  const hint = t(
    need ? "inquiries.samplingNeed.hintOn" : "inquiries.samplingNeed.hintOff",
  );
  const label = (
    <span className="font-medium text-zinc-800">
      {t("inquiries.samplingNeed.label")}
    </span>
  );
  return (
    <div
      className="inline-flex items-center gap-2 text-[13px]"
      data-sampling-need={need ? "yes" : "no"}
      title={hint}
    >
      {canChange ? (
        <form action={action} className="inline-flex">
          {fields}
          <input type="hidden" name="need" value={need ? "no" : "yes"} />
          <SubmitButton
            variant="ghost"
            role="switch"
            aria-checked={need}
            aria-label={`${t("inquiries.samplingNeed.label")}: ${t(
              need
                ? "inquiries.samplingNeed.unmark"
                : "inquiries.samplingNeed.mark",
            )}`}
            className="inline-flex items-center gap-2 px-1.5 py-1 text-[13px]"
            data-sampling-need-toggle={need ? "no" : "yes"}
          >
            <Switch on={need} />
            {label}
          </SubmitButton>
        </form>
      ) : (
        <span className="inline-flex items-center gap-2 opacity-70">
          <Switch on={need} />
          {label}
        </span>
      )}
      <InfoTip
        label={t("inquiries.samplingNeed.aboutLabel")}
        bubbleClassName="max-w-xs"
        data-sampling-need-about=""
      >
        <span className="block font-semibold">
          {t("inquiries.samplingNeed.label")}
        </span>
        <span className="mt-1 block">{t("inquiries.samplingNeed.about")}</span>
        <span className="mt-1 block">{hint}</span>
      </InfoTip>
    </div>
  );
}
