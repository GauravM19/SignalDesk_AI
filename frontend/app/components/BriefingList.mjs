import {createElement as h} from 'react';
export function BriefingList({briefings,pendingRemovalId,busy,onRequestRemoval,onConfirmRemoval,onCancelRemoval}){
  return h('div',{className:'briefing-list'},...briefings.map(briefing=>h('div',{className:'briefing-row',key:briefing.id},
    h('span',{className:'briefing-icon','aria-hidden':true},'✦'),
    h('div',null,h('strong',null,briefing.title),h('p',null,briefing.summary),
      h('small',null,`${briefing.topic} · Requested time ${briefing.deliveryTime} · No automatic delivery`),
      briefing.status==='DRAFT'&&(pendingRemovalId===briefing.id
        ?h('div',{className:'briefing-removal',role:'group','aria-label':`Confirm removal of ${briefing.title}`,'aria-busy':busy},
          h('p',null,`Permanently remove draft “${briefing.title}”? This cannot be undone here. Sources and saved source text will remain. This does not cancel a delivery: scheduling is not implemented.`),
          h('button',{type:'button',disabled:busy,onClick:()=>onConfirmRemoval(briefing)},busy?'Removing draft…':'Confirm draft removal'),
          h('button',{type:'button',disabled:busy,autoFocus:true,onClick:onCancelRemoval},'Keep draft'))
        :h('button',{type:'button',id:`remove-briefing-${briefing.id}`,disabled:busy||!!pendingRemovalId,'aria-label':`Remove draft ${briefing.title}`,onClick:()=>onRequestRemoval(briefing)},'Remove draft'))
    ))));
}
