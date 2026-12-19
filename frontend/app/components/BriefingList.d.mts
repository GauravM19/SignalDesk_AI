import type {ReactElement} from 'react';
export type DraftBriefing={id:string;title:string;topic:string;summary:string;deliveryTime:string;status:string};
export function BriefingList(props:{briefings:DraftBriefing[];pendingRemovalId:string;busy:boolean;onRequestRemoval:(briefing:DraftBriefing)=>void;onConfirmRemoval:(briefing:DraftBriefing)=>void;onCancelRemoval:()=>void}):ReactElement;
