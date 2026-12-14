"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Abas da tela do Mapa (dono, 14/12/2026; docs/PROJECT_MANAGEMENT.md, "Mapa
 * no portal"): o Mapa da plataforma e os passos do Mapa no menu lateral.
 */
export function MapTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: readonly { id: string; href: string; label: string }[];
}) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={label}
      className="mb-3 flex gap-1 border-b border-zinc-200 text-sm"
      data-pm-map-tabs
    >
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            data-pm-map-tab={tab.id}
            className={`-mb-px border-b-2 px-3 py-2 ${
              active
                ? "border-brand-600 font-semibold text-brand-700"
                : "border-transparent text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
