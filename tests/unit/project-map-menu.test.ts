import { describe, expect, it } from "vitest";
import { translator } from "@/i18n";
import {
  adminMenuItems,
  MAP_MENU,
  mapStages,
} from "@/lib/project-management/map-menu";

/*
 * Passos do Mapa no menu (dono, 14/12/2026; docs/PROJECT_MANAGEMENT.md,
 * "Mapa no portal"): todo passo do Mapa tem a sua linha e todo endereço é
 * um item do menu lateral do administrador.
 */
describe("Passos do Mapa no menu", () => {
  const stages = mapStages();
  const ids = stages.flatMap((s) => s.steps.map((p) => p.id));

  it("lê as etapas e os passos do Mapa da plataforma", () => {
    expect(stages.map((s) => s.name)).toEqual([
      "Book",
      "Pedido",
      "Produção",
      "Entrega",
      "Venda",
      "Financeiro",
    ]);
    expect(ids).toContain("B4");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("todo passo do Mapa está no de-para, e só eles", () => {
    expect(ids.filter((id) => !MAP_MENU[id])).toEqual([]);
    expect(Object.keys(MAP_MENU).filter((id) => !ids.includes(id))).toEqual(
      [],
    );
  });

  it("todo endereço do de-para é um item do menu do administrador", () => {
    const menu = adminMenuItems(translator("pt"));
    const hrefs = new Set(menu.map((m) => m.href));
    const missing = Object.entries(MAP_MENU).flatMap(([id, link]) =>
      link.hrefs.filter((h) => !hrefs.has(h)).map((h) => `${id} → ${h}`),
    );
    expect(missing).toEqual([]);
    // O caminho mostra o grupo e o subgrupo.
    expect(menu.find((m) => m.href === "/app/booking")?.path).toBe(
      "Backlog › Entrada › Book",
    );
    // Passo sem item tem a nota que explica.
    for (const [id, link] of Object.entries(MAP_MENU))
      if (!link.hrefs.length) expect(link.note, id).toBeTruthy();
  });
});
