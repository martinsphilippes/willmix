"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui";

/*
 * Filtro da aba "Com Solicitação Aberta" pela consulta (dono, 10/12/2026):
 * o endereço leva `?consulta=<nº>`; com uma consulta escolhida, a tela mostra
 * os totais dela e os ajustes de data e intervalo de todos os itens.
 */
export function RequestedConsultaFilter({
  label,
  value,
  options,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string; href: string }>;
}) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-zinc-700">
      <span>{label}</span>
      <Select
        search
        dense
        value={value}
        onChange={(e) => {
          const href = options.find((o) => o.value === e.target.value)?.href;
          if (href) router.push(href);
        }}
        className="min-w-56"
        data-requested-consulta-filter
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
}
