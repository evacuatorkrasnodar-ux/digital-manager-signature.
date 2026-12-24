/* Dedicated same-origin CPU worker. Images are never sent over the network. */
'use strict';
importScripts('seyveo-htr-core.js?v=1','seyveo-htr-fflate.min.js?v=1','seyveo-htr-ort.min.js?v=1');
const cacheName='seyveo-htr-models-v1';
async function asset(name){
 const url=new URL(name,self.location.href).href;
 let cache=null;try{cache=await caches.open(cacheName);const old=await cache.match(url);if(old)return old;}catch{}
 const response=await fetch(url,{credentials:'same-origin'});if(!response.ok)throw Error('Модель рукописного текста не загрузилась.');
 if(cache)try{await cache.put(url,response.clone());}catch{}
 return response;
}
const simdTest=new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]);
async function runtime(){
 const simd=WebAssembly.validate(simdTest),name=simd?'seyveo-htr-ort-simd.gz':'seyveo-htr-ort-basic.gz';
 const packed=new Uint8Array(await (await asset(name)).arrayBuffer());
 const unpacked=fflate.gunzipSync(packed);
 const wasm=URL.createObjectURL(new Blob([unpacked],{type:'application/wasm'}));
 ort.env.wasm.numThreads=1;ort.env.wasm.simd=simd;ort.env.wasm.proxy=false;
 ort.env.wasm.wasmPaths=simd?{'ort-wasm-simd.wasm':wasm}:{'ort-wasm.wasm':wasm};
 ort.env.logLevel='error';
 return wasm;
}
const progress=(message)=>postMessage({type:'progress',message});
async function recognize(data){
 let wasm=null,det=null,rec=null;
 try{
  progress('Подготавливаем модель рукописного текста…');
  wasm=await runtime();
  const [detect,parts,dictionary]=await Promise.all([asset('seyveo-htr-detect.onnx'),Promise.all([0,1,2].map(n=>asset('seyveo-htr-recognize.part'+n))),asset('seyveo-htr-dict.json')]);
  const [detModel,fragments,dict]=await Promise.all([detect.arrayBuffer(),Promise.all(parts.map(r=>r.arrayBuffer())),dictionary.json()]);
  const recModel=new Uint8Array(fragments.reduce((n,a)=>n+a.byteLength,0));let offset=0;
  for(const part of fragments){recModel.set(new Uint8Array(part),offset);offset+=part.byteLength;}
  if(recModel.length!==12520635)throw Error('Файл модели рукописи повреждён.');
  const options={executionProviders:['wasm'],graphOptimizationLevel:'all'};
  det=await ort.InferenceSession.create(new Uint8Array(detModel),options);
  rec=await ort.InferenceSession.create(recModel,options);
  const rgba=new Uint8ClampedArray(data.buffer),w=data.width,h=data.height,api=SEYVEO_HTR_CORE;
  progress('Находим строки рукописи…');
  const input=api.detectionInput(rgba,w,h);
  const detected=await det.run({[det.inputNames[0]]:new ort.Tensor('float32',input.data,[1,3,input.height,input.width])});
  const map=detected[det.outputNames[0]],dw=map.dims.at(-1),dh=map.dims.at(-2),boxes=api.boxes(map.data,dw,dh,w,h);
  if(!boxes.length)return {text:'',confidence:0,blocks:[],lineCount:0};
  const items=[];
  for(let i=0;i<boxes.length;i++){
   const box=boxes[i],r=api.recognitionInput(rgba,w,h,box);
   const result=await rec.run({[rec.inputNames[0]]:new ort.Tensor('float32',r.data,[1,3,r.height,r.width])});
   const scores=result[rec.outputNames[0]],line=api.decode(scores.data,scores.dims,dict);
   if(line.text)items.push({...line,bbox:box.bbox});
   if(i%3===0||i===boxes.length-1)progress('Распознаём рукопись: '+Math.round((i+1)*100/boxes.length)+'%');
  }
  return api.combine(items);
 }finally{
  try{await det?.release()}catch{}try{await rec?.release()}catch{}if(wasm)URL.revokeObjectURL(wasm);
 }
}
onmessage=async e=>{
 const d=e.data;if(d?.type!=='recognize'||!(d.buffer instanceof ArrayBuffer)||!Number.isInteger(d.width)||!Number.isInteger(d.height)||d.width<1||d.height<1||d.width*d.height>4_500_000||d.buffer.byteLength!==d.width*d.height*4)return;
 try{const data=await recognize(d);postMessage({type:'result',data});}catch(error){postMessage({type:'error',message:String(error?.message||'Рукописное распознавание недоступно.').slice(0,400)});}
};
