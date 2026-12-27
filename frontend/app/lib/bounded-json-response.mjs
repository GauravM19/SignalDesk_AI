/** Stream JSON inside a caller-owned deadline; do not trust Content-Length. */
export async function readJsonWithin(response, signal, maxBytes) {
  signal.throwIfAborted();
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new Error('Invalid JSON response limit.');
  if (!response.body) throw new Error('JSON response has no body.');
  const reader = response.body.getReader();
  let complete = false;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, {once:true});
  try {
    signal.throwIfAborted();
    const declared = response.headers.get('content-length');
    if (declared && /^\d+$/.test(declared) && Number(declared) > maxBytes) throw new Error();
    const chunks = [];
    let bytes = 0;
    while (true) {
      const {done,value} = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new Error();
      chunks.push(value);
    }
    const body = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) {body.set(chunk,offset);offset += chunk.byteLength;}
    const value = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body));
    signal.throwIfAborted();complete = true;return value;
  } catch (error) {
    signal.throwIfAborted();
    if (error?.name === 'AbortError' || error?.name === 'TimeoutError') throw new DOMException('Response reading was interrupted.',error.name);
    throw new Error('JSON response was invalid or exceeded its byte limit.');
  } finally {
    signal.removeEventListener('abort',cancel);
    if (!complete) cancel();
    reader.releaseLock();
  }
}
