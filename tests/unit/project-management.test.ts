import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { translator } from "@/i18n";
import {
  canSeeProjectManagement,
  isPmTab,
  PM_OLD_TABS,
  PM_TABS,
  projectManagementNav,
} from "@/lib/project-management";
import { PLATAFORMA_HTML } from "@/lib/project-management/plataforma-html";
import {
  PM_EMBED_STYLE,
  PM_RENDER,
  PM_SHIM,
  withPortalBridge,
} from "@/lib/project-management/shim";

/*
 * Gestão do projeto (dono, 25/11/2026; docs/PROJECT_MANAGEMENT.md): a
 * Plataforma Wellmix v2 no portal, só para o login do dono da Wellmix.
 */
describe("Gestão do projeto", () => {
  it("todo administrador vê; os outros papéis não", () => {
    expect(
      canSeeProjectManagement({ email: "ana@wellmix.com", role: "admin" }),
    ).toBe(true);
    for (const role of ["operator", "customer", "supplier"] as const)
      expect(canSeeProjectManagement({ email: "x@wellmix.com", role })).toBe(
        false,
      );
    expect(
      projectManagementNav({ email: "ana@wellmix.com", role: "admin" }),
    ).toHaveLength(1);
  });

  it("e o login da lista, mesmo sem ser admin (sem diferenciar maiúsculas)", () => {
    expect(
      canSeeProjectManagement({
        email: "well_wellmix@wellmix.com",
        role: "operator",
      }),
    ).toBe(true);
    expect(canSeeProjectManagement({ email: "well@wellmix.com.br" })).toBe(
      true,
    );
    expect(canSeeProjectManagement({ email: " Well@Wellmix.com.br " })).toBe(
      true,
    );
    expect(canSeeProjectManagement({ email: "admin@wellmix.com.br" })).toBe(
      false,
    );
    expect(canSeeProjectManagement({ email: "" })).toBe(false);
    expect(canSeeProjectManagement(null)).toBe(false);
  });

  it("o menu ganha o grupo só para ele, com uma subaba por aba", () => {
    expect(projectManagementNav({ email: "outra@wellmix.com.br" })).toEqual([]);
    const [group] = projectManagementNav({ email: "well@wellmix.com.br" });
    expect(group && "items" in group && group.items.map((l) => l.href)).toEqual(
      PM_TABS.map((tab) => `/app/project-management/${tab}`),
    );
  });

  it("cada aba tem nome nos três idiomas e existe na plataforma", () => {
    for (const locale of ["pt", "en", "zh"] as const) {
      const t = translator(locale);
      for (const tab of PM_TABS)
        expect(t(`pm.tab.${tab}`)).not.toBe(`pm.tab.${tab}`);
    }
    for (const tab of PM_TABS)
      expect(PLATAFORMA_HTML).toContain(`id="tab-${tab}"`);
    expect(isPmTab("projeto")).toBe(true);
    expect(isPmTab("frame")).toBe(false);
  });

  it("a ponte entra no <head> e os anexos passam pelo portal", () => {
    const html = withPortalBridge(
      PLATAFORMA_HTML,
      "/app/project-management/file",
    );
    expect(html.indexOf(PM_SHIM)).toBeGreaterThan(-1);
    expect(html.indexOf(PM_SHIM)).toBeLessThan(
      html.indexOf("<script" + ' id="wm-data"'),
    );
    expect(html).not.toContain("/_blob/");
    expect(html).toContain("/app/project-management/file?k=");
  });

  it("o redesenho do quadro guarda a rolagem (bug de 01/12/2026)", () => {
    // O render do quadro existe uma vez só no HTML do artifact; se a versão
    // nova do artifact mudar esse trecho, este teste avisa.
    expect(PLATAFORMA_HTML.split(PM_RENDER)).toHaveLength(2);
    const html = withPortalBridge(
      PLATAFORMA_HTML,
      "/app/project-management/file",
    );
    expect(html).not.toContain(PM_RENDER);
    expect(html).toContain("window.__wmKeepScroll()");
    expect(html).toContain("function renderBoard(){");
    expect(html).toContain("overscroll-behavior-x:contain");
    // A releitura de 20 s só entrega a lista quando ela mudou.
    expect(PM_SHIM).toContain("last[c] === key");
  });

  it("no portal ficam o quadro e o Mapa, sem topo e sem margem (dono, 01/12 e 14/12/2026)", () => {
    expect([...PM_TABS]).toEqual(["projeto", "mapa"]);
    expect(isPmTab("mapa")).toBe(true);
    expect(PM_OLD_TABS).not.toContain("mapa");
    // Os endereços antigos existem na plataforma e não voltam ao menu.
    for (const tab of PM_OLD_TABS) {
      expect(PLATAFORMA_HTML).toContain(`id="tab-${tab}"`);
      expect(isPmTab(tab)).toBe(false);
    }
    const html = withPortalBridge(
      PLATAFORMA_HTML,
      "/app/project-management/file",
    );
    expect(html).toContain(PM_EMBED_STYLE);
    // Os seletores que o estilo esconde existem na plataforma.
    expect(PLATAFORMA_HTML).toContain('<header class="top">');
    expect(PLATAFORMA_HTML).toContain('<section id="tab-projeto">');
    expect(PLATAFORMA_HTML).toContain('<section id="tab-mapa">');
    // Só a aba aberta aparece (a plataforma marca a seção com .active).
    expect(PLATAFORMA_HTML).toContain(
      'document.getElementById("tab-" + id).classList.toggle("active", id === cur)',
    );
    // O "Editar mapa" fica fora: no portal a edição ficaria só no navegador.
    expect(PLATAFORMA_HTML).toContain('id="mEdit"');
    expect(PLATAFORMA_HTML).toContain('id="mapEditBar"');
    expect(PLATAFORMA_HTML).toContain(".wrap{max-width:1240px");
  });

  it("o .ts gerado é o plataforma.html (o portal é a fonte desde 01/12/2026)", () => {
    const html = readFileSync(
      resolve(__dirname, "../../src/lib/project-management/plataforma.html"),
      "utf8",
    );
    // Se falhar: rodar `node scripts/project-management-html.mjs`.
    expect(PLATAFORMA_HTML).toBe(html);
  });

  it("quadro por histórias: checklist completo para validar, sem limite por coluna", () => {
    expect(PLATAFORMA_HTML).toContain("function bloqueio(a, st)");
    expect(PLATAFORMA_HTML).not.toContain("const WIP");
    expect(PLATAFORMA_HTML).toContain(
      'const VIEWS = [["kanban","Kanban"],["lista","Lista"],["dono","Visão do dono"]];',
    );
  });

  it("a gaveta não apaga o que se digita e a ponte não perde pedidos (bug de 01/12/2026)", () => {
    // Com um campo da gaveta em uso, o redesenho só atualiza o histórico.
    expect(PLATAFORMA_HTML).toContain("if (!first && keep) {");
    // A lista chega sempre na mesma ordem: sem mudança, nada se redesenha.
    expect(PM_SHIM).toContain("rows = rows.slice().sort(");
    // Pedido só depois do "pronto" da página, reenviado e com prazo.
    expect(PM_SHIM).toContain("wmPmHello");
    expect(PM_SHIM).toContain("wmPmReady");
    expect(PM_SHIM).toContain('e.code = "timeout"');
  });

  it("a releitura de 20 s não força o redesenho e o checklist vai para o histórico (01/12/2026)", () => {
    // O forEach passava a posição da coleção como "force" ao refresh.
    expect(PM_SHIM).not.toContain("forEach(refresh)");
    expect(PM_SHIM).toContain("forEach(function (c) { refresh(c); })");
    // Incluir, tirar, marcar e renomear item gravam na hora, com histórico.
    for (const t of [
      '"Item novo: "',
      '"Item retirado: "',
      '"Item renomeado: "',
    ])
      expect(PLATAFORMA_HTML).toContain(t);
    expect(PLATAFORMA_HTML).toContain("function saveChk(texto)");
    expect(PLATAFORMA_HTML).toContain("data-pj-chkt=");
  });

  it("cada item do checklist abre a atividade com descrição, comentários e arquivos (02/12/2026)", () => {
    for (const t of [
      "data-pj-iopen=",
      "function itemDrawer(first)",
      'id="pjI-descricao"',
      'id="pjIFile"',
      "data-pj-icomment",
      "function mergeItems(local, saved)",
    ])
      expect(PLATAFORMA_HTML).toContain(t);
    // os anexos da atividade abrem pelo portal, como os da história
    const html = withPortalBridge(
      PLATAFORMA_HTML,
      "/app/project-management/file",
    );
    expect(html).not.toContain("/_blob/");
  });
});
