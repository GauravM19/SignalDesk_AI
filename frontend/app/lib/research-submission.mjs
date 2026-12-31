/** Local request metadata, never provider-authored provenance or stored context. */
export function readResearchSubmission(value){
 if(!value||typeof value.question!=='string'||value.question!==value.question.trim()
   ||value.question.length<3||value.question.length>500
   ||!Number.isSafeInteger(value.contextCharacters)||value.contextCharacters<0||value.contextCharacters>12000
   ||typeof value.quotesRequested!=='boolean')return null;
 return {question:value.question,contextCharacters:value.contextCharacters,quotesRequested:value.quotesRequested};
}
export function describeResearchSubmission(question,context='',quotesRequested=false){
 if(typeof question!=='string'||question.length>500||typeof context!=='string'||context.length>12000)return null;
 const summary=readResearchSubmission({question:question.trim(),contextCharacters:context.trim().length,quotesRequested});
 return summary?Object.freeze(summary):null;
}
