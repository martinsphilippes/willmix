import "server-only";
import { isWellmix } from "@/lib/auth/permissions";
import { ownsUser } from "@/lib/auth/profile-view";
import { getStore, type Document, type Order, type User } from "@/lib/db";

/*
 * O arquivo é de quem o enviou (dono, 31/12/2026; docs/ACCESS.md, "O arquivo
 * é de quem o enviou"): a Wellmix, o administrador inclusive, não troca, não
 * acrescenta e não exclui o que veio da agência, do fornecedor, da
 * certificadora ou de outro parceiro. Para mudar, ela recusa ou aponta o erro
 * e o parceiro envia de novo. O que a própria Wellmix registrou (num pedido
 * sem o parceiro, ou antes de 02/01/2027) ela continua podendo mexer. Entre parceiros,
 * a trava é a de sempre: cada um só envia o item que é dele.
 */

/** O código do erro; a tela traduz com o prefixo dela. */
export const FILE_FROM_PARTNER = "file_from_partner";

type Taken = Pick<Order, "agencyId" | "designerUserId">;

/**
 * O Designer da Wellmix que está com a arte do pedido (docs/AGENCY_POOL.md,
 * D6b) refaz a arte que uma agência deixou antes de o pedido voltar ao bolsão.
 */
export const tookOverArt = (user: User, order: Taken) =>
  !order.agencyId &&
  !!order.designerUserId &&
  ownsUser(user, order.designerUserId);

/** Desses arquivos, os que vieram de um parceiro e este login não mexe. */
export async function lockedFiles(
  user: User,
  files: ReadonlyArray<string | null | undefined>,
  loaded: readonly Document[] = [],
): Promise<Set<string>> {
  const locked = new Set<string>();
  if (!isWellmix(user)) return locked;
  const ids = [...new Set(files.filter((id): id is string => !!id))];
  if (!ids.length) return locked;
  const store = getStore();
  const missing = ids.filter((id) => !loaded.some((d) => d.id === id));
  const docs = [
    ...loaded.filter((d) => ids.includes(d.id)),
    ...(missing.length
      ? await store.list("documents", { filter: { id: missing } })
      : []),
  ];
  const senders = [...new Set(docs.map((d) => d.uploadedByUserId))].filter(
    Boolean,
  );
  const partners = new Set(
    (senders.length
      ? await store.list("users", { filter: { id: senders } })
      : []
    )
      .filter((u) => !isWellmix(u))
      .map((u) => u.id),
  );
  for (const d of docs) if (partners.has(d.uploadedByUserId)) locked.add(d.id);
  return locked;
}

/** Recusa trocar, acrescentar ou excluir quando há arquivo de um parceiro. */
export async function assertFilesMine(
  user: User,
  files: ReadonlyArray<string | null | undefined>,
  fail: (code: string) => Error,
): Promise<void> {
  if ((await lockedFiles(user, files)).size) throw fail(FILE_FROM_PARTNER);
}
