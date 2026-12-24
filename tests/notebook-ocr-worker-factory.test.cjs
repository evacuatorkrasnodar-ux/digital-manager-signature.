const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/seyveo-ocr-worker-factory.js'),'utf8');
function make({missing=false,online=true,failFirst=false}={}){
 const window={},calls=[],heads=[];const lib={createWorker:async(lang,mode,opts)=>{
  calls.push({lang:Array.from(lang),opts});
  if(failFirst&&calls.length===1)throw Error('Failed to fetch traineddata');
  return {terminate:async()=>{}};
 }};
 vm.runInNewContext(source,{window,document:{baseURI:'https://example.test/seyveo/index.html'},navigator:{onLine:online},URL,AbortController,setTimeout,clearTimeout,fetch:async(url)=>{heads.push(String(url));return{status:missing?404:200,ok:!missing,headers:{get:()=>null}}}});
 return {api:window.SEYVEO_OCR_WORKER,lib,calls,heads};
}
test('selected language and retry cache refresh are passed to local OCR',async()=>{
 const x=make();await x.api.create(x.lib,()=>{},{languages:['rus'],refresh:true});
 assert.deepEqual(x.calls[0].lang,['rus']);assert.equal(x.calls[0].opts.cacheMethod,'refresh');
 assert.equal(x.calls[0].opts.langPath,'https://example.test/seyveo/assets/');assert.match(x.heads[0],/rus\.traineddata$/);assert.equal(x.heads.length,1);
});
test('failed local language files retry only with public models and same local worker',async()=>{
 const x=make({failFirst:true});await x.api.create(x.lib,()=>{},{languages:['eng','unknown']});
 assert.deepEqual(x.calls[1].lang,['eng']);assert.match(x.calls[1].opts.langPath,/raw\.githubusercontent\.com\/tesseract-ocr\/tessdata_fast/);
 assert.equal(x.calls[0].opts.workerPath,x.calls[1].opts.workerPath);assert.equal(x.calls[0].opts.corePath,x.calls[1].opts.corePath);
});
test('offline never attempts network model fallback',async()=>{
 const x=make({online:false,failFirst:true});await assert.rejects(x.api.create(x.lib,()=>{}),/языковые модели/);assert.equal(x.heads.length,0);assert.equal(x.calls.length,1);
});
