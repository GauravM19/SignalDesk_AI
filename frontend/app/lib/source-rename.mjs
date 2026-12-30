import {UnconfirmedWorkspaceWrite} from './workspace-write-error.mjs';
import {sendWorkspaceWrite,readWriteConfirmation,discardWriteBody} from './workspace-write-response.mjs';
export async function renameSource(source,name,base,fetcher=fetch){
 if(!source||typeof source.id!=='string'||source.id.length!==36||!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(source.id)
   ||typeof source.name!=='string'||!source.name.trim()||source.name.length>255)
   throw new Error('Load a valid source from the workspace before renaming.');
 if(typeof name!=='string'||!name.trim()||name.length>255||name.trim()===source.name)
   throw new Error('Enter a different source name, up to 255 characters.');
 const {response,signal}=await sendWorkspaceWrite(base.replace(/\/$/,'')+'/api/sources/'+source.id+'/name',{
   method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.trim(),expectedName:source.name}),cache:'no-store'
 },fetcher,'Rename outcome is uncertain. Refresh the workspace before retrying.');
 if(response.status!==200)discardWriteBody(response);
 if(response.status===400)throw new Error('The API rejected the rename. Check the name.');
 if(response.status!==200)throw new UnconfirmedWorkspaceWrite(response.status===409?'The source name changed elsewhere. Refresh, then load its latest name before retrying.':'The rename was not confirmed. Refresh the workspace.');
 const saved=await readWriteConfirmation(response,signal,'Rename response was unreadable. Refresh the workspace.');
 if(!saved||saved.id!==source.id||saved.name!==name.trim()||saved.type!==source.type||saved.url!==source.url||saved.status!==source.status)
   throw new UnconfirmedWorkspaceWrite('The renamed source could not be confirmed. Refresh the workspace.');
 return {id:saved.id,name:saved.name,type:saved.type,url:saved.url,status:saved.status};
}

