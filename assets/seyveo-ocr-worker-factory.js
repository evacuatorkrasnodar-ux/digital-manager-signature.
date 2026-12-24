/* SEYVEO OCR worker factory. Only public language models may use the official
   fallback; the image and recognition always stay inside the local browser. */
(()=>{
 'use strict';
 const defaults=['rus','eng'],supported=new Set(defaults);
 const assets=new URL('assets/',document.baseURI);
 const fallback='https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/';
 const pendingSources=new Map();
 function normalized(value){
  const langs=Array.isArray(value)?[...new Set(value.filter(x=>supported.has(x)))]:[];
  return langs.length?langs:defaults.slice();
 }
 async function missing(lang){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),5000);
  try{
   const response=await fetch(new URL(lang+'.traineddata',assets),{method:'HEAD',signal:controller.signal,cache:'no-cache'});
   const length=Number(response.headers.get('content-length'));
   return response.status===404||response.status===410||
    (response.ok&&(/text\/html/i.test(response.headers.get('content-type')||'')||(length>0&&length<1000)));
  }catch{return false}
  finally{clearTimeout(timer)}
 }
 function languageSource(langs){
  if(navigator.onLine===false)return Promise.resolve(assets.href);
  const key=langs.join('+');
  if(!pendingSources.has(key))pendingSources.set(key,Promise.all(langs.map(missing)).then(result=>result.some(Boolean)?fallback:assets.href).finally(()=>pendingSources.delete(key)));
  return pendingSources.get(key);
 }
 function start(lib,logger,langs,langPath,refresh){
  return new Promise((resolve,reject)=>{
   let settled=false;
   const finishError=error=>{
    if(settled)return;
    settled=true;clearTimeout(timer);reject(error instanceof Error?error:new Error(String(error||'OCR startup failed')));
   };
   const timer=setTimeout(()=>finishError('OCR startup timeout'),65000);
   Promise.resolve().then(()=>lib.createWorker(langs,1,{
    workerPath:new URL('seyveo-ocr-worker.min.js',assets).href,workerBlobURL:false,
    corePath:new URL('seyveo-ocr-core-lstm.wasm.js',assets).href,
    langPath,gzip:false,logger,...(refresh?{cacheMethod:'refresh'}:{}),
    errorHandler:finishError
   })).then(worker=>{
    if(settled){Promise.resolve(worker?.terminate?.()).catch(()=>{});return}
    settled=true;clearTimeout(timer);resolve(worker);
   },finishError);
  });
 }
 async function create(lib,logger,options={}){
  const langs=normalized(options.languages),source=await languageSource(langs);
  try{
   if(source===fallback)logger?.({status:'loading language traineddata',progress:0});
   return await start(lib,logger,langs,source,options.refresh===true);
  }catch(error){
   // A definite failed local language download can use the permitted official
   // model-only fallback once. Never send a scan or fetch a remote OCR engine.
   const detail=String(error?.message||error);
   if(source!==fallback&&navigator.onLine!==false&&/traineddata|failed to fetch|network|404/i.test(detail)&&!/core|worker\.js|wasm/i.test(detail)){
    try{logger?.({status:'loading language traineddata',progress:0});return await start(lib,logger,langs,fallback,true)}catch{}
   }
   if(/traineddata|network|404|fetch/i.test(detail))throw new Error('Не удалось загрузить языковые модели распознавания. Проверьте соединение и файлы приложения.');
   if(/timeout/i.test(detail))throw new Error('Распознавание запускается слишком долго. Попробуйте ещё раз.');
   throw new Error('Не удалось запустить распознавание. Попробуйте ещё раз.');
  }
 }
 window.SEYVEO_OCR_WORKER=Object.freeze({create});
})();
