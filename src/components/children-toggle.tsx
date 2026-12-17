/*
 * Pai e filhos numa tabela (dono, 17/12/2026; docs/FLOW_MENU.md): cada pedido
 * pai e as entregas dele ficam num <tbody> próprio, e as linhas dos filhos
 * (`data-child-row`) só aparecem com este botão aberto (globals.css), como as
 * programações na tabela da Consulta. Sem JavaScript: <details>.
 */
export function ChildrenToggle({
  label,
  id,
  open = false,
}: {
  /** Aberto de saída (ex.: a busca achou um filho). */
  open?: boolean;
  /** Texto do botão (ex.: "3 entregas"). */
  label: string;
  /** Pedido pai, para os testes. */
  id: string;
}) {
  return (
    <details
      className="group/children ml-2 inline-block align-middle text-xs"
      data-children-toggle={id}
      open={open}
    >
      <summary className="inline-flex min-h-6 cursor-pointer list-none items-center gap-1 rounded font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600 [&::-webkit-details-marker]:hidden">
        {label}
        <svg
          aria-hidden
          viewBox="0 0 20 20"
          className="h-3.5 w-3.5 transition-transform group-open/children:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 8l5 5 5-5" />
        </svg>
      </summary>
    </details>
  );
}
