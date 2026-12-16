"use client";

import { useEffect } from "react";
import { authLinkTarget } from "@/lib/auth-link";

/**
 * Leva o link do Supabase (convite, definir a senha) para /login/reset, de
 * qualquer página em que ele tenha caído (regra em `src/lib/auth-link.ts`).
 */
export function AuthLinkRedirect() {
  useEffect(() => {
    const target = authLinkTarget(
      window.location.pathname,
      window.location.hash,
    );
    if (target) window.location.replace(target);
  }, []);
  return null;
}
