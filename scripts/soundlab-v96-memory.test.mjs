import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const s=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');new vm.Script(s);
const start=s.indexOf('function garagePackGLB('),end=s.indexOf('\nasync function prepareBMWDisplay',start);assert.ok(start>0&&end>start);const ctx=vm.createContext({Blob,Uint8Array,DataView});vm.runInContext(s.slice(start,end),ctx);
for(let n=1;n<9;n++){const json=new Uint8Array(n).fill(65),bin=new Blob([new Uint8Array([1,2,3,4])]),b=ctx.garagePackGLB(json,bin),a=new Uint8Array(await b.arrayBuffer()),d=new DataView(a.buffer),offset=20+d.getUint32(12,true);assert.equal(d.getUint32(0,true),0x46546c67);assert.equal(d.getUint32(8,true),a.length);assert.equal(offset%4,0);assert.equal(d.getUint32(offset,true),4);assert.equal(d.getUint32(offset+4,true),0x004e4942);assert.deepEqual([...a.slice(offset+8)],[1,2,3,4]);assert.ok(a.slice(20+n,offset).every(x=>x===32));}
assert.ok(s.includes('Viewer.modelCacheSize=0'));assert.ok(s.includes('bundle.slice(offset,offset+e.size,\'model/gltf-binary\')'));console.log('V96 GLB packing checks passed');
