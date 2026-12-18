export async function fetchWithTimeoutAndRetry(
  url: string | URL,
  init: RequestInit,
  fetcher: typeof fetch = globalThis.fetch,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetcher(url, {
        ...init,
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error("AI provider request failed");
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt === 1) throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("AI provider request failed");
}
