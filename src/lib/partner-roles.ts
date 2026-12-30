import type { Party, PartyType, Role } from "@/lib/db/schema";

/*
 * Os papéis de fornecedor e prestador com dashboards próprios
 * (docs/PARTNER_DASHBOARDS.md) e os tipos de empresa de cada um.
 */
export const SERVICE_ROLES = [
  "supplier",
  "agency",
  "marketing_agency",
  "broker",
  "ocp",
  "logistics",
  "comex",
  "carrier",
] as const satisfies readonly Role[];
export type ServiceRole = (typeof SERVICE_ROLES)[number];
export const isServiceRole = (v: unknown): v is ServiceRole =>
  typeof v === "string" && (SERVICE_ROLES as readonly string[]).includes(v);

/** Tipos de empresa que entram com o login do Fornecedor. */
export const SUPPLIER_TYPES: readonly PartyType[] = [
  "supplier",
  "trading",
  "factory",
  "supplier_partner",
  "gp",
];

export const partyTypesOf = (role: ServiceRole): readonly PartyType[] =>
  role === "supplier" ? SUPPLIER_TYPES : [role as PartyType];

/** Papel do parceiro pelo tipo da empresa (os tipos novos são do Fornecedor). */
export const serviceRoleOf = (party: Pick<Party, "type">): ServiceRole =>
  isServiceRole(party.type) ? party.type : "supplier";

/** Todos os tipos, para a busca de parceiro dos dashboards. */
export const DASHBOARD_PARTY_TYPES: readonly PartyType[] =
  SERVICE_ROLES.flatMap((r) => partyTypesOf(r));
