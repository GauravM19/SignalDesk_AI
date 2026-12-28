import {readJsonWithin} from './bounded-json-response.mjs';

// 12,000 UTF-16 characters may require six JSON bytes each when escaped.
const MAX_RECORD_BYTES = 128 * 1024;
const validId = id => typeof id === 'string' && id.length === 36 && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
function discardBody(response) {
  if (response.body) void response.body.cancel().catch(() => {});
}
function endpoint(id, base) {
  if (!validId(id)) throw new Error('Invalid source ID. Refresh the workspace.');
  return base.replace(/\/$/, '') + '/api/sources/' + id + '/text';
}
function stored(value, id) {
  if (!value || typeof value.sourceId !== 'string' || value.sourceId.toLowerCase() !== id.toLowerCase()
    || typeof value.text !== 'string' || !value.text.trim() || value.text.length > 12000
    || !Number.isSafeInteger(value.version) || value.version < 0 || value.origin !== 'USER_SUPPLIED'
    || typeof value.updatedAt !== 'string' || !Number.isFinite(Date.parse(value.updatedAt))) {
    throw new Error('Saved text could not be confirmed. Reload before writing again.');
  }
  return { sourceId:value.sourceId, text:value.text, version:value.version, updatedAt:value.updatedAt, origin:'USER_SUPPLIED' };
}
function version(record, id) {
  if (!record || typeof record.sourceId !== 'string' || record.sourceId.toLowerCase() !== id.toLowerCase() || !Number.isSafeInteger(record.version) || record.version < 0)
    throw new Error('Load the current saved text before replacing or clearing it.');
  return record.version;
}
function failure(status) {
  return new Error(status === 409
    ? 'Saved text changed. Reload the latest version; your draft is kept for comparison.'
    : status === 404 ? 'Source or saved text not found. Reload the workspace before trying again.'
    : 'The API could not confirm this operation. Reload before trying again.');
}
export async function readSourceText(id, base, fetcher=fetch, callerSignal) {
  const url=endpoint(id,base);
  const signal=callerSignal?AbortSignal.any([callerSignal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000);
  let response;
  try {
    signal.throwIfAborted();
    response=await fetcher(url,{signal,cache:'no-store'});
    signal.throwIfAborted();
    if(response.status===404){discardBody(response);return null;}
    if(response.status!==200){discardBody(response);throw failure(response.status);}
    const data=await readJsonWithin(response,signal,MAX_RECORD_BYTES);return stored(data,id);
  } catch { if(response&&!response.body?.locked)discardBody(response);throw new Error('Could not load saved text. Your draft is kept; reload to try again.'); }
}
export async function saveSourceText(id, text, current, base, fetcher=fetch) {
  const url=endpoint(id,base);
  if(typeof text!=='string'||!text.trim()||text.length>12000)throw new Error('Enter nonblank source text up to 12,000 characters.');
  if(current===undefined)throw new Error('Load saved text before creating or replacing it.');
  const creating=current===null, expected=creating?undefined:version(current,id);
  const signal=AbortSignal.timeout(15000);
  let response;
  try { response=await fetcher(url,{method:creating?'POST':'PUT',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({text:text.trim(),...(creating?{}:{expectedVersion:expected})}),signal});
    signal.throwIfAborted(); }
  catch {if(response)discardBody(response);throw new Error('Save outcome is uncertain. Reload before retrying; your draft is kept.');}
  if(response.status!==(creating?201:200)){discardBody(response);throw failure(response.status);}
  let data;try {data=stored(await readJsonWithin(response,signal,MAX_RECORD_BYTES),id);}catch {throw new Error('Save outcome is uncertain. Reload before retrying; your draft is kept.');}
  if(data.text!==text.trim()||(creating?data.version!==0:data.version<=expected))
    throw new Error('Saved text could not be confirmed. Reload before writing again.');
  return data;
}
export async function clearSourceText(id,current,base,fetcher=fetch) {
  const url=endpoint(id,base),expected=version(current,id);
  const signal=AbortSignal.timeout(15000);
  let response;
  try {response=await fetcher(url+'?expectedVersion='+expected,{method:'DELETE',signal});signal.throwIfAborted();}
  catch {if(response)discardBody(response);throw new Error('Clear outcome is uncertain. Reload saved text before retrying.');}
  discardBody(response);
  if(response.status!==204)throw failure(response.status);
}
export function reconcileTextDraft(draft,previous,next) {
  return draft!==(previous?.text||'')?draft:(next?.text||'');
}


