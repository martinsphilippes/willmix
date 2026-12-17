/*
 * Família do produto na capa do book (dono, 26/11/2026): o book só fecha
 * com ela. Nos testes que fecham books, a família de utilidades da
 * demonstração ("20000000").
 *
 * Supplier do book (dono, 04/12/2026; docs/SUPPLIER_PRIMACY.md): o book só
 * fecha com o Supplier com login. Sem um, o teste usa o fornecedor do book,
 * se tem login, ou um fornecedor de demonstração com login.
 *
 * Importe depois de `withTempStore()` (o banco é lido só na chamada).
 */
export const TEST_FAMILY = "20000000";
/** Linha de produto do book (dono, 17/12/2026): também obrigatória para fechar. */
export const TEST_LINE = "1";

export async function setTestFamily(lotId: string, code = TEST_FAMILY) {
  const { getStore } = await import("@/lib/db");
  const store = getStore();
  const lot = await store.get("booking_lots", lotId);
  await store.update("booking_lots", lotId, {
    familyCode: code,
    productLineCode: lot?.productLineCode ?? TEST_LINE,
    productLineName: lot?.productLineName ?? "LINHA TESTE",
    ...(lot && !lot.partnerId
      ? { partnerId: await supplierWithLogin(lot.supplierId) }
      : {}),
  });
}

/**
 * O Supplier do teste: o fornecedor do book, se já tem login; senão, um
 * fornecedor de demonstração com login ativo.
 */
async function supplierWithLogin(factoryId: string | null) {
  const { getStore } = await import("@/lib/db");
  const store = getStore();
  const logins = await store.list("users", {
    filter: { role: "supplier", active: true },
  });
  const withLogin = new Set(logins.map((u) => u.partyId).filter(Boolean));
  if (factoryId && withLogin.has(factoryId)) return factoryId;
  for (const id of withLogin) {
    const party = await store.get("parties", id as string);
    if (party?.active && party.type === "supplier") return party.id;
  }
  return factoryId;
}
