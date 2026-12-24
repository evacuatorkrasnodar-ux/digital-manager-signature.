const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('Notebook signature has a scoped priority layer and real sketch asset',()=>{
 const html=read('index.html'),css=read('assets/seyveo-notebook-signature.css');
 assert.match(html,/@layer svHeaderBlend,svRoutePaint,svNotebookSignature;/);
 assert.match(html,/seyveo-notebook-signature\.css\?v=20261224-notebook-reader-v2/);
 assert.match(html,/<script defer src="assets\/seyveo-notebook-signature\.js\?v=20261224-notebook-reader-v2"><\/script>\s*<\/body>/);
 assert.match(css,/#notesList\.is-empty::after/);
 assert.match(css,/\[data-nb-empty=true\]:not\(\.sv-note-keyboard-open\):not\(\.sv-smart-inking\)/);
 assert.ok(fs.statSync(path.join(__dirname,'../assets/seyveo-notebook-sketch.png')).size>1000);
});
test('Blank state derives from the original live note, never writes storage',()=>{
 const js=read('assets/seyveo-notebook-signature.js');
 assert.match(js,/hasText/);assert.match(js,/hasFiles/);assert.match(js,/getStrokes/);
 assert.match(js,/dialog\.addEventListener\('input',sync\)/);
 assert.doesNotMatch(js,/localStorage|putNotes|appendRemove|fetch\(/);
});
test('Notebook uses the original Work header, collection buttons, and reading attachments',()=>{
 const shell=read('assets/seyveo-work-shell.js'),head=read('assets/seyveo-work-header.js'),a=read('assets/seyveo-note-attachments.js');
 assert.match(shell,/setData\(heading,'notebook',String\(active==='notes'\)\)/);
 assert.match(head,/:host\(\[data-notebook="true"\]\) \.bar/);
 assert.match(a,/card\.classList\.add\('sv-note-photo'\)/);
 assert.match(a,/reader\.querySelector\('\.note-read-head'\)\?\.after\(readerList\)/);
 assert.match(a,/appendRemove\(card,item,canRemove\)/);
});
test('Local audio waveform uses recorded samples when practical and neutral ticks otherwise',()=>{
 const a=read('assets/seyveo-note-attachments.js');
 assert.match(a,/Array\.from\(\{length:49\},\(\)=>9\)/);
 assert.match(a,/decodeAudioData\(await item\.blob\.arrayBuffer\(\)\)/);
 assert.match(a,/getChannelData\(0\)/);
 assert.match(a,/waveform\.dataset\.waveform='local'/);
 assert.match(a,/audio\.currentTime=Math\.max/);
});

test('Reader keeps the paper color, removes the redundant heading and uses four existing editor actions',()=>{
 const html=read('index.html'),css=read('assets/seyveo-notebook-signature.css'),js=read('assets/seyveo-notebook-signature.js');
 assert.match(css,/--nb-paper:#f6f5f1/);assert.match(css,/--nb-paper:#102b30/);
 const reader=html.slice(html.indexOf('<dialog id="noteReadDialog"'),html.indexOf('<dialog id="notePaperDialog"'));
 assert.deepEqual([...reader.matchAll(/data-nb-reader-tool="([^"]+)"/g)].map(m=>m[1]),['text','attachment','draw','voice']);
 assert.match(css,/#noteReadTitle\{\s*position:absolute!important;width:1px!important/);
 assert.match(js,/document\.getElementById\('noteReadEdit'\)\?\.click\(\)/);
 assert.match(js,/bar\.prepend\(\.\.\.primary\)/);
 assert.match(js,/contentBottom/);
});
test('Notebook launchers no longer duplicate Documents, and compact swipe preserves the visible title',()=>{
 const launch=read('assets/seyveo-notebook-launch.js'),html=read('index.html'),css=read('assets/seyveo-notebook-signature.css');
 assert.match(launch,/getElementById\('noteModeDocuments'\)\?\.remove\(\)/);
 assert.doesNotMatch(launch,/noteModeDocuments:\{label:/);
 assert.match(html,/controls\.append\(open,dots\)/);
 assert.match(html,/toggleActions\(false,false,dots\)/);
 assert.match(css,/width:calc\(100% \+ var\(--note-swipe-offset,0px\)\)!important;transform:none!important/);
});
