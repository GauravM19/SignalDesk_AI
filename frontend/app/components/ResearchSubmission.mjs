import {createElement as h} from 'react';
import {readResearchSubmission} from '../lib/research-submission.mjs';

export function ResearchSubmission({submission}){
 const record=readResearchSubmission(submission);
 if(!record)return null;
 return h('div',{className:'research-submission'},
  h('p',null,h('strong',null,'Answered question')),
  h('blockquote',null,record.question),
  h('p',{className:'field-help'},record.contextCharacters
   ?`Context supplied with this request: ${record.contextCharacters.toLocaleString('en-GB')} characters after trimming.`
   :'No source context was supplied with this request.'),
  h('p',{className:'field-help'},`Exact quotes requested: ${record.quotesRequested?'yes':'no'}. This is a request option, not proof of verified evidence.`),
  h('p',{className:'field-help'},'This describes the completed request. Editing or clearing the form does not update this answer. Submit again to answer different input.'));
}
