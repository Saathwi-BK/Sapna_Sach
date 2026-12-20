export interface Media { mime: string; data: Buffer }
export interface Llm {
  model: string;
  sample: boolean;
  /** fast: try the quick 'lite' model first (short summaries that must come back in seconds). */
  json(system: string, input: string, media?: Media, opts?: { fast?: boolean }): Promise<unknown>;
  speak(text: string): Promise<Media>;
  /** Answer using Google Search; returns plain text and the web pages it used. Optional. */
  search?(system: string, input: string): Promise<{ text: string; sources: { title: string; url: string }[] }>;
}

export function pcmToWav(pcm: Buffer, rate = 24000): Buffer {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

// Google's short error code (for example API_KEY_INVALID), never the request or the key.
async function reason(r: Response): Promise<string> {
  try {
    const j: any = await r.json();
    const details: any[] = j?.error?.details ?? [];
    const d = details.find((x: any) => x?.reason)?.reason;
    // For quota errors: which limit (per minute / per day) and whether the free amount is zero.
    const quota = details.flatMap((x: any) => x?.violations ?? []).map((v: any) => String(v?.quotaId ?? '')).find(Boolean) ?? '';
    const zero = /limit:\s*0\b/.test(String(j?.error?.message ?? '')) || details.flatMap((x: any) => x?.violations ?? []).some((v: any) => String(v?.quotaValue ?? '') === '0') ? ' LIMIT_ZERO' : '';
    const code = String(d || j?.error?.status || '').replace(/[^A-Z_]/g, '').slice(0, 40);
    return `${code}${quota ? ` ${quota.replace(/[^A-Za-z-]/g, '').slice(0, 80)}` : ''}${zero}`;
  } catch { return ''; }
}

// Extra models tried only for Google Search (names that do not exist for a key are skipped).
// Quick model for short summaries (about 1 s, versus 20-30 s for the newest flash models).
const TTS_FALLBACKS = ['gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
const FAST_MODEL = 'gemini-flash-lite-latest';
const SEARCH_FALLBACKS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

class BusyError extends Error { constructor(msg: string, public slow = false) { super(msg); } }

export function geminiLlm(key: string, model: string, ttsModel: string, doFetch: typeof fetch = fetch, fallbacks: string[] = [], timeoutMs = 25_000): Llm {
  async function once(m: string, body: unknown): Promise<any> {
    let r: Response;
    try {
      r = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) { throw new BusyError(`Gemini ${m} did not answer (${(e as Error).name})`, true); }
    // 429/500/503/504 mean Google is busy or overloaded: worth another try. Others are real errors.
    if ([429, 500, 503, 504].includes(r.status)) {
      const why = await reason(r);
      // "limit: 0" means this model has no free allowance for this key: retrying it is pointless.
      throw new BusyError(`Gemini ${m} returned ${r.status} ${why}`, /LIMIT_ZERO/.test(why));
    }
    // 404: this model name is not available for the key: go straight to the next model.
    if (r.status === 404) throw new BusyError(`Gemini ${m} returned 404 ${await reason(r)}`, true);
    if (!r.ok) throw new Error(`Gemini ${m} returned ${r.status} ${await reason(r)}`);
    return r.json();
  }
  // Main model; if it said "busy" quickly, one retry after a short wait (a model that
  // hung is not retried: that would double the wait). Then each fallback model once.
  async function call(models: string[], body: unknown): Promise<any> {
    let last: Error = new Error('no model');
    for (let i = 0; i < models.length; i++) {
      for (let attempt = 0; attempt < (i === 0 ? 2 : 1); attempt++) {
        try { return await once(models[i], body); }
        catch (e) {
          if (!(e instanceof BusyError)) throw e;
          last = e;
          if (e.slow) break;
          if (i === 0 && attempt === 0) await new Promise(s => setTimeout(s, 1500));
        }
      }
    }
    throw last;
  }
  const textModels = [model, ...fallbacks.filter(f => f && f !== model)];
  // Google Search on the free plan works on some models and not others (newer ones often have a
  // free limit of 0). Search tries these too, and remembers the first one that worked.
  const searchModels = [...textModels, ...SEARCH_FALLBACKS.filter(f => !textModels.includes(f))];
  let searchWorked: string | null = null;
  let searchBlockedUntil = 0;
  return {
    model, sample: false,
    async json(system, input, media, opts) {
      const parts: unknown[] = [{ text: input }];
      if (media) parts.push({ inlineData: { mimeType: media.mime, data: media.data.toString('base64') } });
      const out = await call(opts?.fast ? [FAST_MODEL, ...textModels.filter(m => m !== FAST_MODEL)] : textModels, {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json' },
      });
      const text = out.candidates?.[0]?.content?.parts?.filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
      return JSON.parse(text);
    },
    async search(system, input) {
      // Grounding with Google Search: the model searches the web and cites the pages it used.
      if (Date.now() < searchBlockedUntil) throw new BusyError('Gemini search returned 429 on every model earlier (not tried again for a few hours)');
      const order = searchWorked ? [searchWorked, ...searchModels.filter(m => m !== searchWorked)] : searchModels;
      const req = {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: input }] }],
        tools: [{ google_search: {} }],
      };
      let out: any; let last: Error = new Error('no model');
      for (const m of order) {
        try { out = await once(m, req); searchWorked = m; break; }
        catch (e) {
          if (!(e instanceof BusyError)) throw e;
          // Keep the most telling reason: "429 / no free search" beats "404 model not found".
          if (!/ 429 /.test(last.message) || / 429 /.test((e as Error).message)) last = e as Error;
        }
      }
      if (!out) {
        if (/ 429 /.test(last.message)) searchBlockedUntil = Date.now() + 6 * 3600_000; // free key without Google Search
        throw last;
      }
      const cand = out.candidates?.[0];
      const text = (cand?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('').trim();
      const sources = (cand?.groundingMetadata?.groundingChunks ?? [])
        .map((c: any) => ({ title: String(c.web?.title ?? '').slice(0, 200), url: String(c.web?.uri ?? '') }))
        .filter((x: { url: string }) => /^https:\/\//.test(x.url));
      return { text, sources };
    },
    async speak(text) {
      // Free keys have small daily voice limits per model, so busy/limit errors move on to the next voice model.
      const out = await call([ttsModel, ...TTS_FALLBACKS.filter(m => m !== ttsModel)], {
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } },
      });
      const part = out.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData;
      if (!part) throw new Error('Gemini returned no audio');
      const data = Buffer.from(part.data, 'base64');
      return /l16|pcm/i.test(part.mimeType) ? { mime: 'audio/wav', data: pcmToWav(data) } : { mime: part.mimeType, data };
    },
  };
}

// Used when there is no API key. Replies are fixed samples and flagged sample: true.
export const sampleLlm: Llm = {
  model: 'sample', sample: true,
  async json() { throw new Error('sample mode uses fallbacks'); },
  async speak() { return { mime: 'audio/wav', data: pcmToWav(Buffer.alloc(4800)) }; },
};
