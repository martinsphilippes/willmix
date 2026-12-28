// Estado inicial do curso "Usuários da empresa" (docs/EQUIPE_ACESSOS.md, seção 15): a carga
// de demonstração do zero, em que cada empresa parceira tem um login só (o master).
//   node _demo/preparar-usuarios-empresa.mjs
import { salvarPonto, zerarDados } from "../_pipeline/lib.mjs";

await zerarDados();
salvarPonto("ue-base");
console.log("ponto ue-base salvo");
