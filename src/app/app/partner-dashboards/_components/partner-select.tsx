"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PartyPicker, type PartyPickerLabels } from "@/components/party-picker";

/** A Wellmix escolhe de qual parceiro ver o dashboard (vazio: todos). */
export function PartnerSelect({
  party,
  types,
  labels,
  label,
}: {
  party: { id: string; name: string } | null;
  types: readonly string[];
  labels: PartyPickerLabels;
  label: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // A moeda escolhida segue na troca de parceiro.
  const currency = useSearchParams().get("c");
  return (
    <div className="w-72 max-w-full" data-dash-partner="">
      <PartyPicker
        type="supplier"
        alsoTypes={types.filter((x) => x !== "supplier")}
        initial={party}
        ariaLabel={label}
        labels={labels}
        onChoose={(option) => {
          const params = new URLSearchParams();
          if (option) params.set("party", option.id);
          if (currency) params.set("c", currency);
          const query = params.toString();
          router.push(query ? `${pathname}?${query}` : pathname);
        }}
      />
    </div>
  );
}
