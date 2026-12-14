import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const browser=readFileSync(new URL('../assets/seyveo-browser.js',import.meta.url),'utf8');
const dock=readFileSync(new URL('../assets/seyveo-browser-dock.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../assets/seyveo-browser.css',import.meta.url),'utf8');
function slice(source,start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'source anchors exist');return source.slice(a,b);
}
test('browser and dock parse; no duplicate tab renders',()=>{
 assert.doesNotThrow(()=>new Function(browser));assert.doesNotThrow(()=>new Function(dock));
 assert.ok(!browser.includes('tabManager(false);render()'));
 assert.ok(!browser.includes('restoreSession();render();'));
});
test('hidden browser persists metadata without rendering',()=>{
 let writes=0,reads=0;const root={hidden:true};
 const render=new Function('root','persistSession','current','clearOwnSearch',slice(browser,'function render(){','function navigate(')+'\nreturn render;')(root,()=>writes++,()=>{reads++;throw Error('visible')},()=>{});
 render();render();assert.equal(writes,2);assert.equal(reads,0);
 root.hidden=false;assert.throws(render,/visible/);assert.equal(reads,1);
});
test('demo mounts only on demand and once',()=>{
 let writes=0,markup='';const target={set innerHTML(v){writes++;markup=v}};
 const mount=new Function('$',slice(browser,'let demoMounted=false;','function render(){')+'\nreturn mountBrowserDemo;')(()=>target);
 assert.equal(writes,0);mount();mount();assert.equal(writes,1);assert.match(markup,/sbDemoWall/);
 assert.match(browser,/if\(isDemo\)mountBrowserDemo\(\)/);
});
test('home decorations, logo rendering and resize work are visibility gated',()=>{
 assert.match(browser,/if\(home\)\{paintQuickSites\(\);renderQuickSite\(\)\}/);
 assert.match(browser,/if\(root.hidden\)return;balanceBrowserVerticalRhythm/);
 assert.match(css,/#seyveoBrowser\.is-site-view:not\(\.is-browser-home\)::before/);
 assert.match(dock,/if\(document.hidden\)suspendSearch\(\)/);
});
function fixture(){
 let id=0;const frames=new Map(),timers=new Map(),listeners=new Map();
 const root={hidden:false},doc={hidden:false,addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:(k,f)=>{if(listeners.get(k)===f)listeners.delete(k)}};
 const win={performance:{memory:{usedJSHeapSize:10485760}},requestAnimationFrame:f=>{frames.set(++id,f);return id},cancelAnimationFrame:i=>frames.delete(i)};
 const measure=new Function('root','document','window','setTimeout','clearTimeout',slice(browser,'let lastOpenSyncMs=null,performanceSampling=false;','function open(value)')+'\nreturn measurePerformance;')(root,doc,win,f=>{timers.set(++id,f);return id},i=>timers.delete(i));
 return {measure,root,doc,win,step:t=>{const [key,f]=frames.entries().next().value;frames.delete(key);f(t)},hide:()=>{doc.hidden=true;listeners.get('visibilitychange')?.()},close:()=>listeners.get('seyveo:browser-close')?.(),timeout:()=>[...timers.values()][0](),counts:()=>[frames.size,timers.size,listeners.size]};
}
test('diagnostic is bounded and does not invent CPU or total RAM',async()=>{
 const f=fixture();assert.deepEqual(f.counts(),[0,0,0]);const p=f.measure();
 assert.equal((await f.measure()).status,'busy');
 for(let i=0;i<=60;i++)f.step(i*1000/60);
 const r=await p;assert.equal(r.status,'ok');assert.equal(r.estimatedFps,60);assert.equal(r.p95FrameIntervalMs,16.7);assert.equal(r.pageJsHeapMiB,10);assert.equal(r.cpuPercent,null);assert.equal(r.totalProcessRamMiB,null);
 assert.deepEqual(f.counts(),[0,0,0]);
});
test('diagnostic cancels on hidden page, close and timeout',async()=>{
 for(const method of ['hide','close','timeout']){
  const f=fixture();const p=f.measure();f[method]();
  assert.equal((await p).status,method==='timeout'?'timeout':'cancelled');assert.deepEqual(f.counts(),[0,0,0]);
 }
});
test('search preserves archive metadata, excludes unsafe URLs and cancels before provider',async()=>{
 const make=new Function(slice(dock,' let internetProvider=null;',' window.SEYVEO_LIVE_SEARCH=')+'\nreturn {registerInternetProvider,searchInternet};');
 const api=make();let calls=0;
 api.registerInternetProvider(async()=>{calls++;return [{url:'https://example.org/a#one',archive:true,fetched_at:1735689600,partial:true},{url:'https://example.org/a#two'},{url:'https://user:pass@example.org/'},{url:'http://example.org/'}]});
 assert.equal((await api.searchInternet('q')).status,'consent-required');
 assert.equal((await api.searchInternet('q',{consent:true,signal:{aborted:true}})).status,'cancelled');
 const r=await api.searchInternet('q',{consent:true});assert.equal(calls,1);assert.equal(r.results.length,1);assert.equal(r.results[0].archive,true);assert.equal(r.results[0].capturedAt,'2025-01-01');assert.equal(r.results[0].partial,true);
});
