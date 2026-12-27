import {formatResearchCopy} from './copy-answer.mjs';

/** Keep the displayed status and validated quote fields, never a full hidden context. */
export function prepareResearchDownload(answer,label,citations=[]){
 if(typeof answer==='string'&&answer.length>16000)throw new Error('This answer is too large to download here. Copy the displayed text manually.');
 if(typeof label==='string'&&label.length>500)throw new Error('The answer status is too large to export safely.');
 const text=formatResearchCopy(answer,label,citations);
 if(new TextEncoder().encode(text).byteLength>65536)throw new Error('This export is too large to download here. Copy the displayed text manually.');
 return {filename:'signaldesk-research-answer.txt',mimeType:'text/plain;charset=utf-8',text};
}

/** Native browser dispatch only; success does not prove that the user saved a file. */
export function requestBrowserDownload(file,platform){
 const p=platform||{
  makeBlob:(text,mimeType)=>new Blob([text],{type:mimeType}),
  makeURL:blob=>URL.createObjectURL(blob),revokeURL:url=>URL.revokeObjectURL(url),
  makeLink:()=>document.createElement('a'),attach:link=>document.body.appendChild(link),
  later:cleanup=>setTimeout(cleanup,1000)
 };
 const blob=p.makeBlob(file.text,file.mimeType),url=p.makeURL(blob);let link;
 const cleanup=()=>{try{p.revokeURL(url);}catch{}};
 try{link=p.makeLink();link.href=url;link.download=file.filename;link.hidden=true;p.attach(link);link.click();}
 finally{
  try{link?.remove();}finally{try{p.later(cleanup);}catch{cleanup();throw new Error('Download cleanup could not be confirmed.');}}
 }
}

export async function downloadResearchAnswer(answer,label,citations=[],save=requestBrowserDownload){
 const file=prepareResearchDownload(answer,label,citations);
 try{if(typeof save!=='function')throw new Error();await save(file);}
 catch{throw new Error('Could not confirm the download request. Check your downloads before retrying, or copy the answer manually.');}
}
