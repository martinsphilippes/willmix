import "server-only";
import { aiCredentialOf } from "./ai-credential-ref";
import { AiError, classifyAiFailure, type AiSettings } from "./ai";
import { decryptSecret, encryptionKey } from "./sankhya-settings";

/*
 * Transcrição do áudio das reuniões (docs/MEETINGS.md, "Transcrição"): pelo
 * mesmo AI Gateway da Vercel que o portal já usa para o Claude, sem conta
 * nova. O navegador grava pedaços de ~12 s e manda; o servidor transcreve
 * cada um pelo endpoint de transcrição do gateway.
 *
 * Credencial, nesta ordem: a chave do gateway gravada nas Configurações,
 * AI_GATEWAY_API_KEY ou, na Vercel, o token OIDC do projeto. A chave direta
 * da Anthropic não transcreve: sem gateway, a tela fica no modo "colar a
 * transcrição". MOCK devolve um texto rotulado; MANUAL não transcreve.
 */

const TRANSCRIBE_URL = "https://ai-gateway.vercel.sh/v4/ai/transcription-model";

/** Modelo principal (português, rápido, separa falantes) e o reserva. */
export const TRANSCRIPTION_MODELS = [
  "elevenlabs/scribe-v2",
  "openai/gpt-transcribe",
] as const;

export type TranscriptionMode = "api" | "mock" | "manual";

export interface TranscriptionResult {
  text: string;
  model: string;
}

async function gatewayAuth(
  settings: AiSettings,
): Promise<Record<string, string> | null> {
  const stored = aiCredentialOf(settings);
  if (stored?.provider === "gateway") {
    const key = encryptionKey();
    const plain = key ? decryptSecret(stored.key, key) : null;
    if (plain) return { authorization: `Bearer ${plain}` };
  }
  const envKey = process.env.AI_GATEWAY_API_KEY?.trim();
  if (envKey) return { authorization: `Bearer ${envKey}` };
  if (process.env.VERCEL === "1") {
    const { getVercelOidcToken } = await import("@vercel/oidc");
    return { authorization: `Bearer ${await getVercelOidcToken()}` };
  }
  return null;
}

/** Há como transcrever? (a tela mostra o botão "Ouvir o Meet" ou só o "colar"). */
export function transcriptionMode(settings: AiSettings): TranscriptionMode {
  if (settings.aiMode === "MOCK") return "mock";
  if (settings.aiMode === "MANUAL") return "manual";
  const stored = aiCredentialOf(settings);
  if (stored?.provider === "gateway") return "api";
  if (process.env.AI_GATEWAY_API_KEY?.trim()) return "api";
  if (process.env.VERCEL === "1") return "api";
  return "manual";
}

/** Tipo do áudio sem o codec ("audio/webm;codecs=opus" → "audio/webm"). */
export const baseMime = (mime: string) =>
  (mime.split(";")[0] || "audio/webm").trim().toLowerCase();

async function call(
  model: string,
  auth: Record<string, string>,
  audio: string,
  mediaType: string,
  withOptions: boolean,
) {
  return fetch(TRANSCRIBE_URL, {
    method: "POST",
    headers: {
      ...auth,
      "content-type": "application/json",
      "ai-gateway-protocol-version": "0.0.1",
      "ai-transcription-model-specification-version": "4",
      "ai-model-id": model,
    },
    body: JSON.stringify({
      audio,
      mediaType,
      ...(withOptions
        ? {
            providerOptions: {
              elevenlabs: { languageCode: "por", tagAudioEvents: false },
              openai: { language: "pt" },
            },
          }
        : {}),
    }),
    signal: AbortSignal.timeout(45_000),
  });
}

/**
 * Transcreve um pedaço de áudio. Nulo no modo manual. Tenta o modelo
 * principal (com o idioma; sem ele se o gateway recusar as opções) e, se o
 * modelo não estiver disponível, o reserva.
 */
export async function transcribeAudio(
  settings: AiSettings,
  bytes: Uint8Array,
  mime: string,
): Promise<TranscriptionResult | null> {
  const mode = transcriptionMode(settings);
  if (mode === "manual") return null;
  if (mode === "mock")
    return {
      text: `(exemplo mock) trecho de áudio de ${Math.max(1, Math.round(bytes.length / 1024))} KB`,
      model: "mock",
    };
  let auth: Record<string, string> | null;
  try {
    auth = await gatewayAuth(settings);
  } catch {
    throw new AiError("unauthorized");
  }
  if (!auth) return null;
  const audio = Buffer.from(bytes).toString("base64");
  const mediaType = baseMime(mime);
  let last: AiError | null = null;
  for (const model of TRANSCRIPTION_MODELS) {
    let res = await call(model, auth, audio, mediaType, true);
    if (res.status === 400) res = await call(model, auth, audio, mediaType, false);
    if (res.ok) {
      const data = (await res.json()) as { text?: unknown };
      return {
        text: typeof data.text === "string" ? data.text.trim() : "",
        model,
      };
    }
    const body = await res.text().catch(() => "");
    const code = classifyAiFailure(res.status, body);
    console.error(
      "transcription_failed",
      model,
      res.status,
      code,
      body.slice(0, 300),
    );
    last = new AiError(code, res.status);
    // Só troca de modelo quando o problema é o modelo; senão, para.
    if (code !== "model_not_found" && res.status !== 400) break;
  }
  throw last ?? new AiError("unknown");
}
