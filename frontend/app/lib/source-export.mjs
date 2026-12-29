import {requestBrowserDownload} from './answer-download.mjs';

const MAX_BYTES=2*1024*1024;
const fields=[['id',36],['name',255],['type',20],['url',1000],['status',20]];
function cell(value){
 // Quoting alone does not prevent spreadsheet formula interpretation. Preserve
 // the original value after a leading apostrophe when a cell may be executable.
 const protectedValue=/^[\s\uFEFF]*[=+\-@]/u.test(value)||/^[\t\r\n]/.test(value)?"'"+value:value;
 return '"'+protectedValue.replaceAll('"','""')+'"';
}
function validSource(source){
 if(!source||fields.some(([key,max])=>typeof source[key]!=='string'||!source[key].trim()||source[key].length>max)
   ||!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(source.id))return false;
 try{
  const url=new URL(source.url);
  return /^https?:\/\//i.test(source.url)&&!/[\s\\]/.test(source.url)&&!source.url.includes('#')
   &&['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&url.port!=='0';
 }catch{return false;}
}

/** Export reviewed metadata only. This is neither a database backup nor evidence. */
export function prepareSourceExport(sources){
 if(!Array.isArray(sources)||sources.length>5000)throw new Error('Load a bounded source snapshot before exporting.');
 const parts=['\uFEFF"id","name","type","url","metadata_status"\r\n'];
 const encoder=new TextEncoder(),seen=new Set();let bytes=encoder.encode(parts[0]).byteLength;
 for(const source of sources){
  if(!validSource(source)||seen.has(source.id.toLowerCase()))throw new Error('The source snapshot could not be exported. Refresh the records first.');
  seen.add(source.id.toLowerCase());
  const line=fields.map(([key])=>cell(source[key])).join(',')+'\r\n';
  bytes+=encoder.encode(line).byteLength;
  if(bytes>MAX_BYTES)throw new Error('This source export exceeds 2 MiB. No partial file was created.');
  parts.push(line);
 }
 return {filename:'signaldesk-sources-snapshot.csv',mimeType:'text/csv;charset=utf-8',text:parts.join('')};
}

export async function downloadSourceExport(sources,save=requestBrowserDownload){
 const file=prepareSourceExport(sources);
 try{if(typeof save!=='function')throw new Error();await save(file);}
 catch{throw new Error('Could not confirm the export download request. Check your downloads before retrying.');}
}
