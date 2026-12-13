import type { RequestHandler } from 'express';

/** Keep AI output and error responses out of conforming HTTP caches. */
export const privateAiResponse: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  next();
};

/** The supported AI POST endpoints accept JSON, not form/text payloads. */
export const requireAiJson: RequestHandler = (req, res, next) => {
  const path = req.path.replace(/\/$/, '').toLowerCase();
  if (req.method === 'POST' && ['/ai/chat', '/ai/summarise'].includes(path) && !req.is('application/json')) {
    res.status(415).json({ error: 'Use Content-Type: application/json.', code: 'UNSUPPORTED_MEDIA_TYPE' });
    return;
  }
  next();
};
