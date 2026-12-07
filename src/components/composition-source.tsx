"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { RowLoad } from "./request-customer-context";
import type { SelectionLoad } from "./selection-quantity";

/*
 * A carga da Composição de containers fora da Nova solicitação (dono,
 * 07/12/2026): na Seleção de itens (o produto escolhido mais os da consulta
 * conjunta do mesmo Supplier e família) e no pedido da consulta (os itens
 * marcados). Com esta fonte, a Composição e a trava da ocupação leem daqui
 * e não do formulário da Nova solicitação.
 */
export interface CompositionSourceValue {
  loads: RowLoad[];
  /** Data de cada programação (vazia: só os números). */
  dates: string[];
  /** O produto em escolha (a Programação de compra da Seleção). */
  setLoad?: (load: SelectionLoad | null) => void;
}

const CompositionSource = createContext<CompositionSourceValue | null>(null);

export const useCompositionSource = () => useContext(CompositionSource);

/** Fonte fixa: a lista já calculada (o pedido da consulta). */
export function CompositionSourceProvider({
  value,
  children,
}: {
  value: CompositionSourceValue;
  children: ReactNode;
}) {
  return (
    <CompositionSource.Provider value={value}>
      {children}
    </CompositionSource.Provider>
  );
}
