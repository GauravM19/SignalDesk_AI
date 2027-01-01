import type {SavedSource} from './source-request.mjs';
export type SourcePage={sources:SavedSource[];hasMore:boolean;next:string|null;after:string|null};
export function fetchSourcePage(base:string,fetcher?:typeof fetch,signal?:AbortSignal,after?:string|null):Promise<SourcePage>;
export function appendSourcePages(current:SourcePage,page:SourcePage):SourcePage;
