const bool = (v: string | undefined): boolean => v === 'true' || v === '1';

export const config = {
  port: Number(process.env.PORT ?? 4100),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/sapna_sach',
  // Same value as Part 2's AUTH_JWT_SECRET. JWT_SECRET still works for old local setups.
  jwtSecret: process.env.AUTH_JWT_SECRET ?? process.env.JWT_SECRET ?? '',
  jwtIssuer: 'sapna-sach',
  stubMode: bool(process.env.STUB_MODE),
  runJobs: bool(process.env.RUN_JOBS),
  /** Same Gemini key as Part 2. Used first when set. */
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-flash-latest',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? '',
  llmModel: process.env.LLM_MODEL ?? 'claude-sonnet-5-5',
  /** Hard cap so the app shows a few good matches, not a catalogue (feature 68). */
  maxMatches: 5,
  defaultMatches: 3,
};

export function assertConfig(): void {
  if (!config.stubMode && config.jwtSecret.length < 8) {
    throw new Error('AUTH_JWT_SECRET must be set (the same secret Part 2 uses to sign the login token).');
  }
}
