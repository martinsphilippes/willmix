import "server-only";
import { getStore } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import {
  countryKey,
  listedPortsOf,
  parsePortList,
  portsByCountry,
} from "@/lib/ports";
import { getSettings, setRawSetting } from "@/lib/settings";

/*
 * Portos de embarque do país de um parceiro (dono, 23/11/2026): a lista
 * buscável da cotação do fornecedor e dos dados do pedido para o booking.
 * Vem do vínculo produto × fornecedor (só a coluna dos portos), que só muda
 * na carga do Sankhya.
 *
 * Desempenho (21/12/2026): o vínculo tem ~140 mil linhas (8 s para ler).
 * Guardamos só o resultado (país → portos), nesta instância e no banco
 * (`settings`, chave `ports.byCountry`), para a instância nova ler uma linha
 * pequena; uma leitura por vez, e a tela segue com a lista guardada enquanto
 * a nova corre por trás.
 */

const MEMORY_TTL_MS = 10 * 60 * 1000;
const STORED_TTL_MS = 6 * 60 * 60 * 1000;
const STORED_KEY = "ports.byCountry";

type Index = Record<string, string[]>;

let memory: { at: number; index: Index } | null = null;
let loading: Promise<Index | null> | null = null;

async function readStored(): Promise<{ at: number; index: Index } | null> {
  const [row] = await getStore().list("settings", {
    filter: { key: STORED_KEY },
    limit: 1,
  });
  const value = row?.value as { at?: number; index?: Index } | undefined;
  if (!value?.index || typeof value.at !== "number") return null;
  return { at: value.at, index: value.index };
}

async function rebuild(): Promise<Index | null> {
  const rows = await listColumns(getStore(), "product_suppliers", [
    "sankhyaPorts",
  ]);
  // Leitura vazia (falha passageira) não fica guardada.
  if (!rows.length) return null;
  const index = portsByCountry(rows);
  const at = Date.now();
  memory = { at, index };
  await setRawSetting(STORED_KEY, { at, index }).catch((error: unknown) =>
    console.error("[ports] guardar", error),
  );
  return index;
}

async function load(): Promise<Index | null> {
  const stored = await readStored().catch(() => null);
  if (stored) {
    memory = { at: Date.now(), index: stored.index };
    if (Date.now() - stored.at < STORED_TTL_MS) return stored.index;
    // Guardada há muito: a tela usa esta e a nova corre por trás.
    void rebuild().catch((error: unknown) =>
      console.error("[ports] refazer", error),
    );
    return stored.index;
  }
  return rebuild();
}

async function portIndex(): Promise<Index | null> {
  if (memory && Date.now() - memory.at < MEMORY_TTL_MS) return memory.index;
  if (!loading)
    loading = load()
      .catch((error: unknown) => {
        console.error("[ports]", error);
        return null;
      })
      .finally(() => {
        loading = null;
      });
  return memory ? memory.index : loading;
}

export async function supplierPortOptions(
  country: string | null | undefined,
): Promise<string[]> {
  if (!country?.trim()) return [];
  const key = countryKey(country);
  if (!key) return [];
  // A lista de embarque das Configurações (dono, 29/12/2026) vale para o país
  // que estiver nela; os outros seguem com os portos do Sankhya.
  const listed = listedPortsOf(
    parsePortList((await getSettings()).originPorts),
    country,
  );
  if (listed.length) return listed;
  return (await portIndex())?.[key] ?? [];
}
