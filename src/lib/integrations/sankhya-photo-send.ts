import "server-only";

import { getStore, type Product } from "@/lib/db";
import { keepSynced } from "@/lib/sankhya-pending";
import {
  callService,
  executeQuery,
  SankhyaError,
  uploadSessionFile,
} from "./sankhya-client";
import { fetchImage } from "./sankhya-images";
import { getSankhyaErpSettings } from "./sankhya-settings";

/*
 * Foto do portal para o Sankhya (dono, 22/12/2026; docs/SANKHYA.md, "Foto do
 * portal para o Sankhya"): a foto comercial aprovada substitui a "foto do
 * produto" (TGFPRO.IMAGEM). O arquivo sobe para a sessão do Sankhya e o
 * `CRUDServiceProvider.saveRecord` o grava na coluna. O caminho é da
 * comunidade de desenvolvedores, sem documentação oficial pelo gateway: por
 * isso só conta como enviado depois de ler a coluna de volta.
 */

const CODPROD = /^\d{1,12}$/;
const SESSION_KEY = "Produto_IMAGEM";
/** Lado maior e qualidade da cópia que vai ao Sankhya (sempre JPEG). */
const MAX_SIDE = 2000;

export type PhotoSendResult =
  | { state: "sent" }
  /** Sankhya desligado ou produto sem CODPROD: espera. */
  | { state: "waiting" }
  /** `lost`: o Sankhya tinha foto e ficou sem. */
  | { state: "failed"; detail: string; lost: boolean };

const errorText = (error: unknown) =>
  error instanceof SankhyaError
    ? `${error.code} ${error.detail}`
    : error instanceof Error
      ? error.message
      : String(error);

/** NUVERSAOIMG e se há foto agora, sem baixar a imagem. */
async function currentState(code: number) {
  const { rows } = await executeQuery(
    `SELECT NUVERSAOIMG, CASE WHEN IMAGEM IS NULL THEN 0 ELSE 1 END AS TEMFOTO FROM TGFPRO WHERE CODPROD = ${code}`,
  );
  const row = rows[0];
  if (!row) throw new Error(`CODPROD ${code} não achado no Sankhya`);
  const get = (name: string) => {
    const key = Object.keys(row).find((k) => k.toUpperCase() === name);
    return key ? row[key] : null;
  };
  const version = get("NUVERSAOIMG");
  return {
    version: version == null || version === "" ? null : String(version),
    has: Number(get("TEMFOTO")) === 1,
  };
}

export async function sendProductPhoto(
  productId: string,
  photoId: string,
): Promise<PhotoSendResult> {
  const store = getStore();
  const [product, photo] = await Promise.all([
    store.get("products", productId),
    store.get("product_photos", photoId),
  ]);
  if (!product || !photo)
    return {
      state: "failed",
      detail: "foto não achada no portal",
      lost: false,
    };
  const code = product.sankhyaCode?.trim() ?? "";
  const { sankhyaOn } = await import("@/lib/services/product-features");
  if (product.portalOnly || !CODPROD.test(code) || !(await sankhyaOn()))
    return { state: "waiting" };
  const codProd = Number(code);
  let hadPhoto = false;
  try {
    const doc = await store.get("documents", photo.documentId);
    const file = doc ? await store.getFile(doc.storageKey) : null;
    if (!file) throw new Error("arquivo da foto não achado no portal");
    const sharp = (await import("sharp")).default;
    const bytes = new Uint8Array(
      await sharp(Buffer.from(file.bytes))
        .rotate()
        .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 88 })
        .toBuffer(),
    );
    const before = await currentState(codProd);
    hadPhoto = before.has;
    await uploadSessionFile(SESSION_KEY, {
      bytes,
      name: `${code}.jpg`,
      mime: "image/jpeg",
    });
    await callService("CRUDServiceProvider.saveRecord", {
      dataSet: {
        rootEntity: "Produto",
        includePresentationFields: "N",
        dataRow: {
          key: { CODPROD: { $: code } },
          localFields: { IMAGEM: { $: `$file.session.key{${SESSION_KEY}}` } },
        },
        entity: { fieldset: { list: "CODPROD" } },
      },
    });
    // A prova: o que está lá agora é a foto enviada (ou outra versão dela, se
    // o Sankhya a regravar).
    const after = await fetchImage(codProd, "IMAGEM");
    if (!after.image)
      return {
        state: "failed",
        detail:
          "o Sankhya respondeu que gravou, mas o produto está sem foto lá",
        lost: before.has,
      };
    const same = Buffer.compare(
      Buffer.from(after.image.bytes),
      Buffer.from(bytes),
    );
    if (same !== 0 && after.version === before.version)
      return {
        state: "failed",
        detail: "o Sankhya respondeu que gravou, mas a foto lá não mudou",
        lost: false,
      };
    await adopt(product, photoId, before.version, after.version);
    return { state: "sent" };
  } catch (error) {
    console.error("[sankhya-photo] CODPROD", code, error);
    // Falha no meio: confere se a foto que havia continua lá.
    const now = hadPhoto ? await currentState(codProd).catch(() => null) : null;
    return {
      state: "failed",
      detail: errorText(error).slice(0, 500),
      lost: hadPhoto && now?.has === false,
    };
  }
}

/**
 * A foto do portal passa a ser a "foto do produto" da carga: a linha antiga,
 * que veio do Sankhya, sai do cadastro (como na carga; o arquivo fica) e a
 * próxima mudança feita no Sankhya substitui esta.
 */
async function adopt(
  product: Product,
  photoId: string,
  versionBefore: string | null,
  versionAfter: string | null,
) {
  const store = getStore();
  const state = product.sankhyaImages ?? null;
  const previous = state?.photos.IMAGEM;
  if (previous && previous !== photoId) {
    const old = await store.get("product_photos", previous);
    if (old && !old.isPrimary) await store.remove("product_photos", previous);
  }
  const { syncSince } = await getSankhyaErpSettings();
  await store.update("products", product.id, {
    sankhyaImages: {
      // Outra imagem mudou no Sankhya e ainda não veio: a versão antiga fica,
      // para a carga buscar tudo.
      version:
        !state || state.version !== versionBefore
          ? (state?.version ?? null)
          : versionAfter,
      photos: { ...(state?.photos ?? {}), IMAGEM: photoId },
      syncedAt: new Date().toISOString(),
    },
    ...keepSynced(product, syncSince ?? null),
  });
}
