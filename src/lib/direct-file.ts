/*
 * Arquivo que já subiu direto ao armazenamento e vai no formulário só com a
 * chave dele (docs/ARQUITETURA.md, "Envio de arquivo sempre direto", P9). A
 * Vercel corta o corpo da requisição em cerca de 4,5 MB; o campo de arquivo
 * leva então `wm-upload:<chave>:<nome>`, com o mesmo nome do campo, e a ação
 * lê os dois casos por `files`/`oneFile` (src/app/app/actions/helpers.ts).
 */

/** Chaves do armazenamento: letras, números, "_" e "-"; nada de "." ou "/". */
const VALUE = /^wm-upload:([A-Za-z0-9][A-Za-z0-9_-]{0,63})(?::([\s\S]*))?$/;

export function directFileValue(key: string, name = ""): string {
  return `wm-upload:${key}:${name}`;
}

/** O arquivo que já subiu (chave e nome escolhido); nulo quando é outra coisa. */
export function parseDirectFile(
  value: unknown,
): { key: string; name: string } | null {
  if (typeof value !== "string") return null;
  const m = VALUE.exec(value);
  if (!m) return null;
  const name = (m[2] ?? "")
    // Só o nome: sem pasta nem caractere de controle.
    .replace(/^[\s\S]*[\\/]/, "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(-200);
  return { key: m[1], name };
}
