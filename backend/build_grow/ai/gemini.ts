export interface Media { mime: string; data: Buffer }
export interface Llm {
  model: string;
  sample: boolean;
  json(system: string, input: string, media?: Media): Promise<unknown>;
  speak(text: string): Promise<Media>;
}

export function pcmToWav(pcm: Buffer, rate = 24000): Buffer {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export function geminiLlm(key: string, model: string, ttsModel: string, doFetch: typeof fetch = fetch): Llm {
  async function call(m: string, body: unknown): Promise<any> {
    const r = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body), signal: AbortSignal.timeout(45_000),
    });
    if (!r.ok) throw new Error(`Gemini returned ${r.status}`);
    return r.json();
  }
  return {
    model, sample: false,
    async json(system, input, media) {
      const parts: unknown[] = [{ text: input }];
      if (media) parts.push({ inlineData: { mimeType: media.mime, data: media.data.toString('base64') } });
      const out = await call(model, {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json' },
      });
      const text = out.candidates?.[0]?.content?.parts?.filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
      return JSON.parse(text);
    },
    async speak(text) {
      const out = await call(ttsModel, {
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice: 'Kore' } } },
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
