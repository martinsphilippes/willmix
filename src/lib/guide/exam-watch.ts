/*
 * Guia fechado na prova final (dono, 15/12/2026: "não pode ter acesso na
 * hora de a pessoa fazer o quiz final"; docs/GUIDE.md). A página do player
 * do curso (servida pelo portal em /app/training/<curso>/<língua>/…) ganha
 * este script, que olha a tela do player a cada segundo:
 *  - prova final aberta = o módulo da prova (o player esconde a aba "Vídeo"
 *    e mostra o painel do quiz) ou o botão da prova marcado nos módulos;
 *  - enquanto ela está aberta, avisa a página do portal em volta (o balão e
 *    o Guia do Treinamento somem na hora) e o servidor a cada 30 s (a IA do
 *    Guia não responde a esse login, também em outra aba);
 *  - quando sai da prova (outro módulo, fechou a aba), solta a trava.
 */
export const EXAM_WATCH_SCRIPT = String.raw`(function () {
  var open = false, lastBeat = 0;
  function finalOpen() {
    var video = document.getElementById("aba-video"), quiz = document.getElementById("painel-quiz");
    if (video && video.hidden && quiz && !quiz.hidden) return true;
    var pressed = document.querySelector('#modulos [aria-pressed="true"]');
    return !!(pressed && /prova final|quiz final|期末|最终测验|final exam/i.test(pressed.textContent || ""));
  }
  function server(state) {
    var body = JSON.stringify({ open: state });
    try {
      if (!state && navigator.sendBeacon) { navigator.sendBeacon("/api/guide/exam", new Blob([body], { type: "application/json" })); return; }
      fetch("/api/guide/exam", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: body, keepalive: true }).catch(function () {});
    } catch (e) {}
  }
  function tellPortal(state) {
    try { if (window.top && window.top !== window) window.top.postMessage({ wmGuideExam: state }, location.origin); } catch (e) {}
  }
  function check() {
    var now = finalOpen();
    if (now) {
      tellPortal(true);
      if (!open || Date.now() - lastBeat > 30000) { lastBeat = Date.now(); server(true); }
    } else if (open) { tellPortal(false); server(false); }
    open = now;
  }
  setInterval(check, 1000);
  window.addEventListener("pagehide", function () { if (open) { open = false; tellPortal(false); server(false); } });
})();`;

/** A página do player com o vigia da prova final (antes do </body>). */
export function withExamWatch(html: string): string {
  const tag = `<script>${EXAM_WATCH_SCRIPT}</script>`;
  const at = html.toLowerCase().lastIndexOf("</body>");
  return at < 0 ? html + tag : html.slice(0, at) + tag + html.slice(at);
}
