"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isStepScreenPath } from "@/lib/step-touch";

/*
 * 1º acesso do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md): a cada tela
 * aberta (também na navegação dentro do portal, em que o layout não é
 * desenhado de novo), avisa o servidor quando é uma tela de atividade de um
 * passo (`STEP_SCREENS`). O servidor grava só a 1ª vez de cada login; aqui
 * o aviso sai uma vez por endereço nesta aba.
 */
export function StepTouchBeacon() {
  const pathname = usePathname();
  const params = useSearchParams();
  const sent = useRef(new Set<string>());
  const search = params?.toString() ?? "";

  useEffect(() => {
    if (!pathname || !isStepScreenPath(pathname)) return;
    const key = `${pathname}?${search}`;
    if (sent.current.has(key)) return;
    sent.current.add(key);
    void fetch("/api/step-touch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname, search }),
      keepalive: true,
      cache: "no-store",
    }).catch(() => {
      // Sem conexão: a próxima abertura da tela avisa.
      sent.current.delete(key);
    });
  }, [pathname, search]);

  return null;
}
