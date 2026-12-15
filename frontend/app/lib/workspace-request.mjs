/** Validate both lists before replacing the last known workspace snapshot. */
export async function fetchWorkspace(baseUrl, fetcher = fetch, callerSignal) {
  const controller = new AbortController();
  const signal = AbortSignal.any([
    controller.signal, AbortSignal.timeout(15000), ...(callerSignal ? [callerSignal] : [])
  ]);
  const read = async (path, fields) => {
    signal.throwIfAborted();
    const response = await fetcher(`${baseUrl.replace(/\/$/, '')}${path}`, { signal, cache: 'no-store' });
    signal.throwIfAborted();
    if (!response.ok) throw new Error('Workspace API unavailable');
    const rows = await response.json();
    signal.throwIfAborted();
    if (!Array.isArray(rows) || rows.some(row => !row || fields.some(field => typeof row[field] !== 'string'))) {
      throw new Error('Workspace API returned invalid records');
    }
    return rows;
  };
  try {
    const [sources, briefings] = await Promise.all([
      read('/api/sources', ['id', 'name', 'type', 'url', 'status']),
      read('/api/briefings/today', ['id', 'title', 'topic', 'summary', 'deliveryTime', 'status'])
    ]);
    signal.throwIfAborted();
    return { sources, briefings };
  } catch (error) {
    // A failed half-snapshot must not leave its sibling request running.
    controller.abort();
    throw error;
  }
}


