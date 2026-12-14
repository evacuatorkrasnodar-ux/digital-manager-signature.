/* SEYVEO · iPhone private connector (owner-only development preview).
 * Tailscale Serve (NOT Funnel) terminates HTTPS and adds an identity header.
 * This gateway and the Ollama-enabled main-app server are loopback-only.
 * Not a public multi-user backend; never configure router port forwarding.
 */
import {createServer,request as httpRequest} from 'node:http';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const LOOPBACK='127.0.0.1';
const LOCAL_ORIGIN='http://127.0.0.1:8790';
const MAX_BODY=20480;
const METHODS=Object.freeze({
 GET:new Set(['/','/index.html','/manifest.webmanifest','/seyveo-3d-test.html','/sayvi-chat-new.html','/api/seyveo-status','/api/seyveo-memory','/api/seyveo-intelligence-catalog','/api/seyveo-music-discovery',
  '/api/seyveo-radio-107','/api/seyveo-radio-107-now','/api/seyveo-radio-107-archive','/api/seyveo-podcast-episodes','/api/seyveo-music-recognition-status','/api/seyveo-music-lyrics-status','/api/seyveo-approved-welcome','/api/seyveo-paper-status','/api/seyveo-live-search-status','/api/seyveo-index-status'
 ]),
 POST:new Set(['/api/seyveo-stream','/api/seyveo-ask','/api/seyveo-memory','/api/seyveo-agent-plan','/api/seyveo-agent-review','/api/seyveo-intelligence-preview','/api/seyveo-private-tts',
  '/api/seyveo-task-analyze','/api/seyveo-route-options','/api/seyveo-place-lookup','/api/seyveo-paper-draft','/api/seyveo-device-sync','/api/seyveo-shared-profile','/api/seyveo-live-organizer'
 ])
});

export function gatewayConfig(env=process.env){
 const host=String(env.SEYVEO_TAILNET_HOST||'').trim().toLowerCase();
 const owner=String(env.SEYVEO_TAILNET_OWNER||'').trim().toLowerCase();
 const port=Number(env.SEYVEO_IPHONE_GATEWAY_PORT||8791);
 if(!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+\.ts\.net$/.test(host)||host.length>253)
  throw Error('SEYVEO_TAILNET_HOST must be your exact device.tailnet.ts.net host.');
 if(!owner||owner.length>254||/[\s\r\n]/.test(owner))
  throw Error('Set SEYVEO_TAILNET_OWNER to your Tailscale account login.');
 if(!Number.isInteger(port)||port<1024||port>65535)
  throw Error('Invalid SEYVEO_IPHONE_GATEWAY_PORT.');
 return Object.freeze({host,owner,port,origin:'https://'+host});
}

export function pathAllowed(method,path){
 const asset=/^\/assets\/[a-zA-Z0-9._/-]+$/.test(path)&&!path.split('/').includes('..');
 if(method==='HEAD')return asset;
 if(method==='GET')return METHODS.GET.has(path)||asset;
 return method==='POST'&&METHODS.POST.has(path);
}

/* A missing Tailscale-User-Login is an immediate denial, including
 * accidentally using public Funnel. Do not trust this header from an
 * internet-facing server or a non-loopback listener. */
export function authorizeGatewayRequest(req,config){
 const remote=req.socket?.remoteAddress;
 if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote))return 403;
 if(req.headers.host!==config.host&&req.headers.host!==config.host+':443')return 403;
 if(String(req.headers['tailscale-user-login']||'').trim().toLowerCase()!==config.owner)return 403;
 if(req.headers.origin&&req.headers.origin!==config.origin)return 403;
 // Never manufacture a trusted Origin for a state-changing request.
 if(req.method==='POST'&&req.headers.origin!==config.origin)return 403;
 const site=req.headers['sec-fetch-site'];
 if(site&&!['same-origin','none'].includes(site)){
  // Cross-site top-level navigation is allowed only for app documents,
  // never for private JSON, audio or other API endpoints.
  const path=(req.url||'').split('?')[0];
  if(!(req.method==='GET'&&['/','/index.html','/sayvi-chat-new.html','/seyveo-3d-test.html'].includes(path)&&
       req.headers['sec-fetch-mode']==='navigate'&&req.headers['sec-fetch-dest']==='document'))return 403;
 }
 return 200;
}
// Preserve actual navigation metadata. Older Safari may omit Fetch Metadata:
 // only explicit same-origin embeddable documents receive the fallback;
 // upstream still returns frame-ancestors self, not unrestricted framing.
 function navigationHeaders(req){
  const u=new URL(req.url,'http://127.0.0.1:8790');
  const signature=u.pathname==='/seyveo-3d-test.html'&&u.searchParams.get('embed')==='signature';
  const chat=u.pathname==='/sayvi-chat-new.html'&&u.searchParams.get('embed')==='player';
  const paper=['/','/index.html'].includes(u.pathname)&&u.searchParams.get('seyveo-draw')==='chat'&&u.searchParams.get('embed')==='1';
  const fallback=req.method==='GET'&&(signature||chat||paper)&&!req.headers['sec-fetch-site']&&!req.headers['sec-fetch-dest']&&!req.headers['sec-fetch-mode'];
  if(fallback)return {'sec-fetch-site':'same-origin','sec-fetch-dest':'iframe','sec-fetch-mode':'navigate'};
  const result={};
  for(const name of ['sec-fetch-dest','sec-fetch-mode'])if(req.headers[name])result[name]=req.headers[name];
  return result;
 }
function send(res,status,error){
 if(res.headersSent){res.destroy();return}
 res.writeHead(status,{'content-type':'application/json; charset=utf-8',
  'cache-control':'no-store','x-content-type-options':'nosniff'});
 res.end(JSON.stringify({error}));
}
async function readBody(req,max=MAX_BODY){
 const parts=[];let size=0,tooLarge=false;
 for await(const chunk of req){
  size+=chunk.length;
  if(size>max){tooLarge=true;continue}
  parts.push(chunk);
 }
 if(tooLarge)throw Error('body-too-large');
 return Buffer.concat(parts);
}

/* Public-route allowlist prevents access to localhost files or admin ports.
 * Only read-only Home assets and explicit app chat/memory routes are proxied.
 * Upstream Host/Origin are rewritten ONLY after authenticating the caller. */
export function createIphoneGateway({config=gatewayConfig(),upstreamPort=8790}={}){
 if(!Number.isInteger(upstreamPort)||upstreamPort<1024||upstreamPort>65535)
  throw Error('Invalid upstreamPort.');
 const counters=new Map();
 return createServer(async(req,res)=>{
  const auth=authorizeGatewayRequest(req,config);
  if(auth!==200){send(res,auth,'private-access-required');return}
  const path=(req.url||'').split('?')[0];
  if(!pathAllowed(req.method,path)){send(res,404,'not-found');return}
  if(req.method==='POST'&&!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||''))){
   send(res,415,'json-required');return;
  }
  let body=Buffer.alloc(0);
  if(req.method==='POST'){
   try{body=await readBody(req,path==='/api/seyveo-live-organizer'?2*1024*1024:path==='/api/seyveo-device-sync'?512*1024:MAX_BODY)}
   catch(error){send(res,error.message==='body-too-large'?413:400,'invalid-body');return}
  }
  // The authenticated owner may control playback, but only the local PC
  // can grant permission or hold the receiver lease.
  let connectAction='';
  if(path==='/api/seyveo-shared-profile'&&req.method==='POST'){
   try{connectAction=JSON.parse(body.toString('utf8'))?.action}catch{send(res,400,'invalid-body');return}
   if(['connect-enable','connect-disable','connect-heartbeat','connect-publish'].includes(connectAction)){
    send(res,403,'local-receiver-required');return
   }
  }
  // Separate bounded budgets: fast read-only playback polling never
  // exhausts the general AI/API request budget.
  if(path.startsWith('/api/')){
   const bucket=['connect-read','connect-catalog'].includes(connectAction)?'connect-read':connectAction==='connect-command'?'connect-command':'general';
   const limit=bucket==='connect-read'?120:bucket==='connect-command'?60:30;
   const key=config.owner+':'+bucket,now=Math.floor(Date.now()/60000),entry=counters.get(key);
   if(!entry||entry.minute!==now)counters.set(key,{minute:now,count:1});
   else if(entry.count>=limit){send(res,429,'rate-limit');return}
   else entry.count++;
  }
  const upstream=httpRequest({
   hostname:LOOPBACK,port:upstreamPort,path:req.url,method:req.method,
   headers:{
    host:'127.0.0.1:8790',origin:LOCAL_ORIGIN,'sec-fetch-site':'same-origin',
    ...navigationHeaders(req),
    ...(req.headers.range?{range:req.headers.range}:{}),
    ...(req.method==='POST'?{'content-type':'application/json','content-length':body.length}:{})
   },
   timeout:130000
  },upres=>{
   if(res.destroyed){upres.destroy();return}
   const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
   for(const key of ['content-type','content-security-policy','referrer-policy',
                      'x-frame-options','cross-origin-resource-policy','x-accel-buffering','content-length','content-range','accept-ranges'])
    if(upres.headers[key])headers[key]=upres.headers[key];
   res.writeHead(upres.statusCode||502,headers);
   upres.pipe(res);
  });
  upstream.on('timeout',()=>upstream.destroy(Error('timeout')));
  upstream.on('error',()=>{if(!res.headersSent)send(res,502,'local-felix-unavailable');else res.destroy()});
  res.on('close',()=>{if(!res.writableEnded)upstream.destroy()});
  upstream.end(body.length?body:undefined);
 });
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 const settings=gatewayConfig();
 const server=createIphoneGateway({config:settings});
 server.requestTimeout=135000;
 server.headersTimeout=10000;
 server.listen(settings.port,LOOPBACK,()=>{
  console.log('SEYVEO iPhone private gateway: '+LOOPBACK+':'+settings.port);
  console.log('Only owner '+settings.owner+' via Tailscale Serve (not Funnel).');
  console.log('Shared Home / Music / Tasks / Calendar service routes.');
  console.log('No public hosting. Stop with Ctrl+C.');
 });
}