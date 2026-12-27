import {readJsonWithin} from './bounded-json-response.mjs';
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function position(value){
 if(!value||typeof value.sourceId!=='string'||value.sourceId.length!==36||!idPattern.test(value.sourceId)||typeof value.updatedAt!=='string')throw new Error('Invalid search position');
 const parts=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/.exec(value.updatedAt);
 const milliseconds=Date.parse(value.updatedAt);
 if(!parts||!value.updatedAt.endsWith('Z')||!Number.isFinite(milliseconds)||milliseconds<0||new Date(milliseconds).toISOString().slice(0,19)!==parts[1])throw new Error('Invalid search position');
 const time=parts[1]+'.'+(parts[2]||'').padEnd(9,'0');
 if(time>'9999-12-31T23:59:59.999999000')throw new Error('Invalid search position');
 return {time,id:value.sourceId.toLowerCase()};
}
// Match server ordering without discarding fractional precision through Date.parse.
function afterPosition(next,previous){return next.time<previous.time||(next.time===previous.time&&next.id>previous.id);}
function cursor(value){try{position(value);return {updatedAt:value.updatedAt,sourceId:value.sourceId};}catch{throw new Error('Invalid saved-text cursor. Start a new search.');}}
/** Explicit, read-only literal phrase lookup; never invokes an AI provider. */
export async function searchSavedText(query,base,fetcher=fetch,callerSignal,after){
  if(typeof query!=='string'||query.length>100||query.trim().length<2)
    throw new Error('Enter a search phrase between 2 and 100 characters.');
  const previous=after==null?null:cursor(after);
  const clean=query.trim(),deadline=AbortSignal.timeout(10000);
  const signal=callerSignal?AbortSignal.any([callerSignal,deadline]):deadline;
  try{
    signal.throwIfAborted();
    const response=await fetcher(base.replace(/\/$/,'')+'/api/sources/text-search',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:clean,...(previous?{after:previous}:{})}),cache:'no-store',signal
    });
    signal.throwIfAborted();
    if(response.status!==200){void response.body?.cancel().catch(()=>{});throw new Error('Search failed');}
    const data=await readJsonWithin(response,signal,64*1024);signal.throwIfAborted();
    if(!data||data.query!==clean||data.mode!=='SAVED_TEXT_PHRASE'||typeof data.hasMore!=='boolean'
      ||!Array.isArray(data.matches)||data.matches.length>10||(data.hasMore&&data.matches.length!==10))throw new Error('Invalid results');
    const seen=new Set();let lastPosition=previous?position(previous):null;
    const matches=data.matches.map(row=>{
      if(!row||typeof row.sourceId!=='string'||!idPattern.test(row.sourceId)||seen.has(row.sourceId.toLowerCase())
        ||typeof row.name!=='string'||!row.name.trim()||row.name.length>255
        ||typeof row.excerpt!=='string'||!row.excerpt.trim()||row.excerpt.length>400
        ||!Number.isSafeInteger(row.version)||row.version<0||row.origin!=='USER_SUPPLIED'
        ||typeof row.updatedAt!=='string'||!Number.isFinite(Date.parse(row.updatedAt)))throw new Error('Invalid match');
      const currentPosition=position(row);
      if(lastPosition&&!afterPosition(currentPosition,lastPosition))throw new Error('Results did not advance');
      lastPosition=currentPosition;seen.add(row.sourceId.toLowerCase());
      return {sourceId:row.sourceId,name:row.name,excerpt:row.excerpt,version:row.version,updatedAt:row.updatedAt,origin:'USER_SUPPLIED'};
    });
    const next=data.hasMore?cursor(data.next):null;
    if(!data.hasMore&&data.next!==null)throw new Error('Unexpected cursor');
    const last=matches.at(-1);
    if(next&&(next.sourceId!==last?.sourceId||next.updatedAt!==last.updatedAt
      ||(previous&&next.sourceId===previous.sourceId&&next.updatedAt===previous.updatedAt)))throw new Error('Cursor did not advance');
    return {query:clean,matches,hasMore:data.hasMore,next};
  }catch{
    if(callerSignal?.aborted)throw new Error('Saved-text search cancelled.');
    if(deadline.aborted)throw new Error('Saved-text search timed out. Try again when ready.');
    throw new Error('Could not load saved-text matches. Try searching again; no AI request was made.');
  }
}

/** Keep first-seen excerpts when edits move records between pages; cap in-memory UI results. */
export function appendSavedTextMatches(current,page){
 if(!current.next||current.query!==page.query)throw new Error('Search changed. Start again before loading more.');
 const ids=new Set(current.matches.map(row=>row.sourceId.toLowerCase()));
 const additions=page.matches.filter(row=>{const key=row.sourceId.toLowerCase();if(ids.has(key))return false;ids.add(key);return true;});
 return {...page,matches:[...current.matches,...additions].slice(0,50)};
}

