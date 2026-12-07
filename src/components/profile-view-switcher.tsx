"use client";

import { useRef } from "react";
import { setProfileViewAction } from "@/app/app/actions/profile-view";
import { SearchSelect } from "./search-select";

interface ProfileOption {
  key: string;
  label: string;
  group: "internal" | "external";
}

/**
 * Visão por perfil (docs/PROFILE_VIEW.md): só para o administrador, à
 * esquerda do idioma na barra vermelha. Escolher um perfil mostra o portal
 * como ele (menu, telas e interações), com os dados de todos daquele perfil;
 * "Minha visão" volta ao administrador.
 */
export function ProfileViewSwitcher({
  options,
  current,
  labels,
  variant = "header",
}: {
  options: ProfileOption[];
  current: string;
  labels: { title: string; mine: string; internal: string; external: string };
  variant?: "header" | "light";
}) {
  const form = useRef<HTMLFormElement>(null);
  const group = (g: ProfileOption["group"]) =>
    options.filter((o) => o.group === g);
  return (
    <form
      ref={form}
      action={setProfileViewAction}
      data-profile-view-switcher={current || "mine"}
    >
      <label
        className={`inline-flex items-center gap-1.5 rounded-lg py-0.5 pl-2 pr-0.5 ${
          variant === "light"
            ? "bg-zinc-100 text-zinc-700"
            : current
              ? "bg-amber-300 text-zinc-900"
              : "bg-black/15 text-white"
        }`}
      >
        <span
          aria-hidden
          className={`text-[10px] font-bold uppercase tracking-wider ${
            variant === "light" || current ? "" : "text-white/80"
          }`}
        >
          {labels.title}
        </span>
        <SearchSelect
          plain
          name="profile"
          aria-label={labels.title}
          defaultValue={current}
          onChange={() => form.current?.requestSubmit()}
          // Na barra, entre o iPad e o notebook (768–1023 px), o seletor
          // estreita para a barra caber na tela; do notebook para cima, a
          // largura de sempre.
          className={`rounded-md border-0 bg-white font-medium text-zinc-900 ${
            variant === "light"
              ? "max-w-44 px-2.5 py-2 text-sm sm:max-w-56"
              : "min-w-28 max-w-28 px-2 py-1 text-xs focus-visible:outline-white lg:max-w-56"
          }`}
        >
          <option value="">{labels.mine}</option>
          <optgroup label={labels.internal}>
            {group("internal").map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </optgroup>
          <optgroup label={labels.external}>
            {group("external").map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </optgroup>
        </SearchSelect>
      </label>
    </form>
  );
}
