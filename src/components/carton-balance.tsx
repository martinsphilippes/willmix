"use client";

import { useEffect, useState } from "react";
import { cx } from "./ui";

/*
 * O saldo em caixas de um produto (dono, 23/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11): as que faltam do pedido menos as desta inspeção, na hora em que
 * o Supplier digita no campo das caixas (`field`). Negativo: caixas a mais.
 */
export function CartonBalance({
  field,
  left,
  cartons,
}: {
  field: string;
  left: number | null;
  cartons: number | null;
}) {
  const [typed, setTyped] = useState<number | null>(null);
  useEffect(() => {
    const onInput = (event: Event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.name !== field) return;
      const n = Number(input.value.replace(/\s/g, ""));
      setTyped(Number.isFinite(n) && n >= 0 ? n : 0);
    };
    document.addEventListener("input", onInput);
    return () => document.removeEventListener("input", onInput);
  }, [field]);
  if (left === null) return <>—</>;
  const balance = left - (typed ?? cartons ?? 0);
  return (
    <span
      className={cx(
        "font-semibold tabular-nums",
        balance < 0 ? "text-red-700" : balance > 0 ? "text-amber-700" : "",
      )}
    >
      {balance}
    </span>
  );
}
