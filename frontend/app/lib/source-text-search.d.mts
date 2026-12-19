export type SavedTextMatch={sourceId:string;name:string;excerpt:string;version:number;updatedAt:string;origin:'USER_SUPPLIED'};
export type SavedTextMatches={query:string;matches:SavedTextMatch[];hasMore:boolean};
export function searchSavedText(query:string,base:string,fetcher?:typeof fetch,signal?:AbortSignal):Promise<SavedTextMatches>;
