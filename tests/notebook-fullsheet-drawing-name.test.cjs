const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const ink=fs.readFileSync(path.join(root,'assets/seyveo-smart-note-ink.js'),'utf8');
const css=fs.readFileSync(path.join(root,'assets/seyveo-notebook-signature.css'),'utf8');
test('ink reaches the safe top edge, not the hidden title',()=>{
 assert.match(ink,/inkSafeArea\.style\.top='env\(safe-area-inset-top, 0px\)'/);
 assert.match(ink,/paperSheet\.style\.top='env\(safe-area-inset-top, 0px\)'/);
 assert.match(css,/\.sv-smart-inking:not\(\[data-scan-document\]\) :is\(#svNoteTitle[^}]*display:none!important/);
 assert.match(ink,/isDrawing:\(\)=>mode!=='text'/);
});
function fixture({drawing=true,strokes=1,scan=false,success=true}={}){
 let closed=0,persisted=0;
 const els={
  svNoteDrawingName:{open:false,showModal(){this.open=true},close(){this.open=false}},
  svNoteDrawingNameInput:{value:'',focus(){}},svNoteDrawingNameError:{hidden:true},
  svNoteTitle:{value:'Старое название'},noteReviewDialog:{open:true},
  svNoteDone:{addEventListener(_,fn){this.click=fn}},
  svNoteDrawingNameCancel:{addEventListener(_,fn){this.click=fn}},
  svNoteDrawingNameForm:{addEventListener(_,fn){this.submit=fn}}
 };
 const start=html.indexOf('function finishNoteReview(){');
 const end=html.indexOf("$('noteReviewDialog').addEventListener('cancel'",start);
 const context={$:id=>els[id],window:{SEYVEO_SMART_NOTE_INK:{isDrawing:()=>drawing,getStrokes:()=>strokes}},reviewScanID:scan?'scan':null,noteAutosaveTimer:0,clearTimeout(){},persistNoteReview(){persisted++;return success},closeNoteReviewSafely(){closed++}};
 vm.runInNewContext(html.slice(start,end),context);
 return {els,closed:()=>closed,persisted:()=>persisted};
}
test('only a finished nonempty drawing opens the naming prompt',()=>{
 const f=fixture();f.els.svNoteDone.click();
 assert.equal(f.els.svNoteDrawingName.open,true);assert.equal(f.els.svNoteDrawingNameInput.value,'Старое название');assert.equal(f.closed(),0);
 for(const options of [{drawing:false},{strokes:0},{scan:true}]){
  const g=fixture(options);g.els.svNoteDone.click();assert.equal(g.els.svNoteDrawingName.open,false);assert.equal(g.closed(),1);
 }
});
test('cancel keeps drawing open and confirmation persists title in existing editor',()=>{
 const f=fixture();f.els.svNoteDone.click();f.els.svNoteDrawingNameInput.value='Набросок';f.els.svNoteDrawingNameCancel.click();
 assert.equal(f.closed(),0);assert.equal(f.els.svNoteTitle.value,'Старое название');assert.equal(f.els.svNoteDrawingName.open,false);
 f.els.svNoteDone.click();f.els.svNoteDrawingNameInput.value='Набросок';f.els.svNoteDrawingNameForm.submit({preventDefault(){}});
 assert.equal(f.els.svNoteTitle.value,'Набросок');assert.equal(f.closed(),1);assert.equal(f.els.svNoteDrawingName.open,false);
 const g=fixture();g.els.svNoteDone.click();g.els.svNoteDrawingNameInput.value='  ';g.els.svNoteDrawingNameForm.submit({preventDefault(){}});assert.equal(g.els.svNoteTitle.value,'Рисунок');
});
test('storage failure blocks naming without closing the editor',()=>{
 const f=fixture({success:false});f.els.svNoteDone.click();assert.equal(f.closed(),0);assert.equal(f.els.svNoteDrawingName.open,false);
});

test('smart ink reuses the actual original markup tooltip capsule',()=>{
 assert.match(html,/dialog:is\(#notePaperDialog#notePaperDialog,#noteReviewDialog#noteReviewDialog\) > \.sv-markup-tool-tooltip/);
 assert.match(ink,/inkTip\.className='sv-markup-tool-tooltip'/);
 assert.match(ink,/dlg\.append\(inkTip\)/);
 assert.match(ink,/tipHover=setTimeout\(\(\)=>showInkTip\(b\),320\)/);
 assert.match(ink,/tipHold=setTimeout\(\(\)=>\{if\(!tipDown\)return;tipSuppress=/);
 assert.match(ink,/event\.stopImmediatePropagation\(\);return\}/);
 assert.match(ink,/brushRow\.addEventListener\('scroll',resetInkTip/);
 assert.match(ink,/dlg\.addEventListener\('close',resetInkTip\)/);
});

test('drawing toolbar has five evenly spaced actions and no duplicate microphone',()=>{
 assert.match(ink,/trayHead\.replaceChildren\(exitInk,inkUndoBtn,inkRedoBtn,inkPaperBtn,colorMenuButton\)/);
 assert.match(ink,/'grid-template-columns':'repeat\(5,minmax\(0,1fr\)\)'/);
 assert.match(ink,/padding:'8px 12px max\(2px,env\(safe-area-inset-bottom,0px\)\)'/);
 assert.doesNotMatch(ink,/data-sv-ink-tool="voice"/);
 assert.match(ink,/voiceBtn\.addEventListener\('click',toggleVoiceMenu\)/);
});
