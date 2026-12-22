"use client";

import { useRef, useState } from "react";
import { searchWantedProductAction } from "@/app/app/actions/wanted-product";
import { PhotoInput } from "@/components/photo-input";
import { inputClass } from "@/components/ui";
import type { SimilarResult } from "@/lib/services/wanted-product";

/*
 * "Por foto (produto novo)" na TS (dono, 22/12/2026; docs/WANTED_PRODUCTS.md):
 * a foto, os 3 produtos mais parecidos do catálogo (escolher um volta à busca
 * no catálogo) e, se nenhum servir, o nome do produto desejado.
 */
export interface WantedProductLabels {
  /** As duas formas de adicionar o produto. */
  modes: string;
  byCatalog: string;
  byPhoto: string;
  byPhotoHint: string;
  photo: string;
  photoHint: string;
  changePhoto: string;
  searching: string;
  matches: string;
  pick: string;
  samePhoto: string;
  noMatches: string;
  /** A IA não comparou as fotos (desligada ou sem resposta). */
  aiOff: string;
  aiFailed: string;
  /** Com {error}. */
  failed: string;
  name: string;
  nameHint: string;
  namePlaceholder: string;
}

export function WantedProductSearch({
  prefix,
  photoId,
  onPhoto,
  name,
  onName,
  onPick,
  origin,
  originMissing,
  labels,
}: {
  prefix: string;
  photoId: string | null;
  onPhoto: (photoId: string) => void;
  name: string;
  onName: (name: string) => void;
  onPick: (product: { id: string; name: string }) => void;
  /** País e família do pedido; nulo: todo o catálogo (tela do cliente). */
  origin: { country: string; family: string } | null;
  /** O pedido pede país e família, e eles ainda não foram escolhidos. */
  originMissing: boolean;
  labels: WantedProductLabels;
}) {
  const originKey = origin ? `${origin.country}|${origin.family}` : "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<{
    result: SimilarResult;
    originKey: string;
  } | null>(null);
  // Só a última foto vale (a pessoa pode trocar enquanto espera).
  const seq = useRef(0);

  async function search(file: File | undefined) {
    if (!file || originMissing) return;
    const mine = ++seq.current;
    setBusy(true);
    setError(null);
    setFound(null);
    const form = new FormData();
    form.set("photo", file);
    if (origin) {
      form.set("country", origin.country);
      form.set("family", origin.family);
    }
    const answer = await searchWantedProductAction(form).catch(() => null);
    if (mine !== seq.current) return;
    setBusy(false);
    if (!answer?.ok) {
      setError(answer?.error ?? "");
      return;
    }
    onPhoto(answer.result.photoId);
    setFound({ result: answer.result, originKey });
  }

  // Trocou o país ou a família: os parecidos eram da outra.
  const result = found?.originKey === originKey ? found.result : null;

  return (
    <div className="col-span-2 space-y-3 sm:col-span-4" data-wanted-product>
      <input type="hidden" name={`${prefix}wanted`} value="1" />
      <input
        type="hidden"
        name={`${prefix}wantedPhotoId`}
        value={photoId ?? ""}
      />
      <div className="flex flex-wrap items-start gap-3">
        {photoId ? (
          <a
            href={`/api/files/${photoId}`}
            target="_blank"
            rel="noopener"
            className="block w-28 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 hover:border-brand-300"
            data-wanted-photo={photoId}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- arquivo privado servido por /api/files com sessão */}
            <img
              src={`/api/files/${photoId}`}
              alt={name || labels.photo}
              className="aspect-square w-full object-cover"
            />
          </a>
        ) : null}
        <PhotoInput
          name={`${prefix}wantedPhotoFile`}
          multiple={false}
          required={!photoId}
          disabled={originMissing || busy}
          label={photoId ? labels.changePhoto : labels.photo}
          hint={labels.photoHint}
          pendingLabel={labels.searching}
          onFiles={(files) => void search(files[0])}
          className="min-w-0 flex-1 sm:max-w-sm"
        />
      </div>
      {busy ? (
        <p
          role="status"
          className="text-sm text-zinc-600"
          data-wanted-searching
        >
          {labels.searching}
        </p>
      ) : null}
      {error !== null ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {labels.failed.replace("{error}", error)}
        </p>
      ) : null}
      {result ? (
        <div className="space-y-2" data-wanted-matches={result.matches.length}>
          {result.matches.length ? (
            <>
              <p className="text-sm font-medium text-zinc-800">
                {labels.matches}
              </p>
              <ul className="grid gap-2 sm:grid-cols-3">
                {result.matches.map((m) => (
                  <li
                    key={m.id}
                    className="flex gap-2 rounded-lg border border-zinc-200 bg-white p-2"
                    data-wanted-match={m.id}
                  >
                    {m.photoId ? (
                      // eslint-disable-next-line @next/next/no-img-element -- arquivo privado servido por /api/files com sessão
                      <img
                        src={`/api/files/${m.photoId}?thumb=1`}
                        alt=""
                        className="h-20 w-20 shrink-0 rounded border border-zinc-200 object-cover"
                      />
                    ) : null}
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block break-words font-medium text-zinc-900">
                        {m.name}
                      </span>
                      {m.sku ? (
                        <span className="block text-xs text-zinc-500">
                          {m.sku}
                        </span>
                      ) : null}
                      {m.samePhoto ? (
                        <span className="block text-xs font-medium text-emerald-700">
                          {labels.samePhoto}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onPick({ id: m.id, name: m.name })}
                        className="mt-1 rounded-md border border-brand-300 bg-white px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                        data-wanted-pick={m.id}
                      >
                        {labels.pick}
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-zinc-600">{labels.noMatches}</p>
          )}
          {result.ai === "ok" ? null : (
            <p
              className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200"
              data-wanted-ai={result.ai}
            >
              {result.ai === "off" ? labels.aiOff : labels.aiFailed}
            </p>
          )}
        </div>
      ) : null}
      {photoId ? (
        <div className="max-w-xl space-y-1">
          <label
            htmlFor={`rp-${prefix}productName`}
            className="block text-xs font-medium leading-5 text-zinc-700"
          >
            {labels.name}
          </label>
          <input
            id={`rp-${prefix}productName`}
            name={`${prefix}productName`}
            value={name}
            onChange={(e) => onName(e.target.value)}
            required
            minLength={2}
            maxLength={200}
            placeholder={labels.namePlaceholder}
            className={inputClass}
          />
          <p className="text-xs text-zinc-500">{labels.nameHint}</p>
        </div>
      ) : (
        <input type="hidden" name={`${prefix}productName`} value={name} />
      )}
    </div>
  );
}
