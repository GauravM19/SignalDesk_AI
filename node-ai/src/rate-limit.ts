import { rateLimit } from 'express-rate-limit';

export function readAiRequestLimit(env: Record<string, string | undefined>): number {
  const value = env.AI_REQUESTS_PER_MINUTE ?? '30';
  if (!/^[1-9]\d{0,3}$/.test(value) || Number(value) > 1000) {
    throw new Error('AI_REQUESTS_PER_MINUTE must be an integer between 1 and 1000.');
  }
  return Number(value);
}

/** Per-process guard, not a global spend cap or substitute for authenticated quotas. */
export function createAiLimiter(limit: number) {
  return rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ipv6Subnet: 56,
    skip: req => req.method !== 'POST',
    handler: (_req, res) => {
      res.status(429).json({ error: 'Too many AI requests. Please wait and try again.', code: 'AI_RATE_LIMITED' });
    }
  });
}
