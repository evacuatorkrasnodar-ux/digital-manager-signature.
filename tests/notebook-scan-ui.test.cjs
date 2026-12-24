const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const root=join(__dirname,'..');
const read=p=>readFileSync(join(root,p),'utf8');
const html=read('index.html'),css=read('assets/notebook-scan.css'),paper=read('assets/seyveo-notebook-signature.css'),scan=read('assets/notebook-scan.js');

test('Photo OCR is a full-screen Notebook paper with its common navigation',()=>{
 assert.match(css,/dialog#noteScanDialog\.paper-scan-dialog\[open\]\{[\s\S]*?display:flex!important;flex-direction:column!important/);
 assert.match(paper,/dialog#noteScanDialog\[open\]\{[\s\S]*?background:var\(--nb-paper\)!important/);
 assert.match(paper,/--sv-note-header-top:calc\(var\(--sv-page-nav-top-gap,8px\) \+ env\(safe-area-inset-top,0px\)\)/);
 assert.match(paper,/#noteScanTitle\{[\s\S]*?text-shadow:var\(--nb-title-relief\)/);
 assert.match(paper,/#noteScanBack svg\{[\s\S]*?width:var\(--sv-header-back-icon,26px\)/);
});

test('Camera and gallery keep the actual accessible native file inputs',()=>{
 assert.match(html,/<button id="svScanLiveLaunch" type="button"[\s\S]*?<input[^>]*id="noteScanCamera" type="file" accept="image\/\*" capture="environment" hidden>/);
 assert.match(html,/<label for="noteScanGallery"><svg[\s\S]*?<input[^>]*id="noteScanGallery" type="file" accept="image\/\*" multiple>/);
 assert.match(scan,/for\(const id of \['noteScanCamera','noteScanGallery'\]\)/);
 assert.match(paper,/\.paper-scan-inputs :is\(label,#svScanLiveLaunch\),#svScanTools button,[\s\S]*?color:var\(--nb-jade\)!important/);
});

test('OCR result remains editable, native actions and line wrapping are preserved',()=>{
 assert.match(css,/#noteScanText\{[\s\S]*?flex:1 1 auto!important/);
 assert.match(css,/#noteScanText\{[\s\S]*?resize:none!important/);
 assert.match(paper,/:is\(#noteScanToText,#noteScanRecognize,#noteScanConsentYes\):not\(:disabled\)/);
 assert.match(scan,/text\.value='';text\.wrap='soft'/);
 assert.match(scan,/layout\?\.\(snapshot,'auto'\)/);
 assert.doesNotMatch(scan,/svScanResultLayout/);
 assert.match(scan,/formatter\?\.capture\?\.\(actual,window\.SEYVEO_OCR_QUALITY\?\.tableText/);
 assert.match(scan,/window\.SEYVEO_NOTES_API\?\.reviewText\(value\.slice\(0,8000\),\{preserveLines:/);
 assert.match(scan,/window\.SEYVEO_PAPER\.importPhoto\(file\)/);
});

test('Notebook camera transfers reviewed OCR text into the same open note',()=>{
 assert.match(html,/assets\/notebook-scan\.js\?v=/);
 assert.match(scan,/function scanIntoNote\(\)\{/);
 assert.match(scan,/\$\('noteScanCamera'\)/);
 assert.match(scan,/const appendToEditor=intoOpenNote&&\$\('noteReviewDialog'\)\?\.open/);
 assert.match(scan,/if\(rich\?\.isActive\?\.\(\)\)rich\.appendText/);
 assert.match(scan,/field\.dispatchEvent\(new Event\('input'/);
 assert.match(scan,/Object\.freeze\(\{open,openCamera,openSaved,scanIntoNote,/);
});

test('OCR still requires explicit first-use consent and dark paper has matching colors',()=>{
 assert.match(scan,/if\(!consented\)\{[\s\S]*?consentBox\.hidden=false/);
 assert.match(scan,/consentBox\.hidden=true;\s*recognize\(\)/);
 assert.match(paper,/:root\[data-theme=dark\] dialog#noteScanDialog\[open\]/);
 assert.match(paper,/#svScanMenu,#svScanPrepared,#noteScanConsent\):not\(\[hidden\]\)\{[\s\S]*?background:var\(--nb-menu\)!important/);
});

test('scanner actions remain available without technical settings',()=>{
 assert.match(scan,/const available=\['pick','photo','edit'\]\.includes\(dialog\.dataset\.step\)/);
 assert.doesNotMatch(scan,/svScanSettings|menuSettings|Настройки сканера/);
 assert.match(scan,/if\(auto\)\{\s*const token=session;scanPreparing=true/);
 assert.match(scan,/languages:OCR_LANGUAGES\.slice\(\),refresh:refreshModels/);
 assert.match(scan,/dialog\.dataset\.ocrFailed='true'/);
 assert.match(scan,/Повторить распознавание/);
 assert.match(scan,/menuMarkup\.hidden=!\(selected&&!intoOpenNote\)\|\|batchMode\(\)/);
 assert.match(paper,/\[data-step=photo\]:not\(\[data-saved-scan=true\]\) > #noteScanRecognize/);
});

test('scanner delete action distinguishes fresh capture from a saved scan',()=>{
 assert.match(scan,/menuDelete=menuButton\('Удалить скан'/);
 assert.match(scan,/if\(!existing\)\{\s*if\(batchMode\(\)\).*Удалить страницу/);
 assert.match(scan,/if\(!window\.confirm\('Удалить текущий скан/);
 assert.match(scan,/session\+\+;reset\(\);return;/);
 assert.match(scan,/await api\.deleteScan\(existing\.id\)/);
 assert.match(html,/deleteScan:id=>deleteNotebookNotes\(\[id\],\{scan:true\}\)/);
 assert.match(html,/if\(scan&&\(notes\.length!==1\|\|!notes\[0\]\.paper\?\.photo/);
 assert.match(html,/stored\.filter\(note=>!ids\.has\(note\?\.id\)\|\|isHealthMeasurementNote\(note\)\)/);
});
test('photo correction and menu never leave competing panels open',()=>{
 assert.match(scan,/function closeScanTools\(\)\{hideCorners\(\);[^\n]*clearAngle\(\);clearBrightness\(\);mode='';panel\.hidden=true/);
 assert.match(scan,/function openTool\(next\)\{\s*if\(busy\|\|running&&!backgroundRunning\|\|scanPreparing\)return;\s*interruptBackground\(\);hideCorners\(\);[^\n]*clearAngle\(\);clearBrightness\(\);closeMenu\(\);clearPrepared\(\)/);
 assert.match(scan,/clearPrepared\(\);closeScanTools\(\);page\('root'\)/);
 assert.match(paper,/emerald-glass-thumb\.webp/);
});

test('camera capture and gallery import are distinct with automatic bilingual OCR',()=>{
 assert.match(html,/<span>Сканировать<\/span><\/button><input aria-label="Сканировать новый документ камерой"/);
 assert.match(html,/<span>Из галереи<\/span><input aria-label="Выбрать готовое фото из галереи"/);
 assert.match(scan,/OCR_LANGUAGES=Object.freeze\(\['rus','eng'\]\)/);
 assert.match(scan,/let autoCapture=true/);
 assert.match(scan,/const liveCamera=window\.SEYVEO_SCAN_CAMERA\?\.create/);
 assert.match(scan,/onCapture:\(file,corners\)=>\{const intent=cameraIntent;restoreCameraStep\(\);void select\(file,\{liveCorners:corners,append:intent==='append'\}\);\}/);
 assert.match(scan,/onNative:\(\)=>\{const intent=cameraIntent;restoreCameraStep\(\);fileIntent=intent;\$\('noteScanCamera'\)\.click\(\)\}/);
});

test('image-only saving and four-corner correction are independent of OCR',()=>{
 assert.match(scan,/saveScanText\(false,\{imageOnly:true\}\)/);
 assert.match(scan,/saveScannedPhoto\(new File/);
 assert.match(scan,/imageOnly\?\{scanImageOnly:true\}:\{scanText:value\}/);
 assert.match(scan,/!original\.scanImageOnly&&typeof known/);
 assert.match(scan,/process\(source,\{corners\}\)/);
 assert.match(scan,/qualityApi\.recognize\(worker,file/);
 assert.match(scan,/dialog\.dataset\.ocrLow='true'/);
});
