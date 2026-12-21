import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";
import { getGpBookView } from "@/lib/services/gp-book";
import { LinkButton, PageHeader } from "@/components/ui";
import { GpBookScreen } from "../../_components/gp-book";

/*
 * Book do GP para quem é de fora (dono, 18/12/2026; docs/GP_BOOK.md): o GP
 * acompanha o book dele (convites, escolha, amostragem e inspeção) e o
 * Supplier convidado vê os itens, dá o aceite com os preços e conversa com o
 * GP. Nenhum dos dois vê o nome do outro. A Wellmix usa a página do book.
 */
export default async function GpBookPage({
  params,
  searchParams,
}: PageProps<"/app/booking/gp/[id]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "booking");
  const { id } = await params;
  if (isWellmix(user)) redirect(`/app/booking/lots/${id}`);
  const view = await getGpBookView(user, id);
  // De outra empresa ou inexistente: a mesma resposta.
  if (!view) notFound();
  // O GP ainda preenche: a tela de preenchimento do book.
  if (view.side === "gp" && view.stage === "preparing")
    redirect(`/app/booking/lots/${id}`);
  const query = await searchParams;
  const one = (key: string) =>
    typeof query[key] === "string" ? String(query[key]) : "";
  const t = await getT();
  const error = one("error");
  const known = [`gpBook.error.${error}`, `bookingLots.error.${error}`].find(
    (k) => k in dictionaries.pt,
  ) as DictionaryKey | undefined;
  const saved = ["accept", "decline", "sampling", "sampleReview"].includes(
    one("saved"),
  )
    ? one("saved")
    : "";
  return (
    <>
      <PageHeader
        t={t}
        title={t("gpBook.bookOfGp", { n: view.lot.number })}
        subtitle={t(
          view.side === "gp"
            ? "gpBook.subtitle.gp"
            : "gpBook.subtitle.supplier",
        )}
        actions={
          <LinkButton href="/app/booking" variant="secondary">
            {t("gpBook.backToBooks")}
          </LinkButton>
        }
      />
      <GpBookScreen
        user={user}
        t={t}
        view={view}
        saved={saved}
        errorText={!error ? null : known ? t(known) : fallbackError(t, error)}
      />
    </>
  );
}
