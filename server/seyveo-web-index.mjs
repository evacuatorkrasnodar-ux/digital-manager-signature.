import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {access} from 'node:fs/promises';
import {join} from 'node:path';
const run=promisify(execFile);
let busy=false;
export async function searchWebIndex(query,root){
 const db=join(root,'search-engine','seyveo-index.sqlite');
 try{await access(db)}catch{return {status:'unconfigured',results:[]}}
 if(busy)return {status:'busy',results:[]};
 busy=true;
 try{
  const {stdout}=await run(process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3'),[join(root,'search-engine','index.py'),'--db',db,'search',String(query).slice(0,400)],{timeout:5000,maxBuffer:256*1024,windowsHide:true,encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'}});
  const results=JSON.parse(stdout);
  if(!Array.isArray(results))throw Error('invalid results');
  return {status:results.length?'ok':'empty',results};
 }catch{return {status:'unavailable',results:[]}}
 finally{busy=false}
}
