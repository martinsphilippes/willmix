import { describe, expect, it } from "vitest";
import type { Requirement } from "@/lib/db/schema";

type Lane = Pick<Requirement, "key" | "status"> & { required?: boolean };
import {
  LANE_KEYS,
  blockedBy,
  isSampleMediaKey,
  laneInputKeys,
  laneKey,
  sampleReviewSources,
} from "@/lib/purchase-lanes";
import { stepProductLanes } from "@/lib/step-products";
import { requirementStepOfKey } from "@/lib/flow";

/*
 * Fotos da amostra e aprovação (dono, 20/12/2026; docs/SAMPLE_FLOW.md,
 * "Fotos da amostra e aprovação"): regras puras.
 */
describe("fotos da amostra e aprovação", () => {
  const item = "it1";
  const k = (base: string) => laneKey(base, item);

  it("a aprovação espera só o obrigatório que existe no pedido", () => {
    // Amostra comum: a foto da caixa; a de fora da caixa é opcional.
    const common: Lane[] = [
      { key: k(LANE_KEYS.samplePhotoBox), status: "pending" },
      { key: k(LANE_KEYS.samplePhotoOut), status: "pending", required: false },
      { key: k(LANE_KEYS.sampleReview), status: "pending" },
    ];
    expect(blockedBy(k(LANE_KEYS.sampleReview), common)).toEqual([
      k(LANE_KEYS.samplePhotoBox),
    ]);
    common[0].status = "done";
    expect(blockedBy(k(LANE_KEYS.sampleReview), common)).toEqual([]);
    // Emergencial: a foto na balança e o vídeo.
    const urgent: Lane[] = [
      { key: k(LANE_KEYS.samplePhotoScale), status: "done" },
      {
        key: k(LANE_KEYS.samplePhotoWater),
        status: "pending",
        required: false,
      },
      { key: k(LANE_KEYS.samplePhotoNumbered), status: "pending" },
      { key: k(LANE_KEYS.sampleVideo), status: "pending" },
      { key: k(LANE_KEYS.sampleReview), status: "pending" },
    ];
    expect(blockedBy(k(LANE_KEYS.sampleReview), urgent)).toEqual([
      k(LANE_KEYS.samplePhotoNumbered),
      k(LANE_KEYS.sampleVideo),
    ]);
  });

  it("a amostra de sempre pede as da emergencial e a embalagem", () => {
    // Ajuste do dono (20/12/2026, "Fotos pedidas na amostra").
    const normal: Lane[] = [
      { key: k(LANE_KEYS.samplePhotoScale), status: "done" },
      {
        key: k(LANE_KEYS.samplePhotoWater),
        status: "pending",
        required: false,
      },
      { key: k(LANE_KEYS.samplePhotoNumbered), status: "done" },
      { key: k(LANE_KEYS.samplePhotoPackage), status: "pending" },
      { key: k(LANE_KEYS.sampleVideo), status: "done" },
      { key: k(LANE_KEYS.sampleReview), status: "pending" },
    ];
    expect(blockedBy(k(LANE_KEYS.sampleReview), normal)).toEqual([
      k(LANE_KEYS.samplePhotoPackage),
    ]);
    normal[3].status = "done";
    expect(blockedBy(k(LANE_KEYS.sampleReview), normal)).toEqual([]);
  });

  it("a aprovação confere e mostra o que o fornecedor enviou", () => {
    expect(sampleReviewSources(k(LANE_KEYS.sampleReview))).toHaveLength(7);
    expect(sampleReviewSources(k(LANE_KEYS.samplePickup))).toEqual([]);
    expect(isSampleMediaKey(k(LANE_KEYS.sampleVideo))).toBe(true);
    expect(isSampleMediaKey(k(LANE_KEYS.sampleReview))).toBe(false);
    expect(isSampleMediaKey(LANE_KEYS.samplePhotoBox)).toBe(false);
    const files = laneInputKeys(k(LANE_KEYS.sampleReview), [
      { key: k(LANE_KEYS.samplePhotoBox), status: "done", documentId: "d1" },
      { key: k(LANE_KEYS.samplePhotoOut), status: "pending", documentId: null },
    ]);
    expect(files).toEqual([
      { label: "lane.input.sample_photo_box", documentId: "d1" },
    ]);
  });

  it("tudo no passo Amostra, na tabela de produtos", () => {
    const lanes = stepProductLanes("production/sample") ?? [];
    for (const base of [
      LANE_KEYS.samplePickup,
      LANE_KEYS.samplePhotoBox,
      LANE_KEYS.samplePhotoScale,
      LANE_KEYS.samplePhotoNumbered,
      LANE_KEYS.samplePhotoPackage,
      LANE_KEYS.sampleVideo,
      LANE_KEYS.sampleReview,
    ]) {
      expect(lanes).toContain(base);
      expect(requirementStepOfKey(k(base))).toBe("production/sample");
    }
  });
});
