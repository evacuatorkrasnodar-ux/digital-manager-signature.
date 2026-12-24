const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const js=read('assets/seyveo-smart-note-ink.js');
test('Jade and pearl tray has readable light/dark settings and distinct active tools',()=>{
 assert.match(js,/--sv-draw-surface:rgba\(242,248,244/);
 assert.match(js,/data-theme=dark[\s\S]*?--sv-draw-surface:rgba\(16,39,48/);
 assert.match(js,/\.sv-note-markup-range > span\{color:var\(--sv-draw-text\)/);
 assert.match(js,/force\(button,\{background:'transparent','background-image':'none','border':'0','box-shadow':'none'/);
 assert.match(js,/transform:selected\?'translateY\(0\)':'translateY\(10px\)'/);
 assert.match(js,/\['#216d68','Изумруд SEYVEO'\]/);
});
test('Precise ink HSV round-trips real colors and displays hue control',()=>{
 const start=js.indexOf(' const hexToHSV=hex=>'),end=js.indexOf(' let preciseDraft=',start);
 const f=vm.runInNewContext(js.slice(start,end)+';({hexToHSV,hsvToHex})');
 for(const hex of ['#000000','#ffffff','#171e29','#216d68','#ba4321','#ff0000','#00ff00','#0000ff','#feef71','#a940b1'])assert.equal(f.hsvToHex(f.hexToHSV(hex)),hex);
 assert.match(js,/input\[type=range\]\[data-ink-hue\]::-webkit-slider-runnable-track/);
 assert.match(js,/field\.addEventListener\('pointermove'/);
 assert.match(js,/hexField\.addEventListener\('input'/);
 assert.doesNotMatch(js,/<input[^>]*type="color"/);
});
test('Exact color changes actual saved ink only on apply; cancel returns to configuration',()=>{
 assert.match(js,/preciseDraft=hexToHSV\(penColor\)/);
 assert.match(js,/data-ink-color-cancel\]'\)\.addEventListener\('click',leavePrecise\)/);
 assert.match(js,/applyExact\.addEventListener\('click',[\s\S]*?selectInkColor\(hex\)/);
 assert.match(js,/inkPenColor:penColor/);
 assert.match(js,/color:penColor,[\s\S]*?points:\[point\(event\)\]/);
});
test('Drawing heading fades with active stroke then returns on the same timer as navigation',()=>{
 assert.match(js,/sv-smart-inking\.sv-ink-stroking > #noteReviewTitle\{opacity:0!important/);
 assert.match(js,/dlg\.classList\.add\('sv-ink-stroking'\)/);
 assert.match(js,/dlg\.classList\.remove\('sv-ink-stroking'\)[\s\S]*?\},800\)/);
 assert.match(read('assets/seyveo-notebook-context-actions.css'),/#noteReviewBack,#svNoteTitle,#noteReviewTitle\)/);
});

test('Repeated tap opens thickness settings and eraser width is independent of ink width',()=>{
 assert.match(js,/if\(alreadySelected\)\{toggleInkPicker\('width'\);return;\}/);
 assert.match(js,/widthRange.value=String\(mode==='eraser'\?eraserWidth:penWidth\)/);
 assert.match(js,/width:mode==='eraser'\?eraserWidth:penWidth/);
 assert.match(js,/inkEraserWidth:eraserWidth/);
 assert.match(js,/eraserWidth=INK_WIDTHS.includes\(Number\(note\?\.inkEraserWidth\)\)/);
 assert.match(js,/opacityRange.closest\('label'\).hidden=mode==='eraser'/);
});
test('Actual markup tooltip is emerald and dock glyphs use subtle relief',()=>{
 const html=read('index.html');
 const at=html.indexOf('html:root body dialog:is(#notePaperDialog#notePaperDialog,#noteReviewDialog#noteReviewDialog) > .sv-markup-tool-tooltip{');
 assert.ok(at>=0);
 assert.match(html.slice(at,at+1700),/linear-gradient\(160deg,#2c8a77,#095545\)/);
 assert.match(html.slice(at,at+1700),/border-top-color:#095545/);
 assert.match(js,/\.sv-note-markup-head button svg\{filter:drop-shadow/);
});

test('Finger tap after an ink stroke is handled once without swallowing mouse actions or long holds',()=>{
 assert.match(js,/if\(type==='pointerup'&&!held&&stationary&&b.dataset.svPenStyle&&!b.disabled\)/);
 assert.match(js,/toolTapGuard=\{b,until:Date.now\(\)\+500\};b.click\(\)/);
 assert.match(js,/event.isTrusted&&toolTapGuard\?\.b===b/);
 assert.match(js,/Math.hypot\(event.clientX-tipDown.x,event.clientY-tipDown.y\)>9\)cancelTipHold\(\)/);
});
