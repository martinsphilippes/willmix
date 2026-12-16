#!/usr/bin/env node
// Converte os cursos do Treinamento do Portal (assets/dados.js + guia-rapido.html de cada curso)
// em pedaços de texto para o Guia Wellmix. Gera também o catálogo dos cursos (um trecho por curso
// e um trecho com o mapa geral) e carrega, marcados como versão anterior, os trechos dos 20
// treinamentos por papel de 18/11/2026 (opcional, a partir do treinamentos.json antigo).
//
// Uso: node treinamentos-para-json.mjs <pasta dos cursos> <saida treinamentos.json> [--antigos <treinamentos.json antigo>] [--hub <index.html do Treinamento Wellmix>]
//
// <pasta dos cursos>/<slug>/assets/dados.js e <slug>/guia-rapido.html, baixados de cada página
// de curso (Artifact read com `paths`). dados.js é avaliado num sandbox `vm` sem rede nem require,
// só com um `window` falso; o resultado é copiado por JSON (só dados).

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

// Cursos atuais (dono, 10/12 e 15/12/2026; docs/TRAINING.md seções 6 e 7). O `curso` é o id no portal
// (pasta no bucket `training`); `narracao: false` nos cursos em chinês, cuja legenda é a mesma do português.
const CURSOS = [
  {
    slug: "boas-vindas",
    curso: "boas-vindas",
    lingua: "pt",
    rotulo: "Boas-vindas ao Portal",
    url: "https://claude.ai/artifact/839nSti2GTvfcqdQoZtPwq",
  },
  {
    slug: "boas-vindas-zh",
    curso: "boas-vindas",
    lingua: "zh",
    rotulo: "Boas-vindas ao Portal (chinês)",
    url: "https://claude.ai/artifact/AgkzrG2BSDH7ANDEfPs3Hr",
    narracao: false,
  },
  {
    slug: "equipe",
    curso: "equipe",
    lingua: "pt",
    rotulo: "Equipe: do Book à Consulta",
    url: "https://claude.ai/artifact/16fnhkf7UK4AsMGGLksAGy",
  },
  {
    slug: "cadastro",
    curso: "cadastro",
    lingua: "pt",
    rotulo: "Cadastrar produto",
    url: "https://claude.ai/artifact/L25jmXbXyMKf96An84TAuL",
  },
  {
    slug: "fornecedor",
    curso: "fornecedor",
    lingua: "pt",
    rotulo: "Fornecedor",
    url: "https://claude.ai/artifact/1zA9zMyRJi37fx29JwGZD2",
  },
  {
    slug: "fornecedor-zh",
    curso: "fornecedor",
    lingua: "zh",
    rotulo: "Fornecedor (chinês)",
    url: "https://claude.ai/artifact/Tvmb9SwvmpEQYdyf43HLrD",
    narracao: false,
  },
  {
    slug: "despachante",
    curso: "despachante",
    lingua: "pt",
    rotulo: "Despachante: Mesa do NCM",
    url: "https://claude.ai/artifact/Y3F8XPcRSDhrCfNSUQCpYy",
  },
];

// Quem recebe cada curso no portal (docs/TRAINING.md, seção 7.1).
const QUEM = {
  "boas-vindas":
    "Todo login (equipe Wellmix, fornecedores, parceiros de serviço e clientes); vem primeiro na lista de cada um.",
  equipe:
    "Equipe Wellmix que abre o Book ou a Consulta (telas `booking` ou `quotes`): na fase 1 do go-live, o Gerente de produto (GP) e o Comprador.",
  cadastro:
    "Equipe Wellmix que abre o Cadastrar produto (tela `productRegistration`): o time de Cadastro e o Comprador.",
  fornecedor:
    "Fornecedores (papel `supplier`: Fornecedor, Trading, Supplier e Factory), em português ou em chinês. O GP parceiro faz só os módulos de entrar e do book.",
  despachante: "Despachante aduaneiro (papel `broker`).",
};
// Cursos atuais que tomaram o lugar de treinamentos antigos (por papel, 18/11/2026).
const SUBSTITUI = {
  fornecedor: "Fornecedor",
  cadastro: "Cadastro",
  despachante: "Despachante",
  equipe: "Gerente de produto",
};

const mmss = (t) =>
  `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}`;

const MIN = 800; // abaixo disso, junta com o vizinho do mesmo módulo
const MAX = 3000; // acima disso, divide por parágrafo e depois por frase
const LETRAS = "abcdefghij";

const args = process.argv.slice(2);
const opcao = (nome) => {
  const i = args.indexOf(nome);
  if (i < 0) return null;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const antigosF = opcao("--antigos");
const hubF = opcao("--hub");
const [rawDir, outFile] = args;
if (!rawDir || !outFile) {
  console.error(
    "uso: node treinamentos-para-json.mjs <pasta dos cursos> <treinamentos.json> [--antigos <json antigo>] [--hub <index.html do Treinamento Wellmix>]",
  );
  process.exit(1);
}

// ---------- leitura ----------

function carregarDados(file) {
  const sandbox = { window: {} };
  vm.createContext(sandbox, {
    codeGeneration: { strings: false, wasm: false },
  });
  new vm.Script(fs.readFileSync(file, "utf8"), { filename: file }).runInContext(
    sandbox,
    { timeout: 2000 },
  );
  const keys = Object.keys(sandbox.window);
  if (!sandbox.window.TREINO)
    throw new Error(`window.TREINO ausente (chaves: ${keys.join(", ")})`);
  return JSON.parse(JSON.stringify(sandbox.window.TREINO));
}

function decodificar(s) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16)),
    )
    .replace(/&amp;/g, "&");
}
const semTags = (s) =>
  decodificar(s.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
const limpa = (s) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .trim();
// "Antes, assista..." já se explica; outros avisos ganham o rótulo
const comRotulo = (s) =>
  /^(antes|comece)\b/i.test(s) ? s : `Antes desta trilha: ${s}`;

// ---------- divisão do texto ----------

function frases(par) {
  return par.split(/(?<=[.!?…])\s+(?=["“(]?[A-ZÀ-Ý0-9])/u);
}

// Junta blocos (parágrafos) em pedaços de até MAX caracteres, sem cortar frase.
function empacotar(cabecalho, blocos) {
  const partes = [];
  let atual = [];
  let tam = cabecalho.length;
  const fecha = () => {
    if (atual.length) partes.push(atual);
    atual = [];
    tam = cabecalho.length + 20;
  };
  const unidades = [];
  for (const b of blocos) {
    if (cabecalho.length + b.length + 2 <= MAX) unidades.push(b);
    else {
      // bloco grande: quebra por frase
      let buf = "";
      for (const f of frases(b)) {
        if (buf && cabecalho.length + buf.length + f.length + 3 > MAX) {
          unidades.push(buf);
          buf = "";
        }
        buf = buf ? `${buf} ${f}` : f;
      }
      if (buf) unidades.push(buf);
    }
  }
  // partes equilibradas: o total dividido pelo menor número de partes que cabe em MAX
  const total = unidades.reduce((a, u) => a + u.length + 2, 0);
  const n = Math.max(
    1,
    Math.ceil((total + cabecalho.length) / (MAX - cabecalho.length - 450)),
  );
  const alvo = total / n;
  let acumulado = 0;
  for (const u of unidades) {
    const cheio = tam + u.length + 2 > MAX;
    const passou =
      atual.length &&
      acumulado + (u.length + 2) / 2 > alvo * (partes.length + 1);
    if (atual.length && (cheio || passou)) fecha();
    atual.push(u);
    tam += u.length + 2;
    acumulado += u.length + 2;
  }
  fecha();
  return partes.map(
    (p, i) =>
      (i === 0 ? `${cabecalho}\n\n` : `${cabecalho} (continuação)\n\n`) +
      p.join("\n\n"),
  );
}

// Junta pedaços pequenos vizinhos (mesmo grupo) e divide os grandes.
// itens: [{ chave, rotulo, cabecalho, blocos }]; retorna [{ chave, rotulo, texto }]
function agrupar(itens, juntaChaves, juntaRotulos, cabecalhoDe) {
  const grupos = [];
  let g = null;
  const tamanho = (x) =>
    x.reduce((a, i) => a + i.blocos.reduce((b, s) => b + s.length + 2, 0), 0);
  for (const it of itens) {
    if (!g) g = [it];
    else if (tamanho(g) < MIN)
      g.push(it); // pequeno: junta com o próximo (se passar de MAX, divide depois)
    else {
      grupos.push(g);
      g = [it];
    }
  }
  if (g) {
    const ult = grupos[grupos.length - 1];
    if (ult && tamanho(g) < MIN) ult.push(...g);
    else grupos.push(g);
  }
  const saida = [];
  for (const grp of grupos) {
    const chave = juntaChaves(grp.map((i) => i.chave));
    const rotulo = juntaRotulos(grp.map((i) => i.rotulo));
    const blocos =
      grp.length === 1
        ? grp[0].blocos
        : grp.flatMap((i) => [`## ${i.rotulo}`, ...i.blocos]);
    const textos = empacotar(cabecalhoDe(rotulo), blocos);
    textos.forEach((texto, k) => {
      saida.push({
        chave: textos.length > 1 ? `${chave}:p${k + 1}` : chave,
        rotulo:
          textos.length > 1
            ? `${rotulo} (parte ${k + 1} de ${textos.length})`
            : rotulo,
        texto,
      });
    });
  }
  return saida;
}

// ---------- módulos e capítulos ----------

function tituloCapitulo(t) {
  return limpa(t).replace(/^\d+\s*·\s*/, "");
}
function rotuloCapitulo(cap, i) {
  const t = tituloCapitulo(cap.titulo);
  if (/^\d+\s*·/.test(cap.titulo)) return `Capítulo ${i} (${t})`;
  return t; // "Boas-vindas", "Resumo"
}

function capituloDoTempo(mod, t) {
  let idx = 0;
  mod.capitulos.forEach((c, i) => {
    if (t >= c.inicio - 0.05) idx = i;
  });
  return idx;
}

function narracao(mod, cap, i) {
  const fim = mod.capitulos[i + 1]?.inicio ?? Infinity;
  const leg = mod.legendas.filter(
    (l) => l[0] >= cap.inicio - 0.05 && l[0] < fim - 0.05,
  );
  const pars = [];
  let par = "";
  let fimAnterior = null;
  for (const [ini, fimL, txt] of leg) {
    const t = limpa(txt);
    if (!t) continue;
    if (
      par &&
      fimAnterior !== null &&
      ini - fimAnterior > 1.0 &&
      /[.!?:…"”]$/.test(par)
    ) {
      pars.push(par);
      par = "";
    }
    par = par ? `${par} ${t}` : t;
    fimAnterior = fimL;
  }
  if (par) pars.push(par);
  return pars;
}

function textoSimulacao(sim) {
  const linhas = [`Simulação na tela: ${limpa(sim.titulo)}`];
  sim.passos.forEach((p, k) => {
    let l = `${k + 1}. ${limpa(p.instrucao)}`;
    if (p.tipo === "digitar" && p.valor)
      l += ` (exemplo digitado na simulação: "${limpa(p.valor)}")`;
    linhas.push(l);
  });
  return linhas.join("\n");
}

function textoPausa(p) {
  return [
    `Prática (pause o vídeo e faça): ${limpa(p.titulo)}`,
    ...p.itens.map((x, k) => `${k + 1}. ${limpa(x)}`),
  ].join("\n");
}

function chunksModulo(
  papel,
  slug,
  url,
  T,
  mod,
  extraIntro,
  comNarracao = true,
) {
  const nomeMod = `Módulo ${mod.id} (${limpa(mod.titulo)})`;
  const caps = mod.capitulos;
  // simulações por capítulo: pelo id (m3-c2-..., c2-...) ou pela pausa que a chama
  const simsPorCap = new Map();
  const pausaDaSim = new Map(
    mod.pausas.filter((p) => p.sim).map((p) => [p.sim, p]),
  );
  for (const s of mod.simulacoes) {
    const m = /^(?:m(\d+)-)?c(\d+)-/.exec(s.id);
    let idx = m && Number(m[2]) < caps.length ? Number(m[2]) : null;
    if (idx === null && pausaDaSim.has(s.id))
      idx = capituloDoTempo(mod, pausaDaSim.get(s.id).t);
    if (idx === null) idx = Math.max(0, caps.length - 2);
    if (!simsPorCap.has(idx)) simsPorCap.set(idx, []);
    simsPorCap.get(idx).push(s);
  }
  const pausasPorCap = new Map();
  for (const p of mod.pausas) {
    const idx = capituloDoTempo(mod, p.t);
    if (!pausasPorCap.has(idx)) pausasPorCap.set(idx, []);
    pausasPorCap.get(idx).push(p);
  }
  const itens = caps
    .map((cap, i) => {
      const blocos = [];
      if (i === 0 && extraIntro) blocos.push(extraIntro);
      const fimCap = caps[i + 1]?.inicio ?? mod.duracao;
      if (typeof cap.inicio === "number")
        blocos.push(
          `No vídeo do módulo: de ${mmss(cap.inicio)} a ${mmss(fimCap || cap.inicio)}.`,
        );
      const pars = comNarracao ? narracao(mod, cap, i) : [];
      if (pars.length)
        blocos.push(`Narração do vídeo:\n${pars[0]}`, ...pars.slice(1));
      for (const p of pausasPorCap.get(i) || []) blocos.push(textoPausa(p));
      for (const s of simsPorCap.get(i) || []) blocos.push(textoSimulacao(s));
      return { chave: `c${i}`, rotulo: rotuloCapitulo(cap, i), blocos };
    })
    .filter((it) => it.blocos.length);

  const juntaChaves = (ks) =>
    ks.length === 1 ? ks[0] : `${ks[0]}-${ks[ks.length - 1].slice(1)}`;
  const juntaRotulos = (rs) => rs.join(" + ");
  const cab = (rotulo) => `Treinamento ${papel} · ${nomeMod} · ${rotulo}`;
  return agrupar(itens, juntaChaves, juntaRotulos, cab).map((c) => ({
    id: `trein:${slug}:m${mod.id}:${c.chave}`,
    fonte: `Treinamento ${papel} · ${nomeMod} · ${c.rotulo}`,
    papel,
    tipo: "modulo",
    url,
    texto: c.texto,
  }));
}

// ---------- quizzes ----------

function rotuloRever(T, modAtual, rever) {
  if (rever === undefined || rever === null) return null;
  const modId = typeof rever === "object" ? rever.modulo : modAtual.id;
  const t = typeof rever === "object" ? rever.t : rever;
  const mod = T.modulos.find((m) => String(m.id) === String(modId) && !m.final);
  if (!mod || typeof t !== "number") return null;
  const i = capituloDoTempo(mod, t);
  return `Módulo ${mod.id} (${limpa(mod.titulo)}), ${rotuloCapitulo(mod.capitulos[i], i)}`;
}

function textoPergunta(T, mod, q, n) {
  const tema = q.tema ? ` · Tema: ${limpa(q.tema)}` : "";
  const linhas = [];
  if (q.tipo === "ordenar") {
    linhas.push(`Pergunta ${n} (pôr na ordem)${tema}`, limpa(q.enunciado));
    linhas.push("Ordem correta:");
    q.itens.forEach((it, k) => linhas.push(`${k + 1}. ${limpa(it)}`));
  } else if (q.tipo === "clique") {
    linhas.push(
      `Pergunta ${n} (clicar no lugar certo da tela)${tema}`,
      limpa(q.enunciado),
    );
    linhas.push(
      "Resposta correta: clicar no ponto marcado na tela do portal (ver a explicação).",
    );
  } else {
    linhas.push(`Pergunta ${n} (múltipla escolha)${tema}`, limpa(q.enunciado));
    (q.alternativas || []).forEach((a, k) =>
      linhas.push(`${LETRAS[k]}) ${limpa(a)}`),
    );
    if (
      typeof q.correta === "number" &&
      q.alternativas?.[q.correta] !== undefined
    ) {
      linhas.push(
        `Resposta correta: ${LETRAS[q.correta]}) ${limpa(q.alternativas[q.correta])}`,
      );
    }
  }
  if (q.feedback) linhas.push(`Explicação: ${limpa(q.feedback)}`);
  const rv = rotuloRever(T, mod, q.rever);
  if (rv) linhas.push(`Para rever: ${rv}.`);
  return linhas.join("\n");
}

function chunksQuiz(papel, slug, url, T, mod) {
  const perguntas = mod.quiz?.perguntas || [];
  if (!perguntas.length) return [];
  const nome = mod.final
    ? "Prova final (todos os módulos)"
    : `Quiz do Módulo ${mod.id} (${limpa(mod.titulo)})`;
  // dono, 15/12/2026 (docs/TRAINING.md 7.7): o quiz do módulo é só prática; a prova final sorteia 5 perguntas, 3 tentativas
  const corte = mod.final
    ? ` · vale nota: 3 tentativas, 5 perguntas sorteadas desta lista em cada uma${typeof mod.quiz.corte === "number" ? `, nota mínima ${Math.round(mod.quiz.corte * 100)}%` : ""}`
    : " · só prática, não vale nota";
  const cab = `Treinamento ${papel} · ${nome}${corte}`;
  const blocos = perguntas.map((q, k) => textoPergunta(T, mod, q, k + 1));
  const textos = empacotar(cab, blocos);
  const chave = mod.final ? "final" : `m${mod.id}`;
  return textos.map((texto, k) => ({
    id: `trein:${slug}:quiz:${chave}${textos.length > 1 ? `:p${k + 1}` : ""}`,
    fonte: `Treinamento ${papel} · ${nome}${textos.length > 1 ? ` (parte ${k + 1} de ${textos.length})` : ""}`,
    papel,
    tipo: "quiz",
    url,
    texto,
  }));
}

// ---------- guia rápido ----------

function lerGuia(html) {
  const aviso = /<p class="aviso">([\s\S]*?)<\/p>/.exec(html);
  const rodape = /<footer>([\s\S]*?)<\/footer>/.exec(html);
  const secoes = [];
  for (const m of html.matchAll(/<section>([\s\S]*?)<\/section>/g)) {
    const s = m[1];
    const mod = /<p class="mod">([\s\S]*?)<\/p>/.exec(s);
    const h2 = /<h2>([\s\S]*?)<\/h2>/.exec(s);
    const ol = /<ol>([\s\S]*?)<\/ol>/.exec(s);
    const passos = ol
      ? [...ol[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => semTags(x[1]))
      : [];
    const cuidados = [];
    const ul = /<ul class="cuidado">([\s\S]*?)<\/ul>/.exec(s);
    if (ul) {
      for (const li of ul[1].matchAll(/<li>([\s\S]*?)<\/li>/g)) {
        const st = /<strong>([\s\S]*?)<\/strong>([\s\S]*)/.exec(li[1]);
        cuidados.push(
          st
            ? { problema: semTags(st[1]), solucao: semTags(st[2]) }
            : { problema: semTags(li[1]), solucao: "" },
        );
      }
    }
    const resto = s.replace(
      /<p class="mod">[\s\S]*?<\/p>|<h2>[\s\S]*?<\/h2>|<ol>[\s\S]*?<\/ol>|<h3>[\s\S]*?<\/h3>|<ul class="cuidado">[\s\S]*?<\/ul>/g,
      "",
    );
    secoes.push({
      modulo: mod ? semTags(mod[1]) : "",
      titulo: h2 ? semTags(h2[1]) : "",
      passos,
      cuidados,
      sobra: semTags(resto),
    });
  }
  return {
    aviso: aviso ? semTags(aviso[1]) : "",
    rodape: rodape ? semTags(rodape[1]) : "",
    secoes,
  };
}

function chunksGuia(papel, slug, url, html) {
  const g = lerGuia(html);
  const porModulo = new Map();
  for (const s of g.secoes) {
    const k = (/(\d+)/.exec(s.modulo) || [null, "0"])[1];
    if (!porModulo.has(k)) porModulo.set(k, []);
    porModulo.get(k).push(s);
  }
  const itens = [...porModulo.entries()].map(([k, secs], idx) => {
    const blocos = [];
    if (idx === 0) {
      if (g.aviso) blocos.push(comRotulo(g.aviso));
      const rodape = g.rodape
        .replace(/\s*Gerado do roteiro do treinamento\.?/i, "")
        .trim();
      if (rodape) blocos.push(rodape);
    }
    for (const s of secs) {
      const l = [
        `Tarefa: ${s.titulo}`,
        "Passos:",
        ...s.passos.map((p, i) => `${i + 1}. ${p}`),
      ];
      if (s.cuidados.length) {
        l.push("Se der errado:");
        for (const c of s.cuidados)
          l.push(`- ${c.problema}${c.solucao ? ` ${c.solucao}` : ""}`);
      }
      if (s.sobra) l.push(s.sobra);
      blocos.push(l.join("\n"));
    }
    return { chave: k, rotulo: `Módulo ${k}`, blocos };
  });
  const juntaChaves = (ks) =>
    ks.length === 1 ? ks[0] : `${ks[0]}-${ks[ks.length - 1]}`;
  const juntaRotulos = (rs) =>
    rs.length === 1
      ? rs[0]
      : `Módulos ${rs.map((r) => r.replace("Módulo ", "")).join(" e ")}`;
  const cab = (rotulo) => `Guia rápido · ${papel} · ${rotulo}`;
  return {
    secoes: g.secoes.length,
    chunks: agrupar(itens, juntaChaves, juntaRotulos, cab).map((c) => ({
      id: `trein:${slug}:guia:${c.chave}`,
      fonte: `Treinamento ${papel} · Guia rápido · ${c.rotulo}`,
      papel,
      tipo: "guia",
      url,
      texto: c.texto,
    })),
  };
}

// ---------- catálogo ----------

function lerHub(f) {
  if (!f || !fs.existsSync(f)) return null;
  const m = /const D = (\{[\s\S]*?\}), T = D\.t/.exec(
    fs.readFileSync(f, "utf8"),
  );
  return m ? JSON.parse(m[1]) : null;
}

// Estrutura do curso para o painel "Cursos" e a prática de quiz da página (sem as perguntas de clicar na tela).
function estruturaCurso(c, T, hub) {
  const h = hub?.cursos.find((x) => x.id === c.curso && x.lingua === c.lingua);
  const pergunta = (q) => ({
    tipo: q.tipo,
    enunciado: limpa(q.enunciado),
    tema: limpa(q.tema || ""),
    feedback: limpa(q.feedback || ""),
    alternativas: (q.alternativas || []).map(limpa),
    correta: q.correta,
    itens: (q.itens || []).map(limpa),
    rever: (() => {
      const mod = T.modulos.find(
        (m) =>
          !m.final &&
          String(m.id) ===
            String(typeof q.rever === "object" ? q.rever?.modulo : null),
      );
      return rotuloRever(T, mod || T.modulos[0], q.rever);
    })(),
  });
  const usaveis = (m) =>
    (m.quiz?.perguntas || []).filter((q) => q.tipo !== "clique");
  const fin = T.modulos.find((m) => m.final);
  return {
    slug: c.slug,
    curso: c.curso,
    lingua: c.lingua,
    rotulo: c.rotulo,
    url: c.url,
    quem: QUEM[c.curso] || "",
    publico: h?.publico?.pt || "",
    substitui: SUBSTITUI[c.curso] || null,
    modulos: T.modulos
      .filter((m) => !m.final)
      .map((m) => ({
        id: m.id,
        titulo: limpa(m.titulo),
        duracao: Math.round(m.duracao || 0),
        capitulos: m.capitulos
          .filter((x) => /^\d+\s*·/.test(x.titulo))
          .map((x) => ({
            titulo: tituloCapitulo(x.titulo),
            inicio: Math.round(x.inicio),
          })),
        praticas: m.simulacoes.map((x) => limpa(x.titulo)),
        quiz: usaveis(m).map((q) =>
          pergunta({
            ...q,
            rever:
              typeof q.rever === "number"
                ? { modulo: m.id, t: q.rever }
                : q.rever,
          }),
        ),
      })),
    final: fin
      ? { corte: fin.quiz?.corte ?? null, quiz: usaveis(fin).map(pergunta) }
      : null,
  };
}

function chunkCatalogo(c, T, hub) {
  const h = hub?.cursos.find((x) => x.id === c.curso && x.lingua === c.lingua);
  const estacoes = hub
    ? (h?.cobre || []).map(
        (id) => hub.estacoes.find((e) => e.id === id)?.pt || id,
      )
    : [];
  const mods = T.modulos.filter((m) => !m.final);
  const fin = T.modulos.find((m) => m.final);
  const dur = mods.reduce((a, m) => a + (m.duracao || 0), 0);
  const linhas = [
    `Curso do Treinamento do Portal: ${c.rotulo}${c.lingua === "zh" ? " (narração em chinês, legenda em português)" : ""}`,
    `Id do curso no portal: ${c.curso} · língua: ${c.lingua === "zh" ? "chinês" : "português"} · ${mods.length} ${mods.length === 1 ? "módulo" : "módulos"}, cerca de ${Math.max(1, Math.round(dur / 60))} min de vídeo${fin ? " + prova final" : " (sem prova final: conclui com o quiz do módulo feito)"}.`,
    `Quem recebe: ${QUEM[c.curso] || "—"}`,
  ];
  if (h?.publico?.pt) linhas.push(`Para quem e o que ensina: ${h.publico.pt}`);
  if (estacoes.length)
    linhas.push(`Etapas do processo que ensina: ${estacoes.join(", ")}.`);
  if (SUBSTITUI[c.curso])
    linhas.push(
      `Toma o lugar do treinamento antigo "${SUBSTITUI[c.curso]}" (18/11/2026).`,
    );
  linhas.push("Módulos:");
  for (const m of mods) {
    const caps = m.capitulos
      .filter((x) => /^\d+\s*·/.test(x.titulo))
      .map((x) => tituloCapitulo(x.titulo));
    const sims = m.simulacoes.map((x) => limpa(x.titulo));
    linhas.push(
      `${m.id}. ${limpa(m.titulo)} (${mmss(m.duracao || 0)})${caps.length ? `: ${caps.join("; ")}` : ""}${sims.length ? `. Práticas: ${sims.join("; ")}` : ""}. Quiz: ${m.quiz?.perguntas?.length || 0} perguntas.`,
    );
  }
  if (fin)
    linhas.push(
      `Prova final: ${fin.quiz?.perguntas?.length || 0} perguntas no banco, 5 sorteadas por tentativa, 3 tentativas, vale a melhor nota${typeof fin.quiz?.corte === "number" ? `, mínimo ${Math.round(fin.quiz.corte * 100)}%` : ""}.`,
    );
  linhas.push(
    'Como abrir: no portal, o capelo na barra vermelha do alto → Treinamento do Portal → "Meus cursos" → o card do curso → "Começar", "Continuar" ou "Rever o curso". O guia rápido fica no alto do player ("Guia rápido").',
  );
  return {
    id: `trein:${c.slug}:catalogo`,
    fonte: `Curso ${c.rotulo} · Catálogo do curso`,
    papel: c.rotulo,
    tipo: "catalogo",
    url: c.url,
    curso: c.curso,
    lingua: c.lingua,
    atual: true,
    texto: linhas.join("\n"),
  };
}

function chunkMapa(cursos, hub) {
  const linhas = [
    "Treinamento do Portal Wellmix: mapa dos cursos atuais (dono, 10/12 e 15/12/2026)",
    'Cada curso tem vídeos curtos com a tela de verdade (narração em voz sintética, dados de demonstração), capítulos, pausas "Sua vez" para fazer no portal, prática clicável na tela (simulação), quiz em cada módulo (só prática, não vale nota) e, nos cursos com mais de um módulo, a prova final (vale nota: 5 perguntas sorteadas, 3 tentativas, vale a melhor; reprovado na 3ª, o Well é avisado). Cada curso tem o guia rápido, com o passo a passo de cada tarefa e o "Se der errado".',
    'Onde: o capelo na barra vermelha do alto abre o Treinamento do Portal (/app/training), com "Meus cursos". O player abre dentro do portal, com "Abrir em tela cheia", legendas e velocidade (1x a 2x).',
    'Quem vê qual curso: todo login começa pelas Boas-vindas; a equipe que abre Book ou Consulta faz "Equipe: do Book à Consulta"; quem abre o Cadastrar produto faz "Cadastrar produto"; fornecedores fazem "Fornecedor" (português ou chinês); o despachante faz "Despachante: Mesa do NCM"; o administrador vê todos; os outros (clientes, agências, transportadoras…) só as Boas-vindas, até o administrador liberar um curso a mais (etiqueta "Extra").',
    'Liberação: Configurações → Acesso e manutenção → "Treinamento liberado para os usuários" (padrão Não: até ligar, só administradores e o Well veem os cursos). O acompanhamento (quem concluiu, notas, tempo, reprovados, CSV) fica no Painel de acompanhamento (/app/training/panel), só para administradores e o Well.',
    "Ordem sugerida: 1) Boas-vindas; 2) o curso do seu papel, módulo a módulo (vídeo → prática → quiz); 3) a prova final.",
    "Cursos:",
  ];
  for (const c of cursos)
    linhas.push(
      `- ${c.rotulo}${c.lingua === "zh" ? " (chinês)" : ""}: ${c.mods} ${c.mods === 1 ? "módulo" : "módulos"}, ${c.min} min. ${QUEM[c.curso] || ""}`,
    );
  if (hub?.proximas) linhas.push(hub.proximas);
  return {
    id: "trein:catalogo",
    fonte: "Treinamento do Portal · Mapa dos cursos",
    papel: "Todos",
    tipo: "catalogo",
    url: "https://claude.ai/artifact/6Pn4Gizi9gof8j7NFEe1P9",
    curso: null,
    lingua: "pt",
    atual: true,
    texto: linhas.join("\n"),
  };
}

// ---------- principal ----------

const hub = lerHub(hubF);
const todos = [];
const relatorio = [];
const resumoCursos = [];
const estruturas = [];
for (const c of CURSOS) {
  const { slug, rotulo: papel, url } = c;
  const dir = path.join(rawDir, slug);
  const dadosF = path.join(dir, "assets", "dados.js");
  const guiaF = path.join(dir, "guia-rapido.html");
  const r = { slug, papel, problemas: [] };
  const chunks = [];
  if (fs.existsSync(dadosF)) {
    try {
      const T = carregarDados(dadosF);
      r.papelNoArquivo = T.papel;
      chunks.push(chunkCatalogo(c, T, hub));
      estruturas.push(estruturaCurso(c, T, hub));
      const mods = T.modulos.filter((m) => !m.final);
      resumoCursos.push({
        ...c,
        mods: mods.length,
        min: Math.max(
          1,
          Math.round(mods.reduce((a, m) => a + (m.duracao || 0), 0) / 60),
        ),
      });
      const intro = [];
      if (T.aviso) intro.push(comRotulo(limpa(T.aviso)));
      if (T.requisito?.texto)
        intro.push(
          `${comRotulo(limpa(T.requisito.texto))}${T.requisito.link ? ` (${limpa(T.requisito.rotulo || "trilha indicada")}: ${T.requisito.link})` : ""}`,
        );
      let primeiro = true;
      for (const mod of T.modulos) {
        if (!mod.final) {
          chunks.push(
            ...chunksModulo(
              papel,
              slug,
              url,
              T,
              mod,
              primeiro && intro.length ? intro.join("\n") : null,
              c.narracao !== false,
            ),
          );
          primeiro = false;
        }
        chunks.push(...chunksQuiz(papel, slug, url, T, mod));
      }
      r.modulos = mods.length;
      r.perguntas = T.modulos.reduce(
        (a, m) => a + (m.quiz?.perguntas?.length || 0),
        0,
      );
    } catch (e) {
      r.problemas.push(`dados.js: ${e.message}`);
    }
  } else r.problemas.push("sem assets/dados.js");
  if (fs.existsSync(guiaF)) {
    const g = chunksGuia(papel, slug, url, fs.readFileSync(guiaF, "utf8"));
    r.secoesGuia = g.secoes;
    chunks.push(...g.chunks);
  } else r.problemas.push("sem guia-rapido.html");

  for (const ch of chunks) {
    ch.curso = c.curso;
    ch.lingua = c.lingua;
    ch.atual = true;
    // "Treinamento X ·" → "Curso X ·" (o curso atual do portal)
    ch.fonte = ch.fonte.replace(/^Treinamento /, "Curso ");
    ch.texto = ch.texto.replace(/^(Treinamento|Guia rápido ·) /, (m0, a) =>
      a === "Treinamento" ? "Curso " : "Guia rápido · Curso ",
    );
  }
  // conferências: sem HTML nem caminho de mídia; ids únicos
  for (const ch of chunks) {
    if (/<[a-z/][^>]*>/i.test(ch.texto))
      r.problemas.push(`${ch.id}: sobrou HTML`);
    if (/assets\/|\.(jpg|png|mp4|webm|svg|woff2?)\b/i.test(ch.texto))
      r.problemas.push(`${ch.id}: caminho de mídia no texto`);
    if (ch.tipo !== "catalogo" && ch.texto.length > MAX + 400)
      r.problemas.push(`${ch.id}: ${ch.texto.length} caracteres`);
  }
  r.chunks = chunks.length;
  r.caracteres = chunks.reduce((a, ch) => a + ch.texto.length, 0);
  r.porTipo = chunks.reduce(
    (a, ch) => ((a[ch.tipo] = (a[ch.tipo] || 0) + 1), a),
    {},
  );
  todos.push(...chunks);
  relatorio.push(r);
}
todos.unshift(chunkMapa(resumoCursos, hub));

// Treinamentos por papel de 18/11/2026: ficam como versão anterior (cobrem papéis que ainda não têm curso novo).
if (antigosF) {
  const velhos = JSON.parse(fs.readFileSync(antigosF, "utf8"));
  const lista = (Array.isArray(velhos) ? velhos : velhos.chunks).filter(
    (x) => x.atual !== true,
  );
  const substituidos = new Set(Object.values(SUBSTITUI));
  for (const v of lista) {
    const fonte = v.fonte.replace(/^(Versão anterior \(18\/11\) · )+/, "");
    const nota = substituidos.has(v.papel)
      ? `[Versão de 18/11/2026, substituída pelo curso atual; use só o que o curso atual e a documentação não cobrirem.]`
      : `[Versão de 18/11/2026, anterior aos cursos atuais; telas e nomes podem ter mudado: confira na documentação.]`;
    todos.push({
      ...v,
      id: v.id.replace(/^trein:/, "trein-1811:"),
      fonte: `Versão anterior (18/11) · ${fonte}`,
      atual: false,
      substituido: substituidos.has(v.papel),
      texto: v.texto.startsWith("[Versão de 18/11")
        ? v.texto
        : `${nota}\n${v.texto}`,
    });
  }
  relatorio.push({
    slug: "antigos",
    papel: `20 treinamentos de 18/11 (${lista.length} trechos)`,
    problemas: [],
    chunks: lista.length,
    porTipo: {},
    caracteres: lista.reduce((a, x) => a + x.texto.length, 0),
  });
}

const ids = new Set();
for (const c of todos) {
  if (ids.has(c.id)) console.error("ID REPETIDO", c.id);
  ids.add(c.id);
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(
  outFile,
  JSON.stringify({
    geradoEm: new Date().toISOString(),
    cursos: estruturas,
    chunks: todos,
  }) + "\n",
);

// ---------- resumo ----------
console.log(
  "papel".padEnd(32),
  "chunks",
  "mod",
  "quiz",
  "guia",
  "caract.",
  "papel no arquivo",
);
for (const r of relatorio) {
  console.log(
    r.papel.padEnd(32),
    String(r.chunks).padStart(6),
    String(r.porTipo.modulo || 0).padStart(3),
    String(r.porTipo.quiz || 0).padStart(4),
    String(r.porTipo.guia || 0).padStart(4),
    String(r.caracteres).padStart(7),
    r.papelNoArquivo || "",
    r.problemas.length ? `PROBLEMAS: ${r.problemas.join("; ")}` : "",
  );
}
const tam = todos.map((c) => c.texto.length).sort((a, b) => a - b);
console.log(
  `total: ${todos.length} chunks, ${tam.reduce((a, b) => a + b, 0)} caracteres de texto, arquivo ${(fs.statSync(outFile).size / 1024).toFixed(1)} KB`,
);
console.log(
  `tamanho do texto: mín ${tam[0]}, mediana ${tam[Math.floor(tam.length / 2)]}, máx ${tam[tam.length - 1]}; abaixo de ${MIN}: ${tam.filter((t) => t < MIN).length}; acima de ${MAX}: ${tam.filter((t) => t > MAX).length}`,
);
