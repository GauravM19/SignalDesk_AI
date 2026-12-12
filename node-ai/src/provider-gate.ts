export function readAiConcurrency(env: Record<string, string | undefined>): number {
  const value = env.AI_MAX_CONCURRENT ?? '2';
  if (!/^(?:[1-9]|10)$/.test(value)) {
    throw new Error('AI_MAX_CONCURRENT must be an integer between 1 and 10.');
  }
  return Number(value);
}

/** Per-process slots, not a queue, daily token budget or distributed semaphore. */
export function createProviderGate(limit: number) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 10) {
    throw new Error('Provider concurrency must be between 1 and 10.');
  }
  let active = 0;
  return {
    tryAcquire(): (() => void) | undefined {
      if (active >= limit) return undefined;
      active++;
      let released = false;
      return () => {
        if (!released) { released = true; active--; }
      };
    }
  };
}
