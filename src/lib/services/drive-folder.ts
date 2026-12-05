import "server-only";

/*
 * Pasta do Google Drive pelo link (dono, 05/12/2026; docs/BOOKING.md,
 * "Importar vários books"): uma pasta compartilhada como "qualquer pessoa com
 * o link" é listada sem credencial pela visão embutida do Drive
 * (`embeddedfolderview`), e cada arquivo é baixado pelo endereço de download.
 * Sem compartilhamento, o Google devolve a página de login (HTML): erro
 * `drive_private`. Subpastas entram também (até 3 níveis), com o caminho no
 * nome mostrado.
 */

export class DriveFolderError extends Error {}

export interface DriveEntry {
  /** `drive:<id>` (arquivo) ou `gsheet:<id>` (Google Sheets). */
  ref: string;
  name: string;
}

const FOLDER_URL =
  /^https:\/\/drive\.google\.com\/(?:drive\/(?:u\/\d{1,3}\/)?folders\/|open\?id=)([A-Za-z0-9_-]{10,120})/;

/** Id da pasta num link do Drive; nulo quando o link não é de uma pasta. */
export function driveFolderId(url: string): string | null {
  const m = FOLDER_URL.exec(url.trim());
  return m ? m[1] : null;
}

const unescapeHtml = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

/**
 * As entradas da página da visão embutida: arquivo (`/file/d/<id>`), Google
 * Sheets (`/spreadsheets/d/<id>`) ou subpasta (`/folders/<id>`).
 */
export function parseFolderHtml(html: string): Array<{
  kind: "file" | "gsheet" | "folder";
  id: string;
  name: string;
}> {
  const out: Array<{
    kind: "file" | "gsheet" | "folder";
    id: string;
    name: string;
  }> = [];
  const parts = html.split('<div class="flip-entry"').slice(1);
  for (const part of parts) {
    const href = /<a href="([^"]+)"/.exec(part)?.[1] ?? "";
    const title = /<div class="flip-entry-title">([^<]*)<\/div>/.exec(
      part,
    )?.[1];
    if (title === undefined) continue;
    const name = unescapeHtml(title).trim();
    const folder = /\/folders\/([A-Za-z0-9_-]{10,120})/.exec(href);
    const sheet = /\/spreadsheets\/d\/([A-Za-z0-9_-]{10,120})/.exec(href);
    const file = /\/file\/d\/([A-Za-z0-9_-]{10,120})/.exec(href);
    if (folder) out.push({ kind: "folder", id: folder[1], name });
    else if (sheet) out.push({ kind: "gsheet", id: sheet[1], name });
    else if (file) out.push({ kind: "file", id: file[1], name });
  }
  return out;
}

export interface DriveFetchOptions {
  timeoutMs?: number;
  /** Para testes: substitui o `fetch` global. */
  fetchImpl?: typeof fetch;
}

async function fetchWithTimeout(
  url: string,
  options: DriveFetchOptions,
  timeoutMs: number,
) {
  const doFetch = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await doFetch(url, {
      redirect: "follow",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

const MAX_DEPTH = 3;
const MAX_ENTRIES = 2000;

/**
 * Os arquivos da pasta (e das subpastas, com o caminho "subpasta/arquivo"),
 * na ordem do Drive. Erros: `drive_url_invalid`, `drive_private`,
 * `drive_not_found`, `drive_fetch_failed` e `drive_empty`.
 */
export async function listDriveFolder(
  url: string,
  options: DriveFetchOptions = {},
): Promise<DriveEntry[]> {
  const root = driveFolderId(url);
  if (!root) throw new DriveFolderError("drive_url_invalid");
  const out: DriveEntry[] = [];
  const seen = new Set<string>();
  const walk = async (id: string, prefix: string, depth: number) => {
    if (seen.has(id) || out.length >= MAX_ENTRIES) return;
    seen.add(id);
    let response: Response;
    try {
      response = await fetchWithTimeout(
        `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(id)}`,
        options,
        options.timeoutMs ?? 30_000,
      );
    } catch {
      throw new DriveFolderError("drive_fetch_failed");
    }
    if (response.status === 404) throw new DriveFolderError("drive_not_found");
    if (
      response.status === 401 ||
      response.status === 403 ||
      /accounts\.google\.com/.test(response.url ?? "")
    )
      throw new DriveFolderError("drive_private");
    if (!response.ok) throw new DriveFolderError("drive_fetch_failed");
    const html = await response.text();
    if (!html.includes("flip-entries")) {
      // A visão embutida sem a lista é o login ou uma página de erro.
      throw new DriveFolderError(
        depth === 0 ? "drive_private" : "drive_fetch_failed",
      );
    }
    for (const entry of parseFolderHtml(html)) {
      if (out.length >= MAX_ENTRIES) break;
      if (entry.kind === "folder") {
        if (depth < MAX_DEPTH)
          await walk(entry.id, `${prefix}${entry.name}/`, depth + 1);
        continue;
      }
      out.push({
        ref: `${entry.kind === "gsheet" ? "gsheet" : "drive"}:${entry.id}`,
        name: `${prefix}${entry.name}`,
      });
    }
  };
  await walk(root, "", 0);
  if (!out.length) throw new DriveFolderError("drive_empty");
  return out;
}

/**
 * Baixa um arquivo da pasta compartilhada. Erros: `drive_private`,
 * `drive_fetch_failed` e `too_large`.
 */
export async function downloadDriveFile(
  id: string,
  options: DriveFetchOptions & { maxBytes?: number } = {},
): Promise<Uint8Array> {
  const maxBytes = options.maxBytes ?? 250_000_000;
  let response: Response;
  try {
    response = await fetchWithTimeout(
      `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`,
      options,
      options.timeoutMs ?? 180_000,
    );
  } catch {
    throw new DriveFolderError("drive_fetch_failed");
  }
  if (
    response.status === 401 ||
    response.status === 403 ||
    /accounts\.google\.com/.test(response.url ?? "")
  )
    throw new DriveFolderError("drive_private");
  if (!response.ok) throw new DriveFolderError("drive_fetch_failed");
  const type = (response.headers.get("content-type") ?? "").toLowerCase();
  // Página HTML no lugar do arquivo: login ou aviso do Drive.
  if (type.startsWith("text/html")) throw new DriveFolderError("drive_private");
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > maxBytes) throw new DriveFolderError("too_large");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > maxBytes) throw new DriveFolderError("too_large");
  if (!bytes.length) throw new DriveFolderError("drive_fetch_failed");
  return bytes;
}
