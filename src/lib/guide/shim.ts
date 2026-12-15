/*
 * Ponte do Guia Wellmix com o portal (docs/GUIDE.md). O Guia foi feito como
 * artifact do claude.ai e fala com `window.claude.use("sample" | "db" |
 * "user" | "dictation")`. No portal ele abre no mesmo endereço (o balão e o
 * Treinamento), e este script, posto no <head> dele, responde a essas
 * chamadas pelas rotas /api/guide/* com o login da sessão:
 *  - sample: a IA do portal (a mesma das Configurações), com as ferramentas
 *    do Guia (buscar, ler, guardar_licao) rodando aqui na página, rodada a
 *    rodada;
 *  - db: lições, configuração e as conversas do login;
 *  - user: quem é e se ensina o Guia (administradores e o Well).
 * O ditado não existe no portal (o Guia esconde o microfone).
 */

export interface GuideBridgeConfig {
  /** O login (as conversas ficam em data/users/<id>). */
  userId: string;
  /** Ensina o Guia (corrige e confirma respostas). */
  owner: boolean;
  /** Perfil sugerido nos botões "Qual é o seu papel?". */
  perfil: string | null;
}

export const GUIDE_SHIM = String.raw`(function () {
  var CFG = window.__guiaPortalCfg || {};
  var API = "/api/guide";
  function fail(code, text) { var e = new Error(code); e.code = code; if (text) e.text = text; return e; }
  function post(path, body, signal) {
    return fetch(API + path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: signal
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (!res.ok || j.error) throw fail(j.error || (res.status === 401 ? "session_expired" : "upstream_error"));
        return j;
      });
    }, function (e) {
      if (e && e.name === "AbortError") throw fail("cancelled");
      throw fail("upstream_error");
    });
  }

  window.__guiaPortal = {
    perfil: CFG.perfil || null,
    cursoUrl: function (slug) {
      var zh = /-zh$/.test(slug), course = zh ? slug.slice(0, -3) : slug;
      return /^[a-z-]{2,40}$/.test(course) ? "/app/training?course=" + course + (zh ? "&lang=zh" : "") : null;
    }
  };

  function sample(messages, opts) {
    opts = opts || {};
    var tools = Array.isArray(opts.tools) ? opts.tools : [];
    var defs = tools.map(function (t) { return { name: t.name, description: t.description, input_schema: t.inputSchema }; });
    var msgs = messages.map(function (m) { return { role: m.role, content: m.content }; });
    var round = 0, last = null;
    function step() {
      round++;
      return post("/sample", { messages: msgs, tools: defs, model: opts.model, deep: !opts.effort }, opts.signal).then(function (r) {
        last = r;
        var text = (r.content || []).filter(function (b) { return b.type === "text"; }).map(function (b) { return b.text; }).join("");
        if (text && opts.onText) try { opts.onText({ text: text }); } catch (e) {}
        var uses = (r.content || []).filter(function (b) { return b.type === "tool_use"; });
        if (r.stop_reason !== "tool_use" || !uses.length || round >= 12) {
          if (!text) throw fail("empty_completion");
          return { text: text, truncated: r.stop_reason === "max_tokens", modelApplied: r.model };
        }
        msgs.push({ role: "assistant", content: r.content });
        return Promise.all(uses.map(function (b) {
          var tool = tools.filter(function (t) { return t.name === b.name; })[0];
          return Promise.resolve().then(function () {
            if (!tool) throw new Error("ferramenta desconhecida: " + b.name);
            return tool.execute(b.input || {});
          }).then(function (out) {
            return { type: "tool_result", tool_use_id: b.id, content: typeof out === "string" ? out : JSON.stringify(out) };
          }, function (e) {
            return { type: "tool_result", tool_use_id: b.id, content: String((e && e.message) || e), is_error: true };
          });
        })).then(function (results) {
          msgs.push({ role: "user", content: results });
          return step();
        });
      });
    }
    return step();
  }
  sample.limits = function () { return Promise.resolve({ maxPromptBytes: 400000, tools: true }); };

  function snapOf(rows) {
    return {
      docs: rows.map(function (r) { return { id: r.id, exists: true, data: function () { return JSON.parse(JSON.stringify(r.data || {})); } }; }),
      empty: rows.length === 0,
      size: rows.length
    };
  }
  var subs = {}, lastKey = {};
  function refresh(name, force) {
    var list = subs[name] || [];
    if (!list.length) return Promise.resolve();
    return post("/db", { op: "list", collection: name }).then(function (j) {
      var key = JSON.stringify(j.rows || []);
      if (!force && lastKey[name] === key) return;
      lastKey[name] = key;
      list.forEach(function (s) { try { s.next(snapOf(j.rows || [])); } catch (e) { console.error(e); } });
    }, function (e) { list.forEach(function (s) { if (s.err) try { s.err(e); } catch (x) {} }); });
  }
  setInterval(function () { if (!document.hidden) Object.keys(subs).forEach(function (n) { refresh(n); }); }, 30000);
  function refreshAll() { Object.keys(subs).forEach(function (n) { refresh(n); }); }
  function doc(path) {
    return {
      get: function () {
        return post("/db", { op: "get", path: path }).then(function (j) {
          return { id: path.split("/").pop(), exists: !!j.exists, data: function () { return JSON.parse(JSON.stringify(j.data || {})); } };
        });
      },
      set: function (data) { return post("/db", { op: "set", path: path, data: data }).then(refreshAll); },
      update: function (patch) { return post("/db", { op: "update", path: path, data: patch }).then(refreshAll); },
      delete: function () { return post("/db", { op: "delete", path: path }).then(refreshAll); }
    };
  }
  var db = {
    doc: doc,
    collection: function (name) {
      return {
        add: function (data) { return post("/db", { op: "add", collection: name, data: data }).then(function (j) { refreshAll(); return { id: j.id }; }); },
        doc: function (id) { return doc(name + "/" + id); },
        onSnapshot: function (next, err) {
          var s = { next: next, err: err };
          (subs[name] = subs[name] || []).push(s);
          refresh(name, true);
          return function () { subs[name] = (subs[name] || []).filter(function (x) { return x !== s; }); };
        }
      };
    }
  };
  var user = {
    id: function () { return Promise.resolve(CFG.userId || null); },
    isOwner: function () { return Promise.resolve(!!CFG.owner); }
  };
  window.claude = {
    use: function (name) {
      if (name === "sample") return Promise.resolve(sample);
      if (name === "db") return Promise.resolve(db);
      if (name === "user") return Promise.resolve(user);
      return Promise.resolve(null);
    }
  };
})();`;

const escapeJson = (value: unknown) =>
  JSON.stringify(value).replace(/</g, "\\u003c");

/**
 * A página do Guia com a ponte: o Guia é guardado como um fragmento (o
 * artifact não tem <head>), e a ponte entra no <head> antes do script dele.
 */
export function withGuideBridge(html: string, cfg: GuideBridgeConfig): string {
  return [
    '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    `<script>window.__guiaPortalCfg=${escapeJson(cfg)};</script>`,
    `<script>${GUIDE_SHIM}</script>`,
    "</head><body>",
    html,
    "</body></html>",
  ].join("");
}
