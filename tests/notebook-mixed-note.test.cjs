const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const css=read('assets/seyveo-notebook-signature.css'),ink=read('assets/seyveo-smart-note-ink.js'),rich=read('assets/seyveo-note-richtext.js'),index=read('index.html'),sig=read('assets/seyveo-notebook-signature.js'),dock=read('assets/seyveo-2030/home-handoff.css');
test('mixed ink keeps the printed text visible and is anchored to its own scrolling field',()=>{
 assert.match(css,/sv-smart-inking:not\(\[data-scan-document\],\[data-nb-mixed=true\]\)/);
 assert.match(css,/sv-smart-inking\[data-nb-mixed=true\][^{}]+\{\s*visibility:visible/);
 assert.match(ink,/stroke.textAnchor\?\(box.top-g.rect.top-field.scrollTop\)/);
 assert.match(ink,/\(event.clientY-getTarget\(\).getBoundingClientRect\(\).top\+getTarget\(\).scrollTop\)\*k/);
 assert.equal(ink.match(/s.textAnchor===true\?\{textAnchor:true\}/g).length,2);
 assert.match(ink,/ink.hidden=mode==='text'&&\(!mixed\|\|!strokes.length\)/);
 assert.match(index,/ink.getStrokes\(\)>0&&\$\('noteReviewDialog'\).dataset.nbMixed!=='true'/);
});
test('checklists are on the primary dock, interactive, saved, and continue on Enter',()=>{
 assert.match(index,/data-nb-sheet-tool="checklist"/);
 assert.match(sig,/bar.querySelector\('\[data-note-tool="checklist"\]'\)/);
 assert.match(rich,/function decorateCheckMark\(mark,done\)/);
 assert.match(rich,/mark.setAttribute\('role','checkbox'\)/);
 assert.match(rich,/decorateCheckMark\(dest,done\);into.append\(dest\)/);
 assert.match(rich,/checkRow\(next,false\);row.after\(next\)/);
 assert.match(rich,/if\(!rowBody\(row\)\)\{removeCheck\(row\)/);
 assert.match(rich,/event.inputType==='insertParagraph'/);
 assert.match(index,/data-sv-check-item=\/\.test\(note.richHtml/);
});
test('Aa replaces the toolbar with one swipe strip, retains keyboard focus and removes old quick controls',()=>{
 assert.match(ink,/formatButton.hidden=true/);
 assert.match(ink,/SEYVEO_NOTE_RICH\?\.showInspector\?\.\(\)/);
 assert.match(rich,/strip.append\(actions,tabs\);rail.append\(strip,head\)/);
 assert.match(rich,/if\(editing&&!active\)\{activate\(\);restore\(\);\}/);
 assert.match(rich,/markerMenu.addEventListener\('pointerdown'/);
 assert.match(css,/sv-nb-text-strip\{[\s\S]*?overflow-x:auto!important/);
 assert.match(css,/has\(>#svNoteFormatMenu[^{}]+\.sv-note-bottom\{\s*visibility:hidden!important/);
});
test('Notebook inherits the calendar paper and the exact shared porcelain dock optical treatment',()=>{
 assert.match(css,/--nb-paper:var\(--sv-paper,#f7f3ed\)/);
 assert.match(css,/--nb-paper:var\(--sv-paper,#062529\)/);
 assert.match(css,/--nb-drawing-paper:var\(--nb-paper\)/);
 assert.match(dock,/:is\(#svCalendarTools>#svCalSayvi,#svNotebookDockSayvi\)>img\{[\s\S]*?width:40px!important;height:40px!important/);
 const images=[...index.matchAll(/id="(?:svCalSayvi|svNotebookDockSayvi)"[^>]*><img src="([^"]+)"/g)].map(m=>m[1]);assert.equal(images.length,2);assert.equal(images[0],images[1]);
});

test('The typing ribbon has no legacy Sayvi face; the landing voice dock stays intact',()=>{
 assert.doesNotMatch(ink,/const ribbon=.*sayviBtn/);
 assert.doesNotMatch(ink,/bar\.(?:append|prepend|insertBefore)\(sayviBtn/);
 assert.match(index,/id="svNotebookDockSayvi"/);
});
