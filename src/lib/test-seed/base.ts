import type { Party, PartyType, Role, User } from "@/lib/db/schema";
import { testBaseId, TEST_LABEL } from "./ids";

/*
 * Empresas, logins e cadastros de apoio da carga de teste
 * (docs/CARGA_TESTE.md). Estáveis: os ids não mudam de uma restauração para
 * outra. Os logins não têm conta no Supabase Auth nem senha: ninguém entra
 * com eles; só a visão por perfil do administrador age como eles.
 */

/** Família dos produtos de teste: só fornecedores de teste a atendem. */
export const TEST_FAMILY_CODE = "99000001";
/** A mesma, com certificação obrigatória. */
export const TEST_CERT_FAMILY_CODE = "99000002";
export const TEST_LINE_ID = testBaseId("linha");
export const TEST_CERT_LINE_ID = testBaseId("linha-cert");
/** A Wellmix compradora: na restauração vira o cadastro real (CODEMP 3). */
export const BUYER_PLACEHOLDER = "wellmix-sc";

export const testPartyId = (type: string) => testBaseId(`party-${type}`);

/** Id do login de teste de um perfil da visão (`fn:…`, `role:…`, `type:…`). */
export const testLoginId = (viewKey: string) =>
  testBaseId(`u-${viewKey.replace(/[^a-zA-Z0-9]+/g, "-")}`).slice(0, 64);

interface TestParty {
  key: string;
  type: PartyType;
  name: string;
  country: string;
  city: string;
  /** Perfil da visão que age como a empresa. */
  view: string;
  role: Role;
  locale: "pt" | "en" | "zh";
}

export const TEST_PARTIES: readonly TestParty[] = [
  ["trading", "trading", "Trading", "CN", "Ningbo", "type:trading", "supplier"],
  [
    "supplier",
    "supplier",
    "Fornecedor",
    "CN",
    "Yiwu",
    "role:supplier",
    "supplier",
  ],
  [
    "factory",
    "factory",
    "Factory",
    "CN",
    "Taizhou",
    "type:factory",
    "supplier",
  ],
  ["gp", "gp", "GP", "BR", "São Paulo", "type:gp", "supplier"],
  [
    "customer",
    "customer",
    "Cliente",
    "BR",
    "Campinas",
    "role:customer",
    "customer",
  ],
  ["agency", "agency", "Agência", "BR", "São Paulo", "role:agency", "agency"],
  ["broker", "broker", "Despachante", "BR", "Itajaí", "role:broker", "broker"],
  [
    "shipping_line",
    "shipping_line",
    "Marítima",
    "BR",
    "Santos",
    "role:shipping_line",
    "shipping_line",
  ],
  [
    "carrier",
    "carrier",
    "Transportadora",
    "BR",
    "Itajaí",
    "role:carrier",
    "carrier",
  ],
  ["comex", "comex", "Assessoria Comex", "BR", "Itajaí", "role:comex", "comex"],
  [
    "logistics",
    "logistics",
    "Agente de carga",
    "BR",
    "Itajaí",
    "role:logistics",
    "logistics",
  ],
  ["ocp", "ocp", "Certificadora", "BR", "São Paulo", "role:ocp", "ocp"],
  [
    "marketing_agency",
    "marketing_agency",
    "Agência de marketing",
    "CN",
    "Yiwu",
    "role:marketing_agency",
    "marketing_agency",
  ],
  ["legal", "legal", "Jurídico", "BR", "São Paulo", "role:legal", "legal"],
].map(([key, type, name, country, city, view, role]) => ({
  key,
  type: type as PartyType,
  name: `${TEST_LABEL} ${name}`,
  country,
  city,
  view,
  role: role as Role,
  locale: "pt" as const,
}));

type Row<T> = Partial<T> & { id: string };

export function testPartyRows(): Row<Party>[] {
  return TEST_PARTIES.map((p) => ({
    id: testPartyId(p.key),
    type: p.type,
    name: p.name,
    country: p.country,
    city: p.city,
    email: null,
    phone: null,
    taxId: p.country === "BR" ? "00000000000191" : null,
    notes: "Empresa da carga de teste. Restaurada a cada 2 horas.",
    active: true,
    contactName: "Contato de teste",
    address: "Rua de Teste, 100",
    ...(p.role === "supplier"
      ? { paymentTerms: [{ percent: 100, base: "delivered", days: 60 }] }
      : {}),
    ...(p.type === "customer"
      ? { operationMode: "via_trade", radar: "none" }
      : {}),
  })) as Row<Party>[];
}

const login = (viewKey: string, name: string, extra: Partial<User>) =>
  ({
    id: testLoginId(viewKey),
    email: `${viewKey.replace(/[^a-zA-Z0-9]+/g, ".")}@teste.invalid`,
    name: `${TEST_LABEL} ${name}`,
    locale: "pt",
    active: true,
    passwordHash: null,
    importerId: null,
    partyId: null,
    functions: [],
    screens: null,
    mustChangePassword: false,
    ...extra,
  }) as unknown as Row<User> & User;

/** Os colegas do login de teste da agência. */
export const TEST_AGENCY_MATES = ["role:agency:2", "role:agency:3"] as const;

/** Um login por função da equipe e um por perfil de fora. */
export function testLoginRows(
  functions: ReadonlyArray<{ key: string; name: string }>,
): Array<Row<User> & User> {
  return [
    ...functions.map((f) =>
      login(`fn:${f.key}`, f.name, {
        role: "operator",
        functions: [f.key],
      }),
    ),
    // Um trabalho por login (docs/AGENCY_POOL.md): os que já nascem iniciados
    // ficam com os colegas, e o login da agência segue livre para começar.
    ...TEST_AGENCY_MATES.map((view, i) =>
      login(view, `Agência, colega ${i + 1}`, {
        role: "agency",
        partyId: testPartyId("agency"),
      }),
    ),
    ...TEST_PARTIES.map((p) =>
      login(p.view, p.name.replace(`${TEST_LABEL} `, ""), {
        role: p.role,
        partyId: testPartyId(p.key),
      }),
    ),
  ];
}

/** Login de um perfil criado no painel, na empresa de teste do mesmo papel. */
export const testExtraLogin = (
  view: string,
  party: (typeof TEST_PARTIES)[number],
) =>
  login(view, view.replace(/^\w+:/, ""), {
    role: party.role,
    partyId: testPartyId(party.key),
  });

/** Quem monta os cenários: a equipe de teste (sem login de verdade). */
export const TEST_TEAM_ID = testLoginId("team");
export const testTeamLogin = () =>
  login("team", "Equipe Wellmix", { role: "operator", active: false });

/** Família, linha e quem atende: o apoio dos produtos de teste. */
export function testCatalogRows() {
  const families = [
    { code: TEST_FAMILY_CODE, name: `${TEST_LABEL} Utilidades`, cert: null },
    {
      code: TEST_CERT_FAMILY_CODE,
      name: `${TEST_LABEL} Brinquedos`,
      cert: ["Inmetro"],
    },
  ];
  const lines = [
    { id: TEST_LINE_ID, name: `${TEST_LABEL} Copos`, family: 0 },
    { id: TEST_CERT_LINE_ID, name: `${TEST_LABEL} Bonecas`, family: 1 },
  ];
  return {
    families: families.map((f, i) => ({
      id: testBaseId(`familia-${i + 1}`),
      code: f.code,
      name: f.name,
      nameEn: f.name,
      nameZh: f.name,
      requiredCertifications: f.cert,
      agencyId: null,
    })),
    product_families: families.map((f, i) => ({
      id: testBaseId(`categoria-${i + 1}`),
      code: f.code,
      name: f.name,
      nameKey: `fm:TESTE_${i + 1}`,
      active: true,
      syncedAt: null,
      familyCode: f.code,
    })),
    product_lines: lines.map((l, i) => ({
      id: l.id,
      name: l.name,
      manualDocumentId: null,
      active: true,
      requiredCertifications: null,
      prompts: null,
      sankhyaCode: `9900000${i + 3}`,
      familyCode: families[l.family].code,
    })),
    party_families: ["trading", "supplier", "factory"].flatMap((key) =>
      families.map((f, i) => ({
        id: testBaseId(`atende-${key}-${i + 1}`),
        partyId: testPartyId(key),
        familyCode: f.code,
        createdByUserId: null,
      })),
    ),
  };
}
