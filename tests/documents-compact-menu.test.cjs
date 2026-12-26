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
 assert.match(js,/Math\.min\(224,right-left\)/);
 assert.match(css,/width:min\(224px,calc\(100% - 24px\)\)!important/);
 assert.match(css,/min-height:44px!important;height:44px!important;max-height:none!important;margin:0!important;padding:4px 8px!important/);
 assert.match(css,/@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*?min-height:38px!important;height:38px!important/);
});
