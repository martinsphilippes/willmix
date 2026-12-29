import "server-only";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { User } from "@/lib/db/schema";
import { phaseHref } from "@/lib/auth/phase";

/**
 * Link entre telas na fase do go-live (dono, 21/12/2026, D13a de
 * docs/LIMPEZA_GO_LIVE.md): com a área do destino fechada para o login,
 * fica só o texto, como o menu esconde a área. Só no servidor (a lente da
 * fase é do login desta requisição); a tela do cliente recebe o link já
 * resolvido por `phaseHref`.
 */
export function PhaseLink({
  user,
  href,
  children,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "children"> & {
  user: Pick<User, "role">;
  href: string;
  children: ReactNode;
}) {
  const to = phaseHref(user, href);
  if (!to) return <span data-phase-closed-link="">{children}</span>;
  return (
    <Link {...props} href={to}>
      {children}
    </Link>
  );
}
