// Gera conhecimento/docs.json do Guia Wellmix a partir do repositório.
// Uso: node gerar-docs.mjs <pasta do repositório> <arquivo de saída>
// Fontes: docs/**/*.md, o índice do CLAUDE.md (mapa), trechos do código
// que definem papéis, telas, funções e marcos, e o histórico de commits.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const repo = path.resolve(process.argv[2] ?? ".");
const saida = path.resolve(process.argv[3] ?? "docs.json");
const MAX = 3200; // caracteres por trecho

const ler = (rel) => fs.readFileSync(path.join(repo, rel), "utf8");
const git = (...args) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" });

/** Quebra um texto longo em pedaços de até MAX, por parágrafo (e por linha, se preciso). */
function quebrar(texto) {
  const partes = [];
  let atual = "";
  const blocos = texto.split(/\n(?=\s*\n)/); // parágrafos (mantém tabelas juntas)
  for (const bloco of blocos) {
    const pedacos =
      bloco.length > MAX ? bloco.split(/\n/).map((l) => l + "\n") : [bloco];
    for (let p of pedacos) {
      while (p.length > MAX) {
        // linha gigante (tabelas largas): corta no fim de frase mais próximo
        let corte = p.lastIndexOf(". ", MAX);
        if (corte < MAX / 2) corte = MAX;
        if (atual.trim()) partes.push(atual.trim());
        partes.push(p.slice(0, corte + 1).trim());
        atual = "";
        p = p.slice(corte + 1);
      }
      if ((atual + p).length > MAX && atual.trim()) {
        partes.push(atual.trim());
        atual = "";
      }
      atual += p;
    }
  }
  if (atual.trim()) partes.push(atual.trim());
  return partes;
}

const chunks = [];
function adicionar({ fonte, titulo, texto, tipo, base }) {
  const partes = quebrar(texto);
  partes.forEach((parte, i) => {
    chunks.push({
      id: `${base}#${chunks.length}`,
      fonte,
      titulo:
        partes.length > 1
          ? `${titulo} (parte ${i + 1}/${partes.length})`
          : titulo,
      tipo,
      texto: parte,
    });
  });
}

/** Markdown → trechos por título (#, ##, ###, ####), com o caminho dos títulos. */
function markdown(rel, tipo) {
  const linhas = ler(rel).split("\n");
  const trilha = [];
  let corpo = [];
  let emCodigo = false;
  const fechar = () => {
    const texto = corpo.join("\n").trim();
    if (texto) {
      const titulo = [rel, ...trilha.filter(Boolean)].join(" › ");
      adicionar({ fonte: rel, titulo, texto, tipo, base: rel });
    }
    corpo = [];
  };
  for (const linha of linhas) {
    if (/^\s*```/.test(linha)) emCodigo = !emCodigo;
    const m = !emCodigo && /^(#{1,4})\s+(.*)$/.exec(linha);
    if (m) {
      fechar();
      const nivel = m[1].length;
      trilha.length = nivel - 1;
      trilha[nivel - 1] = m[2].trim();
      continue;
    }
    corpo.push(linha);
  }
  fechar();
}

// 1. O mapa: os nomes e o mapa dos documentos do CLAUDE.md (sem as regras
// de desenvolvimento).
const claude = ler("CLAUDE.md");
const inicio = claude.indexOf("## Nomes na tela e no código");
const fim = claude.indexOf("O que não vale mais está em");
if (inicio < 0 || fim < 0) throw new Error("CLAUDE.md sem os nomes ou o mapa");
const mapa = `# Wellmix\n\n${claude.slice(inicio, fim).trim()}`;
adicionar({
  fonte: "CLAUDE.md",
  titulo: "Índice do portal (CLAUDE.md)",
  texto: mapa,
  tipo: "doc",
  base: "CLAUDE.md",
});

// 2. Documentações.
const arquivos = git("ls-files", "docs")
  .split("\n")
  .filter((f) => f.endsWith(".md"))
  // O que não vale mais e o levantamento da limpeza não entram na base.
  .filter((f) => !/^docs\/(historico|limpeza-go-live)\//.test(f))
  .sort();
for (const rel of arquivos) {
  const tipo = /^docs\/videos\/\d\d-/.test(rel) ? "roteiro" : "doc";
  markdown(rel, tipo);
}

// 3. Código que define papéis, telas, funções e marcos (o padrão do código;
// em produção, as funções e telas podem ter sido mudadas em Funções e acessos).
function trechoDe(rel, de, ate) {
  const texto = ler(rel);
  const a = de ? texto.indexOf(de) : 0;
  const b = ate ? texto.indexOf(ate, a + 1) : texto.length;
  return texto.slice(a < 0 ? 0 : a, b < 0 ? texto.length : b);
}
const codigo = [
  [
    "src/lib/db/schema.ts",
    "Papéis de login (ROLES) e funções da equipe (WELLMIX_FUNCTIONS)",
    trechoDe(
      "src/lib/db/schema.ts",
      "export const ROLES",
      "export const PARTY_TYPES",
    ) +
      "\n\n" +
      trechoDe(
        "src/lib/db/schema.ts",
        "export const WELLMIX_FUNCTIONS",
        "] as const;",
      ) +
      "] as const;",
  ],
  [
    "src/lib/auth/permissions.ts",
    "Permissões por papel",
    ler("src/lib/auth/permissions.ts"),
  ],
  [
    "src/lib/auth/screens.ts",
    "Telas, rotas, telas por papel e por função (padrão do código)",
    ler("src/lib/auth/screens.ts"),
  ],
  ["src/lib/nav.ts", "Menu lateral", ler("src/lib/nav.ts")],
  [
    "src/lib/milestones.ts",
    "Os marcos do pedido",
    ler("src/lib/milestones.ts"),
  ],
  [
    "src/lib/flow.ts",
    "Blocos e passos do mapa do fluxo",
    ler("src/lib/flow.ts"),
  ],
];
for (const [rel, titulo, texto] of codigo) {
  adicionar({
    fonte: rel,
    titulo: `Código: ${rel} › ${titulo}`,
    texto:
      "Padrão definido no código (em produção, funções e telas podem ter sido ajustadas pelo administrador em Funções e acessos).\n\n" +
      texto,
    tipo: "codigo",
    base: rel,
  });
}

// 4. Histórico de mudanças (commits), um trecho por dia.
const log = git(
  "log",
  "--no-merges",
  "--format=%ad|%s",
  "--date=format:%Y-%m-%d",
)
  .split("\n")
  .filter(Boolean);
const porDia = new Map();
for (const linha of log) {
  const [dia, ...resto] = linha.split("|");
  if (!porDia.has(dia)) porDia.set(dia, []);
  porDia.get(dia).push("- " + resto.join("|"));
}
for (const [dia, itens] of porDia) {
  const [a, m, d] = dia.split("-");
  adicionar({
    fonte: "git log",
    titulo: `Histórico de mudanças · ${d}/${m}/${a}`,
    texto: itens.join("\n"),
    tipo: "historico",
    base: `git-${dia}`,
  });
}

const commit = git(
  "log",
  "-1",
  "--format=%h %ad",
  "--date=format:%d/%m/%Y",
).trim();
const resultado = {
  versao: 1,
  geradoEm: new Date().toISOString(),
  commit,
  mapa,
  chunks,
};
fs.writeFileSync(saida, JSON.stringify(resultado));
const porTipo = {};
for (const c of chunks) porTipo[c.tipo] = (porTipo[c.tipo] ?? 0) + 1;
console.log(
  `${chunks.length} trechos`,
  porTipo,
  `${Math.round(fs.statSync(saida).size / 1024)} KB`,
  commit,
);
