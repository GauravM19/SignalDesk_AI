import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installUnsavedChangesGuard} from '../app/lib/unsaved-changes.mjs';
function target(){
 const listeners=new Set();return {listeners,addEventListener(type,handler){assert.equal(type,'beforeunload');listeners.add(handler);},removeEventListener(type,handler){assert.equal(type,'beforeunload');listeners.delete(handler);}};
}
test('unsaved guard only registers a native lifecycle listener and never warns during setup',()=>{
 const view=target();const dispose=installUnsavedChangesGuard(view);assert.equal(view.listeners.size,1);dispose();assert.equal(view.listeners.size,0);
});
test('beforeunload requests a native warning without embedding private draft text',()=>{
 const view=target();const dispose=installUnsavedChangesGuard(view);let prevented=0;
 const event={preventDefault(){prevented++;},returnValue:undefined,privateDraft:'Private fixture, never copied to the message'};
 [...view.listeners][0](event);assert.equal(prevented,1);assert.equal(event.returnValue,true);dispose();
});
test('cleanup is idempotent and does not remove another independently dirty form guard',()=>{
 const view=target();const first=installUnsavedChangesGuard(view),second=installUnsavedChangesGuard(view);
 assert.equal(view.listeners.size,2);first();first();assert.equal(view.listeners.size,1);second();assert.equal(view.listeners.size,0);
});
test('hook registers only for active unsaved state and returns the lifecycle cleanup',()=>{
 const hook=readFileSync(new URL('../app/lib/useUnsavedChanges.ts',import.meta.url),'utf8');
 assert.match(hook,/if\(active\)return installUnsavedChangesGuard\(window\)/);assert.match(hook,/\[active\]/);
 assert.doesNotMatch(hook,/fetch\(|localStorage|sessionStorage|confirm\(/);
});
test('editors and creation forms opt in using unsaved state, not merely a loaded record',()=>{
 const editor=readFileSync(new URL('../app/components/SourceTextEditor.tsx',import.meta.url),'utf8');
 const rename=readFileSync(new URL('../app/components/SourceRenameForm.tsx',import.meta.url),'utf8');
 const dashboard=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
 assert.match(editor,/useUnsavedChanges\(dirty\|\|\(busy&&confirmClear\)\)/);assert.match(editor,/browser warnings are not guaranteed/);
 assert.match(rename,/useUnsavedChanges\(dirty\)/);assert.match(dashboard,/useUnsavedChanges\(Boolean\(name \|\| url \|\| briefingTitle \|\| briefingTopic\)\)/);
 const helper=readFileSync(new URL('../app/lib/unsaved-changes.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(helper,/fetch\(|localStorage|sessionStorage|navigator|setInterval|location|\.href/);
});
