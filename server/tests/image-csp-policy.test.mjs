import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const server=await readFile(new URL('../real-app-local.mjs',import.meta.url),'utf8');
const media=await readFile(new URL('../../assets/living-answers.js',import.meta.url),'utf8');
test('local CSP accepts only explicitly approved external image hosts',()=>{
 const policy=server.match(/img-src ([^;]+);/)?.[1];
 assert.ok(policy);
 assert.match(policy,/^'self' data: blob: https:\/\/tile\.openstreetmap\.org https:\/\/commons\.wikimedia\.org https:\/\/upload\.wikimedia\.org https:\/\/planetary\.s3\.amazonaws\.com$/);
 // Blob URLs belong to this page's local previews; do not allow arbitrary network image hosts.
 const hosts=[...policy.matchAll(/https:\/\/[^\s]+/g)].map(m=>new URL(m[0]).hostname);
 assert.deepEqual(hosts,['tile.openstreetmap.org','commons.wikimedia.org','upload.wikimedia.org','planetary.s3.amazonaws.com']);
 assert.match(server,/connect-src 'self' https:\/\/nominatim\.openstreetmap\.org https:\/\/www\.wikidata\.org https:\/\/commons\.wikimedia\.org https:\/\/ru\.wikipedia\.org;/);
 assert.match(server,/object-src 'none';/);
 assert.doesNotMatch(policy,/\*/);
});
test('all curated Living Answers images use approved HTTPS image hosts',()=>{
 const matches=[...media.matchAll(/\bimage:'(https:[^']+)'/g)];
 assert.equal(matches.length,3);
 for(const [,value] of matches){
  const url=new URL(value);
  assert.ok(['upload.wikimedia.org','planetary.s3.amazonaws.com'].includes(url.hostname));
  assert.equal(url.protocol,'https:');
 }
 assert.doesNotMatch(media,/thumb\.wikimedia\.org/);
});

test('Roadster curated answer reflects 2026 demonstration, not a stale 2017-only claim',()=>{
 assert.match(media,/15 октября 2026 года/);
 assert.match(media,/2028 год/);
 assert.match(media,/caranddriver\.com\/news\/a74145531/);
 assert.match(media,/не доказательство длительного полёта/);
});

// Check the real headers instead of coupling the assertions to concatenation syntax.
import {createRealLocalServer} from '../real-app-local.mjs';
import {request as httpRequest} from 'node:http';
function getHeaders(port,path){
 return new Promise((resolve,reject)=>{
  const req=httpRequest({hostname:'127.0.0.1',port,path,headers:{host:'127.0.0.1:8790'}},res=>{
   res.resume();res.on('end',()=>resolve({status:res.statusCode,headers:res.headers}));
  });
  req.on('error',reject);req.end();
 });
}
function directive(response,name){
 const csp=response.headers['content-security-policy'];
 assert.ok(csp);
 const part=csp.split(';').find(x=>x.trim().startsWith(name+' '));
 assert.ok(part,name);
 return part.trim().split(/\s+/).slice(1);
}
test('Home-specific external sources are confined to the actual Home CSP',async t=>{
 const app=createRealLocalServer();
 await new Promise((resolve,reject)=>{app.once('error',reject);app.listen(0,'127.0.0.1',resolve)});
 t.after(()=>new Promise(resolve=>app.close(resolve)));
 const port=app.address().port;
 const home=await getHeaders(port,'/');
 const restricted=await getHeaders(port,'/api/seyveo-live-search-status');
 const asset=await getHeaders(port,'/manifest.webmanifest');
 assert.equal(home.status,200);assert.equal(restricted.status,200);assert.equal(asset.status,200);
 const allowed=[
  'https://www.cbr-xml-daily.ru/daily_json.js',
  'https://itunes.apple.com/search','https://musicbrainz.org/ws/2/',
  'https://de1.api.radio-browser.info/json/stations/search','https://nl1.api.radio-browser.info/json/stations/search',
  'https://en.wikipedia.org/w/api.php'
 ];
 const connect=directive(home,'connect-src');
 for(const url of allowed)assert.ok(connect.includes(url),url);
 for(const broad of ['*','https:','https://itunes.apple.com','https://en.wikipedia.org'])assert.ok(!connect.includes(broad),broad);
 assert.ok(directive(home,'media-src').includes('https:'));
 for(const response of [restricted,asset]){
  const base=directive(response,'connect-src');
  for(const url of allowed)assert.ok(!base.includes(url),url);
  assert.deepEqual(directive(response,'media-src'),["'self'",'blob:']);
  assert.deepEqual(directive(response,'object-src'),["'none'"]);
  assert.deepEqual(directive(response,'frame-ancestors'),["'none'"]);
  assert.ok(!base.includes('*')&&!base.includes('https:'));
 }
});
