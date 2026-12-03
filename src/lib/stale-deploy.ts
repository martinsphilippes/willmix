/**
 * A tela foi aberta antes de uma publicação nova do portal: a ação do servidor
 * que ela chama não existe mais ("Server Action … was not found on the
 * server"). O que resolve é recarregar a página (03/12/2026, importação de
 * book que falhou com a tela aberta desde antes da publicação).
 */
export function isStaleDeployError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? "");
  return (
    /failed-to-find-server-action/i.test(message) ||
    /Server Action\b[\s\S]*(was not found|não foi encontrada|未找到)/i.test(
      message,
    )
  );
}
