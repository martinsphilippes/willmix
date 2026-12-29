"use client";

import { createContext, useContext, type ReactNode } from "react";
import { uploadFieldPt } from "@/i18n/modules/upload-field";

/*
 * Textos das peças que estão em toda tela (campo de arquivo, câmera), no
 * idioma de quem vê, sem cada tela ter de passá-los. O layout do portal
 * preenche; fora dele, português.
 */
export interface UiTextValues {
  /** Com {percent}. */
  uploading: string;
  ready: string;
  failed: string;
  /** O portal foi atualizado com a tela aberta. */
  stale: string;
  /** Com {max} (MB). */
  tooBig: string;
  /** Campo que só aceita vídeo. */
  notVideo: string;
  camera: string;
  /** Fechar a caixa ou o painel. */
  close: string;
}

const UiTextsContext = createContext<UiTextValues>({
  uploading: uploadFieldPt["uploadField.uploading"],
  ready: uploadFieldPt["uploadField.ready"],
  failed: uploadFieldPt["uploadField.failed"],
  stale: uploadFieldPt["uploadField.stale"],
  tooBig: uploadFieldPt["uploadField.tooBig"],
  notVideo: uploadFieldPt["uploadField.notVideo"],
  camera: uploadFieldPt["uploadField.camera"],
  close: uploadFieldPt["photoTap.close"],
});

export function UiTexts({
  value,
  children,
}: {
  value: UiTextValues;
  children: ReactNode;
}) {
  return (
    <UiTextsContext.Provider value={value}>{children}</UiTextsContext.Provider>
  );
}

export const useUiTexts = () => useContext(UiTextsContext);
