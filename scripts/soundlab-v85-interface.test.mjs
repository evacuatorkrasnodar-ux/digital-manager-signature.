// node scripts/soundlab-v85-interface.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');new vm.Script(source);
const extract=(source,name)=>{const pos=source.indexOf("function "+name+"(");if(pos<0)throw Error(name);let start=source.indexOf("{",pos),depth=1;for(let i=start+1;i<source.length;i++){if(source[i]==="{")depth++;if(source[i]==="}"&&!--depth)return source.slice(pos,i+1)}throw Error("end "+name)};
assert.equal(new Function(extract(source,'studioOverlayBounds')+'\n'+"let n=0;const check=(x,msg)=>{if(!x)throw Error(msg);n++};\nconst host={top:100,height:800},none={top:0,bottom:0,height:0};\nlet b=studioOverlayBounds(host,none,none);check(b.top===8&&b.bottom===792,'hidden docks');\nb=studioOverlayBounds(host,{top:100,bottom:160,height:60},{top:840,bottom:900,height:60});check(b.top===66&&b.bottom===734,'phone docks');\nb=studioOverlayBounds(host,none,{top:840,bottom:900,height:60});check(b.top===8&&b.bottom===734,'desktop bottom player');\nb=studioOverlayBounds(host,{top:600,bottom:660,height:60},none);check(b.top===8&&b.bottom===792,'bottom dock not top obstacle');\nb=studioOverlayBounds({top:0,height:110},{top:0,bottom:55,height:55},{top:56,bottom:110,height:54});check(b.top===8&&b.bottom===102,'small viewport fallback');\nreturn n;")(),5);
assert.ok(source.includes('entry.select.options[index]!==opt'));
assert.ok(source.includes('off||cut||!availableBand'));
assert.ok(source.includes('function close(event){closeGlassSelect();'));
console.log('V85: 5 viewport checks and 3 interface assertions passed');
