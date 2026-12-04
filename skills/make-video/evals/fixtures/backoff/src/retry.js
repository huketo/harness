/**
 * Retries `fn` until it resolves or `attempts` calls have failed.
 * Delay before retry n (1-based) is min(base * factor ** (n - 1), cap) milliseconds.
 */
export const DEFAULTS = { attempts: 5, base: 250, factor: 3, cap: 5000 };

export function delays({ attempts, base, factor, cap } = DEFAULTS) {
  return Array.from({ length: attempts - 1 }, (_, i) => Math.min(base * factor ** i, cap));
}

export async function retry(fn, options = DEFAULTS) {
  const waits = delays(options);
  for (let n = 0; ; n++) {
    try {
      return await fn(n + 1);
    } catch (error) {
      if (n >= waits.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, waits[n]));
    }
  }
}
