"use client";

import { useEffect } from "react";
import type { Locale } from "@/lib/db/schema";
import { AUTO_TRANSLATE_BATCH, wantsTranslation } from "@/lib/auto-translate";

/*
 * Tradução automática da tela (dono, 02/12/2026; docs/TRANSLATION.md). Todo
 * texto visível que não está no idioma de quem vê (nome e descrição de
 * produto, observações, respostas, textos das planilhas) é trocado pela
 * tradução, sem recarregar a página. O que muda depois (tabela que filtra,
 * modal que abre, navegação) é traduzido também. Sem barra na tela: o balão
 * "Textos traduzidos automaticamente · Ver original" do canto saiu a pedido do
 * dono (07/12/2026), por atrapalhar o uso.
 *
 * Não mexe no que a pessoa edita: caixa de texto e área de texto guardam o
 * valor original (a tradução aparece ao passar o mouse). Fica de fora o que
 * tem `data-no-translate` (o chat, que tem a tradução própria) e código.
 */

const SKIP =
  "script,style,noscript,code,pre,textarea,svg,[data-no-translate],[contenteditable='true'],[translate='no']";
// v2 (10/12/2026): esquece as traduções antigas de nomes ("Well" → "Bem").
const STORE_KEY = (locale: Locale) => `wm-auto-tr2:${locale}`;
const MAX_STORED = 4000;
const RETRY_MS = 6000;

interface NodeState {
  original: string;
  shown: string;
}

export function AutoTranslate({ locale }: { locale: Locale }) {

  useEffect(() => {
    // texto → tradução (null: fica como está). Começa com o da sessão.
    const cache = new Map<string, string | null>();
    try {
      const raw = sessionStorage.getItem(STORE_KEY(locale));
      if (raw)
        for (const [k, v] of JSON.parse(raw) as [string, string | null][])
          cache.set(k, v);
    } catch {
      // Sem armazenamento: só não lembra.
    }
    const nodes = new Map<Text, NodeState>();
    const waiting = new Map<string, Set<Text>>();
    const inputsWaiting = new Map<string, Set<HTMLInputElement>>();
    const queue = new Set<string>();
    const sent = new Set<string>();
    const retries = new Map<string, number>();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    const persist = () => {
      try {
        const entries = [...cache.entries()].slice(-MAX_STORED);
        sessionStorage.setItem(STORE_KEY(locale), JSON.stringify(entries));
      } catch {
        // Cheio ou sem armazenamento: segue sem lembrar.
      }
    };

    const skipped = (el: Element | null) => !el || !!el.closest(SKIP);

    /** Precisa de tradução? (palpite rápido; a IA decide o resto). */
    const wants = (text: string) => wantsTranslation(text, locale);

    const show = (node: Text, state: NodeState) => {
      if (node.nodeValue !== state.shown) node.nodeValue = state.shown;
    };

    const apply = (node: Text, text: string, translated: string) => {
      const raw = nodes.get(node)?.original ?? node.nodeValue ?? "";
      const shown = raw.replace(text, translated);
      const state = { original: raw, shown };
      nodes.set(node, state);
      show(node, state);
    };

    const ask = (text: string) => {
      if (sent.has(text)) return;
      queue.add(text);
      if (!timer) timer = setTimeout(flush, 250);
    };

    const visitText = (node: Text) => {
      const state = nodes.get(node);
      const raw = node.nodeValue ?? "";
      if (state) {
        if (raw === state.shown) return;
        if (raw === state.original) return show(node, state);
        // O texto mudou de verdade (a tela atualizou): começa de novo.
        nodes.delete(node);
      }
      if (skipped(node.parentElement)) return;
      const text = raw.trim();
      if (!wants(text)) return;
      if (cache.has(text)) {
        const tr = cache.get(text);
        if (tr) apply(node, text, tr);
        return;
      }
      let set = waiting.get(text);
      if (!set) waiting.set(text, (set = new Set()));
      set.add(node);
      ask(text);
    };

    /** Caixa de texto: o valor fica; a tradução aparece no balão do mouse. */
    const visitInput = (input: HTMLInputElement) => {
      if (input.type !== "text" && input.type !== "search" && input.type)
        return;
      if (skipped(input) || (input.title && !input.dataset.autoTr)) return;
      const text = input.value.trim();
      if (!wants(text)) return;
      if (cache.has(text)) {
        const tr = cache.get(text);
        if (tr) {
          input.title = tr;
          input.dataset.autoTr = "";
        }
        return;
      }
      let set = inputsWaiting.get(text);
      if (!set) inputsWaiting.set(text, (set = new Set()));
      set.add(input);
      ask(text);
    };

    const visit = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) return visitText(root as Text);
      if (!(root instanceof Element) || skipped(root)) return;
      const walker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
        {
          acceptNode: (n) =>
            n instanceof Element && n.matches(SKIP)
              ? NodeFilter.FILTER_REJECT
              : NodeFilter.FILTER_ACCEPT,
        },
      );
      for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
        if (n.nodeType === Node.TEXT_NODE) visitText(n as Text);
        else if (n instanceof HTMLInputElement) visitInput(n);
      }
    };

    const settle = (text: string, translated: string | null) => {
      cache.set(text, translated);
      for (const node of waiting.get(text) ?? [])
        if (node.isConnected && translated && node.nodeValue?.includes(text))
          apply(node, text, translated);
      for (const input of inputsWaiting.get(text) ?? [])
        if (input.isConnected && translated && input.value.trim() === text) {
          input.title = translated;
          input.dataset.autoTr = "";
        }
      waiting.delete(text);
      inputsWaiting.delete(text);
    };

    async function flush() {
      timer = null;
      const texts = [...queue].slice(0, AUTO_TRANSLATE_BATCH);
      texts.forEach((t) => {
        queue.delete(t);
        sent.add(t);
      });
      if (queue.size) timer = setTimeout(flush, 50);
      if (!texts.length || stopped) return;
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target: locale, texts }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as {
          results: Record<string, string | null>;
          pending: string[];
        };
        if (stopped) return;
        for (const [text, tr] of Object.entries(data.results ?? {}))
          settle(text, tr);
        // Ainda sem tradução: pede de novo daqui a pouco (até 3 vezes).
        for (const text of data.pending ?? []) {
          const n = (retries.get(text) ?? 0) + 1;
          retries.set(text, n);
          sent.delete(text);
          if (n <= 3) setTimeout(() => !stopped && ask(text), RETRY_MS * n);
        }
        persist();
      } catch {
        // Falhou: tenta de novo uma vez mais tarde.
        for (const text of texts) {
          const n = (retries.get(text) ?? 0) + 1;
          retries.set(text, n);
          sent.delete(text);
          if (n <= 2) setTimeout(() => !stopped && ask(text), RETRY_MS * n);
        }
      }
    }

    visit(document.body);
    const changed = new Set<Node>();
    let pendingVisit: ReturnType<typeof setTimeout> | null = null;
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "characterData") changed.add(r.target);
        else if (r.type === "attributes") changed.add(r.target);
        else r.addedNodes.forEach((n) => changed.add(n));
      }
      if (!pendingVisit)
        pendingVisit = setTimeout(() => {
          pendingVisit = null;
          const list = [...changed];
          changed.clear();
          for (const n of list) if (n.isConnected) visit(n);
        }, 120);
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ["value"],
    });
    return () => {
      stopped = true;
      observer.disconnect();
      if (timer) clearTimeout(timer);
      if (pendingVisit) clearTimeout(pendingVisit);
    };
  }, [locale]);

  return null;
}
