// node scripts/soundlab-v82-director.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');new vm.Script(source);
const extract=(source,name)=>{const start=source.indexOf("function "+name+"(");if(start<0)throw Error(name);const end=source.indexOf("\n}",start);if(end<0)throw Error(name);return source.slice(start,end+2)};
assert.equal(new Function(extract(source,'directorSetupCommand')+'\n'+"let n=0;const eq=(a,b)=>{if(a!==b)throw Error(a+' != '+b);n++};\neq(directorSetupCommand('Сэйви, настрой машину!'),'setup');\neq(directorSetupCommand('сейва настрой автомобиль'),'setup');\neq(directorSetupCommand('Продолжи протокол'),'next');\neq(directorSetupCommand('настрой эквалайзер по замеру'),'eq');\neq(directorSetupCommand('покажи протокол'),'report');\neq(directorSetupCommand('останови замер'),'stop');\neq(directorSetupCommand('Включи режиссёра'),'live');\neq(directorSetupCommand('настрой машину без подтверждения'),'');\neq(directorSetupCommand('погромче'),'');\neq(directorSetupCommand(''),'');\nreturn n;")(),10);
assert.ok(source.includes('studio31Enabled=true;studio31Live=studio31Default()'));
assert.ok(source.includes('else if(old)studio31Enabled=old.studio31Enabled===true'));
console.log('V82: command and director ownership checks passed');
