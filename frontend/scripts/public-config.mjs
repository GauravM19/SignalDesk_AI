/** Browser-visible origins only. Never accept credentials or private API keys here. */
export function validatePublicOrigins(env) {
  const values = {};
  for (const [name, fallback] of [['NEXT_PUBLIC_API_URL', 'http://localhost:8080'],
    ['NEXT_PUBLIC_AI_URL', 'http://localhost:4000']]) {
    const value = env[name] ?? fallback;
    let url;
    try {
      if (!/^https?:\/\//i.test(value) || /[\s\\]/.test(value)) throw new Error();
      url = new URL(value);
      if (url.username || url.password || url.search || url.hash || value.includes('?') || value.includes('#')
        || url.pathname !== '/' || !url.hostname || url.port === '0') throw new Error();
    } catch {
      throw new Error(`${name} must be an HTTP(S) origin without credentials, path, query or fragment.`);
    }
    values[name] = url.origin;
  }
  return values;
}
