const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
test('Scanner automatically aligns, recognizes both supported languages and formats without an obsolete settings menu',()=>{
 const js=read('assets/notebook-scan.js');
 assert.doesNotMatch(js,/svScanResultLayout|resultLayout|svScanSettings|menuSettings|seyveo-scanner-preferences-v1/);
 assert.match(js,/layoutRow.append\(caption\)/);
 assert.match(js,/OCR_LANGUAGES=Object.freeze\(\['rus','eng'\]\)/);
 assert.match(js,/if\(auto&&consented&&!busy&&!running/);
 assert.match(js,/layout\?\.\(snapshot,'auto'\)/);
 assert.match(js,/autoCapture=true/);
 assert.match(js,/getAuto:\(\)=>autoCapture/);
});
test('Capture shutter uses a thin unfilled camera outline without changing its action',()=>{
 const src=read('assets/seyveo-scan-camera.js'),css=read('assets/seyveo-notebook-signature.css');
 assert.match(src,/aria-label="Снять документ" disabled><span aria-hidden="true"><svg class="sv-scan-shutter-camera"/);
 assert.doesNotMatch(src,/svScanCameraJade|svScanCameraLens/);
 assert.match(src,/shutter.addEventListener\('click',\(\)=>void take\(\)\)/);
 assert.match(css,/\.sv-scan-shutter-camera\{[\s\S]*?fill:none!important;stroke:#10634f!important;stroke-width:1.15!important/);
});
