"use client";

import { useEffect, useState } from "react";
import { cx } from "./ui";

/*
 * O saldo de um produto, em caixas ou em peças (dono, 23/12/2026;
 * docs/INSPECTION_SHEET.md, seção 11): o que falta do pedido menos o que vai
 * nesta inspeção, na hora em que o Supplier digita no campo das caixas
 * (`field`). Em peças, cada caixa vale `perCarton`, e a última, incompleta,
 * só o que falta: com as caixas certas o saldo é zero nos dois. Negativo:
 * caixas a mais.
 */
export function CartonBalance({
  field,
  left,
  cartons,
  pieces,
  intl,
}: {
  field: string;
  /** Caixas que faltam. */
  left: number | null;
  cartons: number | null;
  /** Em peças: as que faltam e quantas vão em cada caixa. */
  pieces?: { left: number; perCarton: number | null };
  intl: string;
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
  if (left === null || (pieces && pieces.left > 0 && !pieces.perCarton))
    return <>—</>;
  const extra = left - (typed ?? cartons ?? 0);
  const per = pieces?.perCarton ?? 0;
  const balance = !pieces
    ? extra
    : extra > 0
      ? Math.max(0, pieces.left - (left - extra) * per)
      : extra * per;
  return (
    <span
      className={cx(
        "font-semibold tabular-nums",
        balance < 0 ? "text-red-700" : balance > 0 ? "text-amber-700" : "",
      )}
    >
      {balance.toLocaleString(intl)}
    </span>
  );
}
