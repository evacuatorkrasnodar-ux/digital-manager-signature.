const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'../assets',name),'utf8');
test('Documents header uses full-sized shared plus without changing other navigation glyphs',()=>{
 const js=src('seyveo-nav-glyphs.js');
 assert.match(js,/button\.id==='svDocSignatureAdd'\?'weatherPlus':'plus'/);
 assert.match(js,/weatherPlus:Object\.freeze\(\{d:'M12 4v16M4 12h16',size:24,stroke:1\.7\}\)/);
});
test('Document context menus are narrow, but preserve comfortable mobile touch rows',()=>{
 const css=src('seyveo-documents-signature.css'),js=src('documents-shelf.js');
 assert.match(js,/Math\.min\(202,right-left\)/);
 assert.match(css,/width:min\(202px,calc\(100% - 24px\)\)!important/);
 assert.match(css,/min-height:42px!important;height:42px!important;padding:3px 7px!important/);
 assert.match(css,/@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*?min-height:34px!important;height:34px!important/);
});
