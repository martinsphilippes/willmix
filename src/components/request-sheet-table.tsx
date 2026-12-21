import type { Translate } from "@/i18n";
import type { SheetSource } from "@/lib/services/request-sheet";
import { cx, TextLink } from "./ui";
/*
 * "Solicitações" no detalhe da solicitação (dono, 15/11/2026;
 * docs/REQUEST_SHEET.md e docs/LINHA_DE_VISAO.md): uma linha por produto.
 *
 * - Linha resumida: os dados principais. Pela largura do cartão
 *   (@container), em tela larga as linhas viram colunas com cabeçalho; no
 *   iPad e no celular cada linha vira um cartão com o título de cada dado.
 * - Ver ficha completa (botão no alto da tabela, vale para todas as linhas;
 *   é um link, sem JavaScript): a linha de cada produto continua para a
 *   direita, em linha horizontal, com todos os campos de Produto,
 *   Embalagem e cubagem, Valores e Pagamento, faixas de grupo em cima e o
 *   produto fixo à esquerda. Nunca um bloco embaixo da linha (dono). A
 *   página não rola de lado: só a tabela.
 *
 * Sem dado: "—" ("Não informado" para o leitor de tela e na dica). Grupo
 * que o perfil não vê não aparece; o aviso de quem vê fica embaixo. Tudo o
 * que chega aqui já passou pelas permissões no servidor
 * (src/lib/services/request-sheet.ts).
 *
 * Linha fina (dono, 22/11/2026): na ficha completa, cada produto ocupa uma
 * linha da altura da foto. O texto que não cabe termina em "…" com o "ver
 * mais" ao lado, que abre só aquela célula (as quebras de linha voltam e a
 * conta do valor aparece embaixo); a origem fica ao lado do valor. A foto do
 * produto (a da vitrine do catálogo) abre a primeira coluna nos dois modos.
 */

const TAG_STYLE: Partial<Record<SheetSource["kind"], string>> = {
  current: "bg-amber-50 text-amber-800 ring-amber-200",
  calculated: "bg-sky-50 text-sky-800 ring-sky-200",
};

export function SourceTag({
  source,
  t,
  linked = false,
  inline = true,
}: {
  source: SheetSource;
  t: Translate;
  linked?: boolean;
  /** Depois do valor, no mesmo texto (com a margem); falso: já num flex. */
  inline?: boolean;
}) {
  const className = cx(
    "whitespace-nowrap rounded px-1 text-[10px] font-medium ring-1",
    inline ? "ml-1.5 inline-block align-baseline" : "inline-block",
    TAG_STYLE[source.kind] ?? "bg-zinc-100 text-zinc-600 ring-zinc-200",
  );
  const title =
    source.kind === "current"
      ? t("requestSheet.srcHint.current")
      : source.kind === "calculated"
        ? t("requestSheet.srcHint.calculated")
        : undefined;
  if (linked && source.href)
    return (
      <TextLink
        href={source.href}
        className={cx(className, "no-underline hover:underline")}
        title={title}
        data-sheet-source={source.kind}
      >
        {source.label}
      </TextLink>
    );
  return (
    <span className={className} title={title} data-sheet-source={source.kind}>
      {source.label}
    </span>
  );
}

/** "—" para dado ausente; o leitor de tela e a dica dizem "Não informado". */
export function Missing({ t }: { t: Translate }) {
  return (
    <span
      className="text-zinc-400"
      title={t("requestSheet.notInformed")}
      aria-label={t("requestSheet.notInformed")}
      data-sheet-missing
    >
      —
    </span>
  );
}

/* ------------------------------------------------------------------------ */
/* Linha resumida                                                            */
/* ------------------------------------------------------------------------ */
/* ------------------------------------------------------------------------ */
/* Ficha completa: a linha continua para a direita                           */
/* ------------------------------------------------------------------------ */
/* ------------------------------------------------------------------------ */
/* A tabela                                                                  */
/* ------------------------------------------------------------------------ */
