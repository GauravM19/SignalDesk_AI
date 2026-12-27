import {readJsonWithin} from './bounded-json-response.mjs';
export const MAX_WORKSPACE_LIST_BYTES=2*1024*1024;
const uuid = value => typeof value === 'string' && value.length === 36 && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value);
const sourceFields = {name:255,type:20,url:1000,status:20};
const briefingFields = {title:200,topic:200,summary:2000,deliveryTime:5,status:20};

/** Reject ambiguous record identity and retain only the documented UI fields. */
function records(rows, fields, kind) {
  if (!Array.isArray(rows)) throw new Error('Workspace API returned invalid records');
  const ids = new Set();
  return rows.map(row => {
    if (!row || Array.isArray(row) || !uuid(row.id) || ids.has(row.id.toLowerCase()) ||
      Object.entries(fields).some(([field,limit]) => typeof row[field] !== 'string' || !row[field].trim() || row[field].length > limit)) {
      throw new Error('Workspace API returned invalid records');
    }
    ids.add(row.id.toLowerCase());
    if (kind === 'sources') {
      try {
        const url = new URL(row.url);
        if (!/^https?:\/\//i.test(row.url) || /[\s\\]/.test(row.url) || !['http:','https:'].includes(url.protocol) ||
          !url.hostname || url.username || url.password || url.hash || row.url.includes('#') || url.port === '0') throw new Error();
      } catch { throw new Error('Workspace API returned invalid records'); }
    } else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.deliveryTime)) throw new Error('Workspace API returned invalid records');
    return Object.fromEntries(['id',...Object.keys(fields)].map(field => [field,row[field]]));
  });
}

/** Validate both lists before replacing the last known workspace snapshot. */
export async function fetchWorkspace(baseUrl, fetcher = fetch, callerSignal) {
  const controller = new AbortController();
  const signal = AbortSignal.any([
    controller.signal, AbortSignal.timeout(15000), ...(callerSignal ? [callerSignal] : [])
  ]);
  const read = async (path, fields, kind) => {
    signal.throwIfAborted();
    const response = await fetcher(`${baseUrl.replace(/\/$/, '')}${path}`, { signal, cache: 'no-store' });
    signal.throwIfAborted();
    if (response.status !== 200) throw new Error('Workspace API unavailable');
    const rows = await readJsonWithin(response,signal,MAX_WORKSPACE_LIST_BYTES);
    signal.throwIfAborted();
    return records(rows, fields, kind);
  };
  try {
    const [sources, briefings] = await Promise.all([
      read('/api/sources', sourceFields, 'sources'),
      read('/api/briefings/today', briefingFields, 'briefings')
    ]);
    signal.throwIfAborted();
    return { sources, briefings };
  } catch (error) {
    // A failed half-snapshot must not leave its sibling request running.
    controller.abort();
    throw error;
  }
}



