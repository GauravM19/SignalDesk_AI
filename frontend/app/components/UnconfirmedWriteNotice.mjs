import {createElement as h} from 'react';
export function UnconfirmedWriteNotice({needsRefresh,busy,onRefresh}){
  if(!needsRefresh)return null;
  return h('section',{className:'workspace-recovery',role:'alert','aria-label':'Unconfirmed workspace change'},
    h('h2',null,'Refresh before another change'),
    h('p',null,'The last change could not be confirmed. Records shown may be stale. Creating and removing records is paused until a complete workspace refresh succeeds.'),
    h('p',null,'Your form entries are kept. Inspect the refreshed records before retrying to avoid duplicates. Refreshing does not undo or cancel a write.'),
    h('button',{type:'button',disabled:busy,onClick:onRefresh},busy?'Wait for the current operation…':'Refresh workspace to review records'));
}
