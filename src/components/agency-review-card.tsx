import type { getT } from "@/i18n/server";
import type { Order, User } from "@/lib/db";
import { reviewsOfOrder } from "@/lib/services/agency-review";
import { decideAgencyReviewAction } from "@/app/app/actions/agency-review";
import { SubmitButton } from "@/components/submit-button";
import {
  Alert,
  Badge,
  Card,
  Field,
  TextLink,
  Textarea,
  formatDate,
} from "@/components/ui";

/*
 * O que a agência enviou e espera a validação do time dela, e o que voltou
 * para corrigir (dono, 30/12/2026; docs/AGENCY_POOL.md, "O time da agência
 * valida"). Sem nada, não aparece.
 */
export async function agencyReviewCard({
  t,
  user,
  order,
  itemId,
  returnTo,
  step = "art",
}: {
  t: Awaited<ReturnType<typeof getT>>;
  user: User;
  order: Order;
  itemId: string | null;
  returnTo: string;
  /** A tela do passo: a arte com o selo é validada na Certificação. */
  step?: "art" | "certification";
}) {
  const rows = await reviewsOfOrder(user, order, itemId, step);
  if (!rows.length) return null;
  return (
    <Card title={t("agencyReview.title")}>
      <ul className="space-y-4" data-agency-reviews="">
        {rows.map(({ review, product, submittedBy, file, decides }) => {
          const href = `/api/files/${review.documentId}`;
          const hidden = (decision: "approve" | "return") => (
            <>
              <input type="hidden" name="id" value={review.id} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <input type="hidden" name="decision" value={decision} />
            </>
          );
          return (
            <li
              key={review.id}
              className="grid gap-3 sm:grid-cols-[12rem_1fr]"
              data-agency-review={review.status}
            >
              <div>
                {file.image ? (
                  <a href={href} target="_blank" rel="noopener">
                    {/* eslint-disable-next-line @next/next/no-img-element -- arquivo protegido em /api/files */}
                    <img
                      src={href}
                      alt={file.name}
                      className="max-h-48 rounded-lg border border-zinc-200 object-contain"
                    />
                  </a>
                ) : (
                  <TextLink href={href} target="_blank">
                    {file.name}
                  </TextLink>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    {t(`agencyReview.kind.${review.kind}`)} · {product}
                  </span>
                  <Badge
                    tone={review.status === "waiting" ? "warning" : "danger"}
                  >
                    {t(
                      review.status === "waiting"
                        ? "agencyReview.status.waiting"
                        : "agencyReview.status.returned",
                    )}
                  </Badge>
                </div>
                <p className="text-xs text-zinc-500">
                  {t("agencyReview.by", {
                    name: submittedBy,
                    d: formatDate(review.createdAt, t),
                  })}
                </p>
                {review.decisionNote ? (
                  <Alert tone="warning">
                    {t("agencyReview.returned", { note: review.decisionNote })}
                  </Alert>
                ) : null}
                {decides ? (
                  <>
                    <form action={decideAgencyReviewAction}>
                      {hidden("approve")}
                      <SubmitButton data-agency-review-approve="">
                        {t("agencyReview.approve")}
                      </SubmitButton>
                      <p className="mt-1 text-xs text-zinc-500">
                        {t(
                          review.kind === "photo"
                            ? "agencyReview.approveHint.photo"
                            : review.kind === "seal"
                              ? "agencyReview.approveHint.seal"
                              : "agencyReview.approveHint.art",
                        )}
                      </p>
                    </form>
                    <form
                      action={decideAgencyReviewAction}
                      className="max-w-lg space-y-2"
                    >
                      {hidden("return")}
                      <Field label={t("agencyReview.note")}>
                        <Textarea
                          name="note"
                          rows={2}
                          minLength={10}
                          maxLength={1000}
                          required
                        />
                      </Field>
                      <SubmitButton variant="secondary">
                        {t("agencyReview.return")}
                      </SubmitButton>
                    </form>
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
