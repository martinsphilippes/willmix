import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { canOpen } from "@/lib/auth/screens";
import type { User } from "@/lib/db";
import { LinkTabs } from "@/components/link-tabs";

/*
 * Área Equipe Acessos e Parceiros em duas telas (dono, 17/11/2026;
 * docs/EQUIPE_ACESSOS.md, etapa 5): **Equipe Interna** (/app/team, quem abre
 * Equipe: o administrador) e **Equipe Externa** (/app/parties, quem abre
 * Parceiros). Dentro da Equipe Interna ficam as seções de sempre (Equipe;
 * Cargos, áreas e funções; Linhas e divisões), na barra de abas da própria
 * tela (src/app/app/team/_components/team-header.tsx). Cada login vê só as
 * telas que já abria; as páginas e as ações conferem de novo. Os endereços
 * não mudaram: /app/team?tab=… e /app/parties.
 */

/** Seções da área (as de dentro da Equipe Interna acendem a Equipe Interna). */
export type TeamAreaSection =
  "team" | "areas" | "positions" | "functions" | "lines" | "partners";

const SECTIONS: {
  key: "team" | "partners";
  href: string;
  label: DictionaryKey;
  screen: "team" | "parties";
}[] = [
  {
    key: "team",
    href: "/app/team",
    label: "internalTeam.nav",
    screen: "team",
  },
  {
    // Equipe Externa (dono, 17/11/2026): os parceiros com acesso ao
    // portal, a antiga seção Parceiros.
    key: "partners",
    href: "/app/parties",
    label: "externalTeam.nav",
    screen: "parties",
  },
];

/** As telas da área que o login abre, na ordem da área. */
export function teamAreaSections(user: User): ("team" | "partners")[] {
  return SECTIONS.filter((s) => canOpen(user, s.screen)).map((s) => s.key);
}

export function TeamAreaNav({
  t,
  user,
  active,
}: {
  t: Translate;
  user: User;
  active: TeamAreaSection;
}) {
  const allowed = new Set(teamAreaSections(user));
  const current = active === "partners" ? "partners" : "team";
  return (
    <LinkTabs
      label={t("nav.teamAccess")}
      data-team-area-nav=""
      tabs={SECTIONS.filter((s) => allowed.has(s.key)).map((s) => ({
        id: s.key,
        href: s.href,
        active: current === s.key,
        label: t(s.label),
        data: { "data-team-area": s.key },
      }))}
    />
  );
}
