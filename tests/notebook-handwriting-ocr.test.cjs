const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const core=require('../assets/seyveo-htr-core.js'),htr=require('../assets/seyveo-htr.js'),quality=require('../assets/seyveo-ocr-quality.js');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
test('CTC decodes actual character probabilities, blank-separated repeats and spaces',()=>{
 const dict=['а','б'],seq=[1,1,0,1,3,2,2,0],v=new Float32Array(seq.length*4);
 seq.forEach((c,i)=>v[i*4+c]=.9);
 const r=core.decode(v,[1,seq.length,4],dict);assert.equal(r.text,'аа б');assert.ok(r.confidence>89&&r.confidence<91);
});
test('Detector contours remain bounded; recognition preserves measured line order',()=>{
 const p=new Float32Array(60*40);for(let y=5;y<12;y++)for(let x=6;x<40;x++)p[y*60+x]=.9;for(let y=24;y<33;y++)for(let x=7;x<43;x++)p[y*60+x]=.8;
 const boxes=core.boxes(p,60,40,120,80);assert.equal(boxes.length,2);assert.ok(boxes[0].bbox.y1<boxes[1].bbox.y0);
 const recognized=core.combine([{text:'строка вторая',confidence:95,bbox:boxes[1].bbox},{text:'строка первая',confidence:92,bbox:boxes[0].bbox}]);
 assert.equal(recognized.text,'строка первая\nстрока вторая');assert.equal(recognized.lineCount,2);
});
test('Strong print is never displaced by a worse alternate; a mixed page can add missed lines',()=>{
 const primary={data:{text:'Запись: проверить документ.',confidence:96}},alternate={source:'handwriting',data:{text:'Мир меняется быстро\nЗапись: проверить документ.',confidence:98}};
 assert.equal(htr.shouldTry(primary,quality.assess(primary.data)),false);
 assert.equal(htr.candidate(primary,alternate,quality.assess),primary);
 assert.equal(htr.candidate(primary,alternate,quality.assess,{uncovered:true}),alternate);
 assert.equal(htr.candidate(primary,{data:{text:'неразборчивое случайное слово',confidence:99}},quality.assess,{uncovered:true}),primary);
 assert.equal(htr.candidate({data:{text:'',confidence:0}},alternate,quality.assess),alternate);
});
test('Scanner gates handwriting automatically, verifies results, and cancels workers',()=>{
 const js=read('assets/notebook-scan.js'),server=read('server/ocr-static-assets.mjs'),worker=read('assets/seyveo-htr-worker.js');
 assert.match(js,/htr\.shouldTry\(result,quality\)\|\|uncovered/);
 assert.match(js,/htr\.candidate\(result,alternate,qualityApi.assess,\{uncovered\}\)/);
 assert.match(js,/if\(result\?\.source==='handwriting'\)/);
 assert.match(js,/void stopOcrWorker\(worker\);button.disabled=!selected/);
 assert.match(server,/HTR_WORKER_CSP="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' blob:/);
 assert.match(worker,/asset\('seyveo-htr-recognize.part'\+n\)/);assert.doesNotMatch(worker,/https?:\/\//);
 assert.match(worker,/recModel.length!==12520635/);
});
