import { describe, expect, it } from "vitest";
import { translator } from "@/i18n";
import { SCREEN_ROUTES } from "@/lib/auth/screens";
import {
  canSeeTrainingPreview,
  TRAINING_PATH,
  trainingMime,
  trainingObjectPath,
  trainingPlayerSrc,
} from "@/lib/training";

/*
 * Treinamento do Portal (dono, 16/11/2026; docs/TRAINING.md): o capelo da
 * barra vermelha e a página, nos três idiomas, aberta a todo login.
 */
describe("Treinamento do Portal", () => {
  it("o texto do ícone e o título nos três idiomas", () => {
    const pt = translator("pt");
    expect(pt("nav.training")).toBe("Treinamento do Portal");
    expect(pt("training.title")).toBe("Treinamento do Portal");
    const en = translator("en");
    expect(en("nav.training")).toBe("Portal Training");
    expect(en("training.title")).toBe("Portal Training");
    const zh = translator("zh");
    expect(zh("nav.training")).toBe("门户培训");
    expect(zh("training.title")).toBe("门户培训");
  });

  it("fica fora do controle de telas: nenhuma caixa de acesso tira a página", () => {
    expect(TRAINING_PATH).toBe("/app/training");
    expect(
      SCREEN_ROUTES.some(
        ([route]) =>
          route === TRAINING_PATH || route.startsWith(`${TRAINING_PATH}/`),
      ),
    ).toBe(false);
  });

  it("Treinamento do Fornecedor em prévia: só administradores e os logins do Well", () => {
    expect(
      canSeeTrainingPreview({ role: "admin", email: "x@wellmix.com" }),
    ).toBe(true);
    expect(
      canSeeTrainingPreview({ role: "operator", email: "well@wellmix.com.br" }),
    ).toBe(true);
    expect(
      canSeeTrainingPreview({
        role: "operator",
        email: " WELL_WELLMIX@wellmix.com ",
      }),
    ).toBe(true);
    expect(
      canSeeTrainingPreview({
        role: "operator",
        email: "operador@wellmix.com",
      }),
    ).toBe(false);
    expect(
      canSeeTrainingPreview({
        role: "supplier",
        email: "supplier.a@china.com",
      }),
    ).toBe(false);
    expect(canSeeTrainingPreview(null)).toBe(false);
  });

  it("arquivos do player: só curso, língua e nomes conhecidos", () => {
    expect(trainingPlayerSrc("fornecedor", "zh")).toBe(
      "/app/training/fornecedor/zh/index.html",
    );
    expect(
      trainingObjectPath("fornecedor", "pt", [
        "assets",
        "quadros",
        "m1-p2.jpg",
      ]),
    ).toBe("fornecedor/pt/assets/quadros/m1-p2.jpg");
    expect(trainingObjectPath("fornecedor", "pt", ["modulo-1.mp4"])).toBe(
      "fornecedor/pt/modulo-1.mp4",
    );
    // Portal de treinamento (seção 6): a entrada e os cursos novos.
    expect(trainingPlayerSrc("inicio", "pt")).toBe(
      "/app/training/inicio/pt/index.html",
    );
    for (const course of ["boas-vindas", "equipe", "cadastro", "despachante"]) {
      expect(trainingObjectPath(course, "pt", ["assets", "dados.js"])).toBe(
        `${course}/pt/assets/dados.js`,
      );
    }
    expect(trainingObjectPath("cliente", "pt", ["index.html"])).toBeNull();
    expect(trainingObjectPath("fornecedor", "en", ["index.html"])).toBeNull();
    expect(trainingObjectPath("fornecedor", "pt", [".."])).toBeNull();
    expect(trainingObjectPath("fornecedor", "pt", ["a..b"])).toBeNull();
    expect(trainingObjectPath("fornecedor", "pt", [])).toBeNull();
    expect(trainingObjectPath("fornecedor", "pt", [".env"])).toBeNull();
    expect(trainingMime("x/modulo-1.mp4")).toBe("video/mp4");
    expect(trainingMime("index.html")).toBe("text/html; charset=utf-8");
  });
});
