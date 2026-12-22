import {createElement as h} from 'react';
export function ResearchContextReset({hasContext,confirming,busy,onRequest,onConfirm,onCancel}){
 if(confirming&&hasContext)return h('div',{className:'source-text-confirm',role:'group','aria-label':'Confirm clearing research context','aria-busy':busy},
  h('p',null,'Clear the current research context? Copy any unsaved text first. Saved sources and the previous answer will remain; this does not cancel a model request.'),
  h('button',{type:'button',disabled:busy,onClick:onConfirm},'Confirm clear context'),
  h('button',{type:'button',disabled:busy,autoFocus:true,onClick:onCancel},'Keep context'));
 return h('div',{className:'source-text-actions'},h('button',{id:'clear-research-context',type:'button',disabled:busy||!hasContext,onClick:onRequest},'Clear research context…'));
}
