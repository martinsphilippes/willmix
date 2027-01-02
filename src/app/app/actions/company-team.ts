"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getT } from "@/i18n/server";
import { errorTextFor } from "@/i18n/error-text";
import { loginLabel } from "@/lib/auth/login-id";
import { LOCALES } from "@/lib/db/schema";
import { errorCode, requireUser, run, runInPlace, str } from "./helpers";

/*
 * Usuários da empresa (dono, 19/12/2026; docs/EQUIPE_ACESSOS.md, seção 15):
 * o master do parceiro cria um login da mesma empresa. O serviço confere se
 * quem pede é o master. A senha volta só na resposta, para quem criou.
 */

const ERROR_PREFIXES = ["companyUsers.error", "catalog.error"];

export interface CompanyLoginState {
  ok: boolean;
  message: string | null;
  login: string | null;
  password: string | null;
  values: { login: string; name: string; locale: string } | null;
}

export async function createCompanyLoginAction(
  _prev: CompanyLoginState,
  form: FormData,
): Promise<CompanyLoginState> {
  const user = await requireUser();
  try {
    const { PORTAL_MIN_PASSWORD } =
      await import("@/lib/services/portal-access");
    if (str(form, "password").length < PORTAL_MIN_PASSWORD)
      throw new Error("user_password_short");
    const parsed = z
      .object({
        login: z.string().trim().min(3).max(254),
        name: z.string().trim().min(2).max(120),
        password: z.string().min(PORTAL_MIN_PASSWORD).max(128),
        locale: z.enum(LOCALES),
      })
      .parse({
        login: str(form, "login"),
        name: str(form, "name"),
        password: str(form, "password"),
        locale: str(form, "locale"),
      });
    const { createCompanyLogin } = await import("@/lib/services/company-team");
    const created = await createCompanyLogin(user, parsed);
    revalidatePath("/app/company-users");
    return {
      ok: true,
      message: null,
      login: loginLabel(created.email),
      password: parsed.password,
      values: null,
    };
  } catch (error) {
    const code = errorCode("/app/company-users", error);
    return {
      ok: false,
      message: errorTextFor(await getT(), code, ERROR_PREFIXES),
      login: null,
      password: null,
      values: {
        login: str(form, "login"),
        name: str(form, "name"),
        locale: str(form, "locale"),
      },
    };
  }
}

/** O master da agência autoriza um usuário a validar artes e fotos. */
export async function setArtValidatorAction(form: FormData) {
  const user = await requireUser();
  await runInPlace("/app/company-users", async () => {
    const { userId, on } = z
      .object({
        userId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/),
        on: z.enum(["0", "1"]),
      })
      .parse({ userId: str(form, "userId"), on: str(form, "on") });
    const { setArtValidator } = await import("@/lib/services/company-team");
    await setArtValidator(user, userId, on === "1");
  });
}

/** O master define as telas da pessoa e se ela faz ou só consulta. */
export async function setCompanyLoginAccessAction(form: FormData) {
  const user = await requireUser();
  await run("/app/company-users", async () => {
    const { userId, mode, screens } = z
      .object({
        userId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/),
        mode: z.enum(["act", "view"]),
        screens: z.array(z.string().max(40)).max(100),
      })
      .parse({
        userId: str(form, "userId"),
        mode: str(form, "mode"),
        screens: form.getAll("screen"),
      });
    const { setCompanyLoginAccess } =
      await import("@/lib/services/company-team");
    const saved = await setCompanyLoginAccess(user, userId, {
      screens,
      viewOnly: mode === "view",
    });
    return `/app/company-users?saved=access&who=${encodeURIComponent(saved.name)}`;
  });
}

export interface CompanyPasswordState {
  ok: boolean;
  message: string | null;
  login: string | null;
  password: string | null;
}

/** O master dá uma senha provisória nova a um usuário do time dele. */
export async function resetCompanyPasswordAction(
  _prev: CompanyPasswordState,
  form: FormData,
): Promise<CompanyPasswordState> {
  const user = await requireUser();
  try {
    const { PORTAL_MIN_PASSWORD } =
      await import("@/lib/services/portal-access");
    if (str(form, "password").length < PORTAL_MIN_PASSWORD)
      throw new Error("user_password_short");
    const parsed = z
      .object({
        userId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/),
        password: z.string().min(PORTAL_MIN_PASSWORD).max(128),
      })
      .parse({
        userId: str(form, "userId"),
        password: str(form, "password"),
      });
    const { resetCompanyLoginPassword } =
      await import("@/lib/services/company-team");
    const updated = await resetCompanyLoginPassword(
      user,
      parsed.userId,
      parsed.password,
    );
    revalidatePath("/app/company-users");
    return {
      ok: true,
      message: null,
      login: loginLabel(updated.email),
      password: parsed.password,
    };
  } catch (error) {
    const code = errorCode("/app/company-users", error);
    return {
      ok: false,
      message: errorTextFor(await getT(), code, ERROR_PREFIXES),
      login: null,
      password: null,
    };
  }
}
