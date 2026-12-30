"use client";

import { usePathname, useRouter } from "next/navigation";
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
  return (
    <div className="w-72 max-w-full" data-dash-partner="">
      <PartyPicker
        type="supplier"
        alsoTypes={types.filter((x) => x !== "supplier")}
        initial={party}
        ariaLabel={label}
        labels={labels}
        onChoose={(option) =>
          router.push(
            option
              ? `${pathname}?party=${encodeURIComponent(option.id)}`
              : pathname,
          )
        }
      />
    </div>
  );
}
