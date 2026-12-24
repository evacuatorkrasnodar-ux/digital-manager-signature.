const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const js=read('assets/seyveo-note-richtext.js'),css=read('assets/seyveo-notebook-signature.css'),ink=read('assets/seyveo-smart-note-ink.js');
test('Note has one clearly labeled format panel and all six real style buttons',()=>{
 assert.match(js,/markerMenu.dataset.nbTextV2='true'/);
 assert.match(js,/markerMenu.replaceChildren\(rail,content\)/);
 assert.match(js,/\['font','Шрифт'\],\['size','Размер'\],\['color','Цвет'\],\['align','Абзац'\]/);
 assert.match(js,/for\(const b of \[\.\.\.markerMenu.querySelectorAll\(':scope > \[data-note-format\]'\)\]\)/);
 assert.match(js,/event.stopPropagation\(\);if\(kind==='marker'\|\|kind==='marker-underline'\)/);
 assert.doesNotMatch(js,/textApi\(\).textInspector\(/);
});
test('Precise size works on the editable field and serialized note including large type',()=>{
 assert.match(js,/sizes=\[10,11,12,14,16,18,20,22,24,28,32\]/);
 assert.match(js,/range.addEventListener\('input',\(\)=>\{setLayout\(sizes\[Number\(range.value\)\],noteAlign\)/);
 assert.match(js,/wrapper.dataset.svNoteSize=String\(noteSize\)/);
 assert.match(ink,/\[10,11,12,14,16,18,20,22,24,28,32\].map/);
 for(const size of [20,22,24,28,32])assert.match(css,new RegExp('data-sv-note-size="'+size+'"\\]\\{font-size:'+size+'pt!important'));
});
test('Text color is in-app, applied including WebKit fill, and reset adapts to theme',()=>{
 assert.match(js,/\['','Авто'\]/);
 assert.doesNotMatch(js,/\.type='color'/);
 assert.match(js,/node.style.setProperty\('-webkit-text-fill-color',color,'important'\)/);
 assert.match(js,/node.style.removeProperty\('-webkit-text-fill-color'\)/);
 assert.match(js,/const v=validColor\(hex.value\);if\(!v\)return;noteColor=v.toLowerCase\(\)/);
});
test('Native ordered/unordered lists survive the safe HTML sanitizer and checklists preserve text',()=>{
 assert.match(js,/allowed=new Set\(\[[^\]]*'UL','OL','LI'/);
 assert.match(js,/doc.execCommand\(kind==='bullet-list'\?'insertUnorderedList':'insertOrderedList'/);
 assert.match(js,/row\.dataset\.svCheckItem=done\?'1':'0'/);
 assert.match(js,/checklistEnter\(event\)/);
 assert.match(css,/#svNoteRichEditor ol,#noteReadDialog\[open\] #noteReadContent ol\{list-style-type:decimal/);
});
test('Text panel stays centered above keyboard and has no system-blue touch overlay',()=>{
 assert.match(css,/#svNoteFormatMenu\[data-nb-text-v2\]:not\(\[hidden\]\)\{[\s\S]*?width:min\(400px,calc\(100% - 24px\)\)/);
 assert.match(css,/-webkit-tap-highlight-color:transparent!important/);
 assert.match(css,/sv-note-keyboard-open[^{}]*#svNoteFormatMenu\[data-nb-text-v2\][^{}]*\{[^}]*max-height:min\(190px/);
});
