import { describe, expect, it } from "vitest";
import { productPhotoList, productThumbId } from "@/lib/services/product-list";

/*
 * Foto na balança (dono, 04/12/2026): a primeira foto do item do book entra
 * no produto como foto na balança, que nunca é a capa e o cliente nunca vê.
 */
const photo = (
  documentId: string,
  kind: "weight_scale" | "supplier" | "commercial",
  isPrimary = false,
) => ({ productId: "p1", documentId, kind, isPrimary });

describe("foto na balança", () => {
  it("nunca é a capa da linha", () => {
    expect(
      productThumbId({ id: "p1", primaryPhotoDocumentId: null }, [
        photo("scale", "weight_scale"),
        photo("front", "supplier"),
      ]),
    ).toBe("front");
    expect(
      productThumbId({ id: "p1", primaryPhotoDocumentId: null }, [
        photo("scale", "weight_scale"),
      ]),
    ).toBeNull();
  });

  it("fica fora da galeria do cliente e na da Wellmix", () => {
    const photos = [photo("scale", "weight_scale"), photo("front", "supplier")];
    const product = { id: "p1", primaryPhotoDocumentId: null };
    expect(
      productPhotoList(product, photos, { forCustomer: true }).map(
        (p) => p.documentId,
      ),
    ).toEqual(["front"]);
    expect(productPhotoList(product, photos).map((p) => p.documentId)).toEqual([
      "scale",
      "front",
    ]);
  });

  it("a principal que é da balança não volta para o cliente", () => {
    const photos = [photo("scale", "weight_scale", true)];
    expect(
      productPhotoList({ id: "p1", primaryPhotoDocumentId: "scale" }, photos, {
        forCustomer: true,
      }),
    ).toEqual([]);
  });
});
