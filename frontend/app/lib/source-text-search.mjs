const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Explicit, read-only literal phrase lookup; never invokes an AI provider. */
export async function searchSavedText(query,base,fetcher=fetch,callerSignal){
  if(typeof query!=='string'||query.length>100||query.trim().length<2)
    throw new Error('Enter a search phrase between 2 and 100 characters.');
  const clean=query.trim(),deadline=AbortSignal.timeout(10000);
  const signal=callerSignal?AbortSignal.any([callerSignal,deadline]):deadline;
  try{
    signal.throwIfAborted();
    const response=await fetcher(base.replace(/\/$/,'')+'/api/sources/text-search',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:clean}),cache:'no-store',signal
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
    return {query:clean,matches,hasMore:data.hasMore};
  }catch{
    if(callerSignal?.aborted)throw new Error('Saved-text search cancelled.');
    if(deadline.aborted)throw new Error('Saved-text search timed out. Try again when ready.');
    throw new Error('Could not load saved-text matches. Try searching again; no AI request was made.');
  }
}
