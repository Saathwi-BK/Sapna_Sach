import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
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

// Web Push (free, no account): the server signs messages with its own VAPID keys and
// the browser's push service delivers them. Generate keys once: npx web-push generate-vapid-keys
export interface PushSubscription { endpoint: string; p256dh: string; auth: string }
export interface Push {
  enabled: boolean;
  publicKey: string | null;
  // 'gone' means the browser unsubscribed; delete the subscription.
  send(sub: PushSubscription, payload: object): Promise<'ok' | 'gone' | 'failed'>;
}
export const noPush: Push = { enabled: false, publicKey: null, async send() { return 'failed'; } };

// Only known browser push services, so the server never POSTs to an address a user made up.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /^web\.push\.apple\.com$/];
export function isPushEndpoint(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.port && PUSH_HOSTS.some(h => h.test(u.hostname));
  } catch { return false; }
}

export function pushFrom(c: Config): Push {
  if (!c.vapidPublicKey || !c.vapidPrivateKey || !c.vapidSubject) return noPush;
  webpush.setVapidDetails(c.vapidSubject, c.vapidPublicKey, c.vapidPrivateKey);
  return {
    enabled: true, publicKey: c.vapidPublicKey,
    async send(sub, payload) {
      if (!isPushEndpoint(sub.endpoint)) return 'gone';
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), { TTL: 24 * 3600, timeout: 10_000 });
        return 'ok';
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) return 'gone';
        console.error('Push failed:', e?.statusCode ?? e?.message);
        return 'failed';
      }
    },
  };
}
