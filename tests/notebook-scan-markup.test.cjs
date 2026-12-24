const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const paper=read('assets/notebook-paper.js'),html=read('index.html'),css=read('assets/seyveo-notebook-signature.css'),picker=read('assets/seyveo-paper-tool-picker.js');
function fit(width,height,box){
 const start=paper.indexOf('function fitPaper(){'),end=paper.indexOf("window.addEventListener('resize'",start);
 const props={};const stage={getBoundingClientRect:()=>({width,height})};
 const sheet={style:{setProperty:(name,value)=>props[name]=parseFloat(value)}};
 const canvas={style:{}};
 vm.runInNewContext(paper.slice(start,end)+'\nfitPaper()',{
  dialog:{open:true},stage,sheet,canvas,W:840,H:1188,MAX_PAGE_HEIGHT:2600,data:{height:1188},
  isScan:()=>true,scanBounds:()=>box,syncHandwritingRules(){},placePhotoPreview(){},paint(){},window:{devicePixelRatio:1}
 });
 return props;
}
test('Markup centers the complete document inside the available stage, preserving its aspect ratio',()=>{
 for(const [w,h] of [[393,732],[393,493],[375,453],[560,343]]){
  const b={x:0,y:34,width:840,height:1120};
  const p=fit(w,h,b),scale=p['--sv-scan-width']/840;
  const left=p['--sv-scan-left']+b.x*scale,top=p['--sv-scan-top']+b.y*scale;
  assert.ok(Math.abs(left+b.width*scale/2-w/2)<1);
  assert.ok(Math.abs(top+b.height*scale/2-h/2)<1);
  assert.ok(top>=0&&top+b.height*scale<=h);
 }
});
test('Scan markup exposes its own real palette; the other paper modes keep their native controls',()=>{
 assert.match(html,/scanPalette\.id='svScanMarkupPalette'/);
 assert.match(html,/if\(!dialog\.open\|\|!scanMode\(\)\)return/);
 assert.match(html,/requestAnimationFrame\(\(\)=>\{if\(dialog\.open&&scanMode\(\)&&!picker\.hidden\)setColorOpen\(true\)\}/);
 assert.match(css,/#svPaperSignatureTools #svScanMarkupPalette\{display:none!important\}/);
 assert.match(css,/\.sv-paper-scan-page\[open\] #svPaperSignatureTools #notePaperSayvi\{display:none!important\}/);
 assert.match(css,/margin-bottom:var\(--sv-scan-tray-reserve,0px\)!important/);
 assert.match(html,/new ResizeObserver\(reserveMarkupTray\)\.observe\(picker\)/);
 assert.match(picker,/event\.target\.closest\?\.\('#svScanMarkupPalette'\)/);
});
