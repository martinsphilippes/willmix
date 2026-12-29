import type { ReactNode } from "react";

/*
 * A tela de último nível, a de um item com atividades a fazer (dono,
 * 28/12/2026; docs/ARQUITETURA.md, "Histórico e conversa à direita"): o
 * trabalho à esquerda e, sempre à direita, o histórico e a conversa. No
 * celular, a coluna vem depois do trabalho. Na impressão, só o trabalho.
 */
export function ItemLayout({
  name,
  side,
  children,
}: {
  /** O nome da tela, para os testes. */
  name: string;
  /** `itemSide` ou `orderItemSide` (src/components/item-side.tsx). */
  side: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start print:block">
      <div className="min-w-0 space-y-4">{children}</div>
      <aside
        className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20 print:hidden"
        data-item-side={name}
      >
        {side}
      </aside>
    </div>
  );
}
