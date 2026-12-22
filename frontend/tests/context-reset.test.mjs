import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {ResearchContextReset} from '../app/components/ResearchContextReset.mjs';
function buttons(node){if(!node||typeof node!=='object')return [];return [...(node.type==='button'?[node]:[]),...[node.props?.children].flat(Infinity).flatMap(buttons)];}
test('context reset requests confirmation rather than clearing on the first action',()=>{
 let requests=0,clears=0;
 const initial=ResearchContextReset({hasContext:true,confirming:false,busy:false,onRequest:()=>requests++,onConfirm:()=>clears++});
 assert.equal(clears,0);buttons(initial)[0].props.onClick();assert.equal(requests,1);assert.equal(clears,0);
 assert.equal(buttons(initial)[0].props.type,'button');
});
test('keeping context never calls clear and gets initial confirmation focus',()=>{
 let clears=0,keeps=0;
 const confirming=ResearchContextReset({hasContext:true,confirming:true,busy:false,onConfirm:()=>clears++,onCancel:()=>keeps++});
 const [confirm,keep]=buttons(confirming);assert.equal(keep.props.autoFocus,true);keep.props.onClick();assert.equal(keeps,1);assert.equal(clears,0);
 confirm.props.onClick();assert.equal(clears,1);assert.ok(buttons(confirming).every(button=>button.props.type==='button'));
});
test('empty context and in-flight research disable reset rather than silently clearing a request snapshot',()=>{
 for(const state of [{hasContext:false,confirming:false,busy:false},{hasContext:true,confirming:false,busy:true},{hasContext:true,confirming:true,busy:true}])
  assert.ok(buttons(ResearchContextReset(state)).every(button=>button.props.disabled));
});
test('confirmation explains local scope and does not echo source text',()=>{
 const html=renderToStaticMarkup(ResearchContextReset({hasContext:true,confirming:true,busy:false,privateText:'do not echo this fixture'}));
 assert.match(html,/Saved sources and the previous answer will remain/);assert.match(html,/does not cancel a model request/);assert.match(html,/Copy any unsaved text first/);
 assert.doesNotMatch(html,/do not echo this fixture/);
});
test('dashboard clears context and quote mode only, preserves prior answer, and resets stale confirmation on edits',()=>{
 const text=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
 const handler=text.slice(text.indexOf('function clearResearchContext()'),text.indexOf('function markUnconfirmedWrite'));
 assert.match(handler,/if\(researching \|\| !context.trim\(\)\)/);assert.match(handler,/setContext\(''\);setCitationMode\(false\)/);
 assert.match(handler,/getElementById\('research-context'\)\?\.focus/);assert.doesNotMatch(handler,/setSources|setBriefings|setAnswer|research.cancel|fetch\(/);
 assert.match(text,/<ResearchContextReset hasContext=\{Boolean\(context.trim\(\)\)\}/);assert.match(text,/onConfirm=\{clearResearchContext\}/);
 assert.match(text,/onChange=\{event => \{setContext\(event.target.value\);setContextResetConfirm\(false\);setContextActionNotice\(''\);\}\}/);
});

test('context actions retain visible focus, wrapping and 44px touch targets',()=>{
 const css=readFileSync(new URL('../app/source-text.css',import.meta.url),'utf8');
 assert.match(css,/\.context-editor :is\(\.source-text-actions,\.source-text-confirm\) button\{min-height:44px/);
 assert.match(css,/\.context-editor[^\n]*white-space:normal/);assert.match(css,/\.context-editor[^\n]*:focus-visible/);
});
