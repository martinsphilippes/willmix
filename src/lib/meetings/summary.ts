import type { PmMeeting, PmMeetingItem } from "@/lib/db/schema";
import type { BoardStory } from "./index";

/*
 * Resumo do fim da reunião (dono, 07/12/2026): o que entrou no quadro, o que
 * não foi considerado (com o motivo), o que ficou para decidir depois, as
 * decisões e as dúvidas com a resposta. Texto simples, pronto para copiar e
 * mandar ao Well pelo WhatsApp; fica gravado na reunião.
 */

const PRIORITY: Record<string, string> = {
  alta: "prioridade alta",
  baixa: "prioridade baixa",
};

function br(date: string) {
  const [y, m, d] = date.slice(0, 10).split("-");
  return d && m && y ? `${d}/${m}/${y}` : date;
}

function bullet(item: PmMeetingItem, stories: Map<string, BoardStory>) {
  const extra: string[] = [];
  if (item.kind === "checklist" && item.targetActivityId) {
    const s = stories.get(item.targetActivityId);
    extra.push(`ajuste em "${s?.titulo ?? item.targetActivityId}"`);
  }
  if (item.priority && PRIORITY[item.priority])
    extra.push(PRIORITY[item.priority]);
  if (item.dueDate) extra.push(`prazo ${br(item.dueDate)}`);
  if (item.boardRef?.startsWith("atividades:"))
    extra.push(item.boardRef.slice("atividades:".length).split("#")[0]);
  return `• ${item.title}${extra.length ? ` (${extra.join(", ")})` : ""}`;
}

export function meetingSummary(
  meeting: Pick<PmMeeting, "title" | "startedAt" | "createdAt">,
  items: readonly PmMeetingItem[],
  stories: readonly BoardStory[],
): string {
  const byStory = new Map(stories.map((s) => [s.id, s]));
  const live = items.filter((i) => i.status !== "discarded");
  const requests = live.filter(
    (i) => i.kind === "story" || i.kind === "checklist",
  );
  const included = requests.filter((i) => i.status === "included");
  const rejected = requests.filter((i) => i.status === "rejected");
  const later = live.filter(
    (i) =>
      i.kind !== "question" &&
      (i.status === "later" || i.status === "suggested"),
  );
  const decisions = live.filter(
    (i) => i.kind === "decision" && i.status === "included",
  );
  const risks = live.filter((i) => i.kind === "risk" && i.status === "included");
  const questions = live.filter((i) => i.kind === "question");

  const lines: string[] = [
    `*${meeting.title}*`,
    `Data: ${br(meeting.startedAt ?? meeting.createdAt)}`,
    "",
  ];
  const section = (title: string, rows: string[]) => {
    if (!rows.length) return;
    lines.push(`*${title}*`, ...rows, "");
  };
  section(
    `Entrou no quadro (${included.length})`,
    included.map((i) => bullet(i, byStory)),
  );
  section(
    "Decisões",
    decisions.map((i) => `• ${i.title}`),
  );
  section(
    "Riscos e dependências",
    risks.map((i) => `• ${i.title}`),
  );
  section(
    `Não vamos considerar (${rejected.length})`,
    rejected.map(
      (i) =>
        `• ${i.title}${i.rejectReason ? ` — motivo: ${i.rejectReason}` : ""}`,
    ),
  );
  section(
    `Para decidir depois (${later.length})`,
    later.map((i) => `• ${i.title}`),
  );
  section(
    "Dúvidas",
    questions.map(
      (i) =>
        `• ${i.title}${i.answer?.trim() ? ` → ${i.answer.trim()}` : " → (sem resposta)"}`,
    ),
  );
  if (lines.length <= 3) lines.push("Nenhum item registrado nesta reunião.");
  return lines.join("\n").trim();
}
