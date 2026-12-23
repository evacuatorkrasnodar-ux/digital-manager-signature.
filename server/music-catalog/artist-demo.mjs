/* Local demonstration only: 127.0.0.1 + random token; no public artist accounts. */
import { createServer } from 'node:http';
import { randomBytes,timingSafeEqual } from 'node:crypto';
import { mkdtempSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPrivateCatalog } from './catalog.mjs';
import { openPrivateArtistStudio } from './artist-studio.mjs';
import { MusicAdmin } from './admin-studio.mjs';

export async function startArtistDemo({port=0,quiet=false,sample=false}={}){
 const dir=mkdtempSync(join(tmpdir(),'seyveo-artist-demo-')),token=randomBytes(24).toString('base64url'),adminToken=randomBytes(24).toString('base64url'),listenerToken=randomBytes(24).toString('base64url');
 const catalog=openPrivateCatalog(join(dir,'catalog.json'),{accountHmacKey:randomBytes(32).toString('hex')});
 const studio=openPrivateArtistStudio(join(dir,'studio.json'),{catalog,vault:join(dir,'private-files')});
 const reviewer={role:'reviewer',verified:true,accountId:'demo-reviewer'},actor={role:'artist',verified:true,accountId:'demo-artist'};
 studio.registerArtist(reviewer,{accountId:actor.accountId,displayName:'Новый артист',payeeRefs:['demo-payee']});
 const admin=new MusicAdmin({studio,catalog});
 const listener={accountId:'demo-listener',country:'AM',plan:'subscription',entitled:true},listenerSessions=new Set();
 const allowedListenerOrigins=new Set(['http://127.0.0.1:8790','http://localhost:8790']);
 let sampleId=null;
 if(sample){
  const created=studio.createRelease(actor,{title:'Проверочная запись SEYVEO',displayArtist:'SEYVEO Test'}),r=studio.addTrack(actor,created.id,{title:'Проверочный тон'});
  // Original synthetic tone, not an existing recording. Manual review of
  // actual artist uploads can never use the synthetic-test shortcut.
  const rate=16000,samples=rate*6,bytes=Buffer.alloc(44+samples*2);
  bytes.write('RIFF',0);bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*2,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(samples*2,40);
  for(let i=0;i<samples;i++){const t=i/rate,envelope=Math.min(1,t*3,(6-t)*3),value=(Math.sin(t*2*Math.PI*220)+Math.sin(t*2*Math.PI*330))*.075*envelope;bytes.writeInt16LE(Math.round(value*32767),44+i*2)}
  studio.uploadAudio(actor,created.id,r.tracks[0].id,bytes);
  studio.uploadEvidence(actor,created.id,Buffer.from('%PDF-1.4\n% SYNTHETIC TEST MARKER ONLY. NOT A LICENSE. Do not open as PDF.\n%%EOF'));
  studio.submit(actor,created.id,{rightsDeclared:true});sampleId=created.id;
 }
 const files=new Map([['/',['artist-studio.html','text/html; charset=utf-8']],['/artist-studio.css',['artist-studio.css','text/css; charset=utf-8']],['/artist-studio-ui.js',['artist-studio-ui.js','text/javascript; charset=utf-8']],['/sayvi.webp',['../../assets/seyveo-2030/sayvi-porcelain.webp','image/webp']],['/admin',['admin-studio.html','text/html; charset=utf-8']],['/admin-studio.css',['admin-studio.css','text/css; charset=utf-8']],['/admin-studio-ui.js',['admin-studio-ui.js','text/javascript; charset=utf-8']]]);
 const same=(a,b)=>{const x=Buffer.from(a||''),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
 let origin='';
 async function body(req,limit){
  const declared=Number(req.headers['content-length']||0);if(declared>limit)throw Object.assign(new Error('Файл слишком большой'),{code:'TOO_LARGE'});
  let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>limit)throw Object.assign(new Error('Файл слишком большой'),{code:'TOO_LARGE'});chunks.push(chunk)}
  return Buffer.concat(chunks,size);
 }
 const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
 const jsonBody=async req=>{if(!String(req.headers['content-type']||'').startsWith('application/json'))throw Object.assign(new Error('Ожидается JSON'),{code:'INVALID'});try{return JSON.parse((await body(req,32768)).toString())}catch(e){if(e.code)throw e;throw Object.assign(new Error('Некорректный JSON'),{code:'INVALID'})}};
 const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
  try{
   if(req.headers.host!==new URL(origin).host)return json(res,403,{error:'Только локальный доступ'});
   const u=new URL(req.url,origin),path=u.pathname;
   if(req.method==='GET'&&files.has(path)){const [name,type]=files.get(path);res.writeHead(200,{'Content-Type':type});res.end(readFileSync(new URL(name,import.meta.url)));return}
   if(!path.startsWith('/api/'))return json(res,404,{error:'Страница не найдена'});
   const operator=path.startsWith('/api/admin/'),listenerRoute=path.startsWith('/api/listener/');
   if(listenerRoute&&req.headers.origin){
    if(!allowedListenerOrigins.has(req.headers.origin))return json(res,403,{error:'Тестовый плеер доступен только на локальном SEYVEO'});
    res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
    if(req.headers['access-control-request-private-network']==='true')res.setHeader('Access-Control-Allow-Private-Network','true');
    if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
   }
   if(!same(req.headers.authorization,'Bearer '+(operator?adminToken:listenerRoute?listenerToken:token)))return json(res,401,{error:'Введи код соответствующего кабинета из терминала'});
   if(req.method!=='GET'&&((req.headers.origin&&(listenerRoute?!allowedListenerOrigins.has(req.headers.origin):req.headers.origin!==origin))||(!listenerRoute&&req.headers['sec-fetch-site']==='cross-site')))return json(res,403,{error:'Недопустимый источник запроса'});
   if(listenerRoute){
    if(req.method==='GET'&&path==='/api/listener/catalog')return json(res,200,{demo:true,country:listener.country,tracks:catalog.list(listener)});
    if(req.method==='POST'&&path==='/api/listener/start'){
     const {trackId}=await jsonBody(req),track=catalog.list(listener,{limit:100}).find(t=>t.id===trackId);
     if(!track)return json(res,403,{error:'Трек недоступен тестовому слушателю в AM'});
     const session=catalog.beginPlayback(listener,trackId);listenerSessions.add(session.sessionId);
     return json(res,200,{demo:true,track,sessionId:session.sessionId,expiresMs:session.expiresMs});
    }
    const match=path.match(/^\/api\/listener\/sessions\/([A-Za-z0-9:_.-]+)\/(audio|progress|check|close)$/);
    if(!match||!listenerSessions.has(match[1]))return json(res,404,{error:'Тестовая сессия не найдена'});
    const [,sessionId,action]=match;
    if(req.method==='GET'&&action==='audio'){
     const bytes=studio.readDemoAudio(listener,sessionId);
     res.writeHead(200,{'Content-Type':'audio/wav','Content-Length':bytes.length,'Cache-Control':'no-store'});res.end(bytes);return;
    }
    if(req.method==='POST'&&action==='check'){catalog.authorizeDelivery(listener,sessionId);return json(res,200,{allowed:true})}
    if(req.method==='POST'&&action==='progress'){
     catalog.authorizeDelivery(listener,sessionId);const {eventId,cumulativeMs}=await jsonBody(req);
     return json(res,200,catalog.recordVerifiedProgress({sessionId,eventId,cumulativeMs}));
    }
    if(req.method==='POST'&&action==='close'){catalog.closePlayback(sessionId);listenerSessions.delete(sessionId);return json(res,200,{closed:true})}
    return json(res,404,{error:'Операция тестового слушателя не найдена'});
   }
   if(operator){
    if(req.method==='GET'&&path==='/api/admin/dashboard')return json(res,200,{...admin.dashboard(reviewer,u.searchParams.get('month')||new Date().toISOString().slice(0,7)),sampleId});
    if(req.method==='POST'&&path==='/api/admin/publish-sample'){
     if(!sampleId)return json(res,404,{error:'Синтетический образец не был создан'});
     const release=studio.adminReleases(reviewer).find(r=>r.id===sampleId);
     if(!release||release.status!=='submitted')return json(res,409,{error:'Образец уже обработан'});
     const now=Date.now();admin.approve(reviewer,sampleId,{masterAgreement:'synthetic-master',compositionAgreement:'synthetic-composition',evidenceReviewed:true});
     admin.importRelease(reviewer,sampleId,{countries:['AM'],plans:['subscription'],startMs:now-60000,endMs:now+3600000,fullScopeVerified:true,contracts:['master','composition'].map(right=>({right,agreementRef:'synthetic-'+right,payeeRef:'demo-payee',royalty:{model:'usage-only',minListenMs:1000}}))});
     for(const t of release.tracks)admin.publish(reviewer,t.id);
     return json(res,200,{id:sampleId,synthetic:true});
    }
    const release=path.match(/^\/api\/admin\/releases\/([A-Za-z0-9:_.-]+)\/(evidence|changes|approve|import)$/);
    if(release){
     const [,releaseId,action]=release;
     if(req.method==='GET'&&action==='evidence'){
      const bytes=admin.evidence(reviewer,releaseId);
      res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="demo-rights-document.pdf"','Content-Length':bytes.length});res.end(bytes);return;
     }
     if(req.method==='POST'&&action==='changes')return json(res,200,admin.requestChanges(reviewer,releaseId,(await jsonBody(req))?.notes));
     if(req.method==='POST'&&action==='approve')return json(res,200,admin.approve(reviewer,releaseId,await jsonBody(req)));
     if(req.method==='POST'&&action==='import')return json(res,200,admin.importRelease(reviewer,releaseId,await jsonBody(req)));
    }
    const recording=path.match(/^\/api\/admin\/tracks\/([A-Za-z0-9:_.-]+)\/(publish|withdraw)$/);
    if(req.method==='POST'&&recording)return json(res,200,recording[2]==='publish'?admin.publish(reviewer,recording[1]):admin.withdraw(reviewer,recording[1]));
    const grant=path.match(/^\/api\/admin\/grants\/([A-Za-z0-9:_.-]+)\/revoke$/);
    if(req.method==='POST'&&grant)return json(res,200,admin.revoke(reviewer,grant[1]));
    return json(res,404,{error:'Операция модератора не найдена'});
   }
   if(req.method==='GET'&&path==='/api/dashboard')return json(res,200,studio.dashboard(actor,u.searchParams.get('month')||new Date().toISOString().slice(0,7)));
   if(req.method==='POST'&&path==='/api/releases')return json(res,201,studio.createRelease(actor,await jsonBody(req)));
   const match=path.match(/^\/api\/releases\/([A-Za-z0-9:_.-]+)(?:\/(tracks|evidence|submit)(?:\/([A-Za-z0-9:_.-]+)\/audio)?)?$/);
   if(match){
    const [,releaseId,action,trackId]=match;
    if(req.method==='POST'&&action==='tracks'&&!trackId)return json(res,201,studio.addTrack(actor,releaseId,await jsonBody(req)));
    if(req.method==='PUT'&&action==='tracks'&&trackId)return json(res,200,studio.uploadAudio(actor,releaseId,trackId,await body(req,128*1024*1024)));
    if(req.method==='PUT'&&action==='evidence'&&!trackId)return json(res,200,studio.uploadEvidence(actor,releaseId,await body(req,10*1024*1024)));
    if(req.method==='POST'&&action==='submit'&&!trackId)return json(res,200,studio.submit(actor,releaseId,await jsonBody(req)));
   }
   return json(res,404,{error:'Операция не найдена'});
  }catch(e){
   const status={DENIED:403,NOT_FOUND:404,CONFLICT:409,INVALID:400,INVALID_AUDIO:400,INVALID_DOCUMENT:400,TOO_LARGE:413}[e.code]||500;
   if(!res.headersSent)json(res,status,{error:status===500?'Ошибка локального прототипа':e.message});
  }
 });
 try{await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok)});origin='http://127.0.0.1:'+server.address().port;allowedListenerOrigins.add(origin)}
 catch(e){rmSync(dir,{recursive:true,force:true});throw e}
 const stop=async()=>{await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})};
 if(!quiet){console.log('SEYVEO for Artists — тестовый кабинет\n'+origin+'\nКод артиста: '+token+'\n\nSEYVEO Music — кабинет владельца\n'+origin+'/admin\nКод владельца: '+adminToken+'\n\nТестовый слушатель — добавь адрес '+origin+' в Музыка → + → Тестовый каталог\nКод слушателя: '+listenerToken+'\n\nСессия временная. Используйте только тестовые файлы. Ctrl+C — завершить и очистить данные.')}
 return {origin,token,adminToken,listenerToken,stop};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const app=await startArtistDemo({port:8792,sample:process.argv.includes('--pilot')});process.on('SIGINT',async()=>{await app.stop();process.exit(0)});process.on('SIGTERM',async()=>{await app.stop();process.exit(0)});
}
