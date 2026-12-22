import { ActionError } from "@/components/action-error";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { listContainers } from "@/lib/services/containers";
import { getSettings } from "@/lib/settings";
import { getT } from "@/i18n/server";
import {
  Badge,
  Card,
  Empty,
  Field,
  Input,
  PageHeader,
  Progress,
  Select,
  Table,
  Td,
  Textarea,
  TextLink,
  Th,
  cx,
  formatDate,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { PartyPicker } from "@/components/party-picker";
import { partyPickerLabels } from "@/components/party-picker-labels";
import { createContainerAction } from "../actions/logistics";
import {
  bigField,
  containerTone,
  errorMessage,
  formatNumber,
  formatPercent,
} from "./_components/shared";

/** Containers (Wellmix): lista com ocupação e visão comercial + novo container. */
export default async function ContainersPage({
  searchParams,
}: PageProps<"/app/containers">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "containers");
  const { error } = await searchParams;
  const t = await getT();
  // O cliente do novo container é escolhido por busca (~26 mil clientes não
  // cabem numa lista de seleção; a página saía com 7 MB).
  const [rows, settings] = await Promise.all([listContainers(), getSettings()]);
  const errorText = errorMessage(t, error);

  return (
    <>
      <PageHeader
        help={{ body: "help.containers.body", steps: "help.containers.steps" }}
        t={t}
        title={t("containers.title")}
        subtitle={t("containers.subtitle")}
      />
      <ActionError t={t}>{errorText}</ActionError>

      <div className="mt-3 grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2" title={t("containers.title")}>
          {rows.length === 0 ? (
            <Empty>{t("containers.none")}</Empty>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>{t("containers.code")}</Th>
                  <Th>{t("containers.type")}</Th>
                  <Th className="text-right">{t("containers.col.capacity")}</Th>
                  <Th>{t("containers.col.etd")}</Th>
                  <Th>{t("common.customer")}</Th>
                  <Th>{t("common.status")}</Th>
                  <Th className="min-w-32">{t("containers.occupancy")}</Th>
                  <Th className="text-right">{t("containers.col.cbmUsed")}</Th>
                  <Th className="text-right">{t("containers.boxes")}</Th>
                  <Th className="text-right">{t("containers.sold")}</Th>
                  <Th className="text-right">{t("containers.available")}</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.container.id} className={rowClass}>
                    <Td className="whitespace-nowrap">
                      <TextLink href={`/app/containers/${row.container.id}`}>
                        {row.container.code}
                      </TextLink>
                    </Td>
                    <Td className="whitespace-nowrap">{row.container.type}</Td>
                    <Td className="whitespace-nowrap text-right tabular-nums">
                      {formatNumber(row.container.capacityCbm, t.intl)}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {formatDate(row.container.etd, t)}
                    </Td>
                    <Td>{row.customerName ?? t("containers.noCustomer")}</Td>
                    <Td className="whitespace-nowrap">
                      <Badge tone={containerTone(row.container.status)}>
                        {t(`containers.status.${row.container.status}`)}
                      </Badge>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <Progress
                          percent={row.usage.occupancyPercent}
                          tone="danger"
                        />
                        <span
                          className={cx(
                            "w-14 shrink-0 text-right text-xs font-semibold tabular-nums",
                            row.usage.overCapacity
                              ? "text-red-700"
                              : "text-zinc-700",
                          )}
                        >
                          {formatPercent(row.usage.occupancyPercent, t.intl)}
                        </span>
                      </div>
                    </Td>
                    <Td
                      className={cx(
                        "whitespace-nowrap text-right tabular-nums",
                        row.usage.overCapacity && "font-semibold text-red-700",
                      )}
                    >
                      {formatNumber(row.usage.totalCbm, t.intl, 4)}
                    </Td>
                    <Td className="text-right tabular-nums">
                      {row.usage.boxes}
                    </Td>
                    <Td className="whitespace-nowrap text-right font-medium tabular-nums text-emerald-700">
                      {formatPercent(row.split.soldPercent, t.intl)}
                    </Td>
                    <Td className="whitespace-nowrap text-right tabular-nums text-zinc-700">
                      {formatPercent(row.split.availablePercent, t.intl)}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card className="min-w-0" title={t("containers.new")}>
          {/* Grade pela largura do cartão: estreito ao lado da lista (mesa),
              largo abaixo dela (tablet em pé). */}
          <form action={createContainerAction} className="@container">
            <div className="grid gap-3 @3xs:grid-cols-2 @2xl:grid-cols-4">
              <div className="min-w-0 @3xs:col-span-2 @lg:col-span-1">
                <Field
                  label={t("containers.code")}
                  hint={t("containers.codeHint")}
                >
                  <Input
                    name="code"
                    required
                    maxLength={40}
                    className={bigField}
                    placeholder={t("ph.container.number")}
                  />
                </Field>
              </div>
              <div className="min-w-0 @3xs:col-span-2 @lg:col-span-1">
                <Field label={t("containers.type")}>
                  <Select search name="type" required className={bigField}>
                    {settings.containerTypes.map((type) => (
                      <option key={type.code} value={type.code}>
                        {t("containers.typeOption", {
                          code: type.code,
                          cbm: formatNumber(type.capacityCbm, t.intl),
                          kg: formatNumber(type.maxWeightKg, t.intl),
                        })}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="min-w-0 @3xs:col-span-2">
                <Field
                  label={t("containers.customerOptional")}
                  hint={t("containers.customerHint")}
                >
                  {/* Vazio = sem cliente, como a opção "Sem cliente" da lista antiga. */}
                  <PartyPicker
                    name="customerId"
                    type="customer"
                    activeOnly
                    includeStock
                    ariaLabel={t("containers.customerOptional")}
                    labels={{
                      ...partyPickerLabels(t),
                      placeholder: t("containers.noCustomer"),
                    }}
                    inputClassName={bigField}
                  />
                </Field>
              </div>
              <Field label={t("containers.etd")}>
                <Input name="etd" type="date" className={bigField} />
              </Field>
              <Field label={t("containers.eta")}>
                <Input name="eta" type="date" className={bigField} />
              </Field>
              <div className="min-w-0 @3xs:col-span-2">
                <Field label={t("containers.notes")}>
                  <Textarea name="notes" rows={2} className={bigField} />
                </Field>
              </div>
              <div className="@3xs:col-span-2 @2xl:col-span-4">
                <SubmitButton className="w-full py-2 sm:w-auto sm:py-1.5">
                  {t("containers.create")}
                </SubmitButton>
              </div>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
