import "server-only";

import {
  getStore,
  type IdentityManual,
  type Product,
  type User,
} from "@/lib/db";
import { isSchemaMissing } from "@/lib/db/errors";
import { isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { sameRegistryName } from "@/lib/sankhya-registry";
import { audit } from "./audit";
import { workFileHref, type WorkRef } from "./product-work-material";

/*
 * Manuais de identidade visual (dono, 30/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Manuais de identidade visual"): o nível acima dos layouts de embalagem.
 * Só no portal: o Sankhya não tem este cadastro. Um layout fica em um manual
 * só. Quem abre a tela Manuais e layouts (o Marketing) cadastra.
 */

export class IdentityManualError extends Error {}

function assertManage(user: User) {
  if (!isWellmix(user)) throw new IdentityManualError("forbidden");
  assertScreen(user, "visualIdentity");
}

/** Os manuais, por nome. */
export async function listManuals(): Promise<IdentityManual[]> {
  try {
    const rows = await getStore().list("identity_manuals");
    return rows.sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    // Tabela ainda não publicada no banco: nenhum manual.
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

async function found(id: string): Promise<IdentityManual> {
  const row = await getStore().get("identity_manuals", id);
  if (!row) throw new IdentityManualError("identity_not_found");
  return row;
}

/** Cria ou altera o manual; sem arquivo novo, o atual fica. */
export async function saveManual(
  user: User,
  input: { id: string | null; name: string; file: File | null },
): Promise<IdentityManual> {
  assertManage(user);
  const name = input.name.replace(/\s+/g, " ").trim().slice(0, 120);
  if (!name) throw new IdentityManualError("identity_name_required");
  const before = input.id ? await found(input.id) : null;
  const all = await listManuals();
  if (all.some((m) => m.id !== before?.id && sameRegistryName(m.name, name)))
    throw new IdentityManualError("identity_name_taken");
  let documentId = before?.documentId ?? null;
  if (input.file) {
    if (
      !input.file.type.toLowerCase().startsWith("application/pdf") &&
      !/\.pdf$/i.test(input.file.name)
    )
      throw new IdentityManualError("identity_file_pdf");
    const { uploadDocument } = await import("./documents");
    // O arquivo anterior fica guardado (nada é apagado).
    documentId = (
      await uploadDocument(user, input.file, {
        type: "manual",
        visibility: "internal",
      })
    ).id;
  }
  const store = getStore();
  const patch = { name, documentId, updatedByUserId: user.id };
  const row = before
    ? await store.update("identity_manuals", before.id, patch)
    : await store.create("identity_manuals", {
        ...patch,
        layoutCodes: [],
        createdByUserId: user.id,
      });
  await audit(
    user,
    before ? "identity_manual.update" : "identity_manual.create",
    "identity_manual",
    row.id,
    `Manual de identidade visual ${before ? "alterado" : "criado"}: ${name}`,
    before ? { name: before.name, documentId: before.documentId } : null,
    { name, documentId },
  );
  return row;
}

/** Põe o layout em um manual (e tira do anterior); nulo: sem manual. */
export async function moveLayout(
  user: User,
  layoutCode: string,
  manualId: string | null,
): Promise<void> {
  assertManage(user);
  const target = manualId ? await found(manualId) : null;
  const store = getStore();
  const all = await listManuals();
  const from = all.filter((m) => m.layoutCodes?.includes(layoutCode));
  if (target && !target.layoutCodes?.includes(layoutCode))
    await store.update("identity_manuals", target.id, {
      layoutCodes: [...(target.layoutCodes ?? []), layoutCode],
      updatedByUserId: user.id,
    });
  for (const m of from)
    if (m.id !== target?.id)
      await store.update("identity_manuals", m.id, {
        layoutCodes: m.layoutCodes!.filter((c) => c !== layoutCode),
        updatedByUserId: user.id,
      });
  await audit(
    user,
    "identity_manual.layout",
    "identity_manual",
    target?.id ?? from[0]?.id ?? layoutCode,
    `Layout ${layoutCode}: ${target ? `no manual ${target.name}` : "sem manual"}`,
    { manuals: from.map((m) => m.name) },
    { manual: target?.name ?? null },
  );
}

/** O layout do portal ganhou o código do Sankhya: troca o id por ele. */
export async function layoutGotCode(id: string, code: string): Promise<void> {
  const store = getStore();
  for (const m of await listManuals())
    if (m.layoutCodes?.includes(id))
      await store.update("identity_manuals", m.id, {
        layoutCodes: [
          ...new Set(m.layoutCodes.map((c) => (c === id ? code : c))),
        ],
      });
}

/** Exclui o manual (os layouts continuam no Sankhya, sem manual). */
export async function removeManual(user: User, id: string): Promise<void> {
  assertManage(user);
  const row = await found(id);
  await getStore().remove("identity_manuals", id);
  await audit(
    user,
    "identity_manual.remove",
    "identity_manual",
    id,
    `Manual de identidade visual excluído: ${row.name}`,
    {
      name: row.name,
      documentId: row.documentId,
      layoutCodes: row.layoutCodes,
    },
    null,
  );
}

export interface ProductManual {
  name: string;
  layout: string;
  href: string | null;
}

/**
 * O manual do layout do produto, para a agência (dono, 30/12/2026): o layout
 * é o do Cadastrar produto mais recente dele ou, sem ele, o da ficha ou o do
 * Sankhya; o
 * arquivo abre pelo trabalho (`?work=`), como as fotos. Nulo: produto sem layout ou layout sem manual.
 */
export async function productManual(
  product: Pick<Product, "id"> & Partial<Product>,
  work: WorkRef,
): Promise<ProductManual | null> {
  try {
    const requests = await getStore().list("supplier_requests", {
      filter: { productId: product.id },
    });
    const values = requests
      .filter((r) => r.registration?.values?.packageLayout)
      .sort((a, b) =>
        (b.registration!.savedAt ?? "").localeCompare(
          a.registration!.savedAt ?? "",
        ),
      )[0]?.registration?.values;
    let code = values?.packageLayout;
    let layout = values?.["packageLayout:name"];
    if (!code && product.packageLayoutCode) {
      code = product.packageLayoutCode;
      layout = product.packageLayoutName ?? undefined;
    }
    if (!code && product.sankhyaCode) {
      const { sankhyaLayout } = await import("./service-order");
      const found = await sankhyaLayout(product as Product);
      code = found?.code;
      layout = found?.name;
    }
    if (!code) return null;
    const manual = (await listManuals()).find((m) =>
      m.layoutCodes?.includes(code),
    );
    if (!manual) return null;
    return {
      name: manual.name,
      layout: layout || code,
      href: manual.documentId ? workFileHref(work, manual.documentId) : null,
    };
  } catch (error) {
    // Sem o manual, o trabalho continua (como as fotos do produto).
    console.error("productManual", product.id, error);
    return null;
  }
}
