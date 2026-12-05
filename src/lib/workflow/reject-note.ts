/**
 * Motivo da reprovação de um item do pedido (dono, 05/12/2026): obrigatório,
 * com pelo menos 10 letras, para quem enviou saber o que corrigir.
 */
export const REJECT_NOTE_MIN = 10;

/** O motivo serve? (sem contar os espaços das pontas) */
export function rejectNoteOk(note: string | null | undefined): boolean {
  return (note ?? "").trim().length >= REJECT_NOTE_MIN;
}
