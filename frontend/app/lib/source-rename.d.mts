import type {SavedSource} from './source-request.mjs';
export function renameSource(source:SavedSource,name:string,base:string,fetcher?:typeof fetch):Promise<SavedSource>;
