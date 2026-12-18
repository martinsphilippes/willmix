import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { dictionaries } from "@/i18n/dictionaries";
import { FLOW_STEPS, stepId } from "@/lib/flow";
import {
  NOT_STEP_DOWNLOADS,
  NOT_STEP_SCREENS,
  STEP_DESKS,
  STEP_SCREENS,
  stepContextOfPath,
} from "@/lib/step-touch";

/*
 * Regra do 1º acesso e do 1º download (dono, 17/12/2026; docs/STEP_TOUCHES.md):
 * "ter isso como padrão do portal, inclusive nas próximas implementações".
 *
 * - Toda página do portal é tela de atividade de um passo (`STEP_SCREENS`,
 *   o acesso é gravado sozinho), uma mesa (`STEP_DESKS`, a página grava com
 *   `recordStepDeskAccess`) ou está em `NOT_STEP_SCREENS` com o motivo.
 *   Página nova sem nada disso reprova.
 * - Toda rota que devolve um arquivo grava o 1º download
 *   (`recordStepDownloadLater`/`recordStepDownload`) ou está em
 *   `NOT_STEP_DOWNLOADS` com o motivo.
 * - Link para arquivo do portal (`/api/…`) nunca leva `rel="noreferrer"`:
 *   sem o endereço de origem, o download não sabe de que passo veio.
 * - Toda tela tem o rótulo dela no histórico (`stepTouch.screen.<chave>`).
 */

const ROOT = join(__dirname, "..", "..");
const APP = join(ROOT, "src", "app", "app");

function walk(dir: string, name: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, name, out);
    else if (entry === name) out.push(full);
  }
  return out;
}

const rel = (file: string) => relative(ROOT, file).split("\\").join("/");

describe("1º acesso: toda página está classificada", () => {
  const pages = walk(APP, "page.tsx").map(rel);
  const screenPages = new Set(STEP_SCREENS.map((s) => s.page));

  it("cada tela de passo aponta para uma página que existe", () => {
    for (const s of STEP_SCREENS)
      expect(existsSync(join(ROOT, s.page)), s.page).toBe(true);
    for (const page of Object.keys(STEP_DESKS))
      expect(existsSync(join(ROOT, page)), page).toBe(true);
  });

  it("página nova entra em STEP_SCREENS, STEP_DESKS ou NOT_STEP_SCREENS", () => {
    const missing = pages.filter((page) => {
      if (screenPages.has(page) || page in STEP_DESKS) return false;
      const inApp = page.slice("src/app/app/".length);
      return !Object.keys(NOT_STEP_SCREENS).some((key) =>
        key.endsWith("/") ? inApp.startsWith(key) : inApp === key,
      );
    });
    expect(missing).toEqual([]);
  });

  it("a página de uma tela de passo não fica também na lista de fora", () => {
    for (const page of screenPages) {
      const inApp = page.slice("src/app/app/".length);
      const exempt = Object.keys(NOT_STEP_SCREENS).find((key) =>
        key.endsWith("/") ? inApp.startsWith(key) : inApp === key,
      );
      expect(exempt, page).toBeUndefined();
    }
  });

  it("toda mesa grava a 1ª vez de cada linha que mostra", () => {
    for (const page of Object.keys(STEP_DESKS))
      expect(readFileSync(join(ROOT, page), "utf8"), page).toContain(
        "recordStepDeskAccess(",
      );
  });

  it("todo passo do pedido com tela própria tem o pedido no passo", () => {
    for (const step of FLOW_STEPS) {
      if (step.badgeOnly || step.href) continue;
      const ctx = stepContextOfPath(
        `/app/flow/${step.block}/${step.key}/abc123`,
      );
      expect(ctx?.stepId, stepId(step)).toBe(stepId(step));
    }
  });
});

describe("1º download: toda rota de arquivo grava ou está de fora", () => {
  const routes = walk(join(ROOT, "src", "app"), "route.ts").map(rel);
  const downloads = routes.filter((route) =>
    /content-disposition/i.test(readFileSync(join(ROOT, route), "utf8")),
  );

  it("rota nova de arquivo grava o 1º download ou entra em NOT_STEP_DOWNLOADS", () => {
    const missing = downloads.filter((route) => {
      if (route in NOT_STEP_DOWNLOADS) return false;
      return !/recordStepDownload(Later)?\(/.test(
        readFileSync(join(ROOT, route), "utf8"),
      );
    });
    expect(missing).toEqual([]);
  });

  it("a lista de fora só tem rotas que existem", () => {
    for (const route of Object.keys(NOT_STEP_DOWNLOADS))
      expect(existsSync(join(ROOT, route)), route).toBe(true);
  });

  it('link para arquivo do portal não leva rel="noreferrer"', () => {
    const tsx: string[] = [];
    const collect = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) collect(full);
        else if (entry.endsWith(".tsx")) tsx.push(full);
      }
    };
    collect(join(ROOT, "src"));
    const bad: string[] = [];
    for (const file of tsx) {
      const text = readFileSync(file, "utf8");
      let at = text.indexOf('rel="noreferrer');
      while (at >= 0) {
        const open = Math.max(
          text.lastIndexOf("<a", at),
          text.lastIndexOf("<TextLink", at),
          text.lastIndexOf("<Link", at),
        );
        if (text.slice(open, at).includes("/api/"))
          bad.push(`${rel(file)}:${text.slice(0, at).split("\n").length}`);
        at = text.indexOf('rel="noreferrer', at + 1);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe("rótulos do histórico", () => {
  it("toda tela de passo e toda mesa têm o rótulo stepTouch.screen.<chave>", () => {
    const keys = new Set(STEP_SCREENS.map((s) => s.screen));
    // As mesas gravam pela chave que passam a `recordStepDeskAccess`.
    for (const page of Object.keys(STEP_DESKS)) {
      const text = readFileSync(join(ROOT, page), "utf8");
      const m = /recordStepDeskAccess\(\s*[^,]+,\s*"([A-Za-z]+)"/.exec(text);
      expect(m, page).not.toBeNull();
      if (m) keys.add(m[1]);
    }
    for (const key of keys)
      expect(
        `stepTouch.screen.${key}` in dictionaries.pt,
        `stepTouch.screen.${key}`,
      ).toBe(true);
  });
});
