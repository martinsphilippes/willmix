"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { VIEW_COOKIE } from "@/lib/auth/profile-view";
import { isAdmin } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { str } from "./helpers";

/*
 * Visão por perfil (docs/PROFILE_VIEW.md): a chave da barra vermelha. Só o
 * administrador (o login de verdade, não a lente) troca. Vazio volta à visão
 * dele. Depois da troca, o Início: a tela aberta pode não existir no perfil.
 */
const KEY = z
  .string()
  .regex(/^(fn|role|type):[A-Za-z0-9_-]{1,64}$/)
  .or(z.literal(""));

export async function setProfileViewAction(form: FormData) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isAdmin(user)) redirect("/app");
  const parsed = KEY.safeParse(str(form, "profile"));
  const jar = await cookies();
  if (!parsed.success || !parsed.data) jar.delete(VIEW_COOKIE);
  else
    jar.set(VIEW_COOKIE, parsed.data, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
  revalidatePath("/app", "layout");
  redirect("/app");
}
