import type { RegistrationLock, SupplierRequest } from "@/lib/db/schema";

/*
 * Trava da Pre-order no Cadastrar produto (dono, 16/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Trava da Pre-order no cadastro"): regras
 * puras, sem banco. O Analista ou Assistente de compras inicia o cadastro e
 * fica com a Pre-order inteira até cadastrar todos os produtos dela; cada
 * produto ganha um prazo (SLA) contado da trava ou de quando ficou pronto
 * para cadastro, o que vier depois. Quem cadastrou é quem cria o pedido.
 */

type Row = Pick<
  SupplierRequest,
  "id" | "productId" | "registrationLock" | "registration"
> & {
  /** Situação do item: só os aprovados viram produto. */
  status?: SupplierRequest["status"];
};

/** Sem a situação (testes), conta; com ela, só o item aprovado vira produto. */
const counts = (r: Row) => !r.status || r.status === "approved";

/** A trava gravada nos itens da Pre-order (a mais recente, se houver mais de uma). */
export function inquiryLock(rows: readonly Row[]): RegistrationLock | null {
  return (
    rows
      .map((r) => r.registrationLock)
      .filter((l): l is RegistrationLock => !!l?.userId)
      .sort((a, b) => b.lockedAt.localeCompare(a.lockedAt))[0] ?? null
  );
}

/** Todos os produtos da Pre-order já cadastrados (a trava se solta sozinha). */
export function allRegistered(rows: readonly Row[]): boolean {
  const live = rows.filter(counts);
  return live.length > 0 && live.every((r) => !!r.productId);
}

/** A trava que vale agora: a gravada, enquanto falta produto a cadastrar. */
export function activeLock(rows: readonly Row[]): RegistrationLock | null {
  return allRegistered(rows) ? null : inquiryLock(rows);
}

/**
 * Quem cadastrou os produtos da Pre-order, para o pedido: quem travou; nas
 * de antes da trava, quem cadastrou o primeiro produto (dono, 16/12/2026).
 * Nulo: ninguém cadastrou ainda.
 */
export function inquiryRegistrant(rows: readonly Row[]): string | null {
  const lock = inquiryLock(rows);
  if (lock) return lock.userId;
  const first = rows
    .filter((r) => r.productId && r.registration?.savedByUserId)
    .sort((a, b) =>
      (a.registration?.sentAt ?? a.registration?.savedAt ?? "").localeCompare(
        b.registration?.sentAt ?? b.registration?.savedAt ?? "",
      ),
    )[0];
  return first?.registration?.savedByUserId ?? null;
}

/**
 * Prazo de um produto da Pre-order travada: as horas das Configurações
 * contadas da trava ou de quando o produto ficou pronto, o que vier depois.
 */
export function lockDueAt(
  lockedAt: string,
  readyAt: string | null,
  hours: number,
): string {
  const start = Math.max(
    Date.parse(lockedAt),
    readyAt ? Date.parse(readyAt) : 0,
  );
  return new Date(start + hours * 3_600_000).toISOString();
}
