import "server-only";

import { dataDir, dataMode, supabaseEnv } from "@/lib/env";
import { CachedStore } from "./cached-store";
import { MemoryStore } from "./memory-store";
import { SupabaseStore } from "./supabase-store";
import type { Store } from "./store";

const globalRef = globalThis as unknown as { __wellmixStore?: Store };

/** Store único por processo (o dev server do Next recarrega módulos; o global evita reabrir). */
export function getStore(): Store {
  if (globalRef.__wellmixStore) return globalRef.__wellmixStore;
  if (dataMode() === "supabase") {
    const env = supabaseEnv();
    if (!env)
      throw new Error(
        "O banco (Supabase) exige SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.",
      );
    globalRef.__wellmixStore = new CachedStore(
      new SupabaseStore(env.url, env.key),
    );
  } else {
    globalRef.__wellmixStore = new CachedStore(new MemoryStore(dataDir()));
  }
  return globalRef.__wellmixStore;
}

export type { Store } from "./store";
export * from "./schema";
