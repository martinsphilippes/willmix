/* Player do treinamento: vídeo com capítulos e legendas, pausa "Sua vez", simulação
 * clicável e quiz. Funciona direto do disco (file://) e por servidor: os dados vêm
 * de assets/dados.js (sem fetch) e as legendas são criadas por script (sem <track>). */
(function () {
  "use strict";
  var T = window.TREINO, $ = function (id) { return document.getElementById(id); };
  var video = $("video"), modulo = null, trilha = null, pausasFeitas = {}, simAtual = null, saltoPedido = null;
  var W = 1920, H = 1080;

  function mmss(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2); }
  function guardar(chave, valor) { try { localStorage.setItem("treino:" + T.papel + ":" + chave, JSON.stringify(valor)); } catch (e) {} }
  function ler(chave, padrao) { try { var v = localStorage.getItem("treino:" + T.papel + ":" + chave); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }

  // ------------------------------------------------------- portal Wellmix --
  // Dentro do portal (/app/training/<curso>/<língua>/, docs/TRAINING.md, seção 7), o player
  // manda o andamento do login ao servidor: abriu o módulo, tempo ativo e ponto do vídeo a cada
  // 30 s, prática feita, nota do quiz e cada tentativa do quiz final. O servidor guarda as
  // tentativas do quiz final: outro navegador não dá tentativa nova. Fora do portal (arquivo
  // local, artefato), nada muda.
  var portal = (function () {
    var rota = /^\/app\/training\/(boas-vindas|equipe|cadastro|fornecedor|despachante)\/(pt|zh)\//.exec(location.pathname);
    var nada = { ligado: false, abrir: function () {}, pratica: function () {}, quiz: function () {}, final: function () {}, mesclar: function (st) { return st; } };
    if (!rota || !window.fetch) return nada;
    var curso = rota[1], lingua = rota[2], desligado = false, servidor = null;
    var modAtivo = null, ativo = 0, posicao = 0, ultimoGesto = Date.now();
    var roteiro = T.modulos.map(function (m) {
      return { id: String(m.id), title: String(m.titulo).slice(0, 200), final: !!m.final, duration: m.duracao || null,
        practices: (m.simulacoes || []).length, passMark: Math.round(((m.quiz && m.quiz.corte) || 0.7) * 100) };
    });
    function enviar(corpo, fica) {
      if (desligado) return;
      corpo.course = curso; corpo.lang = lingua;
      try {
        fetch("/api/training/progress", { method: "POST", credentials: "same-origin", keepalive: !!fica,
          headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) })
          .then(function (r) { if (r.status === 401 || r.status === 403) desligado = true; }).catch(function () {});
      } catch (e) {}
    }
    function batida(fica) {
      if (modAtivo == null || (!ativo && !posicao)) return;
      enviar({ module: modAtivo, type: "beat", activeSeconds: Math.min(ativo, 3600), position: Math.round(posicao) }, fica);
      ativo = 0;
    }
    ["pointerdown", "keydown", "wheel", "touchstart"].forEach(function (e) {
      document.addEventListener(e, function () { ultimoGesto = Date.now(); }, { passive: true, capture: true });
    });
    setInterval(function () {
      if (document.hidden || modAtivo == null) return;
      var tocando = !video.paused && !video.ended;
      if (tocando || Date.now() - ultimoGesto < 60000) ativo++;
      if (tocando || video.ended) posicao = Math.max(posicao, video.ended ? (video.duration || video.currentTime) : video.currentTime);
    }, 1000);
    setInterval(function () { batida(false); }, 30000);
    document.addEventListener("visibilitychange", function () { if (document.hidden) batida(true); });
    window.addEventListener("pagehide", function () { batida(true); });
    // "Todos os treinamentos" volta à página do portal (a entrada com todos é só da prévia).
    var volta = document.querySelector("a.voltar");
    if (volta) { volta.href = "/app/training"; volta.target = "_top"; }
    // O que o servidor já tem: as tentativas do quiz final valem por cima do navegador.
    fetch("/api/training/progress?course=" + curso, { credentials: "same-origin" })
      .then(function (r) { if (r.status === 401 || r.status === 403) desligado = true; return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.records) { if (d) desligado = true; return; }
        servidor = (d.final && d.final.attempts) || [];
        // Tentativa terminada aqui que não chegou ao servidor (rede caiu): manda de novo.
        var st = estadoFinal(), tem = {};
        servidor.forEach(function (a) { tem[a.n] = 1; });
        st.tent.forEach(function (t, i) { if (t.fim && !t.servidor && !tem[i + 1]) api.final(i + 1, t); });
        if (modulo && modulo.final) montarFinal();
      }).catch(function () {});
    var api = {
      ligado: true,
      abrir: function (m) {
        batida(false); modAtivo = String(m.id); posicao = 0; ativo = 0;
        enviar({ module: modAtivo, type: "open", outline: roteiro });
      },
      pratica: function (id) { if (modAtivo != null) enviar({ module: modAtivo, type: "practice", practice: String(id).slice(0, 60) }); },
      quiz: function (m, nota) { enviar({ module: String(m.id), type: "quiz", score: nota, passed: true }); },
      final: function (k, t) {
        enviar({ module: String(fim().id), type: "final", attempt: k, score: t.nota, passed: passou(t),
          correct: t.certas, total: t.total || t.ids.length, startedAt: t.inicio || null }, true);
      },
      /** As tentativas que o servidor tem e este navegador não (feitas noutro navegador). */
      mesclar: function (st) {
        if (!servidor) return st;
        servidor.forEach(function (a) {
          var i = a.n - 1, t = st.tent[i];
          if (i < 0 || i >= TENTATIVAS || (t && t.fim)) return;
          st.tent[i] = { ids: [], resp: {}, alts: {}, ord: {}, fim: true, nota: a.score, certas: a.correct, total: a.total, servidor: true };
        });
        st.tent = st.tent.filter(Boolean);
        return st;
      }
    };
    return api;
  })();

  // ------------------------------------------------------------------ abas --
  function aba(nome) {
    ["video", "pratica", "quiz"].forEach(function (a) {
      $("painel-" + a).hidden = a !== nome;
      $("aba-" + a).setAttribute("aria-selected", a === nome ? "true" : "false");
    });
    if (nome !== "video") video.pause();
  }
  Array.prototype.forEach.call(document.querySelectorAll(".abas button"), function (b) {
    b.addEventListener("click", function () { aba(b.dataset.aba); });
  });

  // ---------------------------------------------------------------- módulo --
  function abrirModulo(m) {
    modulo = m; pausasFeitas = {}; portal.abrir(m);
    var fin = !!m.final; // o quiz final do papel é um "módulo" só com perguntas
    $("titulo").textContent = T.titulo + (fin ? " · " + m.titulo : " · Módulo " + m.id + " · " + m.titulo);
    Array.prototype.forEach.call($("modulos").children, function (b) { b.setAttribute("aria-pressed", String(b.dataset.id === String(m.id))); });
    $("aba-video").hidden = fin; $("aba-pratica").hidden = fin;
    if (fin) { video.pause(); montarPraticas(); montarQuiz(); aba("quiz"); return; }
    // Servidor que não atende pedido por faixa (Range) não deixa saltar de trecho:
    // nesse caso o vídeo é baixado inteiro e tocado da memória (uma vez por módulo).
    video.src = m.naMemoria || m.video; saltoPedido = null;
    if (m.naMemoria) video.dataset.memoria = "1"; else delete video.dataset.memoria;
    if (!m.naMemoria && /^https?:$/.test(location.protocol) && window.fetch) {
      fetch(m.video, { headers: { Range: "bytes=0-1" } }).then(function (r) {
        return r.status === 206 ? null : r.blob();
      }).then(function (b) {
        if (!b) return;
        m.naMemoria = URL.createObjectURL(b);
        if (modulo !== m) return;
        // O salto pedido enquanto o vídeo baixava (um capítulo, o "Rever no vídeo") vale agora.
        var t = saltoPedido != null ? saltoPedido : video.currentTime, tocando = !video.paused;
        video.src = m.naMemoria; video.dataset.memoria = "1"; saltoPedido = null;
        if (t > 0) video.currentTime = t;
        if (tocando) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      }).catch(function () {});
    }
    // Legendas por script: valem também abrindo o arquivo direto do disco.
    if (trilha) trilha.mode = "disabled";
    montarTrilha();
    montarFaixas();
    var ol = $("capitulos"); ol.innerHTML = "";
    m.capitulos.forEach(function (c, i) {
      var li = document.createElement("li"), b = document.createElement("button");
      b.innerHTML = "<time>" + mmss(c.inicio) + "</time><span></span>"; b.lastChild.textContent = c.titulo;
      b.dataset.i = i; b.addEventListener("click", function () { irPara(c.inicio); });
      li.appendChild(b); ol.appendChild(li);
    });
    montarPraticas(); montarQuiz(); aba("video");
  }
  function irPara(t) {
    aba("video"); $("suavez").hidden = true;
    // Por servidor (http), o salto fica guardado até dar certo: se o vídeo ainda está sendo
    // baixado inteiro (servidor sem Range), ele é refeito quando o download termina.
    saltoPedido = /^https?:$/.test(location.protocol) && video.dataset.memoria !== "1" ? t + 0.05 : null;
    video.currentTime = t + 0.05; var p = video.play(); if (p && p.catch) p.catch(function () {});
  }
  $("legendas").addEventListener("change", function () { if (trilha) trilha.mode = this.checked ? "showing" : "hidden"; });
  // Legenda em mais de uma língua (vídeo em chinês: 中文 e Português; dono, 18/12/2026).
  // A faixa escolhida fica lembrada no navegador; sem escolha, a primeira (a da fala).
  function faixaAtual() {
    var fs = modulo && modulo.faixas;
    if (!fs || !fs.length) return null;
    var pref = ler("legenda", null);
    return fs.filter(function (f) { return f.lingua === pref; })[0] || fs[0];
  }
  function montarTrilha() {
    if (trilha) trilha.mode = "disabled";
    var f = faixaAtual();
    trilha = video.addTextTrack("subtitles", f ? f.rotulo : "Português", f ? f.lingua : "pt-BR");
    (f ? f.legendas : modulo.legendas).forEach(function (l) {
      trilha.addCue(new (window.VTTCue || window.TextTrackCue)(l[0], l[1], l[2]));
    });
    trilha.mode = $("legendas").checked ? "showing" : "hidden";
  }
  function montarFaixas() {
    var velha = document.querySelector(".legendas.faixas");
    if (velha) velha.remove();
    var fs = modulo && modulo.faixas;
    if (!fs || fs.length < 2) return;
    var linha = document.createElement("div");
    linha.className = "legendas faixas";
    linha.setAttribute("role", "group");
    linha.setAttribute("aria-label", "Língua da legenda");
    var rotulo = document.createElement("span");
    rotulo.textContent = "Língua da legenda";
    linha.appendChild(rotulo);
    var atual = faixaAtual();
    fs.forEach(function (f) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = f.rotulo; b.dataset.faixa = f.lingua;
      b.setAttribute("aria-pressed", String(f === atual));
      b.addEventListener("click", function () {
        guardar("legenda", f.lingua);
        montarTrilha();
        linha.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      });
      linha.appendChild(b);
    });
    var lg = $("legendas").closest(".legendas");
    lg.parentNode.insertBefore(linha, lg.nextSibling);
  }
  // Velocidade do vídeo (dono, 15/12/2026): 1x, 1,25x, 1,5x e 2x, lembrada no navegador.
  // Trocar o vídeo zera o playbackRate: o defaultPlaybackRate mantém a escolha entre módulos.
  (function velocidades() {
    var caixa = document.querySelector(".capitulos");
    if (!caixa) return;
    var linha = document.createElement("div");
    linha.className = "legendas velocidade";
    linha.setAttribute("role", "group");
    linha.setAttribute("aria-label", "Velocidade");
    var rotulo = document.createElement("span");
    rotulo.textContent = "Velocidade";
    linha.appendChild(rotulo);
    var opcoes = [1, 1.25, 1.5, 2], botoes = [];
    function aplicar(v) {
      video.defaultPlaybackRate = v; video.playbackRate = v;
      botoes.forEach(function (b) { b.setAttribute("aria-pressed", String(Number(b.dataset.v) === v)); });
    }
    opcoes.forEach(function (v) {
      var b = document.createElement("button");
      b.type = "button"; b.dataset.v = String(v); b.className = "vel";
      b.textContent = String(v).replace(".", /^pt/i.test(document.documentElement.lang) ? "," : ".") + "x";
      b.addEventListener("click", function () { aplicar(v); guardar("velocidade", v); });
      botoes.push(b); linha.appendChild(b);
    });
    caixa.appendChild(linha);
    var salva = Number(ler("velocidade", 1));
    aplicar(opcoes.indexOf(salva) >= 0 ? salva : 1);
    video.addEventListener("loadedmetadata", function () { if (video.playbackRate !== video.defaultPlaybackRate) video.playbackRate = video.defaultPlaybackRate; });
  })();

  video.addEventListener("timeupdate", function () {
    if (!modulo) return;
    var t = video.currentTime, atual = 0;
    modulo.capitulos.forEach(function (c, i) { if (t >= c.inicio - 0.05) atual = i; });
    Array.prototype.forEach.call($("capitulos").querySelectorAll("button"), function (b) { b.classList.toggle("atual", +b.dataset.i === atual); });
    // "Sua vez": o vídeo para sozinho e só segue com "Continuar".
    modulo.pausas.forEach(function (p, i) {
      if (!pausasFeitas[i] && !video.seeking && t >= p.t && t < p.t + 1.2) { pausasFeitas[i] = true; mostrarSuaVez(p); }
      if (t < p.t - 1.5) pausasFeitas[i] = false; // voltou o vídeo: a pausa vale de novo
    });
  });
  function mostrarSuaVez(p) {
    video.pause();
    $("suavez-titulo").textContent = p.titulo;
    var ol = $("suavez-itens"); ol.innerHTML = "";
    p.itens.forEach(function (it) { var li = document.createElement("li"); li.textContent = it; ol.appendChild(li); });
    $("suavez-praticar").hidden = !p.sim;
    $("suavez-praticar").onclick = function () { $("suavez").hidden = true; abrirSim(p.sim); };
    $("suavez").hidden = false; $("suavez-continuar").focus();
  }
  $("suavez-continuar").addEventListener("click", function () { $("suavez").hidden = true; var p = video.play(); if (p && p.catch) p.catch(function () {}); });

  // ------------------------------------------------------------- simulação --
  function montarPraticas() {
    var lista = $("sim-lista"); lista.innerHTML = ""; $("sim").hidden = true; lista.hidden = false;
    var feitas = ler("praticas", {});
    modulo.simulacoes.forEach(function (s) {
      var a = document.createElement("article");
      a.innerHTML = "<h3></h3><p></p><p class='feito'></p><div class='acoes' style='justify-content:flex-start'><button class='primario'>Praticar</button></div>";
      a.children[0].textContent = s.titulo; a.children[1].textContent = s.passos.length + " passos na tela real, parada. Clique no lugar certo para avançar.";
      a.children[2].textContent = feitas[s.id] ? "Concluída ✓" : "";
      a.querySelector("button").addEventListener("click", function () { abrirSim(s.id); });
      lista.appendChild(a);
    });
    if (!modulo.simulacoes.length) lista.innerHTML = "<p>Este módulo não tem prática.</p>";
  }
  function abrirSim(id) {
    var s = modulo.simulacoes.filter(function (x) { return x.id === id; })[0]; if (!s) return;
    aba("pratica"); simAtual = { s: s, i: 0, erros: 0, digitando: false };
    $("sim-lista").hidden = true; $("sim").hidden = false; passoSim();
  }
  function passoSim() {
    var s = simAtual.s, i = simAtual.i, fim = i >= s.passos.length;
    $("sim-marca").hidden = true; $("sim-digitar").hidden = true; simAtual.erros = 0; simAtual.digitando = false;
    $("sim-dica").className = "dica"; $("sim-dica").textContent = "";
    if (fim) {
      $("sim-img").src = s.fim; $("sim-passo").textContent = "Concluído";
      $("sim-instrucao").textContent = "Pronto! Você fez a tarefa inteira: " + s.titulo + ".";
      $("sim-dica").className = "dica ok"; $("sim-dica").textContent = "Volte às práticas ou ao vídeo quando quiser.";
      var f = ler("praticas", {}); f[s.id] = true; guardar("praticas", f); portal.pratica(s.id); return;
    }
    var p = s.passos[i];
    $("sim-img").src = p.img; $("sim-passo").textContent = "Passo " + (i + 1) + " de " + s.passos.length;
    $("sim-instrucao").textContent = p.instrucao;
  }
  function marcar(caixa, certo) {
    var m = $("sim-marca"), tela = $("sim-tela"), k = tela.clientWidth / W;
    m.style.left = (caixa.x - 6) * k + "px"; m.style.top = (caixa.y - 6) * k + "px";
    m.style.width = (caixa.w + 12) * k + "px"; m.style.height = (caixa.h + 12) * k + "px";
    m.className = "sim-marca" + (certo ? " certo" : ""); m.hidden = false;
  }
  $("sim-tela").addEventListener("click", function (ev) {
    if (!simAtual || simAtual.i >= simAtual.s.passos.length || simAtual.digitando) return;
    if (ev.target.closest && ev.target.closest("#sim-digitar")) return;
    var r = $("sim-img").getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, y = (ev.clientY - r.top) / r.height * H;
    var p = simAtual.s.passos[simAtual.i], c = p.caixa, f = 14;
    var dentro = x >= c.x - f && x <= c.x + c.w + f && y >= c.y - f && y <= c.y + c.h + f;
    if (!dentro) {
      simAtual.erros++;
      $("sim-dica").className = "dica"; $("sim-dica").textContent = "Ainda não. Dica: " + p.dica;
      if (simAtual.erros >= 2) marcar(c, false); // na segunda tentativa, mostra onde é
      return;
    }
    marcar(c, true);
    if (p.tipo === "digitar") {
      simAtual.digitando = true;
      var fm = $("sim-digitar"), k = $("sim-tela").clientWidth / W;
      $("sim-rotulo").textContent = "Digite: " + p.valor; $("sim-campo").value = "";
      fm.hidden = false; fm.style.left = Math.max(8, Math.min(c.x * k, $("sim-tela").clientWidth - 380)) + "px";
      fm.style.top = (c.y + c.h + 14) * k + "px"; $("sim-campo").focus();
      $("sim-dica").className = "dica ok"; $("sim-dica").textContent = "Isso. Agora digite o valor pedido.";
      return;
    }
    $("sim-dica").className = "dica ok"; $("sim-dica").textContent = "Isso mesmo!";
    setTimeout(function () { simAtual.i++; passoSim(); }, 650);
  });
  $("sim-digitar").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var p = simAtual.s.passos[simAtual.i], limpa = function (v) { return String(v).trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!]+$/, ""); };
    if (limpa($("sim-campo").value) === limpa(p.valor)) {
      $("sim-dica").className = "dica ok"; $("sim-dica").textContent = "Isso mesmo!";
      setTimeout(function () { simAtual.i++; passoSim(); }, 500);
    } else { $("sim-dica").className = "dica"; $("sim-dica").textContent = "Confira o texto: é preciso digitar exatamente “" + p.valor + "”."; }
  });
  $("sim-voltar").addEventListener("click", montarPraticas);

  // ------------------------------------------------------------------ quiz --
  var Q = null;
  function montarQuiz() {
    var qs = modulo.quiz.perguntas.map(function (q, i) { return i; });
    Q = { fila: qs.slice(), primeira: {}, total: qs.length, rodada: 1 };
    var raiz = $("quiz"); raiz.innerHTML = "";
    var c = document.createElement("div"); c.className = "q";
    var ult = ler("quiz-" + modulo.id, null);
    c.innerHTML = "<p class='conta'></p><h2></h2><p></p><p></p><div class='acoes' style='justify-content:flex-start'><button class='primario'>Começar</button></div>";
    c.children[0].textContent = Q.total + " perguntas · só para praticar, sem nota";
    c.children[1].textContent = "Quiz do módulo";
    c.children[2].textContent = "É só para praticar: não vale nota e não reprova; a nota é da prova final. São situações do dia a dia. Depois de cada resposta você vê o porquê e pode rever o trecho do vídeo. As que você errar voltam no fim.";
    c.children[3].textContent = ult ? "Sua última nota: " + ult.nota + "%." : "";
    c.querySelector("button").addEventListener("click", pergunta); raiz.appendChild(c);
  }
  function pergunta() {
    var raiz = $("quiz"); raiz.innerHTML = "";
    if (!Q.fila.length) return modulo.final ? montarFinal() : resultado();
    if (modulo.final) trocaDeTela();
    var idx = Q.fila[0], q = modulo.quiz.perguntas[idx], c = document.createElement("div"); c.className = "q";
    var feitas = Q.total - Q.fila.length;
    c.innerHTML = "<p class='conta'></p><h2></h2><div class='corpo'></div><div class='retorno' hidden></div>";
    c.children[0].textContent = (modulo.final ? "Tentativa " + Q.nTent + " de " + TENTATIVAS + " · " : "") + (Q.rodada > 1 ? "Revisão · " : "") + "Pergunta " + (Q.rodada > 1 ? (Q.totalRodada - Q.fila.length + 1) + " de " + Q.totalRodada : (feitas + 1) + " de " + Q.total);
    c.children[1].textContent = q.enunciado;
    var corpo = c.children[2];
    // Quiz final (decisão do dono, 16/11/2026): o aluno vê a nota no fim, mas não quais acertou.
    // Sem "Certo/Ainda não", sem explicação, sem cor, sem rodada das erradas.
    var cego = !!modulo.final;
    function responder(certa, dada) {
      if (cego) {
        // Grava só a resposta dada (não se acertou) e só se, no que está gravado, a tentativa segue aberta
        // e a pergunta ainda não tem resposta. Senão outra aba já andou: a tela é remontada pelo gravado.
        if (!registrarFinal(q, dada)) return false;
        Q.fila.shift();
        var rc = c.children[3]; rc.hidden = false;
        rc.className = "retorno neutro"; rc.innerHTML = "<p>Resposta registrada.</p><div class='acoes'></div>";
        var nc = document.createElement("button"); nc.className = "primario"; nc.textContent = Q.fila.length ? "Próxima" : "Ver resultado";
        nc.addEventListener("click", montarFinal); rc.querySelector(".acoes").appendChild(nc); nc.focus(); return true;
      }
      if (!(idx in Q.primeira)) Q.primeira[idx] = certa;
      Q.fila.shift(); if (!certa) Q.erradas.push(idx);
      var r = c.children[3]; r.hidden = false;
      r.className = "retorno " + (certa ? "ok" : "nao");
      r.innerHTML = "<p><strong></strong> <span></span></p><div class='acoes'></div>";
      r.querySelector("strong").textContent = certa ? "Certo." : "Ainda não.";
      r.querySelector("span").textContent = q.feedback;
      var ac = r.querySelector(".acoes");
      // No quiz final o trecho fica em outro módulo: o atalho aparece só no resultado, para não perder as respostas.
      if (q.rever != null && typeof q.rever !== "object") { var v = document.createElement("button"); v.className = "secundario"; v.textContent = "Rever no vídeo (" + mmss(q.rever) + ")"; v.addEventListener("click", function () { irPara(q.rever); }); ac.appendChild(v); }
      var n = document.createElement("button"); n.className = "primario"; n.textContent = Q.fila.length || Q.erradas.length ? "Próxima" : "Ver resultado";
      n.addEventListener("click", function () {
        if (!Q.fila.length && Q.erradas.length) { Q.fila = Q.erradas; Q.erradas = []; Q.rodada++; Q.totalRodada = Q.fila.length; }
        pergunta();
      });
      ac.appendChild(n); n.focus();
    }
    if (q.tipo === "cenario") {
      var d = document.createElement("div"); d.className = "alternativas";
      var perm = (cego && Q.tent.alts[q.id]) || q.alternativas.map(function (_, i) { return i; });
      perm.forEach(function (i, pos) {
        var b = document.createElement("button"); b.textContent = String.fromCharCode(65 + pos) + ") " + q.alternativas[i];
        b.addEventListener("click", function () {
          Array.prototype.forEach.call(d.children, function (x, j) { x.disabled = true; if (!cego && perm[j] === q.correta) x.classList.add("certa"); });
          if (cego) b.classList.add("escolhida"); else if (i !== q.correta) b.classList.add("errada");
          responder(i === q.correta, i);
        });
        d.appendChild(b);
      });
      corpo.appendChild(d);
    } else if (q.tipo === "clique") {
      var tela = document.createElement("div"); tela.className = "sim-tela";
      tela.innerHTML = "<img alt='Tela do portal'><div class='sim-marca' hidden></div>"; tela.firstChild.src = q.img;
      var feito = false;
      tela.addEventListener("click", function (ev) {
        if (feito) return; feito = true;
        var r = tela.firstChild.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, y = (ev.clientY - r.top) / r.height * H, cx = q.caixa, f = 14;
        var certa = x >= cx.x - f && x <= cx.x + cx.w + f && y >= cx.y - f && y <= cx.y + cx.h + f;
        var m = tela.lastChild, k = tela.clientWidth / W;
        if (cego) { // marca só o lugar do clique; a caixa certa não aparece
          var lado = Math.max(18, 28 * k); // no celular a tela encolhe: a marca não fica menor que 18 px
          m.style.left = (x * k - lado / 2) + "px"; m.style.top = (y * k - lado / 2) + "px"; m.style.width = lado + "px"; m.style.height = lado + "px";
          m.className = "sim-marca neutro"; m.hidden = false; tela.style.cursor = "default"; return responder(certa, { x: Math.round(x), y: Math.round(y) });
        }
        m.style.left = (cx.x - 6) * k + "px"; m.style.top = (cx.y - 6) * k + "px"; m.style.width = (cx.w + 12) * k + "px"; m.style.height = (cx.h + 12) * k + "px";
        m.className = "sim-marca certo"; m.hidden = false; tela.style.cursor = "default"; responder(certa);
      });
      corpo.appendChild(tela);
    } else if (q.tipo === "ordenar") {
      var ordem = ((cego && Q.tent.ord[q.id]) || q.embaralhado).slice(), ol = document.createElement("ol"); ol.className = "ordem";
      function desenhar() {
        ol.innerHTML = "";
        ordem.forEach(function (ix, pos) {
          var li = document.createElement("li"); li.innerHTML = "<span></span><button aria-label='Subir'>↑</button><button aria-label='Descer'>↓</button>";
          li.firstChild.textContent = q.itens[ix];
          li.children[1].disabled = pos === 0; li.children[2].disabled = pos === ordem.length - 1;
          li.children[1].addEventListener("click", function () { ordem.splice(pos - 1, 0, ordem.splice(pos, 1)[0]); desenhar(); });
          li.children[2].addEventListener("click", function () { ordem.splice(pos + 1, 0, ordem.splice(pos, 1)[0]); desenhar(); });
          ol.appendChild(li);
        });
      }
      desenhar(); corpo.appendChild(ol);
      var ok = document.createElement("button"); ok.className = "primario"; ok.textContent = cego ? "Confirmar a ordem" : "Conferir a ordem";
      ok.addEventListener("click", function () {
        ok.disabled = true; Array.prototype.forEach.call(ol.querySelectorAll("button"), function (b) { b.disabled = true; });
        var certa = ordem.every(function (ix, pos) { return ix === pos; });
        if (!certa && !cego) { ordem = q.itens.map(function (_, i) { return i; }); desenhar(); Array.prototype.forEach.call(ol.querySelectorAll("button"), function (b) { b.disabled = true; }); }
        responder(certa, ordem.slice());
      });
      corpo.appendChild(ok);
    }
    raiz.appendChild(c);
  }
  function resultado() {
    var raiz = $("quiz"); raiz.innerHTML = "";
    var certas = 0, rever = [];
    modulo.quiz.perguntas.forEach(function (q, i) { if (Q.primeira[i]) certas++; else rever.push(q); });
    var nota = Math.round(certas / Q.total * 100), passou = certas === Q.total;
    guardar("quiz-" + modulo.id, { nota: nota, quando: new Date().toISOString() }); portal.quiz(modulo, nota);
    var c = document.createElement("div"); c.className = "q";
    c.innerHTML = "<p class='conta'>Resultado</p><p class='nota'></p><h2></h2><p></p><ul class='rever'></ul><div class='acoes' style='justify-content:flex-start'><button class='secundario'>Refazer o quiz</button></div>";
    c.children[1].textContent = certas + " de " + Q.total; c.children[1].style.color = passou ? "var(--ok)" : "var(--texto)";
    c.children[2].textContent = "Você acertou " + certas + " de " + Q.total + " na primeira tentativa. Era só para praticar: não vale nota.";
    c.children[3].textContent = rever.length ? "Vale rever estes pontos:" : (modulo.final ? "Você não errou nenhuma. Treinamento concluído!" : "Você não errou nenhuma. Pode seguir para o próximo módulo.");
    rever.forEach(function (q) {
      var li = document.createElement("li"); li.innerHTML = "<span></span> "; li.firstChild.textContent = q.tema + ".";
      if (q.rever != null) { var b = document.createElement("button"); b.textContent = rotuloRever(q.rever); b.addEventListener("click", function () { verTrecho(q.rever); }); li.appendChild(b); }
      c.children[4].appendChild(li);
    });
    c.querySelector(".acoes button").addEventListener("click", montarQuiz); botaoSeguir(c.querySelector(".acoes")); raiz.appendChild(c);
  }
  /** Botão da próxima etapa no fim de todo quiz (dono, 15/12/2026): o próximo módulo,
   *  a prova final ou, no último passo, a volta aos cursos (no portal) ou ao Módulo 1. */
  function botaoSeguir(acoes) {
    var i = T.modulos.indexOf(modulo), prox = i >= 0 ? T.modulos[i + 1] : null;
    var volta = document.querySelector("a.voltar"), b = document.createElement("button");
    b.className = "primario"; b.dataset.seguir = prox ? String(prox.id) : "fim";
    if (prox) {
      b.textContent = prox.final ? "Ir para a prova final" : "Próximo: Módulo " + prox.id + " · " + prox.titulo;
      b.addEventListener("click", function () { abrirModulo(prox); window.scrollTo(0, 0); });
    } else if (volta) {
      b.textContent = "Voltar aos cursos";
      b.addEventListener("click", function () { volta.click(); });
    } else if (T.modulos.length > 1) {
      b.textContent = "Voltar ao Módulo 1";
      b.addEventListener("click", function () { abrirModulo(T.modulos[0]); window.scrollTo(0, 0); });
    } else return;
    acoes.insertBefore(b, acoes.firstChild);
  }
  function rotuloRever(r) { return "Rever no vídeo (" + (typeof r === "object" ? "Módulo " + r.modulo + ", " + mmss(r.t) : mmss(r)) + ")"; }
  function verTrecho(r) {
    if (typeof r !== "object") return irPara(r);
    var m = T.modulos.filter(function (x) { return x.id === r.modulo; })[0];
    if (m) { abrirModulo(m); irPara(r.t); }
  }
  var montarQuizBase = montarQuiz;
  montarQuiz = function () { if (modulo.final) return montarFinal(); montarQuizBase(); Q.erradas = []; Q.totalRodada = Q.total; };

  // ------------------------------------------------------------ quiz final --
  // Decisões do dono em 16/11/2026: o aluno vê só a nota (não quais acertou); cada tentativa
  // sorteia 5 perguntas. Desde 15/12/2026 (dono): é a prova do curso, com nota e reprovação; são 3
  // tentativas e, sem a nota mínima na terceira, reprova, fecha e o portal avisa o Well.
  // A tentativa conta ao começar e fica guardada no navegador: recarregar continua a mesma.
  // Toda ação relê o que está gravado antes de decidir (duas abas abertas não dão tentativa extra,
  // sorteio novo nem resposta trocada), e o navegador guarda só a resposta dada, nunca se acertou.
  var TENTATIVAS = 3, SORTEADAS = 5, memFinal = null, semArmazenamento = false, assinatura = "", semEventos = false, travaAte = 0;
  function fim() { return T.modulos.filter(function (m) { return m.final; })[0]; }
  function estadoFinal() {
    var st = null;
    if (!semArmazenamento) { try { var v = localStorage.getItem("treino:" + T.papel + ":final"); st = v ? JSON.parse(v) : null; } catch (e) { semArmazenamento = true; } }
    if (semArmazenamento) st = memFinal; // sem armazenamento no navegador, vale a cópia desta página
    if (!st || !st.tent || !st.tent.length) st = { v: 2, tent: [] };
    st = portal.mesclar(st);
    var ids = {}; fim().quiz.perguntas.forEach(function (q) { ids[q.id] = 1; });
    st.tent.forEach(function (t) { t.ids = t.ids.filter(function (id) { return ids[id]; }); }); // pergunta retirada depois do sorteio
    return st;
  }
  function salvarFinal(st) {
    memFinal = st; assinatura = JSON.stringify(st);
    try { localStorage.setItem("treino:" + T.papel + ":final", assinatura); } catch (e) { semArmazenamento = true; }
  }
  function corteFinal() { return Math.round(fim().quiz.corte * 100); }
  function passou(t) { return t.fim && t.nota >= corteFinal(); }
  function fechado(st) { return st.tent.some(passou) || (st.tent.length >= TENTATIVAS && st.tent[st.tent.length - 1].fim); }
  function melhorNota(st) { return st.tent.reduce(function (m, t) { return t.fim ? Math.max(m, t.nota) : m; }, 0); }
  function embaralhar(v) { v = v.slice(); for (var i = v.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = v[i]; v[i] = v[j]; v[j] = x; } return v; }
  /** A resposta dada está certa? Calculado só na hora da nota; não fica gravado por pergunta. */
  function acertou(q, r) {
    if (r === true || r === false) return r; // tentativa gravada pela versão anterior do player
    if (r == null) return false;
    // Pergunta que era de ordenar e virou de escolha (dono, 22/12/2026): a resposta gravada antes, uma
    // ordem, segue corrigida pela regra antiga.
    if (q.tipo === "cenario") return Array.isArray(r) ? r.every(function (ix, pos) { return ix === pos; }) : r === q.correta;
    if (q.tipo === "ordenar") return r.length === q.itens.length && r.every(function (ix, pos) { return ix === pos; });
    if (q.tipo === "clique") { var cx = q.caixa, f = 14; return r.x >= cx.x - f && r.x <= cx.x + cx.w + f && r.y >= cx.y - f && r.y <= cx.y + cx.h + f; }
    return false;
  }
  function sortear(st) {
    var qs = fim().quiz.perguntas, usadas = {};
    st.tent.forEach(function (t) { t.ids.forEach(function (id) { usadas[id] = 1; }); });
    var todas = qs.map(function (q) { return q.id; });
    // A segunda tentativa prefere as perguntas que não saíram na primeira e só completa com repetidas se faltar.
    var ids = embaralhar(todas.filter(function (id) { return !usadas[id]; })).concat(embaralhar(todas.filter(function (id) { return usadas[id]; }))).slice(0, Math.min(SORTEADAS, todas.length));
    var t = { ids: embaralhar(ids), alts: {}, ord: {}, resp: {}, fim: false, certas: null, nota: null, inicio: new Date().toISOString() };
    qs.forEach(function (q) {
      if (ids.indexOf(q.id) < 0) return;
      if (q.tipo === "cenario") t.alts[q.id] = embaralhar(q.alternativas.map(function (_, i) { return i; }));
      if (q.tipo === "ordenar") { var o, n = 0; do { o = embaralhar(q.itens.map(function (_, i) { return i; })); } while (q.itens.length > 1 && n++ < 50 && o.every(function (ix, pos) { return ix === pos; })); t.ord[q.id] = o; }
    });
    return t;
  }
  /** Depois de cada troca de tela do quiz final, os cliques são ignorados por meio segundo:
   *  o segundo clique de um clique duplo não responde a pergunta seguinte nem pula um aviso. */
  function trocaDeTela() { travaAte = Date.now() + 500; }
  $("quiz").addEventListener("click", function (ev) {
    if (modulo && modulo.final && Date.now() < travaAte) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);

  /** Monta a tela do quiz final sempre pelo que está gravado. */
  function montarFinal() {
    var st = estadoFinal(); assinatura = JSON.stringify(st);
    var ult = st.tent[st.tent.length - 1];
    if (ult && !ult.fim) return retomar(st, st.tent.length);
    if (fechado(st)) return telaFechado(st);
    telaAbertura(st);
  }
  function telaAbertura(st) {
    var raiz = $("quiz"); raiz.innerHTML = ""; trocaDeTela();
    var k = st.tent.length + 1, n = Math.min(SORTEADAS, fim().quiz.perguntas.length), c = document.createElement("div"); c.className = "q";
    c.innerHTML = "<p class='conta'></p><h2>Prova final: todos os módulos</h2><p></p><p class='aviso-final'></p><div class='acoes' style='justify-content:flex-start'><button class='primario'></button></div>";
    c.children[0].textContent = n + " perguntas sorteadas · nota mínima " + corteFinal() + "% · " + TENTATIVAS + " tentativas";
    c.children[2].textContent = "É a prova do curso: vale nota e reprova. Situações que juntam o que você viu em todos os módulos. Cada tentativa sorteia " + n + " perguntas. Você tem " + TENTATIVAS + " tentativas: sem a nota mínima na última, você fica reprovado e a prova fecha. Você vê a nota no fim; o resultado não mostra quais você acertou.";
    c.children[3].textContent = k > 1 ? (k === TENTATIVAS ? "Esta é a sua última tentativa. " : "") + "Suas notas até aqui: " + st.tent.map(function (t) { return t.nota + "%"; }).join(" · ") + "." : "";
    c.children[3].hidden = k === 1;
    var b = c.querySelector("button"); b.textContent = "Começar a tentativa " + k + " de " + TENTATIVAS;
    b.addEventListener("click", function () { comecar(k); });
    raiz.appendChild(c);
  }
  /** Começar a tentativa k: só cria se, no gravado, não houver tentativa em andamento, o quiz não estiver
   *  fechado e a próxima tentativa for mesmo a k. Senão, mostra o que o gravado manda (a tentativa em andamento,
   *  a tela de fechado ou a abertura certa). A tentativa conta aqui. */
  function comecar(k) {
    var st = estadoFinal(), ult = st.tent[st.tent.length - 1];
    if ((ult && !ult.fim) || fechado(st) || st.tent.length + 1 !== k || st.tent.length >= TENTATIVAS) return montarFinal();
    st.tent.push(sortear(st)); salvarFinal(st); retomar(st, st.tent.length);
  }
  function retomar(st, k) {
    var t = st.tent[k - 1], qs = fim().quiz.perguntas, pos = {}; qs.forEach(function (q, i) { pos[q.id] = i; });
    var fila = t.ids.filter(function (id) { return !(id in t.resp); }).map(function (id) { return pos[id]; });
    if (!fila.length) return concluir(st, k);
    Q = { fila: fila, primeira: {}, total: t.ids.length, rodada: 1, erradas: [], totalRodada: t.ids.length, tent: t, nTent: k };
    pergunta();
  }
  function registrarFinal(q, dada) {
    var st = estadoFinal(), t = st.tent[Q.nTent - 1];
    if (!t || t.fim || st.tent.length !== Q.nTent || t.ids.indexOf(q.id) < 0 || (q.id in t.resp)) { montarFinal(); return false; }
    t.resp[q.id] = dada; salvarFinal(st); return true;
  }
  /** Fecha a tentativa k (uma vez só: tentativa terminada nunca é regravada) e mostra o resultado dela. */
  function concluir(st, k) {
    var t = st.tent[k - 1], porId = {}; fim().quiz.perguntas.forEach(function (q) { porId[q.id] = q; });
    if (!t.fim) {
      t.certas = t.ids.filter(function (id) { return acertou(porId[id], t.resp[id]); }).length;
      t.nota = t.ids.length ? Math.round(t.certas / t.ids.length * 100) : 0; t.fim = true; salvarFinal(st);
      guardar("quiz-final", { nota: melhorNota(st), quando: new Date().toISOString() });
      portal.final(k, t);
    }
    var raiz = $("quiz"); raiz.innerHTML = ""; trocaDeTela(); var ok = passou(t), c = document.createElement("div"); c.className = "q";
    c.innerHTML = "<p class='conta'></p><p class='nota'></p><h2></h2><p></p><p></p><p class='aviso-final'></p><div class='acoes' style='justify-content:flex-start'></div>";
    c.children[0].textContent = "Tentativa " + k + " de " + TENTATIVAS;
    c.children[1].textContent = t.nota + "%"; c.children[1].style.color = ok ? "var(--ok)" : "var(--erro)";
    c.children[2].textContent = (ok ? "Aprovado: você acertou " : k >= TENTATIVAS ? "Reprovado: você acertou " : "Ainda não: você acertou ") + t.certas + " de " + t.ids.length + ".";
    c.children[3].textContent = "A nota mínima é " + corteFinal() + "%.";
    c.children[4].textContent = "A prova final mostra só a nota, sem indicar quais respostas você acertou.";
    if (ok) c.children[5].textContent = "Prova final aprovada. Nota: " + t.nota + "%.";
    else if (k < TENTATIVAS) {
      c.children[5].textContent = (TENTATIVAS - k === 1 ? "Você ainda tem 1 tentativa, com um novo sorteio de perguntas." : "Você ainda tem " + (TENTATIVAS - k) + " tentativas, com um novo sorteio de perguntas.");
      var b = document.createElement("button"); b.className = "primario"; b.textContent = "Usar a tentativa " + (k + 1);
      b.addEventListener("click", montarFinal); c.children[6].appendChild(b);
    } else c.children[5].textContent = reprovadoTexto(st);
    if (ok || k >= TENTATIVAS) botaoSeguir(c.children[6]);
    raiz.appendChild(c);
  }
  /** Reprovado nas tentativas: no portal, o Well é avisado (o servidor manda o aviso). */
  function reprovadoTexto(st) {
    return "Reprovado: você usou as " + TENTATIVAS + " tentativas sem a nota mínima. A prova final está fechada. Melhor nota: " + melhorNota(st) + "%." + (portal.ligado ? " A Wellmix foi avisada e vai combinar com você os próximos passos." : "");
  }
  function telaFechado(st) {
    var raiz = $("quiz"); raiz.innerHTML = ""; trocaDeTela(); var ok = st.tent.some(passou), melhor = melhorNota(st), c = document.createElement("div"); c.className = "q";
    c.innerHTML = "<p class='conta'>Prova final</p><p class='nota'></p><h2></h2><p></p><p></p><div class='acoes' style='justify-content:flex-start'></div>";
    c.children[1].textContent = melhor + "%"; c.children[1].style.color = ok ? "var(--ok)" : "var(--erro)";
    c.children[2].textContent = ok ? "Prova final aprovada. Nota: " + melhor + "%." : reprovadoTexto(st);
    c.children[3].textContent = st.tent.map(function (t, i) { return "Tentativa " + (i + 1) + ": " + t.nota + "% (" + t.certas + " de " + (t.total || t.ids.length) + ")"; }).join(" · ");
    c.children[4].textContent = "A nota mínima é " + corteFinal() + "%. A prova final mostra só a nota, sem indicar quais respostas você acertou.";
    botaoSeguir(c.children[5]);
    raiz.appendChild(c);
  }
  /** Outra aba mexeu no quiz final, a página voltou pelo botão "voltar" ou a aba ganhou o foco:
   *  se o gravado mudou desde a última montagem, a tela é refeita por ele. */
  function reverFinal() {
    if (semEventos || !modulo || !modulo.final) return;
    if (JSON.stringify(estadoFinal()) !== assinatura) montarFinal();
  }
  window.addEventListener("storage", reverFinal); window.addEventListener("pageshow", reverFinal); window.addEventListener("focus", reverFinal);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) reverFinal(); });

  // ---------------------------------------------------------------- início --
  document.title = T.titulo;
  var nav = $("modulos");
  T.modulos.forEach(function (m) {
    var b = document.createElement("button"); b.textContent = m.final ? m.titulo : "Módulo " + m.id + " · " + m.titulo; b.dataset.id = m.id;
    b.addEventListener("click", function () { abrirModulo(m); }); nav.appendChild(b);
  });
  nav.hidden = T.modulos.length < 2;
  abrirModulo(T.modulos[0]);
  window.__treinoTeste = { irPara: irPara, abrirSim: abrirSim, aba: aba, // usado pelo teste do pacote
    finalEstado: function () { return JSON.parse(JSON.stringify(estadoFinal())); }, // só o sorteio, as respostas dadas e a nota de cada tentativa
    finalSemEventos: function (v) { semEventos = !!v; }, // o teste simula uma aba que não soube da mudança
    abrirModulo: function (id) { abrirModulo(T.modulos.filter(function (x) { return String(x.id) === String(id); })[0]); } };
})();
