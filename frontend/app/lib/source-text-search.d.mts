export type SavedTextMatch={sourceId:string;name:string;excerpt:string;version:number;updatedAt:string;origin:'USER_SUPPLIED'};
export type SavedTextCursor={sourceId:string;updatedAt:string};
export type SavedTextMatches={query:string;matches:SavedTextMatch[];hasMore:boolean;next:SavedTextCursor|null};
export function searchSavedText(query:string,base:string,fetcher?:typeof fetch,signal?:AbortSignal,after?:SavedTextCursor|null):Promise<SavedTextMatches>;
export function appendSavedTextMatches(current:SavedTextMatches,page:SavedTextMatches):SavedTextMatches;

