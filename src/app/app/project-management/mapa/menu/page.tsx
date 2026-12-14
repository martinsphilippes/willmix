import Link from "next/link";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { getT } from "@/i18n/server";
import {
  adminMenuItems,
  MAP_MENU,
  mapStages,
} from "@/lib/project-management/map-menu";
import { Badge, Card, Table, Td, Th, type Tone } from "@/components/ui";

const STATUS_TONE: Record<string, Tone> = {
  done: "success",
  partial: "warning",
  todo: "danger",
};

/**
 * Passos do Mapa no menu (dono, 14/12/2026; docs/PROJECT_MANAGEMENT.md,
 * "Mapa no portal"): uma linha por passo do Mapa, na ordem do mapa, com o
 * item do menu lateral em que ele é feito (link para a tela) e, embaixo, os
 * itens do menu que nenhum passo do Mapa usa. O menu é o do administrador.
 */
export default async function ProjectMapMenuPage() {
  const t = await getT();
  const menu = adminMenuItems(t);
  const pathOf = new Map(menu.map((m) => [m.href, m.path]));
  const stages = mapStages();
  const steps = stages.flatMap((stage) =>
    stage.steps.map((step) => ({ stage, step, link: MAP_MENU[step.id] })),
  );
  const used = new Set(steps.flatMap((s) => s.link?.hrefs ?? []));
  const unused = menu.filter((m) => !used.has(m.href));
  const withoutItem = steps.filter((s) => !s.link?.hrefs.length).length;
  const statusLabel = (status: string) =>
    STATUS_TONE[status]
      ? t(`pm.map.status.${status}` as DictionaryKey)
      : status || "—";

  return (
    <div className="space-y-4" data-pm-map-menu>
      <div>
        <h1 className="text-xl font-bold text-zinc-900">
          {t("pm.map.menu.title")}
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          {t("pm.map.menu.intro", {
            steps: steps.length,
            items: used.size,
            none: withoutItem,
          })}
        </p>
      </div>
      <Table paginated={false}>
        <thead>
          <tr>
            <Th>{t("pm.map.menu.stage")}</Th>
            <Th>{t("pm.map.menu.step")}</Th>
            <Th>{t("pm.map.menu.name")}</Th>
            <Th>{t("pm.map.menu.status")}</Th>
            <Th>{t("pm.map.menu.item")}</Th>
            <Th>{t("pm.map.menu.note")}</Th>
          </tr>
        </thead>
        <tbody>
          {steps.map(({ stage, step, link }) => (
            <tr key={step.id} data-pm-map-step={step.id}>
              <Td className="whitespace-nowrap text-zinc-600">
                {stage.name}
                {stage.parallel ? ` (${t("pm.map.menu.parallel")})` : ""}
              </Td>
              <Td className="whitespace-nowrap font-mono text-xs">{step.id}</Td>
              <Td>
                <span title={step.desc}>{step.name}</span>
              </Td>
              <Td>
                <Badge tone={STATUS_TONE[step.status] ?? "neutral"}>
                  {statusLabel(step.status)}
                </Badge>
              </Td>
              <Td>
                {link?.hrefs.length ? (
                  <ul className="space-y-0.5">
                    {link.hrefs.map((href) => (
                      <li key={href}>
                        <Link
                          href={href}
                          className="text-brand-700 hover:underline"
                          data-pm-map-item={href}
                        >
                          {pathOf.get(href) ?? href}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-zinc-500">
                    {t("pm.map.menu.noItem")}
                  </span>
                )}
              </Td>
              <Td className="text-zinc-600">{link?.note ?? "—"}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Card>
        <h2 className="text-base font-semibold text-zinc-900">
          {t("pm.map.menu.unusedTitle", { n: unused.length })}
        </h2>
        <p className="mt-1 text-sm text-zinc-600">
          {t("pm.map.menu.unusedIntro")}
        </p>
        <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {unused.map((m) => (
            <li key={m.href} data-pm-map-unused={m.href}>
              <Link href={m.href} className="text-brand-700 hover:underline">
                {m.path}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
