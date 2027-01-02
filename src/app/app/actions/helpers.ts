import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z, ZodError } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import type { User } from "@/lib/db";
import { parseDirectFile } from "@/lib/direct-file";
import {
  FORM_ACTION_INITIAL,
  type FormActionState,
} from "@/lib/form-action-state";

/*
 * Utilitários compartilhados pelas Server Actions (src/app/app/actions.ts e
 * src/app/app/actions/*.ts). Este arquivo NÃO é "use server": só ajuda.
 */

/**
 * O login da ação. Quem só consulta (o master da empresa parceira marcou;
 * docs/EQUIPE_ACESSOS.md, seção 15) não grava: volta à tela com o motivo.
 * `consult`: a ação só lê ou é da própria pessoa (abrir a conversa, marcar
 * como lido, trocar a senha) e vale também para quem só consulta.
 */
export async function requireUser(
  options: { consult?: boolean } = {},
): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.viewOnly && !options.consult)
    redirect(withQuery(await pageOfAction(), "error", "view_only"));
  return user;
}

/** A tela de onde a ação veio (só endereço do portal). */
async function pageOfAction(): Promise<string> {
  try {
    const { headers } = await import("next/headers");
    const from = new URL((await headers()).get("referer") ?? "");
    if (/^\/app(\/|$)/.test(from.pathname)) return from.pathname + from.search;
  } catch {
    // Sem o endereço de origem: o início.
  }
  return "/app";
}

/**
 * Tela do passo do menu de onde a ação veio (docs/FLOW_MENU.md): só
 * /app/flow/<bloco>/<passo> ou /app/flow/<bloco>/<passo>/<pedido> (o pedido
 * no passo), este com ?item=<item do pedido> opcional (o produto da linha,
 * na Certificação); qualquer outra coisa é ignorada (volta ao pedido).
 */
export function flowReturnTo(form: FormData): string | null {
  const v = form.get("returnTo");
  return typeof v === "string" &&
    /^\/app\/flow\/[a-z-]{1,40}\/[a-z-]{1,40}(\/[A-Za-z0-9_-]{1,64}(\?item=[A-Za-z0-9_-]{1,64})?)?$/.test(
      v.trim(),
    )
    ? v.trim()
    : null;
}

export function str(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function num(form: FormData, key: string) {
  const v = str(form, key).replace(",", ".");
  return v === "" ? null : Number(v);
}

/**
 * Fotos que o navegador já subiu direto ao armazenamento (lote grande demais
 * para a requisição): ids no formato do armazenamento, no máximo 12 por envio.
 */
export function uploadedPhotoKeys(form: FormData): string[] {
  const keys = form
    .getAll("uploadedPhotoId")
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    // Ids do armazenamento: letras, números, "_" e "-"; nada de "." ou "/".
    .filter((v) => /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(v));
  // Sem repetir: a mesma foto não vira dois documentos do mesmo arquivo.
  return [...new Set(keys)].slice(0, 12);
}

/**
 * Arquivos enviados num campo (ignora vazios): os que vieram na requisição e
 * os grandes, que o navegador já subiu direto ao armazenamento (`FileField`;
 * docs/ARQUITETURA.md, "Envio de arquivo sempre direto", padrão P9).
 */
export async function files(form: FormData, key: string): Promise<File[]> {
  const list: File[] = [];
  for (const value of form.getAll(key)) {
    if (value instanceof File) {
      if (value.size > 0) list.push(value);
      continue;
    }
    const stored = parseDirectFile(value);
    if (stored) {
      const { takeUploadedFile } = await import("@/lib/services/documents");
      list.push(await takeUploadedFile(stored.key, stored.name));
    }
  }
  return list;
}

/** O arquivo de um campo que aceita um só; nulo sem arquivo. */
export async function oneFile(
  form: FormData,
  key: string,
): Promise<File | null> {
  return (await files(form, key))[0] ?? null;
}

/**
 * Formulário lido por quem não espera o armazenamento (os anexos de cada
 * produto da solicitação): troca antes cada chave pelo arquivo dela.
 */
export async function resolveUploads(form: FormData): Promise<void> {
  const names = new Set(
    [...form.entries()].filter(([, v]) => parseDirectFile(v)).map(([k]) => k),
  );
  for (const name of names) {
    const list = await files(form, name);
    form.delete(name);
    for (const file of list) form.append(name, file);
  }
}

const ERROR_CODE = /^[a-z][a-z0-9_]{1,59}$/;

/**
 * Só códigos (snake_case) vão para a tela; falha técnica vira "unexpected" e o
 * detalhe fica no log do servidor.
 */
export function errorCode(back: string, error: unknown) {
  const code =
    error instanceof ZodError
      ? "invalid_input"
      : error instanceof Error && ERROR_CODE.test(error.message)
        ? error.message
        : error instanceof Error &&
            (/unknown attribute|missing required attribute/i.test(
              error.message,
            ) ||
              /^(table|collection) with the requested id\b.*could not be found/i.test(
                error.message,
              ) ||
              [
                "table_not_found",
                "collection_not_found",
                "column_not_found",
                "attribute_not_found",
              ].includes(String((error as { type?: unknown }).type ?? "")))
          ? // Coluna ou tabela nova ainda não publicada no banco (esquema desatualizado).
            "schema_outdated"
          : "unexpected";
  if (code === "unexpected") console.error("[action]", back, error);
  return code.slice(0, 60);
}

/**
 * Nomes dos campos que a validação recusou, quando se sabe (objeto validado
 * com zod ou campo lido com `field()`): a tela aponta e leva até cada um, em
 * vez de só "algum campo tem valor inválido".
 */
export function invalidFieldNames(error: unknown): string[] {
  if (!(error instanceof ZodError)) return [];
  const names = error.issues
    .map((issue) => issue.path[0])
    .filter(
      (k): k is string =>
        typeof k === "string" && /^[A-Za-z][A-Za-z0-9_.]{0,59}$/.test(k),
    );
  return [...new Set(names)].slice(0, 20);
}

/**
 * Um campo do formulário validado com zod; a recusa leva o nome do campo
 * (a tela diz qual é), como a validação de um objeto.
 */
export function field<T>(form: FormData, key: string, schema: z.ZodType<T>): T {
  return named(key, schema, str(form, key));
}

/**
 * Um campo de data (AAAA-MM-DD) → ISO ao meio-dia UTC, para o dia ser o mesmo
 * em qualquer fuso; vazio → null. Data que não existe diz qual campo recusou.
 */
export function dateField(form: FormData, key: string): string | null {
  const v = str(form, key);
  if (!v) return null;
  const at = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T12:00:00.000Z` : v);
  field(
    form,
    key,
    z.string().refine(() => !Number.isNaN(at.getTime())),
  );
  return at.toISOString();
}

/** O mesmo, com o número já lido (`num`: vírgula ou ponto; vazio = nulo). */
export function fieldNumber<T>(
  form: FormData,
  key: string,
  schema: z.ZodType<T>,
): T {
  return named(key, schema, num(form, key));
}

function named<T>(key: string, schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new ZodError(
    result.error.issues.map((issue) => ({
      ...issue,
      path: [key, ...issue.path],
    })),
  );
}

function withError(back: string, code: string, fields: string[] = []) {
  const url = new URL(back, "http://x");
  url.searchParams.set("error", code);
  if (fields.length) url.searchParams.set("fields", fields.join(","));
  // Cada recusa remonta o aviso, leva de novo ao campo e devolve o que foi
  // digitado (FormKeeper), também na segunda vez com o mesmo erro.
  url.searchParams.set("at", String(Date.now()));
  // Mantém a âncora (ex.: #photos): o aviso aparece onde a pessoa está.
  return url.pathname + url.search + url.hash;
}

/** Executa a ação e volta para `back` com ?error=<código> em caso de falha. */
export async function run(back: string, fn: () => Promise<string | void>) {
  let target = back;
  try {
    const result = await fn();
    if (result) target = result;
  } catch (error) {
    target = withError(back, errorCode(back, error), invalidFieldNames(error));
  }
  revalidatePath("/app", "layout");
  redirect(target);
}

/**
 * Executa a ação de um formulário que fica na tela (`ActionForm`): com erro,
 * devolve o código (a página não recarrega e o que foi digitado fica nos
 * campos); dando certo, vai para o destino de sempre, como `run`.
 */
export async function runState(
  back: string,
  fn: () => Promise<string | void>,
): Promise<FormActionState> {
  let target = back;
  try {
    const result = await fn();
    if (result) target = result;
  } catch (error) {
    return {
      error: errorCode(back, error),
      fields: invalidFieldNames(error),
      at: Date.now(),
    };
  }
  revalidatePath("/app", "layout");
  redirect(target);
}

/**
 * Executa a ação e fica na mesma tela: a página é atualizada no lugar, sem
 * navegar, e o que o usuário digitou em outros formulários não se perde (ex.:
 * foto da ficha enquanto os campos ainda não foram salvos). Só o erro volta
 * para `back` com ?error=<código>.
 */
export async function runInPlace(back: string, fn: () => Promise<void>) {
  let failed: string | null = null;
  try {
    await fn();
  } catch (error) {
    failed = withError(back, errorCode(back, error), invalidFieldNames(error));
  }
  revalidatePath("/app", "layout");
  if (failed) redirect(failed);
}

/**
 * O `ActionForm` que grava sem sair da lista (caixa de edição da linha): com
 * erro, devolve o código, como `runState`; dando certo, a página é atualizada
 * no lugar e o filtro, a ordem e a página da tabela ficam.
 */
export async function runStateInPlace(
  back: string,
  fn: () => Promise<void>,
): Promise<FormActionState> {
  try {
    await fn();
  } catch (error) {
    return {
      error: errorCode(back, error),
      fields: invalidFieldNames(error),
      at: Date.now(),
    };
  }
  revalidatePath("/app", "layout");
  return FORM_ACTION_INITIAL;
}

/** Acrescenta ?chave=valor a um caminho do portal, antes da âncora (#...). */
export function withQuery(target: string, key: string, value: string): string {
  const url = new URL(target, "http://x");
  url.searchParams.set(key, value);
  return url.pathname + url.search + url.hash;
}
