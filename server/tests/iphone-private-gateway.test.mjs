import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer,request as httpRequest} from 'node:http';
import {createIphoneGateway,gatewayConfig,authorizeGatewayRequest,pathAllowed} from '../iphone-private-gateway.mjs';

const hostname='owner-workstation.example-tailnet.ts.net';
const origin='https://'+hostname;
const owner='owner@example.com';
const conf=gatewayConfig({SEYVEO_TAILNET_HOST:hostname,SEYVEO_TAILNET_OWNER:owner});
const headers=()=>({
 host:hostname,'tailscale-user-login':owner,'sec-fetch-site':'same-origin'
});
function listen(server){
 return new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.listen(0,'127.0.0.1',()=>resolve(server.address().port));
 });
}
function close(server){return new Promise(resolve=>server.close(resolve))}
function get(port,path,opts={}){
 return new Promise((resolve,reject)=>{
  const request=httpRequest({hostname:'127.0.0.1',port,path,method:opts.method||'GET',
   headers:opts.headers||{}},response=>{
    let text='';
    response.on('data',part=>{text+=part.toString('utf8')});
    response.on('end',()=>resolve({status:response.statusCode,body:text,headers:response.headers}));
   });
  request.on('error',reject);
  request.end(opts.body||undefined);
 });
}
test('gateway never starts without explicit owner and tailnet hostname',()=>{
 assert.throws(()=>gatewayConfig({}),/SEYVEO_TAILNET_HOST/);
 assert.throws(()=>gatewayConfig({SEYVEO_TAILNET_HOST:'public.example.com',SEYVEO_TAILNET_OWNER:owner}),/SEYVEO_TAILNET_HOST/);
 assert.throws(()=>gatewayConfig({SEYVEO_TAILNET_HOST:hostname}),/SEYVEO_TAILNET_OWNER/);
 assert.equal(conf.origin,origin);
 assert.equal(conf.port,8791);
});
test('identity, host, Origin and cross-site access are independently checked',()=>{
 const req={method:'POST',socket:{remoteAddress:'127.0.0.1'},headers:{...headers(),origin}};
 assert.equal(authorizeGatewayRequest(req,conf),200);
 assert.equal(authorizeGatewayRequest({...req,headers:{...headers(),origin,host:'evil.example'}},conf),403);
 assert.equal(authorizeGatewayRequest({...req,headers:{...headers(),origin,'tailscale-user-login':'other@example.com'}},conf),403);
 assert.equal(authorizeGatewayRequest({...req,headers:{...headers(),origin,'tailscale-user-login':undefined}},conf),403);
 assert.equal(authorizeGatewayRequest({...req,headers:{...headers(),origin:'https://evil.example'}},conf),403);
 assert.equal(authorizeGatewayRequest({...req,headers:{...headers(),origin,'sec-fetch-site':'cross-site'}},conf),403);
 assert.equal(authorizeGatewayRequest({...req,socket:{remoteAddress:'192.168.1.12'}},conf),403);
});
test('owner alone can load the real app and stream local answer, never private files',async()=>{
 const upstream=createServer(async(req,res)=>{
  assert.equal(req.headers.host,'127.0.0.1:8790');
  assert.equal(req.headers.origin,'http://127.0.0.1:8790');
  assert.equal(req.headers['sec-fetch-site'],'same-origin');
  if(req.url==='/'){
   res.writeHead(200,{'content-type':'text/html','content-security-policy':"default-src 'none'; connect-src 'self'"});
   res.end('<main id="homePage"><button id="orb">SEYVEO</button></main>');
  }else if(req.url==='/api/seyveo-intelligence-catalog'){
   res.writeHead(200,{'content-type':'application/json'});
   res.end(JSON.stringify({mode:'architecture-preview',capabilities:[{id:'business'}]}));
  }else if(req.url==='/api/seyveo-intelligence-preview'){
   let json='';for await(const chunk of req)json+=chunk.toString();
   assert.equal(JSON.parse(json).message,'Создай встречу завтра');
   res.writeHead(200,{'content-type':'application/json'});
   res.end(JSON.stringify({status:'preview-only',safety:{executed:false}}));
  }else if(req.url==='/api/seyveo-agent-review'){
   let json='';for await(const chunk of req)json+=chunk.toString();
   assert.equal(JSON.parse(json).file,'server/agent/planner.mjs');
   res.writeHead(200,{'content-type':'application/json'});
   res.end(JSON.stringify({file:'server/agent/planner.mjs',executed:false,sourceReturned:false}));
  }else if(req.url==='/api/seyveo-agent-plan'){
   let json='';for await(const chunk of req)json+=chunk.toString('utf8');
   assert.equal(JSON.parse(json).message,'Создай встречу в календаре');
   res.writeHead(200,{'content-type':'application/json; charset=utf-8'});
   res.end(JSON.stringify({intent:'calendar',executed:false,tool:'calendar.draft'}));
  }else if(req.url==='/api/seyveo-stream'){
   let payload='';for await(const chunk of req)payload+=chunk.toString();
   assert.equal(JSON.parse(payload).message,'Привет, Феликс!');
   res.writeHead(200,{'content-type':'application/x-ndjson; charset=utf-8'});
   res.write(JSON.stringify({type:'delta',text:'Привет, '})+'\n');
   res.end(JSON.stringify({type:'done',cloud:false,executed:false})+'\n');
  }else{
   res.writeHead(404);res.end('not-found');
  }
 });
 const upPort=await listen(upstream);
 const gateway=createIphoneGateway({config:conf,upstreamPort:upPort});
 const port=await listen(gateway);
 try{
  const denied=await get(port,'/',{headers:{host:hostname}});
  assert.equal(denied.status,403);
  const wrong=await get(port,'/',{headers:{...headers(),'tailscale-user-login':'other@example.com'}});
  assert.equal(wrong.status,403);
  const homepage=await get(port,'/',{headers:headers()});
  assert.equal(homepage.status,200);
  assert.match(homepage.body,/id="homePage"/);
  assert.match(homepage.headers['content-security-policy'],/connect-src 'self'/);
  assert.equal(homepage.headers['cache-control'],'no-store');
  const source=await get(port,'/server/hybrid-core.mjs',{headers:headers()});
  assert.equal(source.status,404);
  const traversal=await get(port,'/assets/../server/brain.mjs',{headers:headers()});
  assert.equal(traversal.status,404);
  const foreign=await get(port,'/api/seyveo-stream',{method:'POST',headers:{
   ...headers(),origin:'https://evil.example','content-type':'application/json'
  },body:JSON.stringify({message:'bad'})});
  assert.equal(foreign.status,403);
  const wrongType=await get(port,'/api/seyveo-stream',{method:'POST',headers:{
   ...headers(),origin,'content-type':'text/plain'
  },body:'bad'});
  assert.equal(wrongType.status,415);
  const cat=await get(port,'/api/seyveo-intelligence-catalog',{headers:headers()});
  assert.equal(cat.status,200);
  assert.equal(JSON.parse(cat.body).mode,'architecture-preview');
  const prev=await get(port,'/api/seyveo-intelligence-preview',{method:'POST',headers:{
   ...headers(),origin,'content-type':'application/json'
  },body:JSON.stringify({message:'Создай встречу завтра'})});
  assert.equal(prev.status,200);
  assert.equal(JSON.parse(prev.body).safety.executed,false);
  const outsider=await get(port,'/api/seyveo-intelligence-preview',{method:'POST',headers:{
   ...headers(),origin,'tailscale-user-login':'outsider@example.com','content-type':'application/json'
  },body:JSON.stringify({message:'Создай встречу завтра'})});
  assert.equal(outsider.status,403);
  const inspected=await get(port,'/api/seyveo-agent-review',{method:'POST',headers:{
   ...headers(),origin,'content-type':'application/json'
  },body:JSON.stringify({file:'server/agent/planner.mjs'})});
  assert.equal(inspected.status,200);
  assert.equal(JSON.parse(inspected.body).sourceReturned,false);
  assert.equal(JSON.parse(inspected.body).executed,false);
  const deniedInspector=await get(port,'/api/seyveo-agent-review',{method:'POST',headers:{
   ...headers(),'tailscale-user-login':'other@example.com',origin,'content-type':'application/json'
  },body:JSON.stringify({file:'index.html'})});
  assert.equal(deniedInspector.status,403);
  const planned=await get(port,'/api/seyveo-agent-plan',{method:'POST',headers:{
   ...headers(),origin,'content-type':'application/json'
  },body:JSON.stringify({message:'Создай встречу в календаре'})});
  assert.equal(planned.status,200);
  assert.equal(JSON.parse(planned.body).intent,'calendar');
  assert.equal(JSON.parse(planned.body).executed,false);
  const stream=await get(port,'/api/seyveo-stream',{method:'POST',headers:{
   ...headers(),origin,'content-type':'application/json'
  },body:JSON.stringify({message:'Привет, Феликс!'})});
  assert.equal(stream.status,200);
  assert.deepEqual(stream.body.trim().split('\n').map(line=>JSON.parse(line).type),['delta','done']);
  const oversized=await get(port,'/api/seyveo-ask',{method:'POST',headers:{
   ...headers(),origin,'content-type':'application/json'
  },body:JSON.stringify({message:'x'.repeat(25000)})});
  assert.equal(oversized.status,413);
 }finally{
  await close(gateway);
  await close(upstream);
 }
});
test('approved voice endpoint is owner-only and returns audio through the private gateway',async()=>{
 let calls=0;
 const upstream=createServer(async(req,res)=>{
  if(req.url.startsWith('/assets/')){res.writeHead(200);res.end('asset');return;}
  assert.equal(req.url,'/api/seyveo-private-tts');
  assert.equal(req.headers.origin,'http://127.0.0.1:8790');
  let body='';for await(const chunk of req)body+=chunk;
  assert.equal(JSON.parse(body).text,'Сейчас семь часов ровно.');
  calls++;res.writeHead(200,{'content-type':'audio/wav'});res.end('mock-wav');
 });
 const upPort=await listen(upstream),gateway=createIphoneGateway({config:conf,upstreamPort:upPort}),port=await listen(gateway);
 const request={method:'POST',headers:{...headers(),origin,'content-type':'application/json'},body:JSON.stringify({text:'Сейчас семь часов ровно.'})};
 try{
  for(let i=0;i<35;i++)assert.equal((await get(port,'/assets/test-'+i+'.js',{headers:headers()})).status,200);
  assert.equal((await get(port,'/api/seyveo-private-tts',{...request,headers:{...request.headers,'tailscale-user-login':'other@example.com'}})).status,403);
  assert.equal((await get(port,'/api/seyveo-private-tts',{...request,headers:{...request.headers,origin:'https://evil.example'}})).status,403);
  assert.equal((await get(port,'/api/seyveo-private-tts',{headers:headers()})).status,404);
  const audio=await get(port,'/api/seyveo-private-tts',request);
  assert.equal(audio.status,200);assert.equal(audio.headers['content-type'],'audio/wav');assert.equal(audio.body,'mock-wav');assert.equal(calls,1);
 }finally{await close(gateway);await close(upstream);}
});

test('private Signature engine preserves embedded navigation; other files stay denied',async()=>{
 const upstream=createServer((req,res)=>{
  assert.equal(req.headers['sec-fetch-dest'],'iframe');
  assert.equal(req.headers['sec-fetch-mode'],'navigate');
  assert.equal(req.headers['sec-fetch-site'],'same-origin');
  res.writeHead(200,{'content-type':'text/html','x-frame-options':'SAMEORIGIN','content-security-policy':"frame-ancestors 'self'"});res.end('engine');
 });
 const upPort=await listen(upstream),gateway=createIphoneGateway({config:conf,upstreamPort:upPort}),port=await listen(gateway);
 try{
  const path='/seyveo-3d-test.html?embed=signature&v=watch-still-v8';
  const actual=await get(port,path,{headers:{...headers(),'sec-fetch-dest':'iframe','sec-fetch-mode':'navigate'}});
  assert.equal(actual.status,200);assert.equal(actual.headers['x-frame-options'],'SAMEORIGIN');
  const legacy=await get(port,path,{headers:{host:hostname,'tailscale-user-login':owner}});
  assert.equal(legacy.status,200);
  assert.equal((await get(port,path,{headers:{...headers(),'sec-fetch-site':'cross-site','sec-fetch-dest':'iframe','sec-fetch-mode':'navigate'}})).status,403);
  assert.equal((await get(port,path,{headers:{host:hostname}})).status,403);
  assert.equal((await get(port,'/server/real-app-local.mjs',{headers:headers()})).status,404);
 }finally{await close(gateway);await close(upstream);}
});

test('Connect polling has a bounded separate budget and cannot enable a remote receiver',async()=>{
 const upstream=createServer(async(req,res)=>{
  for await(const chunk of req){}
  res.writeHead(200,{'content-type':'application/json'});res.end('{}');
 });
 const upPort=await listen(upstream),gateway=createIphoneGateway({config:conf,upstreamPort:upPort}),port=await listen(gateway);
 const post=(path,action)=>get(port,path,{method:'POST',headers:{...headers(),origin,'content-type':'application/json'},body:JSON.stringify({action})});
 try{
  for(const action of ['connect-enable','connect-disable','connect-heartbeat'])
   assert.equal((await post('/api/seyveo-shared-profile',action)).status,403);
  for(let i=0;i<35;i++)assert.equal((await post('/api/seyveo-shared-profile','connect-read')).status,200);
  assert.equal((await post('/api/seyveo-shared-profile','connect-command')).status,200);
  assert.equal((await post('/api/seyveo-shared-profile','read')).status,200);
  assert.equal((await post('/api/seyveo-ask','other')).status,200);
 }finally{await close(gateway);await close(upstream)}
});

test('every POST requires the exact owner origin, even without fetch metadata',()=>{
 for(const url of ['/api/seyveo-memory','/api/seyveo-stream','/api/seyveo-private-tts','/api/seyveo-live-organizer','/api/seyveo-shared-profile']){
  const req={method:'POST',url,socket:{remoteAddress:'127.0.0.1'},headers:{host:hostname,'tailscale-user-login':owner}};
  assert.equal(authorizeGatewayRequest(req,conf),403);
  for(const value of ['null','https://evil.example',origin+'/'])assert.equal(authorizeGatewayRequest({...req,headers:{...req.headers,origin:value}},conf),403);
  assert.equal(authorizeGatewayRequest({...req,headers:{...req.headers,origin}},conf),200);
 }
});
test('cross-site navigation permits app documents but not private API or asset content',()=>{
 const req={method:'GET',socket:{remoteAddress:'127.0.0.1'},headers:{...headers(),'sec-fetch-site':'cross-site','sec-fetch-mode':'navigate','sec-fetch-dest':'document'}};
 for(const url of ['/','/index.html','/sayvi-chat-new.html?embed=player'])assert.equal(authorizeGatewayRequest({...req,url},conf),200);
 for(const url of ['/api/seyveo-memory','/api/seyveo-status','/assets/test.js','/api/seyveo-radio-107'])assert.equal(authorizeGatewayRequest({...req,url},conf),403);
});
test('missing peer identity and ambiguous asset paths are denied',()=>{
 const req={method:'GET',url:'/',headers:headers()};
 assert.equal(authorizeGatewayRequest(req,conf),403);
 assert.equal(authorizeGatewayRequest({...req,socket:{remoteAddress:'::ffff:127.0.0.1'}},conf),200);
 for(const path of ['/assets/../server/real-app-local.mjs','/assets/%2e%2e/server/file','/assets/..\\server/file','/server/local-memory.mjs'])assert.equal(pathAllowed('GET',path),false);
 assert.equal(pathAllowed('GET','/assets/seyveo-private-voice.js'),true);
 assert.equal(pathAllowed('POST','/assets/test.js'),false);
});
