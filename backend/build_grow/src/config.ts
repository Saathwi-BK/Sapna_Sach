export function loadConfig(env: Record<string, string | undefined> = process.env) {
  const production = env.NODE_ENV === 'production';
  const stub = env.STUB_MODE === 'true';
  const c = {
    production, stub,
    port: Number(env.PORT ?? 4000),
    corsOrigins: (env.CORS_ORIGINS ?? 'http://localhost:3000').split(',').map(s => s.trim()),
    webUrl: env.PUBLIC_WEB_URL ?? 'http://localhost:3000',
    databaseUrl: env.DATABASE_URL ?? '',
    supabaseUrl: env.SUPABASE_URL ?? '',
    supabaseKey: env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    jwtSecret: env.AUTH_JWT_SECRET ?? '',
    otpSecret: env.OTP_SECRET ?? '',
    adminPhones: (env.ADMIN_PHONES ?? '').split(',').map(s => s.trim()).filter(Boolean),
    geminiKey: env.GEMINI_API_KEY ?? '',
    // Lite is the default: on free keys it answers in about 1 s; the bigger flash models took 50-60 s.
    geminiModel: env.GEMINI_MODEL || 'gemini-flash-lite-latest',
    ttsModel: env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts',
    // Tried in order when the main model is busy (503/429) or too slow.
    geminiFallbacks: (env.GEMINI_FALLBACK_MODELS ?? 'gemini-flash-latest,gemini-3-flash-preview').split(',').map(s => s.trim()).filter(Boolean),
    smsProvider: env.SMS_PROVIDER || 'console',
    smsUrl: env.SMS_WEBHOOK_URL ?? '',
    smsToken: env.SMS_WEBHOOK_TOKEN ?? '',
    // Local testing only: put the phone code in the response so the app can show it on screen.
    // Refused in production and ignored when a real SMS provider is set.
    showDevCodes: env.SHOW_DEV_CODES === 'true',
    googleClientId: env.GOOGLE_CLIENT_ID ?? '',
    translateUrl: env.PART3_TRANSLATE_URL ?? '',
    // Daily AI spending limit: paid model calls in the last 24 hours. 0 turns a limit off.
    aiDailyPerUser: Number(env.AI_DAILY_LIMIT_PER_USER ?? 40),
    aiDailyTotal: Number(env.AI_DAILY_LIMIT_TOTAL ?? 1500),
    vapidPublicKey: env.VAPID_PUBLIC_KEY ?? '',
    vapidPrivateKey: env.VAPID_PRIVATE_KEY ?? '',
    vapidSubject: env.VAPID_SUBJECT ?? '',
  };
  if (production && c.showDevCodes) throw new Error('SHOW_DEV_CODES is not allowed in production');
  if (stub) {
    if (production) throw new Error('STUB_MODE is not allowed in production');
    return c;
  }
  const missing: string[] = [];
  if (c.jwtSecret.length < 32) missing.push('AUTH_JWT_SECRET (32+ chars)');
  if (c.otpSecret.length < 32) missing.push('OTP_SECRET (32+ chars)');
  if (production) {
    if (!c.databaseUrl) missing.push('DATABASE_URL');
    if (!c.supabaseUrl || !c.supabaseKey) missing.push('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
    if (!c.geminiKey) missing.push('GEMINI_API_KEY');
    if (c.smsProvider !== 'webhook' || !c.smsUrl) missing.push('a real SMS provider (SMS_PROVIDER=webhook)');
  }
  if (missing.length) throw new Error('Missing config: ' + missing.join(', '));
  return c;
}
export type Config = ReturnType<typeof loadConfig>;
