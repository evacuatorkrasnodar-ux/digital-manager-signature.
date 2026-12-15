import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../assets/seyveo-browser-free.js',import.meta.url),'utf8');
const sandbox={URL};
runInNewContext(source,sandbox);
const cases=[
 ['seyveo.com',false,'address','https://seyveo.com/'],
 ['https://seyveo.com/a?x=1',false,'address','https://seyveo.com/a?x=1'],
 ['пример.рф',false,'address','https://xn--e1afmkfd.xn--p1ai/'],
 ['Россия',false,'search','Россия'],
 ['настройка акустики',false,'search','настройка акустики'],
 ['?seyveo.com',false,'search','seyveo.com'],
 ['seyveo.com',true,'search','seyveo.com'],
 ['http://08.od.ua',true,'search','http://08.od.ua'],
 ['http://example.org',false,'blocked'],
 ['javascript:alert(1)',false,'blocked'],
 ['data:text/html,test',false,'blocked'],
 ['file:///C:/test',false,'blocked'],
 ['https://example.org@evil.org',false,'blocked'],
 ['https://example.org\\@evil.org',false,'blocked'],
 ['https:///example.org',false,'blocked'],
 ['https://127.0.0.1',false,'blocked'],
 ['https://localhost',false,'blocked'],
 ['https://host.local',false,'blocked'],
 ['https://example.org:8443',false,'blocked'],
 ['//example.org',false,'blocked'],
 ['BMW: настройка звука',false,'search','BMW: настройка звука'],
 ['',false,'invalid']
];
for(const [input,archive,kind,value] of cases){
 const actual=sandbox.seyveoClassifyAddress(input,archive);
 assert.equal(actual.kind,kind,input);
 if(value!==undefined)assert.equal(actual.href??actual.query,value,input);
}
console.log('V176: '+cases.length+' address/search classification checks passed');
