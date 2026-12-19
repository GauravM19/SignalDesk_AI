/** A confirmed user action only: never retry an uncertain destructive request. */
export async function deleteBriefing(id,base,fetcher=fetch){
  if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    throw new Error('Invalid briefing ID. Refresh the workspace before removing a draft.');
  let response;
  try{response=await fetcher(base.replace(/\/$/,'')+'/api/briefings/'+id,{method:'DELETE',cache:'no-store',signal:AbortSignal.timeout(15000)});}
  catch{throw new Error('Removal outcome is uncertain. Refresh the workspace before trying again; this request was not retried.');}
  if(response.status===204)return {alreadyAbsent:false};
  if(response.status===404)return {alreadyAbsent:true};
  if(response.status===409)throw new Error('This record is no longer a removable draft. Refresh the workspace.');
  throw new Error('The API did not confirm draft removal. Refresh before trying again.');
}
