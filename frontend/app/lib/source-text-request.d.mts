export type SourceTextRecord = { sourceId:string; text:string; version:number; updatedAt:string; origin:'USER_SUPPLIED' };
export function readSourceText(id:string,base:string,fetcher?:typeof fetch,signal?:AbortSignal):Promise<SourceTextRecord|null>;
export function saveSourceText(id:string,text:string,current:SourceTextRecord|null|undefined,base:string,fetcher?:typeof fetch):Promise<SourceTextRecord>;
export function clearSourceText(id:string,current:SourceTextRecord,base:string,fetcher?:typeof fetch):Promise<void>;
export function reconcileTextDraft(draft:string,previous:SourceTextRecord|null|undefined,next:SourceTextRecord|null):string;

