import type { Page } from "@playwright/test";
import { setBookFamily } from "../../../tests/e2e/helpers";

/**
 * Linha de produto na capa do book (portal de 17/12/2026: obrigatória para fechar).
 * No modo memória não há a lista do Sankhya: o código e o nome digitados.
 * Um nome de verdade para aparecer nos vídeos (o helper do portal põe "LINHA TESTE").
 */
export const LINHA = { codigo: "120", nome: "UTILIDADES DE COZINHA" };

export async function preencherLinha(page: Page, linha = LINHA) {
  // Com as listas do treino (LISTAS), a linha é escolhida na lista com busca, como em produção.
  const busca = page.locator('[data-book-line] input[data-registration-lookup-input]');
  if (await busca.count()) {
    const valor = page.locator('[data-book-line] input[name="f.productLine"]').first();
    if ((await valor.count()) && (await valor.inputValue())) return;
    await busca.fill("vid");
    await page.locator("[role=option]", { hasText: "104 - VIDROS" }).first().click();
    return;
  }
  const codigo = page.locator("[data-book-line-code]");
  if (!(await codigo.count()) || (await codigo.inputValue())) return;
  await codigo.fill(linha.codigo);
  await page.locator("[data-book-line-name]").fill(linha.nome);
}

/** Família e linha na capa, gravadas pelo "Gravar família e linha". */
export async function familiaELinha(page: Page, familia = "20000000") {
  await preencherLinha(page);
  await setBookFamily(page, familia);
}

/*
 * Listas do Sankhya do treino (Marca, Cód. linha, Tipo de embalagem, País,
 * Porto, Composição, Cores, Pantone, Sazonalidade, Unidades e Layout): no
 * portal da Wellmix elas vêm do Sankhya e ficam guardadas na cópia do portal
 * (`sankhya.productLookups`, src/lib/services/sankhya-lookups.ts). O modo
 * memória não fala com o Sankhya; como ele já faz com os vendedores
 * (`sankhyaSellers`, "demo"), a cópia nasce aqui com opções de demonstração,
 * para os campos aparecerem como no dia a dia (a busca na lista). O Grupo
 * (árvore TGFGRU) e o "Criar novo…" dependem do Sankhya ligado e não entram.
 */
const op = (code: string, name: string) => ({ code, name });
export const LISTAS = {
  line: [op("101", "CASA E COZINHA"), op("102", "MESA POSTA"), op("103", "ORGANIZACAO"), op("104", "VIDROS")],
  packageType: [op("1", "BROWN BOX"), op("2", "COLOR BOX"), op("3", "WHITE BOX"), op("4", "BLISTER"), op("5", "DISPLAY")],
  unit: [op("UN", "UNIDADE"), op("CX", "CAIXA"), op("PC", "PECA")],
  brand: [op("1", "WELLMIX")],
  brandWellmix: [op("1", "WELLMIX")],
  country: [op("1", "BRASIL"), op("2", "CHINA"), op("3", "INDIA"), op("4", "VIETNA")],
  port: [op("1", "NINGBO"), op("2", "SHANGHAI"), op("3", "SHENZHEN"), op("4", "YANTIAN")],
  composition: [op("1", "VIDRO"), op("2", "PLASTICO PP"), op("3", "BAMBU"), op("4", "CERAMICA"), op("5", "ACO INOX")],
  color: [op("1", "PRETO"), op("2", "TRANSPARENTE"), op("3", "BRANCO"), op("4", "NATURAL")],
  pantone: [op("1", "BLACK 6 C"), op("2", "COOL GRAY 1 C")],
  seasonality: [op("1", "ANO TODO"), op("2", "NATAL"), op("3", "DIA DAS MAES"), op("4", "VOLTA AS AULAS")],
  layout: [op("1", "CAIXA COLORIDA WELLMIX"), op("2", "CAIXA PARDA WELLMIX")],
};


/** Grava as listas do treino no db.json do modo memória (com o servidor parado). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function comListas(db: any) {
  const agora = new Date().toISOString();
  const lists = Object.fromEntries(
    Object.entries(LISTAS).map(([k, options]) => [k, { source: null, options, error: null }]),
  );
  db.settings = (db.settings ?? []).filter((s: { key: string }) => s.key !== "sankhya.productLookups");
  db.settings.push({
    key: "sankhya.productLookups",
    value: { version: 3, loadedAt: agora, demo: true, lists },
    id: "treino-listas-sankhya",
    createdAt: agora,
    updatedAt: agora,
  });
}
