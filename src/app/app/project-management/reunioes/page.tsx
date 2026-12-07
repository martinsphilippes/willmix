import Link from "next/link";
import { getT } from "@/i18n/server";
import {
  Alert,
  Badge,
  Card,
  Empty,
  FoldCard,
  Input,
  PageHeader,
  Table,
  Td,
  Textarea,
  Th,
  formatDate,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { startMeetingAction } from "@/app/app/actions/meetings";
import { getStore } from "@/lib/db";
import { meetingPath, type MeetingStatus } from "@/lib/meetings";
import {
  listMeetings,
  meetingCapabilities,
} from "@/lib/services/meetings";
import type { DictionaryKey } from "@/i18n/dictionaries";

/* O colar organiza a transcrição inteira antes de abrir a reunião. */
export const maxDuration = 300;

const STATUS_TONE: Record<MeetingStatus, "danger" | "warning" | "success"> = {
  live: "danger",
  review: "warning",
  done: "success",
};

/**
 * Reuniões com o Well (docs/MEETINGS.md, 07/12/2026). O acesso é o do
 * layout da Gestão do projeto (administradores e o Well).
 */
export default async function MeetingsPage({
  searchParams,
}: PageProps<"/app/project-management/reunioes">) {
  const sp = await searchParams;
  const t = await getT();
  const [meetings, caps] = await Promise.all([
    listMeetings(),
    meetingCapabilities(),
  ]);
  const items = await getStore().list("pm_meeting_items", {
    filter: { meetingId: meetings.map((m) => m.id) },
  });
  const count = (id: string, included?: boolean) =>
    items.filter(
      (i) =>
        i.meetingId === id &&
        i.status !== "discarded" &&
        (!included || i.status === "included"),
    ).length;
  const today = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date());

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageHeader title={t("mt.title")} subtitle={t("mt.subtitle")} />
      {sp.error === "transcript" ? (
        <Alert tone="danger">{t("mt.new.pasteError")}</Alert>
      ) : null}
      <Card title={t("mt.new.title")}>
        <form action={startMeetingAction} className="space-y-3">
          <input type="hidden" name="source" value="live" />
          <label className="block text-sm font-medium text-zinc-700">
            {t("mt.new.name")}
            <Input
              name="title"
              defaultValue={`Reunião com o Well ${today}`}
              placeholder={t("mt.new.namePlaceholder")}
              maxLength={200}
              className="mt-1"
              data-meeting-title
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton data-meeting-start>
              <span
                aria-hidden
                className="inline-block h-2.5 w-2.5 rounded-full bg-white"
              />
              {t("mt.new.live")}
            </SubmitButton>
            <span className="text-xs text-zinc-500">
              {caps.transcription === "manual"
                ? t("mt.new.noTranscription")
                : t("mt.new.liveHint")}
            </span>
          </div>
        </form>
        <div className="mt-4">
          <FoldCard title={t("mt.new.paste")} fold="meeting-paste">
            <form action={startMeetingAction} className="space-y-2">
              <input type="hidden" name="source" value="paste" />
              <p className="text-xs text-zinc-500">{t("mt.new.pasteHint")}</p>
              <Input
                name="title"
                defaultValue={`Reunião com o Well ${today}`}
                maxLength={200}
              />
              <Textarea
                name="transcript"
                rows={8}
                required
                minLength={20}
                data-meeting-transcript
              />
              <SubmitButton variant="secondary" data-meeting-paste>
                {t("mt.new.pasteButton")}
              </SubmitButton>
            </form>
          </FoldCard>
        </div>
      </Card>

      <Card title={t("mt.list.title")}>
        {meetings.length ? (
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("mt.list.date")}</Th>
                <Th>{t("mt.list.name")}</Th>
                <Th>{t("mt.list.status")}</Th>
                <Th className="text-right">{t("mt.list.onBoard")}</Th>
                <Th className="text-right">{t("mt.list.items")}</Th>
              </tr>
            </thead>
            <tbody>
              {meetings.map((m) => {
                const status = (m.status as MeetingStatus) ?? "done";
                return (
                  <tr key={m.id} className={rowClass} data-meeting-row={m.id}>
                    <Td className="whitespace-nowrap">
                      {formatDate(m.startedAt ?? m.createdAt, t)}
                    </Td>
                    <Td>
                      <Link
                        href={meetingPath(m.id)}
                        className="font-medium text-brand-700 hover:underline"
                      >
                        {m.title}
                      </Link>
                    </Td>
                    <Td>
                      <Badge tone={STATUS_TONE[status] ?? "neutral"}>
                        {t(`mt.status.${status}` as DictionaryKey)}
                      </Badge>
                    </Td>
                    <Td className="text-right tabular-nums">
                      {count(m.id, true)}
                    </Td>
                    <Td className="text-right tabular-nums">{count(m.id)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <Empty>{t("mt.list.empty")}</Empty>
        )}
      </Card>
    </div>
  );
}
