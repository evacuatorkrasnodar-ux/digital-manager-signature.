const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../assets/seyveo-notebook-signature.css'),'utf8');
test('scanner has one decorative vector paper and independent corner relief',()=>{
 const guide=index.match(/<div class="sv-scan-entry-guide" aria-hidden="true">[\s\S]*?Сфотографируйте документ целиком<\/span><\/div>/)?.[0];
 assert.ok(guide);
 assert.match(guide,/class="sv-scan-guide-corners"/);
 assert.match(guide,/class="sv-scan-corner-edge"/);
 assert.match(guide,/class="sv-scan-corner-face"/);
 assert.match(guide,/class="sv-scan-guide-paper"/);
 assert.match(guide,/id="svScanPaperFold"/);
 assert.match(css,/\[data-step="pick"\] \.sv-scan-corner-edge\{stroke:var\(--sv-scan-corner-edge\)!important;stroke-width:3\.2px/);
 assert.match(css,/:not\(\[data-step="pick"\]\)>\.sv-scan-entry-guide\{display:none!important\}/);
});
