"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isProfileView } from "@/lib/auth/profile-view";
import {
  canSeeTrainingPreview,
  TRAINING_COURSE_IDS,
  TRAINING_PATH,
  type TrainingCourseId,
} from "@/lib/training";
import { requireUser } from "./helpers";

/*
 * Cursos liberados a mais (dono, 15/12/2026; docs/TRAINING.md, seção 7.3):
 * os administradores e o Well liberam cursos para uma pessoa ou para um
 * perfil inteiro (papel ou função), além da regra do papel. Grava na chave
 * `training.grants` de `settings`.
 */

const PANEL = `${TRAINING_PATH}/panel`;

const grantSchema = z.object({
  target: z.enum(["user", "profile"]),
  key: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^(role:|fn:)?[A-Za-z0-9_.@-]+$/),
  courses: z.array(z.enum(TRAINING_COURSE_IDS)).max(TRAINING_COURSE_IDS.length),
});

/** Troca os cursos liberados a mais de uma pessoa ou de um perfil (vazio = tira). */
export async function saveTrainingGrantAction(form: FormData) {
  const user = await requireUser();
  if (!canSeeTrainingPreview(user) || isProfileView(user))
    redirect(`${PANEL}?error=forbidden`);
  const parsed = grantSchema.safeParse({
    target: form.get("target"),
    key: form.get("key"),
    courses: form.getAll("course"),
  });
  if (!parsed.success) redirect(`${PANEL}?error=invalid#grants`);
  const { target, key, courses } = parsed.data;
  if (target === "profile" && !/^(role|fn):/.test(key))
    redirect(`${PANEL}?error=invalid#grants`);
  const { loadTrainingGrants, saveTrainingGrants } =
    await import("@/lib/services/training");
  const grants = await loadTrainingGrants();
  const map = target === "user" ? grants.users : grants.profiles;
  const unique = [...new Set(courses)] as TrainingCourseId[];
  if (unique.length) map[key] = unique;
  else delete map[key];
  await saveTrainingGrants(grants);
  const { audit } = await import("@/lib/services/audit");
  await audit(
    user,
    "training.grants",
    "settings",
    "training.grants",
    `Treinamento: ${target === "user" ? "pessoa" : "perfil"} ${key} → ${
      unique.join(", ") || "sem cursos a mais"
    }`,
  );
  revalidatePath(TRAINING_PATH);
  redirect(`${PANEL}?saved=1#grants`);
}
