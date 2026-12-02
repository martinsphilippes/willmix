import type { Translate } from "@/i18n";
import type { RegistrationChatMessage } from "@/lib/db/schema";
import type { RegistrationManager } from "@/lib/services/product-registration";
import { Card, Textarea, cx, intlOf } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { registrationChatAction } from "../../actions/product-registration";

/*
 * Gerente de Produto e conversa com ele no Cadastrar produto (dono,
 * 30/11/2026; docs/PRODUCT_REGISTRATION.md, "Cabeçalho, conversa com o GP e
 * ordem dos blocos"). O GP fica no canto do cabeçalho, sem edição: o de quem
 * travou o book ou o do produto que já existe. A conversa fica na coluna da
 * direita, acima de "É semelhante a algum do catálogo?".
 */

/** O GP no canto superior direito do cabeçalho (só leitura). */
export function ManagerBox({
  manager,
  t,
}: {
  manager: RegistrationManager;
  t: Translate;
}) {
  return (
    <div
      className="text-sm sm:text-right"
      data-registration-manager={manager.source ?? "none"}
    >
      <p className="text-xs font-medium text-zinc-500">
        {t("productRegistration.field.productManager")}
      </p>
      <p className="font-semibold text-zinc-900">{manager.name ?? "—"}</p>
      <p className="text-[11px] leading-4 text-zinc-500">
        {manager.source
          ? t(`productRegistration.manager.source.${manager.source}`)
          : t("productRegistration.manager.none")}
      </p>
      {manager.name && !manager.value ? (
        <p
          className="mt-1 text-[11px] leading-4 text-amber-800"
          data-registration-manager-off-list
        >
          {t("productRegistration.manager.offList")}
        </p>
      ) : null}
    </div>
  );
}

/** A conversa com o GP para tirar dúvidas. */
export function RegistrationChat({
  requestId,
  manager,
  messages,
  userId,
  t,
}: {
  requestId: string;
  manager: RegistrationManager;
  messages: RegistrationChatMessage[];
  userId: string;
  t: Translate;
}) {
  const when = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? iso
      : d.toLocaleString(intlOf(t), {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        });
  };
  return (
    <Card
      dense
      className="mb-3"
      title={t("productRegistration.chat.title", {
        name: manager.name ?? "GP",
      })}
    >
      <div id="conversa-gp" className="scroll-mt-24" data-registration-chat>
        {messages.length ? (
          <ul className="mb-2 max-h-[40vh] space-y-2 overflow-y-auto pr-1">
            {messages.map((m) => {
              const mine = m.authorUserId === userId;
              return (
                <li
                  key={m.id}
                  className={cx("flex", mine ? "justify-end" : "justify-start")}
                  data-registration-chat-message={mine ? "mine" : "other"}
                >
                  <div
                    className={cx(
                      "max-w-[90%] rounded-lg px-2.5 py-1.5 text-sm",
                      mine
                        ? "bg-brand-50 text-zinc-900"
                        : "bg-zinc-100 text-zinc-900",
                    )}
                  >
                    <p className="text-[11px] leading-4 text-zinc-500">
                      {m.authorName} · {when(m.at)}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mb-2 text-xs text-zinc-500">
            {manager.userId
              ? t("productRegistration.chat.empty")
              : t("productRegistration.chat.noManager")}
          </p>
        )}
        <form action={registrationChatAction} className="space-y-2">
          <input type="hidden" name="id" value={requestId} />
          <Textarea
            name="body"
            rows={2}
            maxLength={2000}
            required
            placeholder={t("productRegistration.chat.placeholder")}
            aria-label={t("productRegistration.chat.placeholder")}
            data-registration-chat-body
          />
          <div className="flex justify-end">
            <SubmitButton
              variant="secondary"
              pendingText={t("productRegistration.pending")}
              data-registration-chat-send
            >
              {t("productRegistration.chat.send")}
            </SubmitButton>
          </div>
        </form>
      </div>
    </Card>
  );
}
