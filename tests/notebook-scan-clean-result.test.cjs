const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
test('Text uses automatic formatting for new scans; advanced correction is available only in settings',()=>{
 const js=read('assets/notebook-scan.js');
 assert.doesNotMatch(js,/svScanResultLayout|resultLayout/);
 assert.match(js,/layoutRow.append\(caption\)/);
 assert.match(js,/scanPrefs.layout='auto';layoutChoice.value='auto'/);
 assert.match(js,/JSON.stringify\(\{\.\.\.scanPrefs,layout:'auto'\}\)/);
 assert.match(js,/layoutChoice.addEventListener\('change'/);
 assert.match(js,/formattedLayout\(snapshot,scanPrefs.layout\)/);
});
test('Capture shutter has a branded camera icon without changing the capture handler',()=>{
 const src=read('assets/seyveo-scan-camera.js'),css=read('assets/seyveo-notebook-signature.css');
 assert.match(src,/aria-label="Снять документ" disabled><span aria-hidden="true"><svg class="sv-scan-shutter-camera"/);
 assert.match(src,/shutter.addEventListener\('click',\(\)=>void take\(\)\)/);
 assert.match(css,/fill:url\(#svScanCameraJade\)!important/);
});
