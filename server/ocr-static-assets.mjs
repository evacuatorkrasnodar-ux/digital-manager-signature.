/* Exact public OCR resources only. Keep the general asset extension and
 * private-file allowlists unchanged; the worker gets its own narrow CSP. */
import {realpath,stat,readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';

const OCR_FILES=Object.freeze({
 '/assets/rus.traineddata':'application/octet-stream',
 '/assets/eng.traineddata':'application/octet-stream',
 '/assets/seyveo-ocr-core-lstm.wasm':'application/wasm',
 '/assets/seyveo-ocr-core-lstm.wasm.js':'text/javascript; charset=utf-8',
 '/assets/seyveo-ocr-tesseract.min.js':'text/javascript; charset=utf-8',
 '/assets/seyveo-ocr-worker.min.js':'text/javascript; charset=utf-8',
 '/assets/seyveo-htr-worker.js':'text/javascript; charset=utf-8',
 '/assets/seyveo-htr-core.js':'text/javascript; charset=utf-8',
 '/assets/seyveo-htr-ort.min.js':'text/javascript; charset=utf-8',
 '/assets/seyveo-htr-fflate.min.js':'text/javascript; charset=utf-8',
 '/assets/seyveo-htr-dict.json':'application/json; charset=utf-8',
 '/assets/seyveo-htr-detect.onnx':'application/octet-stream',
 '/assets/seyveo-htr-recognize.part0':'application/octet-stream',
 '/assets/seyveo-htr-recognize.part1':'application/octet-stream',
 '/assets/seyveo-htr-recognize.part2':'application/octet-stream',
 '/assets/seyveo-htr-ort-simd.gz':'application/octet-stream',
 '/assets/seyveo-htr-ort-basic.gz':'application/octet-stream'
});
const WORKER='/assets/seyveo-ocr-worker.min.js',HTR_WORKER='/assets/seyveo-htr-worker.js';
const HTR_WORKER_CSP="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' blob:; worker-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
const MODEL_ORIGIN='https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/';
const OCR_WORKER_CSP=[
 "default-src 'none'",
 "script-src 'self' 'wasm-unsafe-eval'",
 "connect-src 'self' "+MODEL_ORIGIN+'rus.traineddata '+MODEL_ORIGIN+'eng.traineddata',
 "worker-src 'none'",
 "object-src 'none'",
 "base-uri 'none'",
 "frame-ancestors 'none'",
 "form-action 'none'"
].join('; ');
export function isOcrAsset(path){return typeof path==='string'&&Object.prototype.hasOwnProperty.call(OCR_FILES,path)}
export async function serveOcrAsset(req,res,{root,headers,path}){
 if(!['GET','HEAD'].includes(req.method)||!isOcrAsset(path))return false;
 try{
  const actualRoot=await realpath(root),assetRoot=resolve(actualRoot,'assets');
  const expected=resolve(actualRoot,'.'+path),actual=await realpath(expected);
  // Do not allow symlinks/junctions to redirect an approved resource.
  if(actual!==expected||!actual.startsWith(assetRoot+sep))throw Error('outside-public-assets');
  const info=await stat(actual);
  if(!info.isFile())throw Error('not-a-file');
  const bytes=req.method==='HEAD'?null:await readFile(actual);
  const policy=path===WORKER?{'content-security-policy':OCR_WORKER_CSP}:path===HTR_WORKER?{'content-security-policy':HTR_WORKER_CSP}:{};
  res.writeHead(200,{...headers,...policy,'content-type':OCR_FILES[path],'content-length':bytes?bytes.length:info.size});
  res.end(bytes??undefined);
 }catch{
  const body=JSON.stringify({error:'Ресурс распознавания не найден.'});
  res.writeHead(404,{...headers,'content-type':'application/json; charset=utf-8','content-length':Buffer.byteLength(body)});
  res.end(req.method==='HEAD'?undefined:body);
 }
 return true;
}
