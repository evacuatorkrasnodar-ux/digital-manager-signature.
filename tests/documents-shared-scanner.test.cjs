const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..','assets',name),'utf8');
const scanner=read('notebook-scan.js'),center=read('documents-center.js'),studio=read('seyveo-docs-studio.js');
test('Documents opens the exact shared Notebook scanner through its existing scan button',()=>{
 assert.match(studio,/typeof onOpenScanner==='function'\)onOpenScanner\(\)/);
 assert.match(center,/SEYVEO_NOTE_SCANNER\?\.openForDocuments\?\.\(\{area:scope,canSave,onSaved:/);
 assert.match(scanner,/function openForDocuments\(\{area,canSave,onSaved\}/);
 assert.match(scanner,/dialog.dataset.scanDestination='documents'/);
});
test('Document scan writes only to the selected scope and checks role before save',()=>{
 assert.match(center,/area===scope&&host===container&&container\?\.isConnected&&location.hash==='#sayvi-documents'&&previewRole\(\)===role/);
 assert.match(scanner,/target\.canSave\(\)===true&&!(?:\(target\.area==='business'&&window\.SEYVEO_PREVIEW\?\.isEmployee\?\.\(\)===true\))/);
 assert.match(scanner,/if\(target&&!validDocumentTarget\(target\)\)throw Error/);
 assert.match(scanner,/files\.save\(target\?target\.area:'personal',file,'scan'/);
 assert.match(scanner,/SEYVEO_DOCUMENT_FILES\?\.save\(target\.area,file,'scan'/);
});
test('Documents mode never automatically saves to Notebook or navigates there on close',()=>{
 assert.match(scanner,/async function saveScanText[\s\S]*?if\(documentTarget\)\{[\s\S]*?return;\s*\}\s*if\(batchMode\(\)\)/);
 assert.match(scanner,/if\(!documentTarget&&!wordRequested&&!intoOpenNote&&!outputIntent\)/);
 assert.match(scanner,/saveImageButton\.hidden=documentTarget\?\.area==='business'/);
 assert.match(scanner,/const handoff=leavingForDocs\|\|!!documentTarget/);
 assert.match(scanner,/if\(!handoff&&!\$\('noteReviewDialog'\)\.open/);
});

test('direct Word opens the actual editor and keeps work scans out of personal Notebook',()=>{
 assert.match(scanner,/menuWord=menuButton\('Редактировать в Word'/);
 assert.match(scanner,/openScannerWord\?\.\(\{text:value,format:'docx'/);
 assert.match(center,/function openScannerWord\(payload,\{scope='personal',canOpen=/);
 assert.match(center,/if\(area!==scope\|\|view==='flow'\)return Promise.resolve\(false\)/);
 assert.match(scanner,/target.area!=='personal'\|\|!validDocumentTarget\(target\)/);
 assert.match(studio,/allowTemplate&&fromScan&&area==='personal'/);
 assert.match(studio,/saveImportedNote\?\.\(/);
});
