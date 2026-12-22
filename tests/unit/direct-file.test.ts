import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * O arquivo grande sobe direto ao armazenamento e o formulário leva só a
 * chave, no mesmo campo (padrão P9): a ação lê os dois casos por `files`.
 */
withTempStore();
const { getStore } = await import("@/lib/db");
const { directFileValue, parseDirectFile } = await import("@/lib/direct-file");
const { files, oneFile, resolveUploads } =
  await import("@/app/app/actions/helpers");
const { seedDemo } = await import("@/lib/seed");
const { uploadDocument } = await import("@/lib/services/documents");

const put = (text: string, name: string) =>
  getStore().putFile(new TextEncoder().encode(text), name, "application/pdf");

beforeAll(async () => {
  await seedDemo();
});

describe("arquivo enviado direto", () => {
  it("vale como o do formulário, com o nome escolhido, e sai da passagem", async () => {
    const stored = await put("contrato", "contrato.pdf");
    const form = new FormData();
    form.append("file", new File(["nota"], "nota.pdf"));
    form.append("file", directFileValue(stored.key, "Contrato ação.pdf"));
    form.append("file", new File([], "vazio.pdf"));
    const list = await files(form, "file");
    expect(list.map((f) => f.name)).toEqual(["nota.pdf", "Contrato ação.pdf"]);
    expect(await list[1].text()).toBe("contrato");
    expect(await getStore().statFile(stored.key)).toBeNull();
    // A chave já usada não vale de novo.
    await expect(oneFile(form, "file")).rejects.toThrow("upload_missing");
  });

  it("não entrega o arquivo que já é de um documento, nem o apaga", async () => {
    const admin = (
      await getStore().list("users", { filter: { role: "admin" }, limit: 1 })
    )[0];
    const doc = await uploadDocument(
      admin,
      new File(["%PDF-1.4 sigiloso"], "sigiloso.pdf", {
        type: "application/pdf",
      }),
      { type: "attachment", visibility: "internal" },
    );
    const key = (await getStore().get("documents", doc.id))!.storageKey;
    const form = new FormData();
    form.append("file", directFileValue(key, "x.pdf"));
    await expect(oneFile(form, "file")).rejects.toThrow("upload_missing");
    expect(await getStore().statFile(key)).not.toBeNull();
  });

  it("texto comum e chave malformada não são arquivo", async () => {
    for (const value of ["foto.png", "wm-upload:", "wm-upload:../x:y", null])
      expect(parseDirectFile(value)).toBeNull();
    expect(parseDirectFile("wm-upload:abc:../../etc/senha")).toEqual({
      key: "abc",
      name: "senha",
    });
    const form = new FormData();
    form.append("file", "foto.png");
    expect(await files(form, "file")).toEqual([]);
  });

  it("os anexos de cada produto trocam a chave pelo arquivo", async () => {
    const stored = await put("foto", "foto.pdf");
    const form = new FormData();
    form.append("item-0-attachments", new File(["a"], "a.pdf"));
    form.append("item-0-attachments", directFileValue(stored.key, "b.pdf"));
    form.append("note", "texto");
    await resolveUploads(form);
    const list = form.getAll("item-0-attachments") as File[];
    expect(list.map((f) => f.name)).toEqual(["a.pdf", "b.pdf"]);
    expect(form.get("note")).toBe("texto");
  });
});
