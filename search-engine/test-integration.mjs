import assert from 'node:assert/strict';
import {mkdtemp, mkdir, copyFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {searchWebIndex} from '../server/seyveo-web-index.mjs';
import {answerFromWebIndex} from '../server/seyveo-index-answer.mjs';
const root=await mkdtemp(join(tmpdir(),'seyveo-v20-'));
try {
 const dir=join(root,'search-engine');
 await mkdir(dir);
 assert.equal((await searchWebIndex('SEYVEO',root)).status,'unconfigured');
 const script=join(dir,'index.py'),db=join(dir,'seyveo-index.sqlite'),source=join(dir,'pages.jsonl');
 await copyFile(fileURLToPath(new URL('./index.py',import.meta.url)),script);
 await writeFile(source,JSON.stringify({url:'https://example.org/test',title:'SEYVEO Search',text:'SEYVEO Search is a local search test.'})+'\n');
 const python=process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3');
 execFileSync(python,[script,'--db',db,'build',source],{timeout:15000});
 const result=await searchWebIndex('SEYVEO',root);
 assert.equal(result.status,'ok');
 assert.equal(result.results[0].url,'https://example.org/test');
 assert.equal((await searchWebIndex('zznonexistentzz',root)).status,'empty');
 const answer=await answerFromWebIndex('zznonexistentzz',root);
 assert.equal(answer.status,'empty');
 assert.deepEqual(answer.sources,[]);
 console.log('V20 PASS: unconfigured, build, search, empty, answer without sources');
} finally {await rm(root,{recursive:true,force:true});}
