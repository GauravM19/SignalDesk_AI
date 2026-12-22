/** Request the browser's native warning, without storing or transmitting draft text. */
export function installUnsavedChangesGuard(target){
 const warn=event=>{event.preventDefault();event.returnValue=true;};
 target.addEventListener('beforeunload',warn);
 let disposed=false;
 return ()=>{if(!disposed){disposed=true;target.removeEventListener('beforeunload',warn);}};
}
