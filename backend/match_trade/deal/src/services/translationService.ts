import { fetchWithTimeoutAndRetry } from "./aiHttp";
import { maskPersonalData } from "./privacyService";

export interface TranslationProvider {
  translate(
    text: string,
    fromLang: string,
    toLang: string,
  ): Promise<{ text: string; confidence: number }>;
  detect(text: string): Promise<{ language: string; confidence: number }>;
}

export interface AiResult<T> {
  ok: boolean;
  data: T;
  confidence: number;
  error: string | null;
  language: string;
}

export async function translateText(
  text: string,
  fromLang: string,
  toLang: string,
  provider: TranslationProvider,
): Promise<AiResult<string>> {
  const safeText = maskPersonalData(text);
  try {
    const result = await provider.translate(safeText, fromLang, toLang);
    return {
      ok: true,
      data: maskPersonalData(result.text),
      confidence: result.confidence,
      error: null,
      language: toLang,
    };
  } catch {
    return {
      ok: false,
      data: safeText,
      confidence: 0,
      error: "TRANSLATION_FAILED",
      language: toLang,
    };
  }
}

export async function detectLanguage(
  text: string,
  provider: TranslationProvider,
): Promise<AiResult<string>> {
  try {
    const result = await provider.detect(maskPersonalData(text));
    return {
      ok: true,
      data: result.language,
      confidence: result.confidence,
      error: null,
      language: result.language,
    };
  } catch {
    return {
      ok: false,
      data: "",
      confidence: 0,
      error: "LANGUAGE_DETECTION_FAILED",
      language: "unknown",
    };
  }
}

export class GoogleTranslateProvider implements TranslationProvider {
  constructor(
    private readonly apiKey: string,
    private readonly endpoint = "https://translation.googleapis.com/language/translate/v2",
    private readonly fetcher: typeof fetch = globalThis.fetch,
  ) {}

  async translate(text: string, fromLang: string, toLang: string) {
    const url = new URL(this.endpoint);
    url.searchParams.set("key", this.apiKey);
    const response = await fetchWithTimeoutAndRetry(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        q: maskPersonalData(text),
        source: fromLang === "auto" ? undefined : fromLang,
        target: toLang,
        format: "text",
      }),
    }, this.fetcher);

    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("data" in payload) ||
      typeof payload.data !== "object" ||
      payload.data === null ||
      !("translations" in payload.data) ||
      !Array.isArray(payload.data.translations) ||
      typeof payload.data.translations[0] !== "object" ||
      payload.data.translations[0] === null ||
      !("translatedText" in payload.data.translations[0]) ||
      typeof payload.data.translations[0].translatedText !== "string"
    ) {
      throw new Error("Translation provider returned an invalid response");
    }
    return {
      text: payload.data.translations[0].translatedText,
      confidence: 1,
    };
  }

  async detect(text: string) {
    const url = new URL(this.endpoint);
    url.searchParams.set("key", this.apiKey);
    const response = await fetchWithTimeoutAndRetry(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        q: maskPersonalData(text),
        target: "en",
        format: "text",
      }),
    }, this.fetcher);

    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("data" in payload) ||
      typeof payload.data !== "object" ||
      payload.data === null ||
      !("translations" in payload.data) ||
      !Array.isArray(payload.data.translations) ||
      typeof payload.data.translations[0] !== "object" ||
      payload.data.translations[0] === null ||
      !("detectedSourceLanguage" in payload.data.translations[0]) ||
      typeof payload.data.translations[0].detectedSourceLanguage !== "string"
    ) {
      throw new Error("Translation provider returned an invalid response");
    }
    return {
      language: payload.data.translations[0].detectedSourceLanguage,
      confidence: 1,
    };
  }
}

export function createTranslationProviderFromEnv(): TranslationProvider {
  const providerName =
    process.env.TRANSLATION_PROVIDER?.trim().toLowerCase() ??
    (process.env.GOOGLE_TRANSLATE_API_KEY ? "google" : "disabled");
  if (providerName !== "google" && providerName !== "disabled") {
    throw new Error("TRANSLATION_PROVIDER must be google or disabled");
  }
  const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (providerName === "disabled" || !apiKey) {
    return {
      async translate() {
        throw new Error("GOOGLE_TRANSLATE_API_KEY is not configured");
      },
      async detect() {
        throw new Error("GOOGLE_TRANSLATE_API_KEY is not configured");
      },
    };
  }
  return new GoogleTranslateProvider(
    apiKey,
    process.env.GOOGLE_TRANSLATE_API_URL ??
      "https://translation.googleapis.com/language/translate/v2",
  );
}
