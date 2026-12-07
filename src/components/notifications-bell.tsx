"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/*
 * Sino com as notificações não lidas (link para a caixa de entrada). O layout
 * não é desenhado de novo numa navegação comum, então um aviso novo (ex.: a
 * mensagem do fornecedor) só acenderia o número ao recarregar. O sino confere
 * o número a cada navegação, ao voltar para a aba e a cada 30 s com a aba
 * visível (dono, 07/12/2026; /api/notifications/unread).
 */
const EVERY_MS = 30_000;

export function NotificationsBell({
  unread: initial,
  label,
  unreadTemplate,
  className,
}: {
  unread: number;
  label: string;
  /** Texto com "{n}" no lugar do número (ex.: "{n} não lida(s)"). */
  unreadTemplate: string;
  className: string;
}) {
  const [unread, setUnread] = useState(initial);
  const [seen, setSeen] = useState(initial);
  const pathname = usePathname();
  const busy = useRef(false);

  // O layout refeito (router.refresh) traz o número do servidor.
  if (seen !== initial) {
    setSeen(initial);
    setUnread(initial);
  }

  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (busy.current || document.visibilityState === "hidden") return;
      busy.current = true;
      try {
        const res = await fetch("/api/notifications/unread", {
          cache: "no-store",
        });
        if (!alive || !res.ok) return;
        const body = (await res.json()) as { unread?: number | null };
        if (typeof body.unread === "number") setUnread(body.unread);
      } catch {
        // Sem conexão: confere de novo na próxima vez.
      } finally {
        busy.current = false;
      }
    };
    void check();
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    const timer = window.setInterval(check, EVERY_MS);
    return () => {
      alive = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.clearInterval(timer);
    };
  }, [pathname]);

  const unreadLabel = unreadTemplate.replace("{n}", String(unread));
  return (
    <Link
      href="/app/notifications"
      aria-label={unread > 0 ? `${label}: ${unreadLabel}` : label}
      title={label}
      data-notifications-bell={unread}
      className={className}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="h-5 w-5"
      >
        <path d="M6 9a6 6 0 1 1 12 0v4.5l1.6 2.4a.6.6 0 0 1-.5.9H4.9a.6.6 0 0 1-.5-.9L6 13.5V9Z" />
        <path d="M10 19.5a2 2 0 0 0 4 0" />
      </svg>
      {unread > 0 ? (
        <span
          aria-hidden
          className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold leading-none text-brand-700 ring-2 ring-brand-700"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
