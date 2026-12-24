const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const guide=require('../assets/seyveo-drawing-guides.js');
const ink=fs.readFileSync(path.join(root,'assets/seyveo-smart-note-ink.js'),'utf8');
test('six offline portrait practice outlines include Sayvi and a landscape',()=>{
 assert.equal(guide.lessons.length,6);
 assert.ok(guide.lessons.some(l=>l.id==='sayvi-lake'&&l.name.includes('Сэйви')));
 for(const l of guide.lessons){
  const svg=guide.markup(l.id);assert.match(svg,/viewBox="0 0 840 1050"/);assert.match(svg,/fill="none" stroke="currentColor"/);assert.doesNotMatch(svg,/<image|<script|https?:[^"]*\.png/i);
 }
 assert.equal(guide.markup('__proto__'),'');
});
test('fit uses normalized sheet coordinates and keeps portrait proportions',()=>{
 for(const [top,bottom] of [[100,850],[120,1800],[2000,3100],[0,260]]){
  const f=guide.frameFor(top,bottom);
  assert.ok(f.y>=top&&f.x>=0&&f.width<=840&&f.y+f.height<=bottom+.01);
  assert.ok(Math.abs(f.height/f.width-1050/840)<.0001);
  assert.deepEqual(guide.normalize({id:'flower',visible:false,frame:f}),{id:'flower',visible:false,frame:f});
 }
 assert.equal(guide.normalize({id:'constructor',frame:guide.frameFor(0,1000)}),null);
 assert.equal(guide.normalize({id:'flower',frame:{x:-2,y:0,width:400,height:500}}),null);
});
test('separate guide plane never becomes a stroke or creates an empty note',()=>{
 assert.match(ink,/guideLayer\.id='svNoteDrawingGuide'/);
 assert.match(ink,/guideLayer\.style\.top=\(frame\.y-inkScrollY\)\*k/);
 assert.match(ink,/inkGuide:drawingGuide/);
 assert.match(ink,/if\(\(strokes\.length\|\|noteId\)&&!save\(\)\)/);
 assert.match(ink,/drawingGuide=guides\?\.normalize\(note\?\.inkGuide\)\|\|null/);
 assert.match(ink,/strokes\.forEach\(drawStroke\);if\(active\)drawStroke\(active\)/);
});

test('paper selection uses Notebook jade rather than the old blue menu accent',()=>{
 const css=fs.readFileSync(path.join(root,'assets/seyveo-notebook-signature.css'),'utf8');
 assert.match(css,/\.sv-smart-paper-options > button\[aria-pressed="true"\][^{}]*\{\s*color:var\(--nb-jade\)!important/);
 assert.match(css,/\.sv-smart-paper-options > button\[aria-pressed="true"\] \.sv-smart-paper-swatch\{\s*border-color:var\(--nb-jade\)!important;\s*box-shadow:0 0 0 1px var\(--nb-jade\)!important/);
});
