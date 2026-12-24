import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer,request} from 'node:http';
import {serveOcrAsset,isOcrAsset} from '../ocr-static-assets.mjs';
import {createIphoneGateway,gatewayConfig} from '../iphone-private-gateway.mjs';
const host='owner-workstation.example-tailnet.ts.net',owner='owner@example.com';
const config=gatewayConfig({SEYVEO_TAILNET_HOST:host,SEYVEO_TAILNET_OWNER:owner});
const headers={host,'tailscale-user-login':owner,'sec-fetch-site':'same-origin'};
const listen=server=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve(server.address().port))});
const close=server=>new Promise(resolve=>server.close(resolve));
function get(port,path,method='GET',h=headers){return new Promise((resolve,reject)=>{
 const req=request({hostname:'127.0.0.1',port,path,method,headers:h},res=>{const parts=[];res.on('data',v=>parts.push(v));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,bytes:Buffer.concat(parts)}))});req.on('error',reject);req.end();
})}
test('exact OCR models and WASM pass the authenticated mobile gateway, with a narrowed worker CSP',async()=>{
 const root=await mkdtemp(join(tmpdir(),'seyveo-ocr-'));
 await mkdir(join(root,'assets'));
 const samples={'rus.traineddata':Buffer.from([1,2,3]),'eng.traineddata':Buffer.from([4,5,6]),'seyveo-ocr-core-lstm.wasm':Buffer.from([0,97,115,109]),'seyveo-ocr-worker.min.js':Buffer.from('/* worker */'),'secret.traineddata':Buffer.from('must not serve')};
 for(const [name,data] of Object.entries(samples))await writeFile(join(root,'assets',name),data);
 const normal={'content-security-policy':"default-src 'none'; script-src 'self'; connect-src 'self'",'x-content-type-options':'nosniff'};
 const upstream=createServer(async(req,res)=>{const p=new URL(req.url,'http://127.0.0.1').pathname;if(!await serveOcrAsset(req,res,{root,headers:normal,path:p})){res.writeHead(404,normal);res.end()}});
 const up=await listen(upstream),gateway=createIphoneGateway({config,upstreamPort:up}),port=await listen(gateway);
 try{
  for(const name of ['rus.traineddata','eng.traineddata','seyveo-ocr-core-lstm.wasm','seyveo-ocr-worker.min.js']){
   const path='/assets/'+name,h=await get(port,path,'HEAD'),g=await get(port,path);
   assert.equal(h.status,200);assert.equal(h.bytes.length,0);assert.equal(Number(h.headers['content-length']),samples[name].length);
   assert.equal(g.status,200);assert.deepEqual(g.bytes,samples[name]);
   assert.equal(g.headers['x-content-type-options'],'nosniff');
  }
  assert.equal((await get(port,'/assets/rus.traineddata')).headers['content-type'],'application/octet-stream');
  assert.equal((await get(port,'/assets/seyveo-ocr-core-lstm.wasm')).headers['content-type'],'application/wasm');
  const policy=(await get(port,'/assets/seyveo-ocr-worker.min.js')).headers['content-security-policy'];
  assert.match(policy,/script-src 'self' 'wasm-unsafe-eval'/);
  assert.doesNotMatch(policy,/'unsafe-eval'|connect-src[^;]*\shttps:\s/);
  assert.match(policy,/tessdata_fast\/4.1.0\/rus\.traineddata/);
  assert.equal((await get(port,'/assets/secret.traineddata')).status,404);
  assert.equal((await get(port,'/assets/other.wasm')).status,404);
  assert.equal((await get(port,'/assets/rus.traineddata','GET',{host})).status,403);
  assert.equal((await get(port,'/assets/rus.traineddata','GET',{...headers,'sec-fetch-site':'cross-site'})).status,403);
  assert.equal((await get(port,'/assets/rus.traineddata','POST',{...headers,origin:'https://'+host})).status,404);
  assert.equal(isOcrAsset('/assets/secret.traineddata'),false);
 }finally{await close(gateway);await close(upstream);await rm(root,{recursive:true,force:true})}
});
test('approved filenames cannot be symlinked to another file',async()=>{
 const root=await mkdtemp(join(tmpdir(),'seyveo-ocr-boundary-'));
 await mkdir(join(root,'assets'));await writeFile(join(root,'private'),'secret');
 try{await symlink(join(root,'private'),join(root,'assets','rus.traineddata'))}catch{await rm(root,{recursive:true,force:true});return;}
 const upstream=createServer(async(req,res)=>{await serveOcrAsset(req,res,{root,headers:{},path:req.url})});
 const port=await listen(upstream);
 try{assert.equal((await get(port,'/assets/rus.traineddata','GET',{})).status,404)}finally{await close(upstream);await rm(root,{recursive:true,force:true})}
});
