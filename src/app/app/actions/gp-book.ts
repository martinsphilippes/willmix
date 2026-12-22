"use server";

import { z } from "zod";
import { SHEET_CURRENCIES, SHEET_INCOTERMS } from "@/lib/db/schema";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { parseNumberInput } from "@/lib/number-input";
import { requireUser, run, str, withQuery, field, oneFile } from "./helpers";

/*
 * Book do GP (dono, 18/12/2026; docs/GP_BOOK.md): o aceite do Supplier
 * convidado, a arte do item, a conversa GP ↔ Fornecedor (sem nomes), a
 * validação da amostra pelo GP e o "Convidar de novo" da Wellmix. O serviço
 * (`src/lib/services/gp-book.ts`) confere quem pode cada coisa.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

const gpPage = (lotId: string) => `/app/booking/gp/${lotId}`;

function lotIdOf(form: FormData) {
  const raw = str(form, "lotId");
  return ID.safeParse(raw).success ? raw : null;
}

/** "Enviar aos Suppliers": a Wellmix concluiu o book dos produtos novos. */
export async function sendDemandBookAction(form: FormData) {
  const user = await requireUser();
  const lotId = lotIdOf(form);
  const back = lotId ? `/app/booking/lots/${lotId}` : "/app/booking";
  await run(back, async () => {
    if (!lotId || !isWellmix(user)) throw new ForbiddenError();
    assertScreen(user, "booking");
    const { sendDemandBook } = await import("@/lib/services/demand-book");
    await sendDemandBook(user, lotId);
    return `${withQuery(back, "gp", "sent")}#book-gp`;
  });
}

/** O Supplier convidado dá o aceite (com o preço de cada item) ou recusa. */
export async function answerGpOfferAction(form: FormData) {
  const user = await requireUser();
  const lotId = lotIdOf(form);
  const back = lotId ? gpPage(lotId) : "/app/booking";
  await run(back, async () => {
    if (!lotId || isWellmix(user)) throw new ForbiddenError();
    assertScreen(user, "booking");
    const decision = field(form, "decision", z.enum(["accept", "decline"]));
    const prices: Record<string, number> = {};
    for (const [key, value] of form.entries()) {
      if (!key.startsWith("price.") || typeof value !== "string") continue;
      const id = key.slice(6);
      if (!ID.safeParse(id).success) continue;
      const n = parseNumberInput(value);
      if (n !== null && Number.isFinite(n) && n > 0) prices[id] = n;
    }
    const { answerGpOffer } = await import("@/lib/services/gp-book");
    await answerGpOffer(user, lotId, {
      accept: decision === "accept",
      declared: str(form, "declared") === "1",
      currency: z
        .enum(SHEET_CURRENCIES)
        .nullable()
        .parse(str(form, "currency") || null),
      incoterm: z
        .enum(SHEET_INCOTERMS)
        .nullable()
        .parse(str(form, "incoterm") || null),
      prices,
      note: str(form, "note").slice(0, 1000) || null,
    });
    return withQuery(back, "saved", decision);
  });
}

/** O GP sobe a arte de um item do book que ainda preenche. */
export async function setGpItemArtAction(form: FormData) {
  const user = await requireUser();
  const lotId = lotIdOf(form);
  const back = lotId ? `/app/booking/lots/${lotId}` : "/app/booking";
  await run(back, async () => {
    const itemId = ID.parse(str(form, "itemId"));
    const file = await oneFile(form, "art");
    const { GpBookError, setGpItemArt } =
      await import("@/lib/services/gp-book");
    if (!file) throw new GpBookError("gp_art_required");
    await setGpItemArt(user, itemId, file);
    return `${back}#arte`;
  });
}

/**
 * O GP indica (ou tira) o Supplier e a fábrica dele no book que preenche
 * (dono, 19/12/2026; docs/GP_BOOK.md, seção 6). Opcional.
 */
export async function setGpIndicationAction(form: FormData) {
  const user = await requireUser();
  const lotId = lotIdOf(form);
  const back = lotId ? `/app/booking/lots/${lotId}` : "/app/booking";
  await run(back, async () => {
    if (!lotId || isWellmix(user)) throw new ForbiddenError();
    assertScreen(user, "booking");
    const text = z.string().max(200);
    const input = z
      .object({
        supplierName: text,
        supplierEmail: text,
        supplierContact: text,
        supplierCountry: text,
        factoryName: text,
        factoryCountry: text,
      })
      .parse({
        supplierName: str(form, "supplierName"),
        supplierEmail: str(form, "supplierEmail"),
        supplierContact: str(form, "supplierContact"),
        supplierCountry: str(form, "supplierCountry"),
        factoryName: str(form, "factoryName"),
        factoryCountry: str(form, "factoryCountry"),
      });
    const { setGpIndication } = await import("@/lib/services/gp-book");
    await setGpIndication(user, lotId, input);
    return `${withQuery(back, "indication", "saved")}#indicacao`;
  });
}

/** Mensagem na conversa do book do GP (GP ↔ Fornecedor). */
export async function postGpChatAction(form: FormData) {
  const user = await requireUser();
  const lotId = lotIdOf(form);
  const back = lotId ? gpPage(lotId) : "/app/booking";
  await run(back, async () => {
    const offerId = ID.parse(str(form, "offerId"));
    const { postGpChat } = await import("@/lib/services/gp-book");
    await postGpChat(user, offerId, str(form, "body"));
    return `${back}#conversa`;
  });
}

/** O GP valida a amostra de um item do book dele (aprova ou reprova). */
export async function reviewGpSamplingAction(form: FormData) {
  const user = await requireUser();
  const lotId = lotIdOf(form);
  const back = lotId ? gpPage(lotId) : "/app/booking";
  await run(back, async () => {
    const requestId = ID.parse(str(form, "requestId"));
    const decision = field(form, "decision", z.enum(["approve", "reject"]));
    const { reviewSampling } =
      await import("@/lib/services/supplier-request-sampling");
    await reviewSampling(
      user,
      requestId,
      decision,
      str(form, "note").slice(0, 1000) || null,
    );
    return `${withQuery(back, "saved", "sampling")}#amostragem`;
  });
}

/**
 * O GP aprova (ou reprova com o motivo) a amostra de um produto do pedido de
 * amostras do book dele (dono, 20/12/2026; docs/SAMPLE_FLOW.md, "Fotos da
 * amostra e aprovação"). O motor confere que ele é o GP do pedido.
 */
export async function reviewGpSampleAction(form: FormData) {
  const user = await requireUser();
  const lotId = lotIdOf(form);
  const back = lotId ? gpPage(lotId) : "/app/booking";
  await run(back, async () => {
    const requirementId = ID.parse(str(form, "requirementId"));
    const decision = field(form, "decision", z.enum(["approve", "reject"]));
    const note = str(form, "note").trim().slice(0, 1000) || null;
    const { rejectNoteOk } = await import("@/lib/workflow/reject-note");
    if (decision === "reject" && !rejectNoteOk(note))
      throw new Error("reject_note_short");
    const { decideRequirement } = await import("@/lib/workflow/engine");
    await decideRequirement(user, requirementId, decision, note);
    return `${withQuery(back, "saved", "sampleReview")}#amostra-pedido`;
  });
}

/** A Wellmix convida de novo os Suppliers da família (prazo novo). */
export async function reopenGpOffersAction(form: FormData) {
  const user = await requireUser();
  const lotId = lotIdOf(form);
  const back = lotId ? `/app/booking/lots/${lotId}` : "/app/booking";
  await run(back, async () => {
    if (!lotId) throw new ForbiddenError();
    const { reopenGpOffers } = await import("@/lib/services/gp-book");
    await reopenGpOffers(user, lotId);
    return `${withQuery(back, "gp", "invited")}#book-gp`;
  });
}
