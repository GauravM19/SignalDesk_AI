import {readJsonWithin} from './bounded-json-response.mjs';
import {readSourceRecords} from './workspace-request.mjs';
const validId=value=>typeof value==='string'&&value.length===36&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value);

export async function fetchSourcePage(base,fetcher=fetch,callerSignal,after=null){
 if(after!==null&&!validId(after))throw new Error('Invalid source cursor. Restart browsing.');
 const signal=callerSignal?AbortSignal.any([callerSignal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000);
 try{
  signal.throwIfAborted();
  const response=await fetcher(base.replace(/\/$/,'')+'/api/sources/page'+(after?'?after='+encodeURIComponent(after):''),{signal,cache:'no-store'});
  if(signal.aborted||response.status!==200){if(response.body)void response.body.cancel().catch(()=>{});signal.throwIfAborted();throw new Error();}
  const data=await readJsonWithin(response,signal,256*1024);
  if(!data||!Array.isArray(data.sources)||data.sources.length>20||typeof data.hasMore!=='boolean')throw new Error();
  const sources=readSourceRecords(data.sources);let previous=after?.toLowerCase()||'';
  for(const row of sources){const key=row.id.toLowerCase();if(key<=previous)throw new Error();previous=key;}
  if(data.hasMore?(sources.length!==20||!validId(data.next)||data.next.toLowerCase()!==previous):data.next!==null)throw new Error();
  return {sources,hasMore:data.hasMore,next:data.hasMore?data.next.toLowerCase():null,after:after?.toLowerCase()||null};
 }catch{
  if(callerSignal?.aborted)throw new Error('Source page request cancelled.');
  throw new Error('Could not load this source page. Previously loaded records are kept. Retry or restart browsing.');
 }
}
export function appendSourcePages(current,page){
 if(!current.next||page.after!==current.next)throw new Error('The source cursor changed. Restart browsing.');
 if(current.sources.length+page.sources.length>200)throw new Error('The browser limit is 200 records. Restart browsing.');
 const seen=new Set(current.sources.map(row=>row.id.toLowerCase()));
 if(page.sources.some(row=>seen.has(row.id.toLowerCase())))throw new Error('Source pages overlapped. Restart browsing.');
 return {...page,sources:[...current.sources,...page.sources]};
}
