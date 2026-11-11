import { setTimeout as delay } from "node:timers/promises";

export const RUN_STALE_MS = 45 * 60 * 1000;

function transientDatabaseFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as { code?: string; cause?: unknown };
  if (value.code && (/^08/.test(value.code) ||
    ["57P01", "57P02", "57P03", "ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EPIPE"].includes(value.code))) {
    return true;
  }
  return value.cause !== error && transientDatabaseFailure(value.cause);
}

// Only retry idempotent status/result assignments, never external requests or
// increments that reserve paid work: an acknowledged write may have been lost.
export async function persistRunResult<T>(write: () => PromiseLike<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await write();
    } catch (error) {
      if (attempt >= 2 || !transientDatabaseFailure(error)) throw error;
      await delay(250 * 2 ** attempt);
    }
  }
}
