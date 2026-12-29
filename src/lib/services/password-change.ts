import "server-only";

import { getStore, type User } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { newPasswordError, type PasswordError } from "@/lib/password-rules";
import { audit } from "./audit";

/*
 * Troca da própria senha. Serve ao primeiro acesso de um login criado com
 * senha provisória (`users.mustChangePassword`): enquanto a marca existir, o
 * portal só mostra esta troca (src/app/app/layout.tsx). Também é a tela
 * "Trocar senha" de qualquer login (/app/password).
 *
 * A senha nunca é registrada: a auditoria guarda só que houve troca.
 */

export class PasswordChangeError extends Error {
  constructor(public code: PasswordError) {
    super(code);
  }
}

export async function changeOwnPassword(
  user: User,
  input: { current: string; next: string; confirm: string },
): Promise<void> {
  const invalid = newPasswordError(input);
  if (invalid) throw new PasswordChangeError(invalid);
  const store = getStore();

  if (store.mode === "memory") {
    if (!verifyPassword(input.current, user.passwordHash))
      throw new PasswordChangeError("password_wrong");
    await store.update("users", user.id, {
      passwordHash: hashPassword(input.next),
      ...(user.mustChangePassword ? { mustChangePassword: false } : {}),
    });
  } else {
    // Supabase Auth: o login confere a senha atual e autoriza a nova.
    const { supabaseChangePassword } = await import("@/lib/auth/supabase-auth");
    const result = await supabaseChangePassword(
      user.email,
      input.current,
      input.next,
    );
    if (result === "wrong") throw new PasswordChangeError("password_wrong");
    if (result === "weak") throw new PasswordChangeError("password_short");
    if (user.mustChangePassword)
      await store.update("users", user.id, { mustChangePassword: false });
  }
  await audit(user, "user.password_change", "user", user.id, user.email);
}

/**
 * Primeiro acesso: seguir com a senha provisória, sem trocar (pedido do dono,
 * 14/11/2026). Tira a marca, então o portal abre normalmente; a senha não
 * muda e a troca continua em "Trocar senha" (menu da conta). Fica na
 * auditoria, para o administrador saber quem seguiu sem trocar.
 */
export async function skipPasswordChange(user: User): Promise<void> {
  if (!user.mustChangePassword) return;
  await getStore().update("users", user.id, { mustChangePassword: false });
  await audit(
    user,
    "user.password_change_skipped",
    "user",
    user.id,
    user.email,
  );
}
