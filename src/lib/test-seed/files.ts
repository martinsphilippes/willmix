/*
 * Arquivos da carga de teste (docs/CARGA_TESTE.md): um só de cada tipo, com
 * chave fixa. Todas as linhas de `documents` do retrato apontam para eles; a
 * restauração os grava de novo e a limpeza nunca os apaga.
 */
export const TEST_FILE_KEYS = {
  png: "7e57e57e-0000-4000-8000-000000000001",
  pdf: "7e57e57e-0000-4000-8000-000000000002",
  webm: "7e57e57e-0000-4000-8000-000000000003",
  xlsx: "7e57e57e-0000-4000-8000-000000000004",
} as const;

export type TestFileKind = keyof typeof TEST_FILE_KEYS;

export const TEST_FILE_MIME: Record<TestFileKind, string> = {
  png: "image/png",
  pdf: "application/pdf",
  webm: "video/webm",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

const KEYS: ReadonlySet<string> = new Set(Object.values(TEST_FILE_KEYS));

/** O arquivo é um dos fixos da carga (vários registros usam o mesmo)? */
export const isSharedTestFile = (key: string) => KEYS.has(key);

export const testFileKindOf = (mime: string): TestFileKind =>
  mime.startsWith("image/")
    ? "png"
    : mime.startsWith("video/")
      ? "webm"
      : mime.includes("sheet") || mime.includes("excel")
        ? "xlsx"
        : "pdf";
