import "server-only";

import { z } from "zod";
import { getStore, type AgencyRate, type User } from "@/lib/db";
import { isSchemaMissing } from "@/lib/db/errors";
import { AGENCY_RATE_CURRENCIES, isFilled, rateKey } from "@/lib/agency-rates";
import { isWellmix } from "@/lib/auth/permissions";
import { ownsParty, partyFilter } from "@/lib/auth/profile-view";
import { assertScreen } from "@/lib/auth/screens";
import { audit } from "./audit";
import { readProductDictionary } from "./product-registration";
import { readLookups, type LookupOption } from "./sankhya-lookups";

/*
 * Preços das agências por embalagem (dono, 30/12/2026;
 * docs/AGENCY_RATES.md): as linhas e as colunas vêm do Sankhya (Situação da
 * embalagem, AD_SITUACAOEMB, e Tipo da embalagem, AD_CODTIPOEMB); o valor e o
 * SLA são do portal, um por agência. A agência só vê e grava a dela.
 */

const STATUS_COLUMN = "AD_SITUACAOEMB";

export interface PackagingLists {
  statuses: LookupOption[];
  types: LookupOption[];
}

/** As duas listas do Sankhya, da cópia guardada no portal. */
export async function packagingLists(): Promise<PackagingLists> {
  const [dictionary, lookups] = await Promise.all([
    readProductDictionary(),
    readLookups(),
  ]);
  return {
    statuses: (dictionary?.options[STATUS_COLUMN] ?? []).map((o) => ({
      code: o.value,
      name: o.label,
    })),
    types: lookups.lists.packageType?.options ?? [],
  };
}

/** As agências que o login vê: a Wellmix, todas; a agência, a dela. */
export async function agenciesFor(user: User) {
  assertScreen(user, "agencyRates");
  const rows = await getStore().list("parties", {
    filter: {
      type: "agency",
      ...(isWellmix(user) ? {} : { id: partyFilter(user) }),
    },
    orderBy: "name",
  });
  return rows.map((p) => ({ id: p.id, name: p.name, active: p.active }));
}

export async function listAgencyRates(
  user: User,
  agencyIds: string[],
): Promise<AgencyRate[]> {
  assertScreen(user, "agencyRates");
  const ids = isWellmix(user)
    ? agencyIds
    : agencyIds.filter((id) => ownsParty(user, id));
  if (!ids.length) return [];
  try {
    const rows = await getStore().list("agency_rates", {
      filter: { agencyId: ids },
    });
    return rows.filter(isFilled);
  } catch (e) {
    if (isSchemaMissing(e)) return [];
    throw e;
  }
}

const line = z
  .object({
    packageType: z.string().min(1).max(20),
    price: z.number().positive().max(100_000_000).nullable(),
    slaServices: z.number().int().positive().max(100_000).nullable(),
    slaMinutes: z.number().int().positive().max(10_000_000).nullable(),
  })
  // O SLA são os dois números: serviços e minutos.
  .refine((v) => (v.slaServices === null) === (v.slaMinutes === null));

const input = z.object({
  agencyId: z.string().min(1).max(64),
  packageStatus: z.string().min(1).max(120),
  currency: z.enum(AGENCY_RATE_CURRENCIES),
  lines: z.array(line).max(1000),
});
export type AgencyRatesInput = z.infer<typeof input>;

/** Grava os preços de uma Situação; devolve quantas combinações mudaram. */
export async function saveAgencyRates(
  user: User,
  raw: AgencyRatesInput,
): Promise<number> {
  assertScreen(user, "agencyRates");
  const data = input.parse(raw);
  // A agência preenche a dela; a Wellmix só compara (dono, 02/01/2027).
  if (user.role !== "agency" || !ownsParty(user, data.agencyId))
    throw new Error("forbidden");
  const store = getStore();
  const agency = await store.get("parties", data.agencyId);
  if (!agency || agency.type !== "agency") throw new Error("not_found");
  const lists = await packagingLists();
  const known = new Set(lists.types.map((x) => x.code));
  if (
    !lists.statuses.some((x) => x.code === data.packageStatus) ||
    data.lines.some((l) => !known.has(l.packageType))
  )
    throw new Error("invalid_input");
  const before = new Map(
    (
      await store.list("agency_rates", {
        filter: { agencyId: agency.id, packageStatus: data.packageStatus },
      })
    ).map((r) => [rateKey(r), r]),
  );
  const changes: Array<{ before: AgencyRate | null; after: AgencyRate }> = [];
  for (const l of data.lines) {
    const old =
      before.get(rateKey({ ...l, packageStatus: data.packageStatus })) ?? null;
    const next = {
      price: l.price,
      currency: l.price === null ? null : data.currency,
      slaServices: l.slaServices,
      slaMinutes: l.slaMinutes,
    };
    const keys = Object.keys(next) as Array<keyof typeof next>;
    if (keys.every((k) => (old?.[k] ?? null) === next[k])) continue;
    const after = old
      ? await store.update("agency_rates", old.id, {
          ...next,
          updatedByUserId: user.id,
        })
      : await store.create("agency_rates", {
          agencyId: agency.id,
          packageStatus: data.packageStatus,
          packageType: l.packageType,
          ...next,
          updatedByUserId: user.id,
        });
    changes.push({ before: old, after });
  }
  if (changes.length)
    await audit(
      user,
      "agency_rate.save",
      "party",
      agency.id,
      `Preços por embalagem da agência ${agency.name}: ${changes.length} combinação(ões)`,
      changes.map((c) => c.before),
      changes.map((c) => c.after),
    );
  return changes.length;
}
