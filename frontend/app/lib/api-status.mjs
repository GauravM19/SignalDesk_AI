import {readHealthJson} from './health-response.mjs';
/** Check API process identity, not database health, authentication or public readiness. */
export async function readAPIStatus(base,fetcher=fetch,callerSignal){
 const deadline=AbortSignal.timeout(5000),signal=callerSignal?AbortSignal.any([callerSignal,deadline]):deadline;
 try{
  signal.throwIfAborted();
  const response=await fetcher(base.replace(/\/$/,'')+'/api/health',{method:'GET',cache:'no-store',signal});
  signal.throwIfAborted();if(response.status!==200){void response.body?.cancel().catch(()=>{});throw new Error();}
  const body=await readHealthJson(response,signal);signal.throwIfAborted();
  if(!body||body.status!=='ok'||body.service!=='signaldesk-api')throw new Error();
  return {available:true};
 }catch{
  if(callerSignal?.aborted)throw new Error('API connection check cancelled.');
  if(deadline.aborted)throw new Error('API connection check timed out. Try again when ready.');
  throw new Error('Java API connection is unavailable. Check that the service is running and the browser API origin matches its host port.');
 }
}
