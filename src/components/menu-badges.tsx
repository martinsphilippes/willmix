"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { MenuBadges } from "@/lib/nav-badges";

/*
 * Os balões do menu sempre em dia (dono, 23/12/2026; docs/FLOW_MENU.md,
 * "Balões do menu"). O layout traz os números da hora em que foi desenhado e
 * não é desenhado de novo numa navegação comum: quando a vez mudava por ação
 * de outra pessoa, o balão só aparecia ao recarregar. Como o sino, o menu
 * confere a cada navegação, ao voltar para a aba e a cada minuto com a aba
 * visível, com um intervalo mínimo entre as conferências (a conta é a das
 * Pendências). A ação da própria pessoa redesenha o layout, e aí valem os
 * números dele.
 */
const EVERY_MS = 60_000;
const MIN_GAP_MS = 10_000;

const Context = createContext<MenuBadges>({});

export const useMenuBadges = () => useContext(Context);

export function MenuBadgesProvider({
  initial,
  children,
}: {
  initial: MenuBadges;
  children: ReactNode;
}) {
  const [live, setLive] = useState(initial);
  const [seen, setSeen] = useState(initial);
  // O layout desenhado de novo traz outro objeto: valem os números dele.
  if (seen !== initial) {
    setSeen(initial);
    setLive(initial);
  }
  const pathname = usePathname();
  // O layout da vez: resposta pedida antes do novo desenho não vale mais.
  const current = useRef(initial);
  const lastAt = useRef(0);
  const busy = useRef(false);
  const waiting = useRef<number | null>(null);

  useEffect(() => {
    current.current = initial;
    lastAt.current = Date.now();
  }, [initial]);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (!alive || document.visibilityState === "hidden") return;
      const wait = busy.current
        ? 1_000
        : lastAt.current + MIN_GAP_MS - Date.now();
      if (wait > 0) {
        // Perto demais da última: confere quando o intervalo passar.
        waiting.current ??= window.setTimeout(() => {
          waiting.current = null;
          void check();
        }, wait);
        return;
      }
      busy.current = true;
      lastAt.current = Date.now();
      const asked = current.current;
      try {
        const res = await fetch("/api/menu/badges", { cache: "no-store" });
        if (!res.ok) return;
        const body = (await res.json()) as { badges?: MenuBadges | null };
        if (body.badges && asked === current.current) setLive(body.badges);
      } catch {
        // Sem conexão: confere de novo na próxima vez.
      } finally {
        busy.current = false;
      }
    };
    void check();
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    const timer = window.setInterval(check, EVERY_MS);
    return () => {
      alive = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.clearInterval(timer);
      if (waiting.current !== null) window.clearTimeout(waiting.current);
      waiting.current = null;
    };
  }, [pathname]);

  return <Context.Provider value={live}>{children}</Context.Provider>;
}
