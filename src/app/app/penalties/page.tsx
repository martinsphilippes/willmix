import { ownsParty } from "@/lib/auth/profile-view";
import { indexBy, listByIds } from "@/lib/db/lookup";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getStore } from "@/lib/db";
import { getT } from "@/i18n/server";
import {
  Badge,
  Empty,
  PageHeader,
  Table,
  Td,
  TextLink,
  Th,
  formatDate,
  formatMoney,
  linkClass,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { updatePenaltyStatusAction } from "../actions";
import { ChatOpenButton } from "@/components/chat-open-button";
import { ActionsTd, ActionsTh } from "@/components/table-parts";

export default async function PenaltiesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "penalties");
  const t = await getT();
  const store = getStore();
  const allPenalties = await store.list("penalties", {
    orderBy: "createdAt",
    direction: "desc",
  });
  // Só os pedidos das multas (auditoria de performance, 14/11/2026: antes, a
  // tabela inteira de pedidos, 16 mil com o histórico do Sankhya).
  const orderById = indexBy(
    await listByIds(
      store,
      "orders",
      allPenalties.map((p) => p.orderId),
    ),
    "id",
  );
  // Só os responsáveis das multas (antes: a tabela inteira, ~32 mil).
  const parties = await listByIds(
    store,
    "parties",
    allPenalties.map((p) => p.responsiblePartyId),
  );
  // A Wellmix e o jurídico veem todas. Qualquer outro login que receba a tela
  // (Gestão de telas) vê só as multas da própria empresa.
  const seesAll = isWellmix(user) || user.role === "legal";
  const penalties = seesAll
    ? allPenalties
    : allPenalties.filter(
        (p) => !!user.partyId && ownsParty(user, p.responsiblePartyId),
      );

  return (
    <>
      <PageHeader
        help={{ body: "help.penalties.body" }}
        t={t}
        title={t("penalties.title")}
      />
      {penalties.length === 0 ? (
        <Empty>{t("penalties.empty")}</Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t("account.order")}</Th>
              <Th>{t("orders.penalty.responsible")}</Th>
              <Th>{t("orders.penalty.reason")}</Th>
              <Th>{t("orders.value")}</Th>
              <Th>{t("common.date")}</Th>
              <Th>{t("common.status")}</Th>
              <Th />
              <ActionsTh label={t("tableParts.actions")} />
            </tr>
          </thead>
          <tbody>
            {penalties.map((p) => {
              const order = orderById.get(p.orderId);
              return (
                <tr key={p.id} className={rowClass}>
                  <Td>
                    <TextLink href={`/app/orders/${p.orderId}`}>
                      #{order?.number}
                    </TextLink>
                  </Td>
                  <Td>
                    {parties.find((x) => x.id === p.responsiblePartyId)?.name ??
                      "—"}
                  </Td>
                  <Td>
                    {p.reason}
                    {/* A evidência é um arquivo interno: só a Wellmix o abre. */}
                    {isWellmix(user) && p.evidenceDocumentId ? (
                      <>
                        {" "}
                        <a
                          href={`/api/files/${p.evidenceDocumentId}`}
                          className={`${linkClass} text-xs`}
                          target="_blank"
                        >
                          {t("orders.penalty.evidence")}
                        </a>
                      </>
                    ) : null}
                  </Td>
                  <Td className="whitespace-nowrap font-semibold text-zinc-900">
                    {formatMoney(p.amount, p.currency, t)}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {formatDate(p.createdAt, t)}
                  </Td>
                  <Td>
                    <Badge
                      tone={
                        p.status === "open"
                          ? "danger"
                          : p.status === "disputed"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {t(`penaltyStatus.${p.status}`)}
                    </Badge>
                  </Td>
                  <Td>
                    {/* Mudar a situação: Wellmix e jurídico (a ação recusa os demais). */}
                    {seesAll ? (
                      <form
                        action={updatePenaltyStatusAction}
                        className="flex gap-1.5"
                      >
                        <input type="hidden" name="penaltyId" value={p.id} />
                        {(["disputed", "paid", "cancelled"] as const)
                          .filter((s) => s !== p.status)
                          .map((s) => (
                            <SubmitButton
                              key={s}
                              name="status"
                              value={s}
                              variant="secondary"
                              className="px-2 py-1 text-xs"
                            >
                              {t(`penaltyStatus.${s}`)}
                            </SubmitButton>
                          ))}
                      </form>
                    ) : null}
                  </Td>
                  <ActionsTd>
                    <ChatOpenButton
                      target={{ orderId: p.orderId }}
                      label={t("chat.open")}
                    />
                  </ActionsTd>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </>
  );
}
