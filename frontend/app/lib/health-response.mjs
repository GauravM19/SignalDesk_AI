import {readJsonWithin} from './bounded-json-response.mjs';
export const MAX_HEALTH_RESPONSE_BYTES = 8 * 1024;
/** Keep diagnostics deliberately smaller than workspace data. */
export function readHealthJson(response,signal){return readJsonWithin(response,signal,MAX_HEALTH_RESPONSE_BYTES);}
