/*
 * Ponte da Plataforma Wellmix v2 com o portal (docs/PROJECT_MANAGEMENT.md).
 * A plataforma foi feita como artifact do claude.ai e fala com
 * `window.claude.use("db" | "user" | "assets" | "downloads")`. Dentro do
 * portal ela roda num iframe do mesmo endereço, e este script (posto no
 * <head> dela) responde a essas chamadas pedindo cada leitura e escrita à
 * página do portal por postMessage; a página chama as Server Actions
 * (src/app/app/actions/project-management.ts). O quadro relê a cada 20 s e
 * logo depois de cada escrita, para o que outra pessoa mudou aparecer.
 */
export const PM_SHIM = String.raw`(function () {
  if (window.parent === window) return;
  var seq = 0, waiting = {}, subs = {}, me = null, ready = false, queue = [];
  // Bug de 01/12/2026 ("carregando o quadro" sem fim): o pedido saía antes de
  // a página do portal estar ouvindo e se perdia. Agora a ponte espera o
  // "pronto" da página (pergunta a cada 0,5 s), reenvia o pedido sem resposta
  // a cada 8 s (todos são idempotentes, menos o anexo) e desiste em 30 s.
  function post(w) { window.parent.postMessage({ wmPm: 1, id: w.id, op: w.op, args: w.args }, location.origin); }
  function hello() { if (!ready) { window.parent.postMessage({ wmPmHello: 1 }, location.origin); setTimeout(hello, 500); } }
  hello();
  function call(op, args) {
    return new Promise(function (resolve, reject) {
      var w = { id: ++seq, op: op, args: args || {}, resolve: resolve, reject: reject, tries: 0 };
      waiting[w.id] = w;
      w.stop = setTimeout(function () {
        if (!waiting[w.id]) return;
        delete waiting[w.id]; clearInterval(w.again);
        var e = new Error("timeout"); e.code = "timeout"; reject(e);
      }, 30000);
      if (op !== "upload") w.again = setInterval(function () { if (ready && waiting[w.id]) post(w); }, 8000);
      if (ready) post(w); else queue.push(w);
    });
  }
  window.addEventListener("message", function (ev) {
    if (ev.origin !== location.origin || ev.source !== window.parent) return;
    var m = ev.data || {};
    if (m.wmPmReady) {
      if (!ready) { ready = true; var q = queue; queue = []; q.forEach(function (w) { if (waiting[w.id]) post(w); }); }
      return;
    }
    if (m.wmPmGo) {
      if (location.hash.slice(1) !== m.wmPmGo) location.hash = m.wmPmGo;
      return;
    }
    if (!m.wmPmReply) return;
    var w = waiting[m.id];
    if (!w) return;
    delete waiting[m.id]; clearTimeout(w.stop); clearInterval(w.again);
    if (m.ok) w.resolve(m.value);
    else { var e = new Error(m.error || "failed"); e.code = m.error || "failed"; w.reject(e); }
  });
  window.addEventListener("hashchange", function () {
    window.parent.postMessage({ wmPmTab: location.hash.slice(1) }, location.origin);
  });
  function snap(rows) {
    return {
      docs: rows.map(function (r) {
        return { id: r.id, exists: true, data: function () { return JSON.parse(JSON.stringify(r.data || {})); } };
      }),
      metadata: { fromCache: false },
      empty: rows.length === 0,
      size: rows.length
    };
  }
  // Última lista entregue por coleção: a releitura de 20 s só redesenha a
  // plataforma quando algo mudou (redesenhar voltava a rolagem ao início).
  var last = {};
  function refresh(c, force) {
    var list = subs[c] || [];
    if (!list.length) return Promise.resolve();
    return call("list", { collection: c }).then(function (rows) {
      // Ordem fixa: o banco devolve as linhas em qualquer ordem, e a lista
      // "mudava" a cada releitura (redesenho que apagava o que se digitava).
      rows = rows.slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
      var key = JSON.stringify(rows);
      if (!force && last[c] === key) return;
      last[c] = key;
      (subs[c] || []).forEach(function (s) { try { s.next(snap(rows)); } catch (e) { console.error(e); } });
    }, function (e) {
      delete last[c]; // a próxima leitura boa entrega de novo e tira o aviso
      (subs[c] || []).forEach(function (s) { if (s.err) try { s.err(e); } catch (x) {} });
    });
  }
  // O forEach passava a posição da coleção como "force" ao refresh, e a 2ª e a 3ª
  // coleções redesenhavam o quadro e a gaveta a cada 20 s (bug de 01/12/2026).
  function refreshAll() { if (!document.hidden) Object.keys(subs).forEach(function (c) { refresh(c); }); }
  setInterval(refreshAll, 20000);
  document.addEventListener("visibilitychange", refreshAll);
  function collection(c) {
    function after(p) { return p.then(function () { return refresh(c); }).then(function () { return undefined; }); }
    return {
      onSnapshot: function (next, err) {
        var s = { next: next, err: err };
        (subs[c] = subs[c] || []).push(s);
        refresh(c, true);
        return function () { subs[c] = (subs[c] || []).filter(function (x) { return x !== s; }); };
      },
      doc: function (id) {
        return {
          set: function (data) { return after(call("set", { collection: c, id: id, data: data })); },
          update: function (patch) { return after(call("update", { collection: c, id: id, patch: patch })); },
          delete: function () { return after(call("delete", { collection: c, id: id })); }
        };
      }
    };
  }
  // O quadro se redesenha inteiro (innerHTML) a cada mudança; isto guarda a
  // rolagem de cada área rolada da aba Projeto e da gaveta e a devolve
  // depois do redesenho (withPortalBridge envolve o render do quadro).
  window.__wmKeepScroll = function () {
    var saved = [], root = document.scrollingElement;
    var els = document.querySelectorAll("#tab-projeto, #tab-projeto *, #pjDrawer, #pjDrawer *");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.scrollLeft && !el.scrollTop) continue;
      var host = el.closest("[id]"), sel = null, n = 0;
      if (host !== el) {
        sel = el.tagName.toLowerCase() + Array.prototype.map.call(el.classList, function (c) { return "." + CSS.escape(c); }).join("");
        n = Array.prototype.indexOf.call(host.querySelectorAll(sel), el);
      }
      saved.push({ host: host.id, sel: sel, n: n, x: el.scrollLeft, y: el.scrollTop });
    }
    var px = root ? root.scrollLeft : 0, py = root ? root.scrollTop : 0;
    return function () {
      saved.forEach(function (s) {
        var host = document.getElementById(s.host);
        var el = host && (s.sel ? host.querySelectorAll(s.sel)[s.n] : host);
        if (el) { el.scrollLeft = s.x; el.scrollTop = s.y; }
      });
      if (root) { root.scrollLeft = px; root.scrollTop = py; }
    };
  };
  function whoami() { return me || (me = call("me")); }
  var api = {
    db: { collection: collection },
    user: {
      id: function () { return whoami().then(function (u) { return u.id; }); },
      can: function () { return whoami().then(function () { return true; }, function () { return false; }); },
      profiles: function (ids) { return call("profiles", { ids: ids || [] }); }
    },
    assets: {
      upload: function (file, opts) {
        var f = file;
        if (opts && opts.type && !file.type) f = new File([file], file.name || "anexo", { type: opts.type });
        return call("upload", { file: f });
      }
    },
    downloads: {
      save: function (o) {
        var blob = o.data instanceof Blob ? o.data : new Blob([o.data], { type: o.mimeType || "text/plain;charset=utf-8" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = o.filename || "arquivo";
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        return Promise.resolve();
      }
    }
  };
  window.claude = {
    use: function (name) {
      return api[name] ? Promise.resolve(api[name]) : Promise.reject(Object.assign(new Error("unavailable"), { code: "unavailable" }));
    }
  };
})();`;

/** O render do quadro (aba Projeto) da plataforma, como vem do artifact. */
export const PM_RENDER = '  function render(){\n    if (!el("pjView")) return;';

/**
 * O mesmo render, guardando a rolagem antes e devolvendo depois (bug de
 * 01/12/2026: rolar o Kanban para o lado e, no redesenho seguinte, voltar
 * ao início).
 */
const PM_RENDER_KEEPING_SCROLL =
  "  function render(){ var keep = window.__wmKeepScroll && window.__wmKeepScroll(); try { return renderBoard(); } finally { if (keep) keep(); } }\n" +
  '  function renderBoard(){\n    if (!el("pjView")) return;';

/**
 * Rolar para o lado no fim do quadro não vira o gesto de "voltar" do
 * navegador (que troca a aba e parece recarregar a tela).
 */
const PM_STYLE =
  "<style>.kb,.pj-tabs,.tablebox,.calbox,.gantt{overscroll-behavior-x:contain}</style>";

/**
 * No portal, a plataforma mostra só o quadro (dono, 01/12/2026: "deixar
 * apenas a tela do Projeto (Kanban)" e "zerar a margem" para cobrir todo o
 * espaço): sem o topo, o rodapé e as outras abas, sem a largura máxima de
 * 1240 px e com o cabeçalho do quadro enxuto. Desde 14/12/2026 também o
 * Mapa (o portal escolhe a aba pelo "#"; só a aba aberta aparece), sem a
 * margem e sem o "Editar mapa": no portal a edição ficaria só no navegador
 * de quem editou (o mapa muda no HTML da plataforma, docs/PROJECT_MANAGEMENT.md).
 */
export const PM_EMBED_STYLE =
  "<style>" +
  "header.top,footer{display:none!important}" +
  "main>section:not(.active){display:none!important}" +
  "main>section.active{display:block!important}" +
  "main>#tab-projeto{padding:10px 0 0}" +
  "main>#tab-mapa{padding:8px 0 0}" +
  "#tab-mapa .mapbar{padding:0 8px 8px}" +
  "#tab-mapa .map{margin:0 8px}" +
  "#mEdit,#mapEditBar{display:none!important}" +
  "#tab-projeto>.wrap{max-width:none;padding:0 12px}" +
  "#tab-projeto .sec-head{margin-bottom:10px;align-items:center}" +
  "#tab-projeto .sec-head .eyebrow,#tab-projeto .sec-head p{display:none}" +
  "#tab-projeto .sec-head h2{font-size:20px;margin:0}" +
  ".pj-stick{top:0!important}" +
  "</style>";

/** A plataforma com a ponte no <head> e os anexos servidos pelo portal. */
export function withPortalBridge(html: string, filePath: string): string {
  return html
    .replace(
      "<head>",
      `<head>\n<script>${PM_SHIM}</script>\n${PM_STYLE}\n${PM_EMBED_STYLE}`,
    )
    .replace(PM_RENDER, PM_RENDER_KEEPING_SCROLL)
    .replaceAll(
      "/_blob/${esc(x.id)}",
      `${filePath}?k=\${esc(encodeURIComponent(x.id))}`,
    );
}
