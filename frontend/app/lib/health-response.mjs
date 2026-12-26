export const MAX_HEALTH_RESPONSE_BYTES = 8 * 1024;

/** Stream a tiny health response with a hard byte bound and caller-owned deadline. */
export async function readHealthJson(response, signal) {
  signal.throwIfAborted();
  if (!response.body) throw new Error('Health response has no body.');
  const reader = response.body.getReader();
  let complete = false;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, {once:true});
  try {
    signal.throwIfAborted();
    const declared = response.headers.get('content-length');
    if (declared && /^\d+$/.test(declared) && Number(declared) > MAX_HEALTH_RESPONSE_BYTES) throw new Error();
    const chunks = [];
    let bytes = 0;
    while (true) {
      const {done,value} = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_HEALTH_RESPONSE_BYTES) throw new Error();
      chunks.push(value);
    }
    const body = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) {body.set(chunk,offset);offset += chunk.byteLength;}
    const value = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body));
    signal.throwIfAborted();complete = true;return value;
  } catch {
    signal.throwIfAborted();
    throw new Error('Health response was invalid or exceeded its byte limit.');
  } finally {
    signal.removeEventListener('abort',cancel);
    if (!complete) cancel();
    reader.releaseLock();
  }
}
