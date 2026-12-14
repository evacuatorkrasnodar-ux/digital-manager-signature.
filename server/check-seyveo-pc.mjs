/* SEYVEO · read-only local PC preflight. No server startup, credentials or cloud calls.
 * We inspect only Node.js and the installed Ollama model registry on 127.0.0.1.
 */
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

export const REQUIRED_MODEL='qwen3:4b-instruct';
export const OLLAMA_LOCAL='http://127.0.0.1:11434/api/tags';

export function installedModelNames(payload){
 if(!payload||typeof payload!=='object'||!Array.isArray(payload.models))return [];
 return payload.models
  .map(entry=>typeof entry?.name==='string'?entry.name.trim():'')
  .filter(name=>name.length>0&&name.length<128);
}
export function checkModelInventory(names,preferred=REQUIRED_MODEL){
 const found=names.includes(preferred);
 return Object.freeze({ready:found,preferred,installed:[...names]});
}
export async function inspectPc({fetchFn=globalThis.fetch,report=console.log}={}){
 const node=process.versions.node;
 report('SEYVEO | read-only Windows AI readiness check');
 report('Node.js: '+node);
 report('Ollama: checking LOCAL port 127.0.0.1:11434 (no external network).');
 let response;
 try{
  response=await fetchFn(OLLAMA_LOCAL,{
   method:'GET',redirect:'error',signal:AbortSignal.timeout(3500)
  });
 }catch{
  report('Ollama is not responding on localhost. Start Ollama and repeat this check.');
  return {node,ollamaOnline:false,modelReady:false};
 }
 if(!response?.ok){
  report('Ollama responded with an error. Verify that the local Ollama app is running.');
  return {node,ollamaOnline:false,modelReady:false};
 }
 let data;
 try{data=await response.json()}catch{
  report('Ollama returned an unexpected response.');
  return {node,ollamaOnline:false,modelReady:false};
 }
 const inventory=checkModelInventory(installedModelNames(data));
 if(inventory.ready){
  report('Local AI model is available: '+inventory.preferred);
  report('Model registration confirmed; inference, voice and server startup have not been tested.');
 }else{
  report('Preferred model is not in the local Ollama list: '+inventory.preferred);
  report('Available locally: '+(inventory.installed.slice(0,30).join(', ')||'(none)'));
  report('No model was downloaded or changed. We can choose an installed model next.');
 }
 report('Security: the check did NOT open any port, send a prompt, or contact a cloud API.');
 return {node,ollamaOnline:true,modelReady:inventory.ready,modelNames:inventory.installed};
}
// Explicit, read-only inspection of an already running SEYVEO server.
export async function inspectRunningServer({fetchFn=globalThis.fetch,report=console.log}={}){
 const offline={serverOnline:false,modelReady:false,voiceApproved:false,restartRequired:null,coreComplete:false};
 try{
  const response=await fetchFn('http://127.0.0.1:8790/api/seyveo-status',{method:'GET',redirect:'error',signal:AbortSignal.timeout(6000)});
  if(!response?.ok)throw Error('server-status');
  const data=await response.json();
  if(data?.model!==REQUIRED_MODEL||data.cloud!==false||typeof data.core?.restartRequired!=='boolean'||typeof data.core?.filesComplete!=='boolean'||typeof data.voice?.approvedReference!=='boolean')throw Error('unexpected-server-status');
  const result={serverOnline:true,modelReady:data.online===true,voiceApproved:data.voice.approvedReference===true,restartRequired:data.core.restartRequired,coreComplete:data.core.filesComplete};
  report('SEYVEO server: online');
  report('Model registration: '+(result.modelReady?'ready':'not confirmed'));
  report('Core files: '+(result.coreComplete?'complete':'incomplete'));
  report('Restart required: '+(result.restartRequired?'yes (do not restart during other work)':'no'));
  report('Approved voice reference: '+(result.voiceApproved?'reported approved':'not confirmed'));
  report('Voice synthesis, microphone and actual model answers have NOT been tested.');
  return result;
 }catch{
  report('SEYVEO server is not reachable or returned an unexpected status. Nothing has been started.');
  return offline;
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 (process.argv.includes('--server-status')?inspectRunningServer():inspectPc()).catch(()=>{
  console.error('Local preflight failed. No changes were made to the computer.');
  process.exitCode=1;
 });
}
