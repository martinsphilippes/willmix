/*
 * Usuário master da equipe externa (dono, 19/12/2026;
 * docs/EQUIPE_ACESSOS.md, seção 15): o primeiro login criado para o cadastro
 * de um parceiro é o master da empresa e pode criar os outros logins dela.
 * Regra pura: o mais antigo pela data de criação (empate, pelo id), ativo ou
 * não. Com o master desativado, ninguém da empresa cria login (só a
 * Wellmix): a vez não passa sozinha para o segundo.
 */
export interface TeamLogin {
  id: string;
  createdAt: string;
}

export function masterOf<T extends TeamLogin>(logins: readonly T[]): T | null {
  let first: T | null = null;
  for (const login of logins) {
    if (
      !first ||
      login.createdAt < first.createdAt ||
      (login.createdAt === first.createdAt && login.id < first.id)
    )
      first = login;
  }
  return first;
}

/**
 * Os masters de uma lista de logins (o painel do treinamento, que lê todos
 * de uma vez): de cada cadastro parceiro (`partnerPartyIds`, sem os
 * clientes), o login mais antigo, se estiver ativo.
 */
export function companyMasterIds<
  T extends TeamLogin & { partyId?: string | null; active?: boolean },
>(logins: readonly T[], partnerPartyIds: ReadonlySet<string>): Set<string> {
  const byParty = new Map<string, T[]>();
  for (const login of logins) {
    if (!login.partyId || !partnerPartyIds.has(login.partyId)) continue;
    byParty.set(login.partyId, [...(byParty.get(login.partyId) ?? []), login]);
  }
  const out = new Set<string>();
  for (const team of byParty.values()) {
    const master = masterOf(team);
    if (master && master.active !== false) out.add(master.id);
  }
  return out;
}
