import type { RequestHandler } from 'express';

export function readAllowedOrigins(env: Record<string, string | undefined>): string[] {
  const raw = env.ALLOWED_ORIGINS ?? 'http://localhost:3000';
  try {
    const origins = raw.split(',').map(value => {
      const clean = value.trim();
      if (!/^https?:\/\//i.test(clean) || /[\s\\@?#]/.test(clean)) throw new Error();
      const url = new URL(clean);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password
          || url.pathname !== '/' || url.search || url.hash) throw new Error();
      return url.origin;
    });
    if (!origins.length || origins.length > 20) throw new Error();
    return [...new Set(origins)];
  } catch {
    throw new Error('ALLOWED_ORIGINS must contain 1–20 HTTP(S) origins, without credentials, query strings or paths.');
  }
}

/** CORS is not authentication: Origin-less server clients still require future auth. */
export function originGuard(origins: string[]): RequestHandler {
  const allowed = new Set(origins);
  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.headers.origin;
    if (origin !== undefined && !allowed.has(origin)) {
      res.status(403).json({ error: 'Origin not allowed', code: 'ORIGIN_NOT_ALLOWED' });
      return;
    }
    next();
  };
}
