import {readHealthJson} from './health-response.mjs';
/** Read service configuration only; this endpoint never invokes the model. */
export async function readAIStatus(base,fetcher=fetch,callerSignal){
 const deadline=AbortSignal.timeout(5000),signal=callerSignal?AbortSignal.any([callerSignal,deadline]):deadline;
 try{
  signal.throwIfAborted();
  const response=await fetcher(base.replace(/\/$/,'')+'/health',{method:'GET',cache:'no-store',signal});
  signal.throwIfAborted();if(response.status!==200){void response.body?.cancel().catch(()=>{});throw new Error('Status unavailable');}
  const value=await readHealthJson(response,signal);signal.throwIfAborted();
  if(!value||value.status!=='ok'||value.service!=='signaldesk-node-ai'||!['demo','gemini','openai'].includes(value.mode))throw new Error('Invalid status');
  return {mode:value.mode};
 }catch{
  if(callerSignal?.aborted)throw new Error('AI service status check cancelled.');
  if(deadline.aborted)throw new Error('AI service status check timed out. Try again when ready.');
  throw new Error('AI service status is unavailable. Check that the service is running, then try again.');
 }
}

