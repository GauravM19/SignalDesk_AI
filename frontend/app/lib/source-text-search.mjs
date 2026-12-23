const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function cursor(value){
 if(!value||typeof value.sourceId!=='string'||!idPattern.test(value.sourceId)||typeof value.updatedAt!=='string'
   ||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value.updatedAt)
   ||!Number.isFinite(Date.parse(value.updatedAt))||Date.parse(value.updatedAt)<0)throw new Error('Invalid saved-text cursor. Start a new search.');
 return {updatedAt:value.updatedAt,sourceId:value.sourceId};
}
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
    if(response.status!==200)throw new Error('Search failed');
    const data=await response.json();signal.throwIfAborted();
    if(!data||data.query!==clean||data.mode!=='SAVED_TEXT_PHRASE'||typeof data.hasMore!=='boolean'
      ||!Array.isArray(data.matches)||data.matches.length>10||(data.hasMore&&data.matches.length!==10))throw new Error('Invalid results');
    const seen=new Set();
    const matches=data.matches.map(row=>{
      if(!row||typeof row.sourceId!=='string'||!idPattern.test(row.sourceId)||seen.has(row.sourceId.toLowerCase())
        ||typeof row.name!=='string'||!row.name.trim()||row.name.length>255
        ||typeof row.excerpt!=='string'||!row.excerpt.trim()||row.excerpt.length>400
        ||!Number.isSafeInteger(row.version)||row.version<0||row.origin!=='USER_SUPPLIED'
        ||typeof row.updatedAt!=='string'||!Number.isFinite(Date.parse(row.updatedAt)))throw new Error('Invalid match');
      seen.add(row.sourceId.toLowerCase());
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

