const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('Notebook signature has a scoped priority layer and real sketch asset',()=>{
 const html=read('index.html'),css=read('assets/seyveo-notebook-signature.css');
 assert.match(html,/@layer svHeaderBlend,svRoutePaint,svNotebookSignature;/);
 assert.match(html,/seyveo-notebook-signature\.css\?v=20261224-drawing-archive-v1/);
 assert.match(html,/<script defer src="assets\/seyveo-notebook-signature\.js\?v=20261224-notebook-two-views-v1"><\/script>\s*<\/body>/);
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

test('The blank Notebook landing has only the four native tool entries; archive stays mounted',()=>{
 const html=read('index.html'),css=read('assets/seyveo-notebook-signature.css'),js=read('assets/seyveo-notebook-signature.js');
 assert.match(html,/id="notesDialog"[^>]+data-nb-landing="sheet"/);
 const sheet=html.slice(html.indexOf('<div id="svNotebookSheet"'),html.indexOf('<p id="notesCount"'));
 assert.deepEqual([...sheet.matchAll(/data-nb-sheet-tool="([^"]+)"/g)].map(m=>m[1]),['text','attachment','draw','voice']);
 assert.match(html,/id="notesList" class="sv-note-clean-list"/);
 assert.match(html,/id="svNotebookCategories"/);
 assert.match(css,/#notesDialog\[data-nb-landing=archive\] > #svNotebookSheet\{display:none!important\}/);
 assert.match(css,/#svNotebookSheetTools\{[\s\S]*?position:fixed!important/);
 assert.match(js,/SEYVEO_NOTE_LAUNCH\?\.launch\?\.\('noteModeText'\)/);
 assert.match(js,/notebook\.dataset\.nbLanding='archive'/);
 assert.match(js,/notebook\.dataset\.nbLanding='sheet'/);
 assert.doesNotMatch(js,/localStorage|putNotes|deleteNote/);
});
test('Work header title opens the original archive; Back returns to the sheet',()=>{
 const shell=read('assets/seyveo-work-shell.js');
 assert.match(shell,/title\.addEventListener\('click',notebookTitleAction\)/);
 assert.match(shell,/SEYVEO_NOTEBOOK_SIGNATURE\?\.toggleArchive\(\)/);
 assert.match(shell,/notesPage\.dataset\.nbLanding==='archive'\)\{window\.SEYVEO_NOTEBOOK_SIGNATURE\?\.showSheet\(\)/);
});

test('The native navigation remains below notebook editing tools',()=>{
 const css=read('assets/seyveo-notebook-signature.css');
 assert.match(css,/#svNotebookSheetTools\{[\s\S]*?bottom:var\(--sv-clear-dock-depth,calc\(68px \+ env\(safe-area-inset-bottom,0px\)\)\)!important/);
 assert.doesNotMatch(css,/#notesDialog\[open\]\[data-nb-landing=sheet\]\) :is\(#svAppDock/);
});
test('Pencil illustration uses an alpha-isolation filter over the unchanged paper',()=>{
 const html=read('index.html'),css=read('assets/seyveo-notebook-signature.css');
 assert.match(html,/id="sv-notebook-pencil-light"/);
 assert.match(html,/id="sv-notebook-pencil-dark"/);
 assert.match(html,/<feComposite in2="SourceAlpha" operator="in"\/>/);
 assert.match(css,/#svNotebookSheetCanvas::before,[\s\S]*?filter:url\(#sv-notebook-pencil-light\)!important;mix-blend-mode:normal!important/);
 assert.match(css,/--nb-paper:#f6f5f1/);
});

test('Smart Notebook dock opens all saved records and hides only unrelated agenda actions',()=>{
 const html=read('index.html'),js=read('assets/seyveo-notebook-signature.js'),css=read('assets/seyveo-notebook-signature.css'),collections=read('assets/seyveo-notebook-collections.js');
 assert.match(html,/id="svNotebookDockList"[^>]+aria-label="Список записей Блокнота"/);
 assert.match(js,/dockList\?\.addEventListener\('click',[\s\S]*?showArchive\(\)/);
 assert.match(collections,/all:\(\)=>choose\('all'\)/);
 assert.match(css,/#notesDialog\[open\]:not\(\[hidden\]\)\) > :is\(#svAgendaCards,#svAgendaCalendars\)\{\s*display:none!important/);
 assert.match(css,/#svNotebookDockList:not\(\[hidden\]\)\{[\s\S]*?display:grid!important/);
});
test('Work header swaps the normal plus for a simple new-note pencil only in Notebook',()=>{
 const shell=read('assets/seyveo-work-shell.js'),head=read('assets/seyveo-work-header.js'),js=read('assets/seyveo-notebook-signature.js');
 assert.match(shell,/active==='notes'\?'notebook-pencil':'add'/);
 assert.match(shell,/else if\(section==='notes'\)window\.SEYVEO_NOTEBOOK_SIGNATURE\?\.newNote\(\)/);
 assert.match(shell,/setHidden\(add,active==='employee'\|\|active==='wallet'\)/);
 assert.match(head,/\.action \.sv-work-notebook-pencil\{width:24px/);
 assert.match(js,/function newNote\(action='text'\)/);
});

test('The retired category dashboard cannot reappear from title, dock, Back or a saved-note return',()=>{
 const html=read('index.html'),js=read('assets/seyveo-notebook-signature.js'),css=read('assets/seyveo-notebook-signature.css'),collections=read('assets/seyveo-notebook-collections.js'),shell=read('assets/seyveo-work-shell.js');
 assert.match(collections,/let active='all'/);
 assert.doesNotMatch(collections,/notes\.slice\(0,3\)|el\('button','sv-nb-category'\)/);
 assert.match(collections,/home:\(\)=>choose\('all'\)/);
 assert.match(js,/function showArchive\(\)\{[\s\S]*?notebook\.dataset\.nbLanding='archive';\s*window\.SEYVEO_NOTE_COLLECTIONS\?\.all\?\.\(\)/);
 assert.match(html,/if\(\$\('notesDialog'\)\.dataset\.nbLanding!=='archive'\)return;/);
 assert.match(shell,/if\(notebookChoices\)setHidden\(notebookChoices,true\)/);
 assert.match(css,/#svWorkShell\[data-active=notes\] > #svNotebookCreateTiles,\s*#svWorkShell\[data-active=notes\] #notesDialog > #svNotebookCategories/);
 assert.doesNotMatch(html,/id="svNotebookListMore"|id="svNotebookListMenu"/);
 assert.match(html,/action\('Выбрать записи',\(\)=>\{setNotebookSelection\(true\)/);
 assert.match(html,/action\('Переместить в папку',\(\)=>window\.SEYVEO_NOTE_COLLECTIONS\.move\(note\)\)/);
});

test('Notebook, native navigation and music share the full-sized back glyph and one 44px row',()=>{
 const glyph=read('assets/seyveo-nav-glyphs.js'),header=read('assets/seyveo-work-header.js'),css=read('assets/seyveo-notebook-signature.css'),system=read('assets/seyveo-header-system.css'),music=read('assets/seyveo-2030/music-headers.css');
 assert.match(glyph,/back:Object\.freeze\(\{d:'M15\.5 4 7\.5 12l8 8',size:26,stroke:1\.65\}\)/);
 assert.match(system,/--sv-page-nav-top-gap:8px;[\s\S]*?--sv-header-back-icon:26px/);
 assert.match(music,/--sv-mh-top:calc\(var\(--sv-page-nav-top-gap,8px\)/);
 assert.match(header,/\[data-notebook="true"\]\) \.bar\{grid-template-columns:44px minmax\(0,1fr\) 44px/);
 assert.match(css,/:is\(#svNotebookCatalogBack,#noteReadBack,#noteReviewBack\) > svg\{[\s\S]*?filter:var\(--nb-glyph-relief\)/);
 assert.match(css,/--nb-title-relief:/);
 assert.match(css,/--nb-paper:#f6f5f1/);
});

test('Scanner uses the same paper, heading axis, and actual native controls across scan states',()=>{
 const html=read('index.html'),css=read('assets/seyveo-notebook-signature.css');
 assert.match(html,/<button id="noteScanBack"[^>]*><svg[^>]*><path d="M15\.5 4 7\.5 12l8 8"/);
 assert.match(css,/dialog#noteScanDialog\[open\]\{[\s\S]*?background:var\(--nb-paper\)!important/);
 assert.match(css,/#noteScanTitle\{[\s\S]*?font:650 var\(--nb-heading-size\)\/44px/);
 assert.match(css,/#noteScanBack svg\{[\s\S]*?width:var\(--sv-header-back-icon,26px\)/);
 assert.match(css,/\(#noteScanToText,#noteScanRecognize,#noteScanConsentYes\):not\(:disabled\)/);
 assert.match(css,/\(#svScanMenu,#svScanPrepared,#noteScanConsent\):not\(\[hidden\]\)/);
 assert.match(html,/id="noteScanCamera" type="file" accept="image\/\*" capture="environment"/);
});

test('The actual SVGs of the note tools use jade rather than the old grey ink',()=>{
 const css=read('assets/seyveo-notebook-signature.css');
 assert.match(css,/button:not\(\[hidden\]\):not\(\[data-sv-smart-tool=sayvi\]\) > svg,\s*:is\(#svNotebookSheetTools,#svNoteReaderTools\) > button > svg\{\s*color:var\(--nb-jade\)!important/);
 assert.match(css,/stroke:currentColor!important;stroke-width:1\.55!important;\s*stroke-linecap:round!important;stroke-linejoin:round!important;\s*filter:var\(--nb-glyph-relief\)!important/);
 assert.match(css,/> svg :is\(path,rect,circle,line,polyline,ellipse\)\{\s*color:var\(--nb-jade\)!important;stroke:currentColor!important/);
});

test('Saved drawings use the Notebook header and native tools at the bottom, not the retired top capsule',()=>{
 const html=read('index.html'),css=read('assets/seyveo-notebook-signature.css');
 assert.doesNotMatch(html,/Symmetric drawing header: Back \| Undo \| tools \| Redo \| Save/);
 assert.match(html,/footer\.id='svPaperSignatureTools'/);
 assert.match(html,/if\(history\)footer\.append\(history\);if\(dock\)footer\.append\(dock\)/);
 assert.match(html,/header\.append\(save\)/);
 assert.match(css,/#svPaperSignatureTools > #svPaperNewDock\{[\s\S]*?grid-column:2!important/);
 assert.match(css,/--nb-drawing-paper:#f6f5f1/);
 assert.match(css,/\.sv-paper-scan-page\[open\] > \.sv-paper-top > #svPaperSignatureTitle/);
});
