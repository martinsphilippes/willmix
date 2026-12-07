import { notFound } from "next/navigation";
import { getT } from "@/i18n/server";
import { pt as meetingTexts } from "@/i18n/modules/meetings";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth/session";
import { getStore } from "@/lib/db";
import {
  meetingCapabilities,
  meetingState,
  storiesForMeetings,
} from "@/lib/services/meetings";
import { MeetingRoom } from "../_components/meeting-room";
import type { MeetingLabels } from "../_components/labels";

/* "Encerrar" e "Organizar agora" rodam a última passada da IA. */
export const maxDuration = 300;

/**
 * Uma reunião (docs/MEETINGS.md): ao vivo (captura e lista organizada),
 * revisão do fim da call e o resumo. O acesso é o do layout da Gestão do
 * projeto.
 */
export default async function MeetingPage({
  params,
}: PageProps<"/app/project-management/reunioes/[id]">) {
  const { id } = await params;
  const [user, t, state, stories, caps] = await Promise.all([
    getCurrentUser(),
    getT(),
    meetingState(id),
    storiesForMeetings(),
    meetingCapabilities(),
  ]);
  if (!state || !user) notFound();
  const ids = new Set<string>();
  for (const i of state.items) {
    if (i.decidedBy) ids.add(i.decidedBy);
    if (i.editedBy) ids.add(i.editedBy);
  }
  const store = getStore();
  const names: Record<string, string> = {};
  for (const uid of ids) {
    const u = await store.get("users", uid).catch(() => null);
    if (u) names[uid] = u.name;
  }
  names[user.id] = user.name;
  const labels = Object.fromEntries(
    Object.keys(meetingTexts).map((k) => [k, t(k as DictionaryKey)]),
  ) as MeetingLabels;

  return (
    <MeetingRoom
      initial={state}
      stories={stories}
      labels={labels}
      me={{ id: user.id, name: user.name }}
      names={names}
      canTranscribe={caps.transcription !== "manual"}
      aiOff={caps.ai === "manual"}
      intl={t.intl}
    />
  );
}
