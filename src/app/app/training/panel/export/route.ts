import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { trainingAccessOf, trainingPanelRows } from "@/lib/services/training";
import { filterTrainingPanel } from "@/lib/training-panel";
import { trainingPanelScope } from "@/lib/training";
import { brasiliaDay } from "@/lib/dates";

export const dynamic = "force-dynamic";

/**
 * O painel do treinamento em CSV (docs/TRAINING.md, seção 7.2), com os mesmos
 * filtros da tela. Os administradores e o Well veem todos; o fornecedor, só o time
 * da empresa dele (dono, 18/12/2026).
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  const access = await trainingAccessOf(user);
  if (!access.panel)
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  const t = await getT();
  const sp = request.nextUrl.searchParams;
  const rows = filterTrainingPanel(
    trainingPanelScope(await trainingPanelRows(), access),
    {
      course: sp.get("course"),
      status: sp.get("status"),
      kind: sp.get("kind"),
      q: sp.get("q"),
    },
  );
  const cell = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = [
    t("training.panel.col.person"),
    "E-mail",
    t("training.panel.col.company"),
    t("training.panel.col.course"),
    t("training.panel.col.origin"),
    t("training.panel.col.lang"),
    t("training.panel.col.status"),
    t("training.panel.col.modules"),
    t("training.panel.col.watched"),
    `${t("training.panel.col.percent")} (%)`,
    t("training.panel.col.final"),
    t("training.panel.col.attempts"),
    t("training.panel.col.quizAvg"),
    `${t("training.panel.col.time")} (min)`,
    t("training.panel.col.started"),
    t("training.panel.col.last"),
    t("training.panel.col.passed"),
    t("training.panel.col.days"),
  ];
  const out = [head.map(cell).join(";")];
  for (const r of rows) {
    const s = r.summary;
    out.push(
      [
        r.name,
        r.email,
        r.company ?? t("training.panel.filter.team"),
        t(`training.course.${r.course}.title` as DictionaryKey),
        t(`training.panel.origin.${r.origin}` as DictionaryKey),
        r.lang ?? "",
        t(`training.status.${s.status}` as DictionaryKey),
        `${s.modulesPassed}/${s.modules}`,
        `${s.modulesWatched}/${s.modules}`,
        s.percent,
        s.finalBest ?? "",
        s.finalAttempts,
        s.quizAverage ?? "",
        Math.round(s.activeSeconds / 60),
        s.startedAt?.slice(0, 10),
        s.lastAt?.slice(0, 10),
        s.passedAt?.slice(0, 10),
        s.daysToPass ?? "",
      ]
        .map(cell)
        .join(";"),
    );
  }
  const today = brasiliaDay();
  return new NextResponse(`﻿${out.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="treinamento-${today}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
