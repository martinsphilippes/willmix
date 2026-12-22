import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Envio de arquivo sempre direto e com câmera (dono, 21/12/2026; docs/
 * ARQUITETURA.md, "Envio de arquivo sempre direto" e "Foto igual em todo
 * lugar", padrões P9 e P8). Campo de arquivo novo usa `<Input type="file">`
 * (o `FileField`), a `PhotoInput` ou o `FileAutoInput`; a ação lê o arquivo
 * por `files`/`oneFile`, que também acham o que já subiu direto.
 */

const list = (command: string) => {
  try {
    return execSync(command).toString().split("\n").filter(Boolean);
  } catch {
    return [];
  }
};

/** As peças com um <input type="file"> próprio, todas com envio direto. */
const PIECES: Record<string, string> = {
  "src/components/file-field.tsx": "o campo padrão",
  "src/components/camera-button.tsx": "a câmera",
  "src/components/photo-input.tsx": "a foto reduzida no aparelho",
  "src/components/file-auto-input.tsx": "o anexo que envia sozinho",
  "src/components/sheet-file-input.tsx": "a planilha",
  "src/components/chat-attach.tsx": "o anexo da conversa",
  "src/components/product-chat.tsx": "o anexo da conversa do produto",
  "src/components/replace-step-file.tsx": "a substituição do arquivo do passo",
  "src/components/booking-item-video.tsx": "o vídeo do item do book",
  "src/components/registry-create.tsx": "o PDF do layout de embalagem",
  "src/components/selection-variations.tsx": "a arte reduzida da variação",
};

/** Ações que leem o File cru: o navegador já decidiu o caminho antes. */
const RAW_READS: Record<string, string> = {
  "src/app/app/actions/helpers.ts": "a leitura única",
  "src/app/app/actions/request-items.ts": "depois do resolveUploads",
  "src/app/app/actions/project-management.ts": "quadro do projeto, no iframe",
  "src/app/app/actions/chat.ts": "conversa: envio direto próprio",
  "src/app/app/actions/messages.ts": "conversa: envio direto próprio",
  "src/app/app/actions/product-chat.ts": "conversa: envio direto próprio",
  "src/app/app/actions/quotation.ts": "FileAutoInput (uploadedFileId)",
  "src/app/app/actions/supplier-requests.ts":
    "FileAutoInput e a arte da Seleção (uploaded)",
  "src/app/app/actions/booking-batch.ts": "DirectFileInput (uploadedFileId)",
  "src/app/app/actions/booking-lots.ts": "SheetFileInput (uploadedFileId)",
  "src/app/app/actions/product-sheet-import.ts":
    "SheetFileInput (uploadedFileId)",
  "src/app/app/actions/step-bulk-fill.ts": "FileAutoInput (uploadedFileId)",
  "src/app/app/actions.ts": "FileAutoInput e PhotoInput do passo",
};

describe("envio de arquivo (P9) e câmera (P8)", () => {
  it("nenhuma tela tem um <input type=file> próprio", () => {
    const own: string[] = [];
    for (const file of list(`grep -rl 'type="file"' src --include=*.tsx`)) {
      if (PIECES[file]) continue;
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/<input\b/g)) {
        const tag = src.slice(m.index, src.indexOf("/>", m.index));
        if (/\btype="file"/.test(tag))
          own.push(`${file}:${src.slice(0, m.index).split("\n").length}`);
      }
    }
    expect(own).toEqual([]);
  });

  it("a ação lê o arquivo por files/oneFile", () => {
    expect(
      list(
        `grep -rl 'instanceof File' src/app/app/actions.ts src/app/app/actions`,
      ).filter((f) => !RAW_READS[f]),
    ).toEqual([]);
  });

  it("a câmera é a do CameraButton (ou o par da inspeção)", () => {
    expect(
      list(`grep -rlE 'capture=' src --include=*.tsx`).filter(
        (f) =>
          ![
            "src/components/camera-button.tsx",
            "src/components/photo-input.tsx",
            "src/components/inspection-product-card.tsx",
          ].includes(f),
      ),
    ).toEqual([]);
  });

  it("uma galeria só", () => {
    expect(list(`grep -rl 'data-gallery=' src --include=*.tsx`)).toEqual([
      "src/components/photo-gallery.tsx",
    ]);
  });
});
