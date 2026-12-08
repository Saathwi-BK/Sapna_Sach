import { createClient } from '@supabase/supabase-js';
import type { Config } from './config.ts';

export interface Sms { send(phone: string, message: string): Promise<void> }
export interface Storage {
  put(path: string, data: Buffer, mime: string, isPublic: boolean): Promise<void>;
  url(path: string, isPublic: boolean): Promise<string>;
  remove(path: string, isPublic: boolean): Promise<void>;
}

export function smsFrom(c: Config): Sms {
  if (c.smsProvider === 'webhook') return {
    async send(phone, message) {
      const r = await fetch(c.smsUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${c.smsToken}` },
        body: JSON.stringify({ phone, message }), signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) throw new Error(`SMS provider returned ${r.status}`);
    },
  };
  return { async send(phone, message) { console.log(`[DEV SMS, not sent] ${phone}: ${message}`); } };
}

export function memoryStorage(): Storage & { files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>();
  return {
    files,
    async put(p, d) { files.set(p, d); },
    async url(p) { return `memory://${p}`; },
    async remove(p) { files.delete(p); },
  };
}

// Create two buckets in Supabase: "build-public" (public) and "build-private" (private).
export function supabaseStorage(url: string, key: string): Storage {
  const s = createClient(url, key, { auth: { persistSession: false } }).storage;
  const bucket = (pub: boolean) => s.from(pub ? 'build-public' : 'build-private');
  return {
    async put(path, data, mime, pub) {
      const { error } = await bucket(pub).upload(path, data, { contentType: mime });
      if (error) throw new Error(error.message);
    },
    async url(path, pub) {
      if (pub) return bucket(true).getPublicUrl(path).data.publicUrl;
      const { data, error } = await bucket(false).createSignedUrl(path, 300);
      if (error) throw new Error(error.message);
      return data.signedUrl;
    },
    async remove(path, pub) {
      const { error } = await bucket(pub).remove([path]);
      if (error) throw new Error(error.message);
    },
  };
}
