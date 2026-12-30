import {readJsonWithin} from './bounded-json-response.mjs';
import {UnconfirmedWorkspaceWrite} from './workspace-write-error.mjs';

export function discardWriteBody(response){
 if(response?.body&&!response.body.locked)void response.body.cancel().catch(()=>{});
}
/** A write deadline covers headers AND acknowledgement, never a retry policy. */
export async function sendWorkspaceWrite(url,options,fetcher,message){
 const signal=AbortSignal.timeout(15000);let response;
 try{
  signal.throwIfAborted();response=await fetcher(url,{...options,signal});signal.throwIfAborted();
  return {response,signal};
 }catch{discardWriteBody(response);throw new UnconfirmedWorkspaceWrite(message);}
}
export async function readWriteConfirmation(response,signal,message){
 try{return await readJsonWithin(response,signal,32768);}
 catch{throw new UnconfirmedWorkspaceWrite(message);}
}
