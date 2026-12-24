const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
test('PDF batch has ordered page snapshots, an explicit add action and a per-page undo history',()=>{
 const js=read('assets/notebook-scan.js');
 assert.match(js,/MAX_SCAN_PAGES=12/);
 assert.match(js,/Добавить страницу.*beginLiveCamera\('append'\)/);
 assert.match(js,/scanPages.map\(p=>\(\{file:p.file,format:p.format/);
 assert.match(js,/scanPages.splice\(from,1\)\[0\];scanPages.splice\(to,0,p\)/);
 assert.match(js,/history:history.slice\(\)/);
 assert.match(js,/scanPages.splice\(activePage,1\);activePage=-1;dirtyBatch\(\);restorePage\(next\)/);
 assert.match(js,/await combinedPDF\(pages,\{withMarks:!!scan\}\)/);
 assert.match(js,/exporter.pdfFromJpegs\(result\)/);
});
test('Multipage draft saves all recognized page metadata and attaches one PDF in Notebook',()=>{
 const js=read('assets/notebook-scan.js'),attachment=read('assets/seyveo-note-attachments.js');
 assert.match(js,/pages.map\(p=>p.text\).filter\(Boolean\).join/);
 assert.match(js,/if\(!finishPageText\(true\)\)void saveScanText/);
 assert.match(js,/attachments.saveScannedPDF\(new File\(\[blob\]/);
 assert.match(attachment,/async saveScannedPDF\(file\)/);
 assert.match(attachment,/file.type!=='application\/pdf'/);
});
test('Combined PDF export retains every page in array order with individual dimensions',async()=>{
 global.window=global;require('../assets/seyveo-docs-export.js');const api=global.SEYVEO_DOCS_EXPORT,j1=Uint8Array.of(255,216,1,255,217),j2=Uint8Array.of(255,216,2,255,217),j3=Uint8Array.of(255,216,3,255,217);
 const pdf=api.pdfFromJpegs([{width:840,height:1120,jpegBytes:j2,paper:[210,297]},{width:800,height:1120,jpegBytes:j1,paper:[210,297]},{width:1120,height:800,jpegBytes:j3,paper:[210,297]}]);
 const pages=await api.readScanPdf(pdf);assert.deepEqual(pages.map(p=>[p.width,p.height,p.jpegBytes[2]]),[[840,1120,2],[800,1120,1],[1120,800,3]]);
 assert.equal(pages.length,3);assert.ok(pages.every(p=>p.pagePoints));
});
