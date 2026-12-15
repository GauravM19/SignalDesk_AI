/** Maximum decoded response bytes, independent of Content-Length or token claims. */
export const MAX_PROVIDER_RESPONSE_BYTES = 64 * 1024;

/** Read a JSON response incrementally, cancelling excess or stalled provider output. */
export async function readBoundedJson(response: Response, signal: AbortSignal): Promise<unknown> {
  signal.throwIfAborted();
  if (!response.body) throw new Error('Provider response has no body.');
  const reader = response.body.getReader();
  let complete = false;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    signal.throwIfAborted();
    const declared = response.headers.get('content-length');
    if (declared && /^\d+$/.test(declared) && Number(declared) > MAX_PROVIDER_RESPONSE_BYTES) {
      throw new Error('Provider response exceeds the byte limit.');
    }
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_PROVIDER_RESPONSE_BYTES) throw new Error('Provider response exceeds the byte limit.');
      chunks.push(value);
    }
    const body = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
    signal.throwIfAborted();
    complete = true;
    return data;
  } finally {
    signal.removeEventListener('abort', cancel);
    if (!complete) cancel();
    reader.releaseLock();
  }
}
