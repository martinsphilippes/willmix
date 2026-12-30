import type { Role } from "@/lib/db/schema";

/*
 * Go-live gradual (dono, 02/12/2026; docs/GO_LIVE.md). O portal entra em uso
 * por partes: enquanto a fase está ligada, quem não é administrador só vê as
 * áreas liberadas nas Configurações. É uma lente por endereço, por cima das
 * permissões de sempre (funções, perfis de parceiro, exceções): nada do que
 * está gravado muda, e liberar uma área devolve as telas como estavam.
 *
 * A mesma regra vale para o menu, o endereço direto, as Pendências, os
 * avisos e os lembretes. O administrador vê tudo, sempre.
 *
 * Módulo puro (sem banco): o menu e os testes usam direto.
 */

/** Chave em `settings`. */
export const ROLLOUT_KEY = "rollout";

export interface RolloutArea {
  key: string;
  /** Endereços (prefixos) da área. */
  paths: readonly string[];
}

/**
 * As áreas, na ordem do menu. Toda tela do portal está numa área ou na
 * lista das sempre abertas (o teste confere as pastas de src/app/app).
 */
export const ROLLOUT_AREAS = [
  // Caminho do book (fase 1): do book ao pedido criado na Consulta.
  { key: "books", paths: ["/app/booking"] },
  { key: "inquiry", paths: ["/app/supplier-requests"] },
  { key: "productRegistration", paths: ["/app/product-registration"] },
  { key: "ncm", paths: ["/app/ncm-items"] },
  // O início da equipe Wellmix (o dos parceiros são as Pendências).
  // Os dashboards do parceiro (docs/PARTNER_DASHBOARDS.md) ficam dentro dele no
  // menu, também no dos parceiros.
  { key: "controlTower", paths: ["/app/partner-dashboards"] },
  { key: "backlogOverview", paths: ["/app/flow/new-product"] },
  {
    key: "demands",
    paths: [
      "/app/requests",
      "/app/new-request",
      "/app/replenishment",
      "/app/sales-ts",
    ],
  },
  {
    key: "purchaseStrategy",
    paths: [
      "/app/purchase-strategy",
      "/app/purchase-quotes",
      "/app/supplier-sheets",
    ],
  },
  {
    key: "order",
    paths: ["/app/orders", "/app/flow/order", "/app/lots", "/app/reviews"],
  },
  { key: "production", paths: ["/app/production", "/app/flow/production"] },
  {
    key: "delivery",
    paths: ["/app/flow/delivery", "/app/containers", "/app/freight"],
  },
  {
    key: "sales",
    paths: [
      "/app/flow/sales",
      "/app/inventory",
      "/app/sales-orders",
      "/app/portfolio",
      "/app/after-sales",
      "/app/explore",
      "/app/history",
      "/app/marketing",
    ],
  },
  {
    key: "finance",
    paths: [
      "/app/finance",
      "/app/payables",
      "/app/commissions",
      "/app/penalties",
      "/app/account",
      "/app/dashboards/cashflow",
      "/app/dashboards/owner",
    ],
  },
  { key: "panels", paths: ["/app/dashboards", "/app/sla"] },
  {
    key: "registry",
    paths: [
      "/app/products",
      "/app/customers",
      "/app/lines",
      "/app/materials",
      "/app/registry",
      "/app/sourcing",
      // Endereço antigo da importação genérica (saiu em 21/12/2026, D7a):
      // leva à importação de produtos.
      "/app/import",
      // Condições de pagamento (dono, 03/12/2026), item de Cadastros; o
      // endereço antigo das Formas de pagamento leva para lá (o prefixo
      // mais longo vence o de /app/settings).
      "/app/payment-conditions",
      "/app/settings/payment-plans",
    ],
  },
  {
    key: "management",
    paths: [
      "/app/team",
      "/app/parties",
      "/app/suppliers",
      "/app/settings",
      "/app/audit",
    ],
  },
] as const satisfies readonly RolloutArea[];

export type RolloutAreaKey = (typeof ROLLOUT_AREAS)[number]["key"];

export const ROLLOUT_AREA_KEYS: readonly RolloutAreaKey[] = ROLLOUT_AREAS.map(
  (a) => a.key,
);

/** Sempre abertas, em qualquer fase: o dia a dia de todo login. */
export const ROLLOUT_ALWAYS: readonly string[] = [
  "/app/tasks",
  "/app/messages",
  "/app/notifications",
  "/app/password",
  // Usuários da empresa (docs/EQUIPE_ACESSOS.md, seção 15): só o master abre.
  "/app/company-users",
  "/app/training",
  "/app/project-management",
  // Guia Wellmix (docs/GUIDE.md): quem usa o Guia o tem em qualquer fase.
  "/app/guide",
];

/** Fase 1 (dono, 02/12/2026): o caminho do book até a criação do pedido. */
export const ROLLOUT_PHASE_ONE: readonly RolloutAreaKey[] = [
  "books",
  "inquiry",
  "productRegistration",
  "ncm",
];

/** O que fica gravado em `settings.rollout`. */
export interface RolloutState {
  /** Fase ligada: quem não é administrador só vê as áreas liberadas. */
  active: boolean;
  areas: RolloutAreaKey[];
}

const isAreaKey = (v: unknown): v is RolloutAreaKey =>
  typeof v === "string" && (ROLLOUT_AREA_KEYS as readonly string[]).includes(v);

/** O valor guardado, só com o que é válido; nulo com a fase desligada. */
export function rolloutFrom(value: unknown): RolloutState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as { active?: unknown; areas?: unknown };
  if (v.active !== true) return null;
  const areas = Array.isArray(v.areas) ? v.areas.filter(isAreaKey) : [];
  return { active: true, areas: [...new Set(areas)] };
}

const under = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/** O endereço sem a busca e sem a âncora. */
export const pathOnly = (link: string) => link.split(/[?#]/)[0] ?? "";

/** A área de um endereço (o prefixo mais longo vence); nulo sem área. */
export function areaOfPath(path: string): RolloutAreaKey | null {
  let best: { key: RolloutAreaKey; size: number } | null = null;
  for (const area of ROLLOUT_AREAS)
    for (const prefix of area.paths)
      if (under(path, prefix) && (!best || prefix.length > best.size))
        best = { key: area.key, size: prefix.length };
  return best?.key ?? null;
}

const WELLMIX_ROLES: readonly Role[] = ["admin", "operator"];

/**
 * O endereço está liberado nesta fase para o login? Fora do portal (/app),
 * sempre. O início é o Control Tower para a equipe (área própria) e as
 * Pendências para quem é de fora (sempre abertas). Tela que não está em
 * nenhuma área fica fechada: o que não foi liberado não aparece.
 */
export function isPathReleased(
  areas: ReadonlySet<string>,
  user: { role: Role },
  link: string,
): boolean {
  const path = pathOnly(link).replace(/\/+$/, "") || "/";
  if (!under(path, "/app")) return true;
  if (path === "/app")
    return WELLMIX_ROLES.includes(user.role) ? areas.has("controlTower") : true;
  if (ROLLOUT_ALWAYS.some((prefix) => under(path, prefix))) return true;
  const area = areaOfPath(path);
  return !!area && areas.has(area);
}
