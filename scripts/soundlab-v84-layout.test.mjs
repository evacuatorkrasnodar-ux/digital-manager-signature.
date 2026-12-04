// node scripts/soundlab-v84-layout.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');new vm.Script(source);
const extract=(source,name)=>{const pos=source.indexOf("function "+name+"(");if(pos<0)throw Error(name);let start=source.indexOf("{",pos),depth=1;for(let i=start+1;i<source.length;i++){if(source[i]==="{")depth++;if(source[i]==="}"&&!--depth)return source.slice(pos,i+1)}throw Error("end "+name)};
const names=["studioSetAttr","studioSetStyle","studioFitIdentity"],cases="let n=0;const check=(x,msg)=>{if(!x)throw Error(msg);n++};\nconst attrs=new Map(),styles=new Map();let writes=0;const node={getAttribute:k=>attrs.get(k)??null,setAttribute(k,v){writes++;attrs.set(k,v)},style:{getPropertyValue:k=>styles.get(k)||'',setProperty(k,v){writes++;styles.set(k,v)}}};\ncheck(studioSetAttr(node,'data-mode','31'),'initial attr');\ncheck(!studioSetAttr(node,'data-mode','31')&&writes===1,'no redundant observer trigger');\ncheck(studioSetAttr(node,'data-mode','10')&&writes===2,'mode change');\ncheck(studioSetStyle(node,'--fit','1'),'initial style');\ncheck(!studioSetStyle(node,'--fit','1')&&writes===3,'no redundant style');\ncheck(studioSetStyle(node,'--fit','.9')&&writes===4,'new fit');\ncheck(studioFitIdentity(3840,2160,'car','true')!==studioFitIdentity(3840,2160,'car','false'),'EQ mode invalidation');\ncheck(studioFitIdentity(1920,1080,'car','true')!==studioFitIdentity(1920,1080,'studio','true'),'environment invalidation');\ncheck(studioFitIdentity(1920,1080,'car','true')!==studioFitIdentity(1280,800,'car','true'),'viewport invalidation');\ncheck(studioFitIdentity(1920,1080,'car','true')===studioFitIdentity(1920,1080,'car','true'),'stable identity');\nreturn n;";
assert.equal(new Function(names.map(n=>extract(source,n)).join('\n')+'\n'+cases)(),10);
assert.ok(source.includes('if(eqSection.dataset.studio31!==String(enabled))'));
assert.ok(source.includes('if(key===consoleFitKey)return;'));
console.log('V84: layout regression checks passed');
