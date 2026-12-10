import { describe, expect, it } from "vitest";
import {
  MAX_TABS,
  TAB_TITLE_MAX,
  afterClose,
  isTabClick,
  readTabs,
  tabHref,
  tabTitle,
} from "@/lib/portal-tabs";

/* Abas dentro do portal instalado (dono, 10/12/2026; docs/PWA.md, seção 7). */
const ORIGIN = "https://portal-wellmix.vercel.app";

describe("abas do portal instalado", () => {
  it("Ctrl/⌘ + clique e o botão do meio pedem outra aba", () => {
    const base = { button: 0, metaKey: false, ctrlKey: false };
    expect(isTabClick(base)).toBe(false);
    expect(isTabClick({ ...base, ctrlKey: true })).toBe(true);
    expect(isTabClick({ ...base, metaKey: true })).toBe(true);
    expect(isTabClick({ ...base, button: 1 })).toBe(true);
    expect(isTabClick({ ...base, button: 2, ctrlKey: true })).toBe(false);
  });

  it("só telas do portal da mesma origem abrem numa aba", () => {
    expect(tabHref(`${ORIGIN}/app/orders?w=me#x`, ORIGIN)).toBe(
      "/app/orders?w=me#x",
    );
    expect(tabHref("/app", ORIGIN)).toBe("/app");
    expect(tabHref(`${ORIGIN}/api/orders/1/purchase-order/xlsx`, ORIGIN)).toBe(
      null,
    );
    expect(tabHref(`${ORIGIN}/application`, ORIGIN)).toBe(null);
    expect(tabHref("https://example.com/app/orders", ORIGIN)).toBe(null);
    expect(tabHref("http://[bad", ORIGIN)).toBe(null);
  });

  it("título pela tela ou, sem ela, pelo endereço, cortado no limite", () => {
    expect(tabTitle("  Pedidos \n", "/app/orders")).toBe("Pedidos");
    expect(tabTitle(null, "/app/supplier-requests?x=1")).toBe(
      "supplier requests",
    );
    const long = tabTitle("x".repeat(60), "/app");
    expect(long.length).toBe(TAB_TITLE_MAX);
    expect(long.endsWith("…")).toBe(true);
  });

  it("guarda só abas válidas e até o limite", () => {
    const tabs = Array.from({ length: MAX_TABS + 2 }, (_, i) => ({
      id: `t${i}`,
      url: `/app/orders/${i}`,
    }));
    const saved = readTabs(
      JSON.stringify({
        tabs: [...tabs, { id: "x", url: "https://example.com" }, null],
        active: "t1",
      }),
    );
    expect(saved.tabs).toHaveLength(MAX_TABS);
    expect(saved.active).toBe("t1");
    expect(readTabs("nada")).toEqual({ tabs: [], active: null });
    expect(readTabs(JSON.stringify({ tabs: [], active: "sumiu" })).active).toBe(
      null,
    );
  });

  it("fechar a aba à vista mostra a vizinha, ou a principal", () => {
    const tabs = [
      { id: "a", url: "/app/a" },
      { id: "b", url: "/app/b" },
      { id: "c", url: "/app/c" },
    ];
    expect(afterClose(tabs, "b", "b")).toBe("c");
    expect(afterClose(tabs, "c", "c")).toBe("b");
    expect(afterClose(tabs, "a", "c")).toBe("c");
    expect(afterClose([tabs[0]], "a", "a")).toBe(null);
    expect(afterClose(tabs, "a", null)).toBe(null);
  });
});
