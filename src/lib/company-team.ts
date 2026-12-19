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
