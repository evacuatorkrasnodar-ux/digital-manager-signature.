const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'../assets',name),'utf8');
test('Documents uses Mail reference chrome and an overlapping native scrollport',()=>{
 const css=src('seyveo-documents-signature.css'),js=src('seyveo-scroll-glass.js');
 assert.match(js,/record\.root\.dataset\.svSubject==='contract'\)\{\s*const documentsPort=record\.root\.querySelector\(':scope > #sayviSurfaceBody'\)/);
 assert.match(css,/--sv-chrome-face:color-mix\(in srgb,var\(--sv-chrome-paper\) var\(--sv-chrome-density,94%\),transparent\)/);
 assert.match(css,/height:calc\(100% \+ 16px\)!important/);
 assert.match(css,/mask-image:var\(--sv-doc-chrome-dock-fade\)!important/);
 assert.match(css,/body>#svDocSignatureDock>button>svg\{stroke:var\(--sv-chrome-stroke\)!important/);
});
