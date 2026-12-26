/* SEYVEO · photo-to-text scanner (opt-in OCR; user must review and Save).
   Photo is processed in the browser; local OCR assets are preferred.
   Only public language models may use the fallback after OCR is requested. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const dialog=$('noteScanDialog');if(!dialog)return;
 const scanDemo=new URLSearchParams(location.search).get('scan-demo')==='1';
 if(scanDemo)document.documentElement.dataset.svScanDemo='on';
const preview=$('noteScanPreview'),status=$('noteScanStatus'),text=$('noteScanText'),
 button=$('noteScanRecognize');
let selected=null,localURL='',running=false,session=0,loading=null,consented=false,intoOpenNote=false;
let documentTarget=null,wordRequested=false;
 let leavingForDocs=false,editingScanText=false,pendingScanEdit=false,autoReadExisting=false,markPreviewURL='';
let scanSource=null,scanCorrected=null,scanPreparing=false,backgroundRunning=false,backgroundReady=false,pdfSavedSource=null,layoutKind='lines';
const originalToggle=document.createElement('button');originalToggle.type='button';originalToggle.className='sv-note-scan-original';originalToggle.hidden=true;originalToggle.textContent='Оригинал';button.before(originalToggle);

 // One dock for new scans; use the existing OCR and Paper engines.
 const tools=document.createElement('section');tools.id='svScanTools';tools.hidden=true;tools.setAttribute('aria-label','Инструменты сканера');
 const rail=document.createElement('div'),panel=document.createElement('div');rail.className='sv-scan-tool-rail';panel.className='sv-scan-tool-panel';panel.hidden=true;tools.append(panel,rail);button.before(tools);
 const rasterModes=new WeakMap(),stoppedOcrWorkers=new WeakSet();
 function stopOcrWorker(worker){if(!worker||stoppedOcrWorkers.has(worker))return Promise.resolve();stoppedOcrWorkers.add(worker);try{return Promise.resolve(worker.terminate()).catch(()=>{})}catch{return Promise.resolve();}}
 let scanView=null;
 let viewMode='auto',mode='',busy=false,history=[],angleDraft=0,brightnessDraft=false,filterBase=null,filterOutput=null,activeOcrRun=0,activeOcrWorker=null;
 const pageFormats={a4:{label:'A4',mm:[210,297]},a5:{label:'A5',mm:[148,210]},original:{label:'Исходный'},square:{label:'1:1',ratio:1},fourThree:{label:'4:3',ratio:4/3},threeFour:{label:'3:4',ratio:3/4},wide:{label:'16:9',ratio:16/9},tall:{label:'9:16',ratio:9/16}};
 let pageFormat='a4';
 function pdfPage(canvas,jpegBytes,format=pageFormat){const f=pageFormats[format];return {width:canvas.width,height:canvas.height,jpegBytes,paper:f?.mm||null,paperRatio:f?.ratio||null};}
 function action(parent,label,fn,icon=''){
  const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);
  if(icon)b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icon+'</svg>';
  const span=document.createElement('span');span.textContent=label;b.append(span);b.addEventListener('click',fn);parent.append(b);return b;
 }
 const tabs={
  crop:action(rail,'Выравнивание',()=>openTool('crop'),'<path d="M6 3v15h15M3 6h15v15"/>'),
  filter:action(rail,'Вид',()=>openTool('filter'),'<circle cx="9" cy="9" r="5"/><circle cx="15" cy="9" r="5"/><circle cx="12" cy="15" r="5"/>'),
  adjust:action(rail,'Яркость',()=>openTool('adjust'),'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>')
 };

 const undoTool=action(rail,'Отменить правку',()=>{interruptBackground();clearAngle();clearBrightness();const previous=history.pop();if(previous){setRaster(previous,false);closeScanTools();message('Последняя правка отменена.');}else syncActions();},'<path d="M9 8 5 12l4 4M5 12h10a4 4 0 1 1 0 8"/>');
 undoTool.querySelector('span').textContent='Отмена';
 function clearBrightness(){brightnessDraft=false;preview.style.removeProperty('filter');}
 function interruptBackground(){
  if(!running||!backgroundRunning)return;
  session++;activeOcrRun=0;running=false;backgroundRunning=false;backgroundReady=false;
  const worker=activeOcrWorker;activeOcrWorker=null;void stopOcrWorker(worker);
  clearTextLayout();message('');syncActions();
 }
 function syncTools(){
  tools.hidden=!(selected&&!savedScan&&!editingScanText&&dialog.dataset.step==='photo'&&!dialog.hasAttribute('data-scan-reading-text'));
  if(tools.hidden){mode='';panel.hidden=true;hideCorners();clearAngle();clearBrightness();}
  for(const node of tools.querySelectorAll('button,input,select'))node.disabled=running&&!backgroundRunning||scanPreparing||busy||exportBusy||node.id==='svScanApplyAngle'&&!angleDraft;
  undoTool.disabled=undoTool.disabled||!history.length;
  for(const [key,node] of Object.entries(tabs))node.setAttribute('aria-pressed',String(key===mode));
  for(const node of panel.querySelectorAll('[data-scan-view]'))node.setAttribute('aria-pressed',String(node.dataset.scanView===viewMode));
 }
 function setRaster(file,remember=true,preserveView=false){
  if(!file)return;
  if(file===selected){if(rasterModes.has(file))viewMode=rasterModes.get(file);syncActions();return;}
  if(rasterModes.has(file))viewMode=rasterModes.get(file);else rasterModes.set(file,viewMode);
  if(!preserveView||scanView?.pending())scanView?.reset({silent:true});
  clearAngle();clearBrightness();filterBase=filterOutput=null;
  if(remember&&selected){history.push(selected);if(history.length>6)history.shift();}
  dirtyBatch();clearPrepared();selected=file;clearURL();localURL=URL.createObjectURL(file);preview.src=localURL;text.value='';backgroundReady=false;clearTextLayout();
  originalToggle.textContent=selected===scanSource?'Авто':'Оригинал';syncActions();
 }
 function choose(label,fn,icon='',parent=panel){return action(parent,label,fn,icon);}
 function group(name){const row=document.createElement('div');row.className=name;panel.append(row);return row;}
 /* Multi-page draft: each page keeps its own original, corrected image,
    undo history, format and OCR state. Never replace another page by accident. */
 const MAX_SCAN_PAGES=12;
 let scanPages=[],activePage=-1,batchRevision=0,batchSavedRevision=-1,cameraIntent='replace',fileIntent='replace',dragPage=-1,batchEditFlags=null;
 const batchMode=()=>!savedScan&&scanPages.length>1;
 const pdfIsSaved=()=>batchMode()?batchSavedRevision===batchRevision:pdfSavedSource===selected;
 function dirtyBatch(){batchRevision++;batchSavedRevision=-1;pdfSavedSource=null;shareCache=null;}
 const pageStrip=document.createElement('section');pageStrip.id='svScanPages';pageStrip.hidden=true;pageStrip.setAttribute('aria-label','Страницы документа');
 const pageList=document.createElement('div');pageList.className='sv-scan-page-list';pageList.setAttribute('role','group');pageList.setAttribute('aria-label','Миниатюры страниц');
 const pageTools=document.createElement('div');pageTools.className='sv-scan-page-tools';
 const addPageButton=action(pageTools,'Добавить страницу',()=>beginLiveCamera('append'),'<path d="M12 5v14M5 12h14"/>');
 addPageButton.className='sv-scan-page-add';addPageButton.title='Добавить страницу';addPageButton.querySelector('span').textContent='Лист';
 pageStrip.append(pageList,pageTools);button.before(pageStrip);
 let pageRenderKey='',stripTouch=null,stripTapGuard=0;
 // A short drag scrolls the filmstrip; holding a thumbnail lifts it for reordering.
 // Keep touch and native desktop dragging separate, so a scroll never changes PDF order.
 function clearStripTouch(){
  const g=stripTouch;if(!g)return null;stripTouch=null;clearTimeout(g.timer);
  g.thumb?.classList.remove('sv-scan-page-lifted');g.target?.classList.remove('sv-scan-page-drop');
  try{pageList.releasePointerCapture(g.pointer)}catch{}
  return g;
 }
 function stripTarget(x){
  const listRect=pageList.getBoundingClientRect();
  if(x<listRect.left-8||x>listRect.right+8)return null;
  let best=null,dist=Infinity;
  for(const node of pageList.children){const r=node.getBoundingClientRect();if(r.right<=listRect.left||r.left>=listRect.right)continue;
   const d=Math.abs(x-(r.left+r.right)/2);if(d<dist){dist=d;best=node;}}
  return best;
 }
 let stripScrollFrame=0;
 function trackStripDrag(g){
  if(stripTouch!==g||!g.lifted)return;
  const r=pageList.getBoundingClientRect(),x=g.x;
  if(x<r.left+22)pageList.scrollLeft-=5;else if(x>r.right-22)pageList.scrollLeft+=5;
  const next=stripTarget(x);if(g.target!==next){g.target?.classList.remove('sv-scan-page-drop');g.target=next;if(next!==g.thumb)next?.classList.add('sv-scan-page-drop');}
  stripScrollFrame=requestAnimationFrame(()=>trackStripDrag(g));
 }
 pageList.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'||stripTouch||pageBlocked())return;
  const thumb=e.target.closest('.sv-scan-page-thumb');if(!thumb)return;
  e.preventDefault();stripTapGuard=0;
  const g=stripTouch={pointer:e.pointerId,thumb,from:Array.from(pageList.children).indexOf(thumb),x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,scroll:pageList.scrollLeft,lifted:false,moved:false,target:null,timer:0};
  try{pageList.setPointerCapture(e.pointerId)}catch{}
  if(scanPages.length>1)g.timer=setTimeout(()=>{
   if(stripTouch!==g||g.moved||pageBlocked())return;
   g.lifted=true;g.thumb.classList.add('sv-scan-page-lifted');trackStripDrag(g);
  },350);
 });
 pageList.addEventListener('pointermove',e=>{
  const g=stripTouch;if(!g||g.pointer!==e.pointerId)return;e.preventDefault();g.x=e.clientX;g.y=e.clientY;
  if(Math.hypot(g.x-g.startX,g.y-g.startY)>8){g.moved=true;clearTimeout(g.timer);}
  if(!g.lifted&&g.moved)pageList.scrollLeft=g.scroll-(g.x-g.startX);
 });
 function endStripTouch(e,cancelled=false){
  if(!stripTouch||stripTouch.pointer!==e.pointerId)return;
  const g=clearStripTouch();cancelAnimationFrame(stripScrollFrame);stripTapGuard=performance.now()+400;
  if(!cancelled&&!pageBlocked()){
   if(g.lifted&&g.moved){const r=pageList.getBoundingClientRect(),target=stripTarget(e.clientX);if(target&&e.clientY>=r.top-30&&e.clientY<=r.bottom+30)movePage(g.from,Array.from(pageList.children).indexOf(target));}
   else if(!g.moved&&!g.lifted)switchPage(g.from);
  }
  refreshPageStrip();
 }
 pageList.addEventListener('pointerup',e=>endStripTouch(e));
 pageList.addEventListener('pointercancel',e=>endStripTouch(e,true));
 pageList.addEventListener('lostpointercapture',e=>endStripTouch(e,true));
 pageList.addEventListener('click',e=>{if(performance.now()<stripTapGuard&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();}},true);
 function snapshotPage(){
  if(activePage<0||!selected||savedScan||!scanPages[activePage])return;
  const p=scanPages[activePage];
  if(p.file!==selected){p.file=selected;p.thumb='';p.thumbFile=null;}
  Object.assign(p,{source:scanSource,corrected:scanCorrected,history:history.slice(),filterBase,filterOutput,viewMode,format:pageFormat,
   text:text.value,ready:backgroundReady,kind:layoutKind,low:dialog.dataset.ocrLow==='true',failed:dialog.dataset.ocrFailed==='true',manual:manualButton?.hidden===false,status:status.textContent});
 }
 function pageBlocked(){return busy||scanPreparing||exportBusy||running&&!backgroundRunning||!!quad||!!angleDraft||brightnessDraft||!!scanView?.pending();}
 function refreshPageStrip(){
  const show=!!(selected&&!savedScan&&dialog.dataset.step==='photo'&&!editingScanText&&scanPages.length);
  pageStrip.hidden=!show;if(!show)return;
  snapshotPage();
  if(stripTouch)return;
  const blocked=pageBlocked();
  addPageButton.hidden=false;addPageButton.disabled=blocked||scanPages.length>=MAX_SCAN_PAGES;
  const key=scanPages.map(p=>p.id+':'+(p.thumb||'')).join('|')+';'+activePage+';'+blocked;
  if(key===pageRenderKey)return;
  pageRenderKey=key;const previousScroll=pageList.scrollLeft;pageList.replaceChildren();
  scanPages.forEach((p,i)=>{
   const b=document.createElement('button');b.type='button';b.className='sv-scan-page-thumb';b.disabled=blocked;b.draggable=!blocked;
   b.setAttribute('aria-label','Страница '+(i+1)+' из '+scanPages.length);b.setAttribute('aria-pressed',String(i===activePage));b.title='Страница '+(i+1)+' · удерживайте для перестановки';
   const img=document.createElement('img');img.alt='';img.draggable=false;if(p.thumb)img.src=p.thumb;else img.hidden=true;
   const num=document.createElement('span');num.textContent=String(i+1);b.append(img,num);b.onclick=()=>switchPage(i);
   b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const to=i+(e.key==='ArrowLeft'?-1:1);if(!scanPages[to]||pageBlocked())return;if(e.altKey)movePage(i,to);else switchPage(to);pageList.children[to]?.focus({preventScroll:true});});
   b.addEventListener('dragstart',e=>{dragPage=i;e.dataTransfer?.setData('text/plain',String(i));if(e.dataTransfer)e.dataTransfer.effectAllowed='move'});
   b.addEventListener('dragover',e=>{if(dragPage>=0){e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='move'}});
   b.addEventListener('drop',e=>{e.preventDefault();if(dragPage>=0)movePage(dragPage,i);dragPage=-1});
   b.addEventListener('dragend',()=>{dragPage=-1});
   pageList.append(b);
  });
  pageList.scrollLeft=previousScroll;const current=pageList.children[activePage];
  if(current&&current.offsetLeft<pageList.scrollLeft)pageList.scrollLeft=current.offsetLeft;
  else if(current&&current.offsetLeft+current.offsetWidth>pageList.scrollLeft+pageList.clientWidth)pageList.scrollLeft=current.offsetLeft+current.offsetWidth-pageList.clientWidth;
 }
 function updatePageThumb(){
  if(activePage<0||!scanPages[activePage]||!selected||savedScan||!preview.naturalWidth||!preview.naturalHeight)return;
  const p=scanPages[activePage];snapshotPage();if(p.thumbFile===selected)return;
  try{const c=document.createElement('canvas'),k=Math.min(1,100/Math.max(preview.naturalWidth,preview.naturalHeight));c.width=Math.max(1,Math.round(preview.naturalWidth*k));c.height=Math.max(1,Math.round(preview.naturalHeight*k));const cx=c.getContext('2d');cx.drawImage(preview,0,0,c.width,c.height);p.thumb=c.toDataURL('image/jpeg',.72);p.thumbFile=selected;refreshPageStrip()}catch{}
 }
 preview.addEventListener('load',updatePageThumb);
 function restorePage(i){
  const p=scanPages[i];if(!p)return;
  scanView?.reset({silent:true});closeScanTools();clearPrepared();session++;activePage=i;savedScan=null;
  selected=p.file;scanSource=p.source;scanCorrected=p.corrected;history=p.history?.slice()||[];filterBase=p.filterBase||null;filterOutput=p.filterOutput||null;viewMode=p.viewMode||'auto';pageFormat=p.format||'a4';
  text.value=p.text||'';backgroundReady=!!p.ready;layoutKind=p.kind||'lines';editingScanText=false;pendingScanEdit=!intoOpenNote;delete dialog.dataset.editScanText;
  clearURL();localURL=URL.createObjectURL(selected);preview.src=localURL;preview.hidden=false;
  originalToggle.textContent=selected===scanSource?'Авто':'Оригинал';showDocument(false);setStep('photo');
  if(p.low)dialog.dataset.ocrLow='true';if(p.failed)dialog.dataset.ocrFailed='true';if(manualButton)manualButton.hidden=!p.manual;
  message(p.status||'');syncActions();
  if(consented&&!backgroundReady&&!p.failed&&!text.value.trim()&&!running)void recognize({background:true});
 }
 function switchPage(i){
  if(pageBlocked()||i===activePage||!scanPages[i])return;
  interruptBackground();snapshotPage();restorePage(i);
 }
 function movePage(from,to){
  if(pageBlocked()||from===to||!scanPages[from]||!scanPages[to])return;
  snapshotPage();const current=scanPages[activePage],p=scanPages.splice(from,1)[0];scanPages.splice(to,0,p);activePage=scanPages.indexOf(current);dirtyBatch();syncActions();message('');
 }
 function batchPageSnapshot(){
  snapshotPage();
  return batchMode()?scanPages.map(p=>({file:p.file,format:p.format||'a4',text:p.ready&&!p.low&&!p.failed?p.text||'':''})):
   [{file:selected,format:pageFormat,text:!backgroundRunning&&dialog.dataset.ocrLow!=='true'?text.value.trim():''}];
 }
 function finishPageText(save){
  if(!batchMode())return false;
  if(!save&&text.value!==editStartText&&!window.confirm('Отменить правки текста этой страницы?'))return true;
  if(!save)text.value=editStartText;
  text.blur();editingScanText=false;delete dialog.dataset.editScanText;showDocument(false);setStep('photo');
  backgroundReady=!!text.value.trim();if(!save&&batchEditFlags?.low)dialog.dataset.ocrLow='true';if(!save&&batchEditFlags?.failed)dialog.dataset.ocrFailed='true';batchEditFlags=null;snapshotPage();syncActions();message(save?'Текст страницы сохранён в черновике.':'');return true;
 }

 // Manual perspective corners sit only on the current photo, not on the
 // document itself. Drag handles or use their arrow keys to refine boundaries.
 const documentStage=dialog.querySelector('.sv-scan-document-stage');
 const cornerOverlay=document.createElement('div');cornerOverlay.id='svScanCornerOverlay';cornerOverlay.hidden=true;
 cornerOverlay.innerHTML=`<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><polygon/></svg>${['Верхний левый угол','Верхний правый угол','Нижний правый угол','Нижний левый угол'].map((name,i)=>`<button type="button" data-sv-scan-corner="${i}" aria-label="${name}"></button>`).join('')}`;
 documentStage?.append(cornerOverlay);
 const angleGrid=document.createElement('div');angleGrid.id='svScanAngleGrid';angleGrid.hidden=true;angleGrid.setAttribute('aria-hidden','true');documentStage?.append(angleGrid);
 function clearAngle(){
  const wasAngle=angleDraft!==0||!angleGrid.hidden;
  angleDraft=0;if(wasAngle){preview.style.removeProperty('transform');preview.style.removeProperty('transform-origin');}angleGrid.hidden=true;
  const slider=panel.querySelector('#svScanAngle');if(slider){slider.value='0';slider.style.setProperty('--sv-scan-progress','50%');slider.setAttribute('aria-valuetext','0°');}
  const out=panel.querySelector('#svScanAngleValue');if(out)out.textContent='0°';
  const apply=panel.querySelector('#svScanApplyAngle');if(apply)apply.disabled=true;
 }
 function previewAngle(value){
  scanView?.reset({silent:true});angleDraft=Math.max(-20,Math.min(20,Number(value)||0));
  const boxW=preview.offsetWidth,boxH=preview.offsetHeight,rad=angleDraft*Math.PI/180;
  if(boxW&&boxH&&angleDraft){
   const w=Math.abs(boxW*Math.cos(rad))+Math.abs(boxH*Math.sin(rad)),h=Math.abs(boxH*Math.cos(rad))+Math.abs(boxW*Math.sin(rad));
   const scale=Math.min(1,boxW/w,boxH/h);
   preview.style.setProperty('transform','rotate('+angleDraft+'deg) scale('+scale+')','important');preview.style.setProperty('transform-origin','center','important');
  }else preview.style.removeProperty('transform');
  angleGrid.hidden=false;
  syncActions();
 }
 let quad=null;
 const cornerHandles=Array.from(cornerOverlay.querySelectorAll('button'));
 function hideCorners(){cornerOverlay.hidden=true;quad=null;}
 function paintCorners(){
  if(!quad||cornerOverlay.hidden||!documentStage)return;
  const outer=documentStage.getBoundingClientRect(),box=preview.getBoundingClientRect(),iw=preview.naturalWidth,ih=preview.naturalHeight;
  if(!box.width||!box.height||!iw||!ih)return;
  const k=Math.min(box.width/iw,box.height/ih),w=iw*k,h=ih*k;
  Object.assign(cornerOverlay.style,{left:box.left-outer.left+(box.width-w)/2+'px',top:box.top-outer.top+(box.height-h)/2+'px',width:w+'px',height:h+'px'});
  cornerOverlay.querySelector('polygon').setAttribute('points',quad.map(p=>p.x*1000+','+p.y*1000).join(' '));
  cornerOverlay.dataset.valid=String(window.SEYVEO_SCAN_AUTO?.validCorners?.(quad)===true);
  cornerHandles.forEach((button,i)=>{button.style.left=quad[i].x*100+'%';button.style.top=quad[i].y*100+'%'});
 }
 function moveCorner(index,x,y){if(!quad)return;quad[index]={x:Math.max(0,Math.min(1,x)),y:Math.max(0,Math.min(1,y))};paintCorners()}
 cornerHandles.forEach((handle,index)=>{
  let pointer=null;
  handle.addEventListener('pointerdown',event=>{event.preventDefault();pointer=event.pointerId;try{handle.setPointerCapture(pointer)}catch{}});
  handle.addEventListener('pointermove',event=>{if(pointer!==event.pointerId)return;const r=cornerOverlay.getBoundingClientRect();if(r.width&&r.height)moveCorner(index,(event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height)});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(name,()=>{pointer=null});
  handle.addEventListener('keydown',event=>{if(!quad)return;const delta={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.01],ArrowDown:[0,.01]}[event.key];if(!delta)return;event.preventDefault();moveCorner(index,quad[index].x+delta[0],quad[index].y+delta[1])});
 });
 function showCorners(){
  if(!selected||running||busy||scanPreparing||!documentStage)return;
  scanView?.reset({silent:true});clearAngle();
  try{quad=window.SEYVEO_SCAN_AUTO?.estimate?.(preview)||null;}catch{quad=null}
  quad=quad||[{x:.02,y:.02},{x:.98,y:.02},{x:.98,y:.98},{x:.02,y:.98}];
  cornerOverlay.hidden=false;mode='crop';panel.replaceChildren();panel.dataset.mode='corners';panel.hidden=false;
  const hint=document.createElement('p');hint.textContent='Подвиньте четыре угла к краям листа.';hint.className='sv-scan-corner-hint';panel.append(hint);
  const footer=group('sv-scan-edit-footer');choose('Отмена',()=>{hideCorners();closeScanTools()},'',footer);const apply=choose('Выровнять',()=>void applyCorners(),'',footer);apply.classList.add('sv-scan-edit-primary');
  requestAnimationFrame(paintCorners);syncActions();
 }
 async function applyCorners(){
  if(!quad||busy||running||!selected)return;
  const corners=quad.map(p=>({...p}));
  if(!window.SEYVEO_SCAN_AUTO?.validCorners?.(corners)){message('Углы пересекаются или область слишком мала. Поправьте границы.');return;}
  const token=session,source=selected;busy=true;syncTools();
  try{
   const result=await window.SEYVEO_SCAN_AUTO.process(source,{corners});
   if(!dialog.open||token!==session||source!==selected)return;
   if(!result?.corrected){message('Не удалось выровнять эти границы. Снимок не изменён.');return;}
   scanCorrected=result.file;viewMode='auto';setRaster(result.file);hideCorners();closeScanTools();message('Документ выровнен.');
  }finally{if(token===session){busy=false;syncActions();}}
 }
 scanView=window.SEYVEO_SCAN_VIEW?.create({stage:documentStage,image:preview,
  enabled:()=>!!(selected&&dialog.open&&dialog.dataset.step==='photo'&&!dialog.hasAttribute('data-scan-reading-text')&&!quad&&!angleDraft&&!busy&&!scanPreparing&&!exportBusy&&(!running||backgroundRunning)),
  canCommit:()=>!savedScan&&!editingScanText,
  onSwipe:direction=>{if(batchMode()&&!pageBlocked())switchPage(activePage+direction);},
  onDraft:()=>syncActions(),
  onApply:degrees=>{interruptBackground();clearAngle();clearBrightness();void raster({angle:degrees});}
 });
 window.addEventListener('resize',paintCorners);preview.addEventListener('load',paintCorners);if(window.ResizeObserver&&documentStage)new ResizeObserver(paintCorners).observe(documentStage);
 function closeScanTools(){hideCorners();if(scanView?.pending())scanView.reset({silent:true});clearAngle();clearBrightness();mode='';panel.hidden=true;panel.replaceChildren();delete panel.dataset.mode;syncActions();}
 function openTool(next){
  if(busy||running&&!backgroundRunning||scanPreparing)return;
  interruptBackground();hideCorners();if(next==='crop'||scanView?.pending())scanView?.reset({silent:true});clearAngle();clearBrightness();closeMenu();clearPrepared();
  mode=mode===next?'':next;panel.replaceChildren();panel.hidden=!mode;panel.dataset.mode=mode;
  if(mode==='filter'){
   choose('Авто',()=>{viewMode='auto';if(scanCorrected){setRaster(scanCorrected);message('Автоматическая обработка документа.');}else void autoStraighten({improve:true});},'<path d="M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M7 12l3 3 7-7"/>');
   choose('Оригинал',()=>{viewMode='original';setRaster(scanSource);message('Исходная фотография.');},'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 16l5-5 4 4 3-3 4 4"/>');
   choose('Цветной',()=>{viewMode='color';void raster({filter:'color'})},'<circle cx="9" cy="9" r="5"/><circle cx="15" cy="9" r="5"/><circle cx="12" cy="15" r="5"/>');
   choose('Чёрно-белый',()=>{viewMode='bw';void raster({filter:'bw'})},'<circle cx="12" cy="12" r="9"/><path d="M12 3v18" stroke-width="2"/><path d="M12 3a9 9 0 0 1 0 18" fill="currentColor"/>');
   panel.lastElementChild.querySelector('span').textContent='Ч/б';
   Array.from(panel.children).forEach((el,i)=>el.dataset.scanView=['auto','original','color','bw'][i]);
  }else if(mode==='adjust'){
   const field=document.createElement('label');field.className='sv-scan-adjust-field sv-scan-bright-field';
   const label=document.createElement('span');label.textContent='Яркость';
   const range=document.createElement('input');range.type='range';range.min='-100';range.max='100';range.value='0';range.setAttribute('aria-label','Яркость');
   const number=document.createElement('output');number.textContent='0';
   let applied=0;const base=selected,originalFilter=selected===filterOutput?filterBase:null;
   const updateRange=()=>{const v=Number(range.value);number.textContent=v>0?'+'+v:String(v);range.style.setProperty('--sv-scan-progress',((v+100)/2)+'%');range.setAttribute('aria-valuetext',number.textContent);brightnessDraft=v!==applied;preview.style.setProperty('filter','brightness('+Math.pow(2,(v-applied)/100)+')','important');syncActions();};
   const commit=async()=>{const v=Number(range.value);if(v===applied){clearBrightness();syncActions();return;}
    if(v===0){setRaster(base);applied=0;if(originalFilter){filterBase=originalFilter;filterOutput=selected;}clearBrightness();syncActions();message('Яркость сброшена.');return;}
    const success=await raster({adjust:'exposure',value:v,sourceBase:base});
    if(success){applied=v;if(originalFilter){filterBase=originalFilter;filterOutput=selected;}}
    else{range.value=String(applied);number.textContent=String(applied);range.style.setProperty('--sv-scan-progress',((applied+100)/2)+'%');}
    clearBrightness();syncActions();
   };
   range.addEventListener('input',updateRange);range.addEventListener('change',()=>void commit());
   range.style.setProperty('--sv-scan-progress','50%');range.setAttribute('aria-valuetext','0');
   field.append(label,number,range);panel.append(field);
   const reset=choose('Сброс',()=>{range.value='0';updateRange();void commit();});reset.classList.add('sv-scan-bright-reset');
  }else if(mode==='crop'){
   const main=group('sv-scan-edit-main');
   choose('Автовыравнивание',()=>void autoStraighten(),'<path d="M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M7 12l3 3 7-7"/>',main);
   main.firstElementChild.querySelector('span').textContent='Авто';
   choose('Границы',showCorners,'<path d="M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M8 8h8v8H8z"/>',main);
   main.lastElementChild.querySelector('span').textContent='Углы';
   const angle=document.createElement('label');angle.className='sv-scan-adjust-field sv-scan-angle-field';
   const label=document.createElement('span');label.textContent='Наклон страницы';
   const value=document.createElement('output');value.id='svScanAngleValue';value.textContent='0°';
   const range=document.createElement('input');range.id='svScanAngle';range.type='range';range.min='-20';range.max='20';range.step='.2';range.value='0';range.setAttribute('aria-label','Наклон страницы');
   const ticks=document.createElement('div');ticks.className='sv-scan-angle-ticks';ticks.setAttribute('aria-hidden','true');ticks.innerHTML='<span>−20°</span><span>0°</span><span>+20°</span>';
   angle.append(label,value,range);panel.append(angle);
   const update=()=>{const v=Number(range.value);value.textContent=(v>0?'+':'')+String(Math.round(v*10)/10)+'°';range.style.setProperty('--sv-scan-progress',((v+20)/40*100)+'%');range.setAttribute('aria-valuetext',value.textContent);previewAngle(v);};
   range.addEventListener('input',update);range.style.setProperty('--sv-scan-progress','50%');range.setAttribute('aria-valuetext','0°');
   const controls=group('sv-scan-edit-rotate');
   choose('90°',()=>{clearAngle();void raster({rotate:-90});},'<path d="M7 7 3 10l4 4M3 10h10a5 5 0 1 1-5 5"/>',controls).setAttribute('aria-label','Повернуть влево на 90 градусов');
   choose('90°',()=>{clearAngle();void raster({rotate:90});},'<path d="m17 7 4 3-4 4m4-4H11a5 5 0 1 0 5 5"/>',controls).setAttribute('aria-label','Повернуть вправо на 90 градусов');
   const aspect=document.createElement('select');aspect.setAttribute('aria-label','Формат страницы PDF');aspect.className='sv-scan-format-choice';
   for(const [key,f] of Object.entries(pageFormats)){const option=document.createElement('option');option.textContent=f.label;option.value=key;aspect.append(option)}
   aspect.value=pageFormat;
   aspect.addEventListener('change',()=>{if(!pageFormats[aspect.value])return;pageFormat=aspect.value;dirtyBatch();clearPrepared();syncActions();message('Формат страницы '+pageFormats[pageFormat].label+'. Снимок не обрезается.');});controls.append(aspect);
   const apply=choose('Применить',()=>{const v=angleDraft;if(v)void raster({angle:v});},'',controls);apply.querySelector('span').textContent='✓';apply.id='svScanApplyAngle';apply.classList.add('sv-scan-edit-primary');apply.disabled=true;
  }
  syncActions();
 }
 async function autoStraighten({improve=false}={}){
  if(!selected||running||busy||scanPreparing||savedScan)return;
  clearAngle();const token=session,source=selected;busy=true;syncActions();message('Выравниваем страницу…');
  try{
   const input=scanSource||source;
   const result=await window.SEYVEO_SCAN_AUTO?.process(input);
   if(token!==session||!dialog.open||selected!==source)return;
   if(!result?.corrected){
    if(improve){busy=false;await raster({filter:'color'});return;}
    message('Надёжные границы не найдены. Задайте наклон или четыре угла.');return;
   }
   scanCorrected=result.file;setRaster(result.file);message(!result.boundsFound?'Наклон исправлен, но границы листа не найдены. Проверьте четыре угла.':result.refined?'Наклон строк исправлен. Проверьте снимок.':result.trimmed?'Страница выровнена, лишние поля убраны.':'Страница выровнена.');
  }catch{if(token===session)message('Не удалось выровнять. Снимок не изменён.');}
  finally{if(token===session){busy=false;syncActions();}}
 }
 function rotationSize(w,h,degrees){
  const rad=degrees*Math.PI/180;
  return {w:Math.max(1,Math.ceil(Math.abs(w*Math.cos(rad))+Math.abs(h*Math.sin(rad))-1e-8)),h:Math.max(1,Math.ceil(Math.abs(h*Math.cos(rad))+Math.abs(w*Math.sin(rad))-1e-8))};
 }
 async function raster(options){
  if(busy||running||scanPreparing||!selected||savedScan)return;
  busy=true;syncTools();const token=session,source=selected;
  const filtering=['color','bw','document','gray'].includes(options.filter),base=options.sourceBase||(filtering?(source===filterOutput&&filterBase?filterBase:source):source);
  try{
   let canvas=await sourceCanvas(false,base);
   if(token!==session||!dialog.open||selected!==source)return;
   if(options.rotate||options.angle||options.ratio){
    const out=document.createElement('canvas'),w=canvas.width,h=canvas.height;
    if(options.rotate||options.angle){const degrees=Number(options.rotate||options.angle),size=rotationSize(w,h,degrees);out.width=size.w;out.height=size.h;const ctx=out.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);ctx.translate(out.width/2,out.height/2);ctx.rotate(degrees*Math.PI/180);ctx.drawImage(canvas,-w/2,-h/2);}
    else{const r=options.ratio,cw=Math.max(1,Math.min(w,Math.round(h*r))),ch=Math.max(1,Math.min(h,Math.round(w/r)));out.width=cw;out.height=ch;out.getContext('2d').drawImage(canvas,(w-cw)/2,(h-ch)/2,cw,ch,0,0,cw,ch);}
    canvas=out;
   }else if((options.filter==='document'||options.filter==='color')&&window.SEYVEO_SCAN_QUALITY){
    window.SEYVEO_SCAN_QUALITY.normalizeLight(canvas,{force:true});
   }else{
    const ctx=canvas.getContext('2d',{willReadFrequently:true}),img=ctx.getImageData(0,0,canvas.width,canvas.height),p=img.data;
    const v=(options.value||0)/100,key=options.adjust,sharp=key==='sharpness'?new Uint8ClampedArray(p):null,w=canvas.width,h=canvas.height;
    if(options.filter==='bw'&&window.SEYVEO_SCAN_QUALITY?.monochromePixels){window.SEYVEO_SCAN_QUALITY.monochromePixels(p,w,h);ctx.putImageData(img,0,0);}else{
    for(let i=0;i<p.length;i+=4){
     const l=.299*p[i]+.587*p[i+1]+.114*p[i+2];
     for(let c=0;c<3;c++){
      let x=p[i+c];
      if(options.filter==='gray')x=l;
      if(options.filter==='bw')x=l;
      if(options.filter==='color')x=(x-128)*1.12+137;
      if(key==='exposure')x*=Math.pow(2,v);
      if(key==='contrast')x=(x-128)*Math.pow(2,v)+128;
      if(key==='saturation')x=l+(x-l)*(1+v);
      if(key==='warmth')x+=v*(c===0?36:c===2?-36:0);
      if(key==='highlights')x+=v*65*Math.pow(l/255,2);
      if(key==='shadows')x+=v*65*Math.pow(1-l/255,2);
      if(sharp){const px=(i/4)%w,py=Math.floor(i/4/w);if(px>0&&px<w-1&&py>0&&py<h-1)x+=v*.6*(4*sharp[i+c]-sharp[i+c-4]-sharp[i+c+4]-sharp[i+c-w*4]-sharp[i+c+w*4]);}
      p[i+c]=x;
     }
    }
    ctx.putImageData(img,0,0);}
   }
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
   if(token!==session||!dialog.open||selected!==source)return;
   if(!blob)throw Error('JPEG encoding');
   setRaster(new File([blob],'scan-edited.jpg',{type:'image/jpeg'}),true,filtering||!!options.adjust);if(filtering){filterBase=base;filterOutput=selected;}message(options.angle?'Наклон страницы исправлен.':options.adjust==='exposure'?'Яркость изменена.':'Правка применена.');return true;
  }catch{if(token===session)message('Не удалось применить правку. Снимок не изменён.');}
  finally{if(token===session){busy=false;syncActions();}}
 }

 const OCR_PERMISSION='seyveo-local-ocr-consent-v1';
try{consented=localStorage.getItem(OCR_PERMISSION)==='yes';}catch{}
let savedScan=null,menuPage='root',exportBusy=false,outputIntent='',preparedFile=null,preparedURL='';
const consentBox=$('noteScanConsent'),keepLines=$('noteScanKeepLines');
 // Intelligent defaults: a fresh scan always aligns and recognizes locally.
 // Manual shutter mode is a temporary camera control, not a saved setting.
 const OCR_LANGUAGES=Object.freeze(['rus','eng']);
 let autoCapture=true;
 if(keepLines)keepLines.checked=true;
const toPaperButton=$('noteScanToPaper'),toTextButton=$('noteScanToText'),
 manualButton=$('noteScanManual');
 const saveRow=document.createElement('div');saveRow.id='svScanSaveRow';saveRow.hidden=true;manualButton.before(saveRow);
 const saveImageButton=document.createElement('button');saveImageButton.id='svScanSaveImage';saveImageButton.type='button';saveImageButton.hidden=true;saveImageButton.textContent='В Блокнот';saveRow.append(saveImageButton);saveImageButton.addEventListener('click',()=>void saveScanImage());
 const savePdfButton=document.createElement('button');savePdfButton.id='svScanSavePDF';savePdfButton.type='button';savePdfButton.hidden=true;const savePdfCaption=document.createElement('span'),savePdfLabel=document.createElement('span'),savePdfMeta=document.createElement('small');savePdfCaption.className='sv-scan-save-caption';savePdfMeta.className='sv-scan-save-meta';savePdfCaption.append(savePdfLabel,savePdfMeta);savePdfButton.append(savePdfCaption);saveRow.append(savePdfButton);savePdfButton.addEventListener('click',()=>void saveDocumentPDF());
// Saved scan actions reuse the original OCR and annotation handlers.
const more=document.createElement('button');
more.id='svScanMore';more.type='button';more.hidden=true;
more.className='sv-header-material-circle';
more.setAttribute('aria-label','Действия сканера');
more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls','svScanMenu');
more.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
const menu=document.createElement('div');
menu.id='svScanMenu';menu.className='sv-menu-surface';menu.hidden=true;
menu.setAttribute('role','group');menu.setAttribute('aria-label','Действия сканера');
function menuButton(label,path){
 const item=document.createElement('button');item.type='button';
 item.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg><span>'+label+'</span>';
 menu.append(item);return item;
}
const docIcon='<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>';
const imageIcon='<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m4 17 5-5 4 4 3-3 5 5"/>';
const arrowIcon='<path d="m14 6-6 6 6 6"/>';
const shareIcon='<path d="M12 15V3m-4 4 4-4 4 4M7 9H4v12h16V9h-3"/>';


const menuRetry=menuButton('Распознать текст','<path d="M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M8 9h8M8 12h8M8 15h5"/>');
const menuEdit=menuButton('Редактировать текст',docIcon);
 const wordIcon='<path d="M5 3h10l4 4v14H5zM15 3v5h4"/><path d="m7.8 11 1.7 6 2.5-4.3 2.5 4.3 1.7-6"/>';
 const menuWord=menuButton('Редактировать в Word',wordIcon);menuWord.addEventListener('click',()=>void editScanInWord());
const menuSaveImage=menuButton('Сохранить скан',docIcon);
const menuSource=menuButton('К снимку',imageIcon);menuSource.addEventListener('click',()=>{closeMenu();const low=dialog.dataset.ocrLow==='true';setStep('photo');showDocument(false);if(low)dialog.dataset.ocrLow='true';syncActions();message('Проверьте границы и качество снимка.');});
const menuMarkup=menuButton('Разметка','<path d="m4 20 4-1 12-12-3-3L5 16zM14 7l3 3"/>');
const lineSetting=keepLines?.closest('label');
if(lineSetting)lineSetting.remove();
const caption=dialog.querySelector('.paper-scan-caption');const layoutRow=document.createElement('div');layoutRow.id='svScanLayoutRow';layoutRow.hidden=true;if(caption){caption.before(layoutRow);layoutRow.append(caption);}
menuRetry.addEventListener('click',()=>{closeMenu();button.click()});
menuEdit.addEventListener('click',()=>{closeMenu();if(documentTarget)openTextEditor();else openSharedEditor(null)});
menuSaveImage.addEventListener('click',()=>{closeMenu();void saveScanImage()});
menuMarkup.addEventListener('click',()=>{closeMenu();toPaper()});
const menuShare=menuButton('Поделиться',shareIcon);
const menuPrint=menuButton('Печать','<path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-4a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v4a2 2 0 0 1-2 2h-2M7 14h10v7H7zM17 11h1"/>');

const menuDelete=menuButton('Удалить скан','<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>');
menuDelete.dataset.scanDanger='true';
menuDelete.addEventListener('click',()=>void deleteCurrentScan());
const menuBack=menuButton('Назад',arrowIcon);
const outWord=menuButton('Word (.docx)',docIcon);
const outPdf=menuButton('PDF',docIcon);
const outSearchPDF=menuButton('PDF с поиском по тексту',docIcon);
const outJpeg=menuButton('Фото (JPEG)',imageIcon);
const outTxt=menuButton('Текст (TXT)',docIcon);
const outTextPDF=menuButton('PDF',docIcon);
const groups={root:[menuRetry,menuSource,menuEdit,menuWord,menuSaveImage,menuMarkup,menuShare,menuPrint,menuDelete],share:[menuBack,outTextPDF,outPdf,outSearchPDF,outWord,outJpeg,outTxt]};
for(const node of new Set([...groups.root,...groups.share]))menu.append(node);
const prepared=document.createElement('div');prepared.id='svScanPrepared';prepared.className='sv-menu-surface';prepared.hidden=true;
const preparedName=document.createElement('strong');const preparedAction=document.createElement('button');preparedAction.type='button';
const preparedCancel=document.createElement('button');preparedCancel.type='button';preparedCancel.setAttribute('aria-label','Закрыть');preparedCancel.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
const preparedArchive=document.createElement('button');preparedArchive.type='button';preparedArchive.innerHTML='<span>В архив документов</span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="8" width="16" height="13" rx="2"/><rect x="3" y="3" width="18" height="5" rx="1"/><path d="M10 12h4"/></svg>';
const preparedDownload=document.createElement('button');preparedDownload.type='button';preparedDownload.innerHTML='<span>Сохранить в файлы</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/></svg>';preparedDownload.addEventListener('click',()=>downloadPrepared());
const preparedDestinations=document.createElement('div');preparedDestinations.id='svScanShareDestinations';
function destination(label,icon,callback){
 const node=document.createElement('button');node.type='button';
 node.innerHTML='<span>'+label+'</span><svg viewBox="0 0 24 24" aria-hidden="true">'+icon+'</svg>';
 node.addEventListener('click',callback);return node;
}
const chatIcon='<path d="M20 11.5a8 8 0 0 1-8 8H5l1.5-4A8 8 0 1 1 20 11.5Z"/>';
const familyIcon='<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 14a5 5 0 0 1 5 5v1"/>';
const mailIcon='<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>';
const workChoice=destination('Рабочий чат',chatIcon,chooseWorkRoom);
const familyChoice=destination('Семейный чат',familyIcon,()=>sendDraft('family'));
const mailChoice=destination('Почта',mailIcon,()=>sendDraft('mail'));
const roomList=document.createElement('div');roomList.id='svScanShareRooms';roomList.hidden=true;
const backRooms=destination('Назад',arrowIcon,()=>showShareDestinations());
preparedDestinations.append(workChoice,familyChoice,mailChoice);
const preparedFormats=document.createElement('button');preparedFormats.type='button';preparedFormats.innerHTML='<span>Другой формат</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
preparedFormats.addEventListener('click',event=>{
 event.stopPropagation();clearPrepared();page('share');menu.hidden=false;more.setAttribute('aria-expanded','true');
});
const preparedHead=document.createElement('div');preparedHead.className='sv-scan-share-head';preparedHead.append(preparedName,preparedCancel);
prepared.append(preparedHead,preparedAction,preparedDestinations,roomList,preparedDownload,preparedArchive,preparedFormats);dialog.append(prepared);
function showShareDestinations(){
 roomList.hidden=true;roomList.replaceChildren();
 const nativeShare=canShareFile(preparedFile),internal=prepared.dataset.mode==='internal';
 preparedDestinations.hidden=!internal;preparedDownload.hidden=!internal&&nativeShare;preparedArchive.hidden=!internal;preparedFormats.hidden=!internal;
 preparedAction.hidden=internal||!nativeShare;
 workChoice.hidden=!window.SEYVEO_BUSINESS_COMMAND?.prepareSharedFile||!(window.SEYVEO_BUSINESS_COMMAND.listRooms?.()||[]).some(r=>r.id!=='dm-sayvi');
 familyChoice.hidden=documentTarget?.area==='business'||!window.SEYVEO_FAMILY_CHAT?.prepareSharedFile;
 mailChoice.hidden=!window.SEYVEO_SAYVI_SURFACES?.prepareSharedMail;
}
function chooseWorkRoom(){
 if(!preparedFile||exportBusy)return;
 const rooms=(window.SEYVEO_BUSINESS_COMMAND?.listRooms?.()||[]).filter(r=>r.id!=='dm-sayvi');
 if(!rooms.length){message('Нет доступных рабочих чатов.');return;}
 roomList.replaceChildren(backRooms);
 for(const room of rooms){
  const choice=destination('',chatIcon,()=>sendDraft('work',room.id));
  choice.querySelector('span').textContent=room.label;
  roomList.append(choice);
 }
 preparedDestinations.hidden=true;preparedAction.hidden=true;preparedDownload.hidden=true;preparedArchive.hidden=true;preparedFormats.hidden=true;roomList.hidden=false;backRooms.focus({preventScroll:true});
}
async function sendDraft(target,room){
 if(!preparedFile||exportBusy)return;
 const file=preparedFile;exportBusy=true;syncMenu();
 for(const item of prepared.querySelectorAll('button'))item.disabled=true;
 try{
  let ok=false;
  if(target==='work')ok=window.SEYVEO_BUSINESS_COMMAND?.prepareSharedFile?.(room,file);
  else if(target==='family')ok=window.SEYVEO_FAMILY_CHAT?.prepareSharedFile?.(file);
  else if(target==='mail')ok=await window.SEYVEO_SAYVI_SURFACES?.prepareSharedMail?.(file);
  if(!ok){message('Не удалось прикрепить файл. Можно сохранить его или выбрать другое приложение.');return;}
  leavingForDocs=true;dialog.close();
 }catch{message('Не удалось открыть черновик. Файл остаётся доступен.');}
 finally{exportBusy=false;for(const item of prepared.querySelectorAll('button'))item.disabled=false;syncMenu();}
}
let editStartText='',knownScanText=null;
const formattedRead=document.createElement('div');formattedRead.id='svScanFormattedRead';formattedRead.hidden=true;formattedRead.tabIndex=0;formattedRead.setAttribute('role','button');formattedRead.setAttribute('aria-label','Открыть редактор документа');text.after(formattedRead);
function readableText(){return typeof savedScan?.scanText==='string'?savedScan.scanText:knownScanText;}
function showDocument(useText){
 const value=readableText(),visible=!!useText&&typeof value==='string';
 if(visible)scanView?.reset({silent:true});dialog.toggleAttribute('data-scan-reading-text',visible);
 if(visible)text.value=value;
 const html=visible&&savedScan?.scanRichHtml?window.SEYVEO_NOTE_RICH?.safeHTML?.(savedScan.scanRichHtml)||'':'';
 formattedRead.hidden=!html;formattedRead.innerHTML=html;
 dialog.toggleAttribute('data-scan-formatted-read',!!html);
}
const textDone=document.createElement('button');textDone.type='button';textDone.id='svScanTextDone';textDone.hidden=true;textDone.setAttribute('aria-label','Сохранить текст');
textDone.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.3l4.3 4.3 8.7-9.2"/></svg>';
textDone.addEventListener('click',()=>{if(!finishPageText(true))void saveScanText();});dialog.append(textDone);
const textExport=document.createElement('button');textExport.id='svScanTextExport';textExport.type='button';textExport.hidden=true;
$('noteScanText').insertAdjacentElement('afterend',textExport);
function clearPrepared(){
 prepared.hidden=true;preparedFile=null;
 if(preparedURL){URL.revokeObjectURL(preparedURL);preparedURL='';}
}
function page(name){
 menuPage=name;
 for(const node of new Set(Object.values(groups).flat()))node.hidden=!groups[name].includes(node);
 syncMenu();
}
function fileBase(){return ($('noteScanTitle').textContent||'Скан').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim().slice(0,100)||'Скан';}
async function sourceCanvas(withMarks=false,file=selected){
 if(withMarks&&savedScan?.paper&&(savedScan.paper.strokes?.length||savedScan.paper.texts?.length)){
  const api=window.SEYVEO_PAPER;if(!api?.scanAnnotationImage)throw Error('Экспорт пометок недоступен.');
  return api.scanAnnotationImage(savedScan,file);
 }
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Не удалось открыть изображение.'));image.src=url;});
  const factor=Math.min(1,3000/Math.max(image.naturalWidth,image.naturalHeight),Math.sqrt(6_000_000/(image.naturalWidth*image.naturalHeight)));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*factor));canvas.height=Math.max(1,Math.round(image.naturalHeight*factor));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas;
 }finally{URL.revokeObjectURL(url);}
}
function canvasJpeg(canvas){
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Не удалось подготовить фото.')),'image/jpeg',.92));
}
function canShareFile(file){
 try{return !!(file&&navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]})));}catch{return false;}
}
function showPreparedFile(file,preferNative=false){
 clearPrepared();preparedFile=file;preparedName.textContent=file.name;
 prepared.dataset.mode=preferNative?'fallback':'internal';
 showShareDestinations();
 preparedAction.innerHTML='<span>Поделиться</span><svg viewBox="0 0 24 24" aria-hidden="true">'+shareIcon+'</svg>';preparedAction.dataset.share='true';
 prepared.hidden=false;
 const first=preparedDestinations.hidden?null:Array.from(preparedDestinations.children).find(n=>!n.hidden);
 (preferNative&&!preparedAction.hidden?preparedAction:first||(preparedAction.hidden?preparedDownload:preparedAction)).focus({preventScroll:true});
 message('');
}
function showPrepared(blob,extension,share){
 const file=new File([blob],fileBase()+'.'+extension,{type:blob.type});
 if(share&&nativeShareFile(file))return;
 showPreparedFile(file,share);
}
// Prebuild the default PDF before the user taps Share. Safari requires a
// fresh user gesture for its native share sheet, not a delayed synthetic click.
let shareCache=null,nativeSharing=false;
function shareSnapshot(){
 return {file:selected,note:savedScan,text:text.value,title:fileBase(),format:pageFormat,isText:dialog.hasAttribute('data-scan-reading-text'),revision:batchRevision,pages:batchPageSnapshot()};
}
function sameShare(a,b){
 return !!a&&a.file===b.file&&a.note===b.note&&a.text===b.text&&a.title===b.title&&a.format===b.format&&a.isText===b.isText&&a.revision===b.revision;
}
function textShareBlob(snapshot){
 if(snapshot.isText&&snapshot.text.trim()&&window.SEYVEO_DOCS_STUDIO?.textPdf)
  return window.SEYVEO_DOCS_STUDIO.textPdf(snapshot.text);
 return null;
}
 async function combinedPDF(pages,{withMarks=false,maxBytes=19*1024*1024}={}){
  const exporter=window.SEYVEO_DOCS_EXPORT;if(!exporter?.pdfFromJpegs)throw Error('Экспорт PDF недоступен.');
  const result=[],budget=Math.floor((maxBytes-80000)/pages.length);
  for(const p of pages){
   if(!p.file)throw Error('Страница документа недоступна.');
   const canvas=await sourceCanvas(withMarks&&pages.length===1,p.file);let jpeg=await canvasJpeg(canvas);
   for(const quality of [.84,.74,.64,.54]){
    if(jpeg.size<=budget)break;
    jpeg=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Не удалось подготовить страницу.')),'image/jpeg',quality));
   }
   if(jpeg.size>budget)throw Error('Документ слишком большой. Разделите его на два PDF; все страницы сохранены в редакторе.');
   result.push(pdfPage(canvas,new Uint8Array(await jpeg.arrayBuffer()),p.format));
   // Release the backing canvas between pages on memory-constrained phones.
   canvas.width=canvas.height=1;
  }
  return exporter.pdfFromJpegs(result);
 }
function warmSharePDF(){
 if(!selected||!dialog.open||running||editingScanText)return null;
 const snapshot=shareSnapshot();
 if(sameShare(shareCache?.snapshot,snapshot))return shareCache;
 const entry={snapshot,file:null,promise:null};shareCache=entry;
 entry.promise=(async()=>{
  const blob=textShareBlob(snapshot);
  if(blob)return new File([blob],snapshot.title+'.pdf',{type:'application/pdf'});
  const pdf=await combinedPDF(snapshot.pages,{withMarks:!!snapshot.note});
  if(!pdf)throw Error('Экспорт PDF недоступен.');
  return new File([pdf],snapshot.title+'.pdf',{type:'application/pdf'});
 })().then(file=>{entry.file=file;return file;}).catch(()=>{if(shareCache===entry)shareCache=null;return null;});
 return entry;
}
function nativeShareFile(file){
 if(!canShareFile(file)||nativeSharing)return false;
 const snapshot=shareSnapshot();
 const fallback=error=>{
  if(error?.name==='AbortError')return;
  if(dialog.open&&sameShare(snapshot,shareSnapshot())){
   showPreparedFile(file,true);
   message('Нажмите «Поделиться» или сохраните файл.');
  }
 };
 nativeSharing=true;
 try{
  Promise.resolve(navigator.share({files:[file]})).catch(fallback).finally(()=>{nativeSharing=false;});
 }catch(error){nativeSharing=false;fallback(error);}
 return true;
}
function shareDocument(useNative=true){
 if(!selected||running||exportBusy||nativeSharing||angleDraft||brightnessDraft||scanView?.pending())return;
 closeMenu(true);clearPrepared();
 const snapshot=shareSnapshot();
 let entry=sameShare(shareCache?.snapshot,snapshot)?shareCache:null;
 // A text PDF can be created synchronously in the same click handler.
 if(!entry?.file){
  try{const blob=textShareBlob(snapshot);if(blob){entry={snapshot,file:new File([blob],snapshot.title+'.pdf',{type:'application/pdf'})};shareCache=entry;}}catch{}
 }
 if(entry?.file){
  if(!useNative||!nativeShareFile(entry.file))showPreparedFile(entry.file,useNative);
  return;
 }
 entry=entry||warmSharePDF();
 if(!entry?.promise){message('Не удалось подготовить PDF.');return;}
 exportBusy=true;syncMenu();message('Подготавливаю PDF…');
 entry.promise.then(file=>{
  if(!dialog.open||!sameShare(snapshot,shareSnapshot()))return;
  if(!file){message('Не удалось подготовить PDF.');return;}
  if(useNative&&(!navigator.userActivation||navigator.userActivation.isActive)&&nativeShareFile(file))return;
  showPreparedFile(file,useNative);
 }).finally(()=>{exportBusy=false;syncMenu();});
}
function downloadPrepared(){
 if(!preparedFile)return;
 if(preparedURL)URL.revokeObjectURL(preparedURL);
 preparedURL=URL.createObjectURL(preparedFile);
 const a=document.createElement('a');a.href=preparedURL;a.download=preparedFile.name;document.body.append(a);a.click();a.remove();
}
preparedAction.addEventListener('click',()=>{
 if(!preparedFile)return;
 if(!nativeShareFile(preparedFile))downloadPrepared();
});
preparedCancel.addEventListener('click',clearPrepared);
function handoffToDocs(payload){
 const center=window.SEYVEO_DOCUMENT_CENTER;
 if(!center?.openScanWork?.(payload)){message('Не удалось открыть Документы. Скан остаётся здесь.');return false;}
 leavingForDocs=true;dialog.close();return true;
}
preparedArchive.addEventListener('click',()=>{if(!preparedFile)return;if(documentTarget){void savePreparedToDocuments();return;}handoffToDocs({kind:'archive',file:preparedFile});});
 // A scanner opened from Documents never writes a Notebook record or silently
 // changes storage scope. The source screen supplies a fresh role/scope guard.
 async function savePDFToNotebook(){
  if(!selected||savedScan||scanPreparing||busy||exportBusy||running&&!backgroundRunning)return;
  const target=documentTarget;if(target&&(target.area!=='personal'||!validDocumentTarget(target)))return;
  const attachments=window.SEYVEO_NOTE_ATTACHMENTS;if(!attachments?.saveNewScannedPDF){message('Блокнот недоступен. Скан остаётся здесь.');return;}
  interruptBackground();const token=session,pages=batchPageSnapshot(),revision=batchRevision;
  const valid=()=>dialog.open&&session===token&&revision===batchRevision&&(!target||(target.area==='personal'&&validDocumentTarget(target)));
  exportBusy=true;syncActions();message('Сохраняем скан в Блокнот…');
  try{
   const blob=await combinedPDF(pages,{maxBytes:9.6*1024*1024});if(!valid())return;
   const title='Скан документа'+(pages.length>1?' · '+pages.length+' стр.':'');
   const recognized=pages.map(p=>p.text).filter(Boolean).join('\n\n');
   await attachments.saveNewScannedPDF(new File([blob],title+'.pdf',{type:'application/pdf'}),{title,text:recognized&&recognized.length<=8000?recognized:title,canSave:valid});
   if(valid()){message('Скан сохранён в Блокноте.');dialog.close();}
  }catch(error){if(valid())message(error?.message||'Не удалось сохранить скан.');}
  finally{exportBusy=false;syncActions();}
 }
 async function editScanInWord(){
  if(!selected||scanPreparing||busy||exportBusy||running)return;
  closeMenu(true);clearPrepared();const pages=batchPageSnapshot();
  const value=batchMode()?pages.map(p=>p.text.trim()).join('\n\n'):String(text.value||readableText()||'').trim();
  if(batchMode()&&pages.some(p=>!p.text.trim())){message('Распознайте и проверьте текст каждой страницы, затем откройте Word.');return;}
  if(!value){wordRequested=true;openTextEditor();syncActions();return;}
  if(value.length>12000){message('Для Word доступно до 12 000 знаков. Разделите документ на части.');return;}
  const target=documentTarget,token=session;
  const valid=()=>dialog.open&&session===token&&(!target||validDocumentTarget(target));
  if(!valid()){message('Рабочее пространство изменилось.');return;}
  exportBusy=true;syncActions();message('Открываем редактор Word…');
  try{
   const ok=await window.SEYVEO_DOCUMENT_CENTER?.openScannerWord?.({text:value,format:'docx',title:savedScan?.title||'Скан документа'},{scope:target?.area||'personal',canOpen:valid});
   if(!ok){if(valid())message('Не удалось открыть Word. Скан остаётся здесь.');return;}
   if(valid()){wordRequested=false;leavingForDocs=true;dialog.close();}
  }catch(error){if(valid())message(error?.message||'Не удалось открыть Word. Скан остаётся здесь.');}
  finally{exportBusy=false;syncActions();}
 }
 function validDocumentTarget(target=documentTarget){
  try{return !!target&&target===documentTarget&&target.canSave()===true&&!(target.area==='business'&&window.SEYVEO_PREVIEW?.isEmployee?.()===true);}catch{return false;}
 }
 async function savePreparedToDocuments(){
  const target=documentTarget,file=preparedFile,token=session;
  if(!file||exportBusy||!validDocumentTarget(target)){message('Рабочее пространство изменилось. Файл остаётся здесь.');return;}
  exportBusy=true;syncActions();
  try{
   const id=await window.SEYVEO_DOCUMENT_FILES?.save(target.area,file,'scan',{text:batchPageSnapshot().map(p=>p.text).filter(Boolean).join('\n\n')});
   if(!id)throw Error('Не удалось сохранить файл.');
   if(dialog.open&&session===token&&target===documentTarget){target.onSaved?.(id);dialog.close();}
  }catch(error){if(dialog.open&&session===token)message(error?.message||'Файл не сохранён.');}
  finally{exportBusy=false;syncActions();}
 }
async function saveDocumentPDF(){
 if(!selected||scanPreparing||busy||exportBusy||pdfIsSaved()||running&&!backgroundRunning)return;
 const files=window.SEYVEO_DOCUMENT_FILES,exporter=window.SEYVEO_DOCS_EXPORT;
 if(!files?.save||!exporter?.pdfFromJpegs){message('Документы недоступны. Снимок остаётся здесь.');return;}
 const token=session,source=selected,scan=savedScan,revision=batchRevision,pages=batchPageSnapshot(),target=documentTarget;
  if(target&&!validDocumentTarget(target)){message('Рабочее пространство изменилось. Снимок остаётся здесь.');return;}
 exportBusy=true;syncActions();message(pages.length>1?'Собираем '+pages.length+' страниц в PDF…':'Создаём документ PDF…');
 try{
  const blob=await combinedPDF(pages,{withMarks:!!scan});
  if(!dialog.open||session!==token||source!==selected||revision!==batchRevision)return;
  const date=new Date(),dateName=date.toLocaleDateString('ru-RU').replaceAll('.','-'),clock=date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}).replace(':','-');
  const file=new File([blob],'Скан '+dateName+' '+clock+'.pdf',{type:'application/pdf'});
  if(target&&!validDocumentTarget(target))throw Error('Рабочее пространство изменилось. Снимок остаётся здесь.');
   const id=await files.save(target?target.area:'personal',file,'scan',{text:pages.map(p=>p.text).filter(Boolean).join('\n\n')});
  if(!id)throw Error('Документ не сохранился.');
  if(dialog.open&&source===selected&&revision===batchRevision){pdfSavedSource=source;batchSavedRevision=revision;message('PDF сохранён в разделе «Документы»'+(pages.length>1?' · '+pages.length+' стр.':'')+'.');if(target&&target===documentTarget){target.onSaved?.(id);dialog.close();}}
 }catch(error){if(dialog.open&&source===selected)message(error?.message||'Не удалось создать PDF. Снимок сохраняется в редакторе.');}
 finally{exportBusy=false;syncActions();}
}
async function saveScanImage(){
  if(documentTarget){if(documentTarget.area==='personal')void savePDFToNotebook();return;}
  if(batchMode()&&!intoOpenNote){void savePDFToNotebook();return;}
  if(!selected||savedScan||running&&!backgroundRunning||scanPreparing||busy||exportBusy)return;
 if(batchMode()){if(!intoOpenNote){void saveDocumentPDF();return;}const attachments=window.SEYVEO_NOTE_ATTACHMENTS;if(!attachments?.saveScannedPDF){message('Прикрепление PDF недоступно. Страницы остаются здесь.');return;}interruptBackground();const pages=batchPageSnapshot(),token=session;exportBusy=true;syncActions();message('Собираем страницы в PDF…');try{const blob=await combinedPDF(pages,{maxBytes:9.6*1024*1024});if(!dialog.open||token!==session)return;await attachments.saveScannedPDF(new File([blob],'Скан документа · '+pages.length+' стр.pdf',{type:'application/pdf'}));if(dialog.open&&token===session)dialog.close();}catch(e){if(dialog.open&&token===session)message(e?.message||'Не удалось прикрепить PDF. Страницы остаются здесь.');}finally{exportBusy=false;if(dialog.open)syncActions();}return;}
 if(backgroundRunning){session++;backgroundReady=false;}
 closeMenu();closeScanTools();
 if(!intoOpenNote){void saveScanText(false,{imageOnly:true});return;}
 const attachments=window.SEYVEO_NOTE_ATTACHMENTS;if(!attachments?.saveScannedPhoto){message('Не удалось открыть вложения Блокнота.');return;}
 const token=session;exportBusy=true;syncActions();
 try{
  const canvas=await sourceCanvas(),blob=await canvasJpeg(canvas);
  if(!dialog.open||token!==session)return;
  await attachments.saveScannedPhoto(new File([blob],'Скан документа.jpg',{type:'image/jpeg'}));
  if(dialog.open&&token===session)dialog.close();
 }catch(error){if(dialog.open&&token===session)message(error?.message||'Не удалось сохранить скан.');}
 finally{exportBusy=false;if(dialog.open)syncActions();}
}
async function saveScanText(openEditor=false,{imageOnly=false}={}){
  if(documentTarget){
   if(imageOnly){void saveDocumentPDF();return;}
   if(editingScanText){if(batchMode()){finishPageText(true);return;}text.blur();editingScanText=false;delete dialog.dataset.editScanText;outputIntent='';backgroundReady=false;dirtyBatch();setStep('photo');showDocument(false);syncActions();message('Текст проверен. Сохраните PDF или выберите формат отправки.');}
   else openTextEditor();
   return;
  }
  if(batchMode()){if(editingScanText)finishPageText(true);else if(imageOnly)void saveScanImage();return;}
 if((!editingScanText&&!openEditor&&!imageOnly)||!selected||(running&&!(imageOnly&&backgroundRunning))||exportBusy)return;
 const api=window.SEYVEO_NOTES_API;
 if(!api?.getNotes||!api?.putNotes){message('Блокнот недоступен.');return;}
 const value=imageOnly?'':text.value.slice(0,8000),token=session;
 exportBusy=true;syncActions();
 let storedSourceId=null,sourceWarning=false;
 try{
  let id=savedScan?.id;
  let list=api.getNotes();
  let updated;
  if(id){
   if(!list.some(n=>n.id===id))throw Error('Документ не найден.');
   updated=list.map(n=>n.id===id?{...n,scanText:value,scanImageOnly:false,updatedAt:Date.now()}:n);
  }else{
   const paper=window.SEYVEO_PAPER;
   if(!paper?.compressPhoto||!paper?.normalize)throw Error('Сохранение скана недоступно.');
   const photo=await paper.compressPhoto(selected);
   if(!dialog.open||session!==token)return;
   id=String(Date.now())+'-'+Math.random().toString(36).slice(2);
   try{if(await window.SEYVEO_NOTE_ATTACHMENTS?.saveScanSource?.(id,selected))storedSourceId=id;else sourceWarning=true;}catch{sourceWarning=true;}
   if(!dialog.open||session!==token){if(storedSourceId)await window.SEYVEO_NOTE_ATTACHMENTS?.deleteScanSource?.(storedSourceId).catch(()=>{});return;}
   list=api.getNotes();
   updated=[{id,title:'Скан документа',text:'Скан документа',noteKind:'art',scanDocument:true,...(imageOnly?{scanImageOnly:true}:{scanText:value}),paper:paper.normalize({photo,background:'light',pattern:'blank',strokes:[],texts:[]}),createdAt:Date.now()},...list];
  }
  let record={...updated.find(n=>n.id===id),scanDocument:true};
  const write=()=>api.putScanNote?api.putScanNote(record):{ok:api.putNotes(updated),reason:'storage'};
  let result=write();
  // A phone can hit the fixed localStorage quota even with free disk space.
  // If the full source is in IndexedDB, shrink only its preview and retry.
  if(!result.ok&&storedSourceId&&(result.reason==='quota'||result.reason==='storage')){
   for(const maxSide of [420,220,110]){
    let photo;try{photo=await window.SEYVEO_PAPER.compressPhoto(selected,{maxSide,maxBytes:maxSide===420?38000:maxSide===220?14000:5000});}catch{continue;}
    if(!dialog.open||session!==token)break;
    record={...record,paper:window.SEYVEO_PAPER.normalize({...record.paper,photo})};
    updated=updated.map(n=>n.id===id?record:n);result=write();if(result.ok)break;
   }
  }
  if(!result.ok){if(storedSourceId)await window.SEYVEO_NOTE_ATTACHMENTS?.deleteScanSource?.(storedSourceId).catch(()=>{});throw Error(result.reason==='limit'?'В Блокноте уже 100 записей. Сохраните PDF в Документы.':'Не удалось сохранить запись. Снимок открыт; можно сохранить PDF в Документы.');}
  savedScan=record;backgroundReady=false;if(imageOnly){text.value='';clearTextLayout();}dialog.dataset.savedScan='true';
  $('noteScanTitle').textContent=savedScan.title||'Скан документа';
  text.blur();editingScanText=false;delete dialog.dataset.editScanText;outputIntent='';setStep('photo');showDocument(!imageOnly);message(sourceWarning?'Сохранена компактная копия. Полное качество недоступно в хранилище устройства.':imageOnly?'Скан сохранён.':'');
  if(openEditor){exportBusy=false;openSharedEditor(null,{focus:false});}
 }catch(e){if(dialog.open&&session===token)message(e?.message||'Не удалось сохранить документ.');}
 finally{exportBusy=false;syncActions();}
}
function activateTextEditor(){
 if(batchMode())batchEditFlags={low:dialog.dataset.ocrLow==='true',failed:dialog.dataset.ocrFailed==='true'};
 pendingScanEdit=false;editingScanText=true;editStartText=text.value;dialog.dataset.editScanText='true';outputIntent='';
 setStep('edit');showDocument(false);syncActions();
}
function openTextEditor(){
 if(running||exportBusy)return;
 const known=typeof savedScan?.scanText==='string'?savedScan.scanText:window.SEYVEO_NOTEBOOK_SCREEN?.scanExampleText?.(savedScan);
 if(typeof known==='string'||text.value.trim()){
  if(typeof known==='string')text.value=known;
  activateTextEditor();message('');return;
 }
 pendingScanEdit=true;
 // Keep the original image in place during consent and recognition.
 if(dialog.dataset.step!=='photo')setStep('photo');
 button.click();
}
function requestText(intent){
 closeMenu(true);clearPrepared();outputIntent=intent;
 if(dialog.dataset.step==='edit'&&text.value.trim()){syncActions();return;}
 button.click();
}
async function prepareFormat(format,share=false){
 if(!selected||running||exportBusy||scanPreparing||angleDraft)return;
 if(batchMode()&&!['pdf','annotated'].includes(format)){message('Для нескольких страниц используйте общий PDF.');return;}
 closeMenu(true);clearPrepared();
 if(format==='searchpdf'&&!consented){message('Сначала разрешите распознавание текста.');button.click();return;}
 if(['docx','txt','textpdf'].includes(format)&&!text.value.trim()&&typeof savedScan?.scanText==='string')text.value=savedScan.scanText;
 if(['docx','txt','textpdf'].includes(format)&&!text.value.trim()){
  requestText(format+(share?'-share':''));return;
 }
 const token=session;exportBusy=true;syncMenu();
 try{
  let blob,ext=format;
  if(format==='docx'){
   if(!window.SEYVEO_DOCS_EXPORT?.docxFromText)throw Error('Экспорт Word недоступен.');
   blob=window.SEYVEO_DOCS_EXPORT.docxFromText(text.value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,''));
  }else if(format==='txt'){blob=new Blob([text.value],{type:'text/plain;charset=utf-8'});}
  else if(format==='textpdf'){if(!window.SEYVEO_DOCS_STUDIO?.textPdf)throw Error('Экспорт текста в PDF недоступен.');blob=window.SEYVEO_DOCS_STUDIO.textPdf(text.value);ext='pdf';}
  else if(format==='searchpdf'){
   message('Создаём PDF с текстовым слоем…');
   let worker=null;
   try{
    const lib=await loadEngine();if(token!==session||!dialog.open)return;
    worker=await window.SEYVEO_OCR_WORKER.create(lib,()=>{},{languages:OCR_LANGUAGES.slice()});
    if(token!==session||!dialog.open)return;
    const source=(savedScan?.paper?.strokes?.length||savedScan?.paper?.texts?.length)?await canvasJpeg(await sourceCanvas(true)):selected;
    const result=await window.SEYVEO_OCR_QUALITY.recognize(worker,source,{pdf:true,current:()=>token===session&&dialog.open,report:message});
    if(token!==session||!dialog.open)return;
    const bytes=result.result?.data?.pdf;
    if(!bytes?.byteLength||result.quality?.low)throw Error('Не удалось получить надёжный текстовый слой. Можно сохранить обычный PDF.');
    blob=new Blob([bytes],{type:'application/pdf'});ext='pdf';
   }finally{if(worker)try{await worker.terminate()}catch{}}
  }
  else if(format==='jpg'){blob=await canvasJpeg(await sourceCanvas(false));}
  else{blob=await combinedPDF(batchPageSnapshot(),{withMarks:format==='annotated'});ext='pdf';}
  if(dialog.open&&token===session)showPrepared(blob,ext,share);
 }catch(e){if(dialog.open&&token===session)message(e?.message||'Не удалось подготовить файл.');}
 finally{exportBusy=false;syncMenu();}
}
textExport.addEventListener('click',()=>{
 if(wordRequested){void editScanInWord();return;}
  const [format,share]=outputIntent.split('-');if(['docx','txt','textpdf'].includes(format))void prepareFormat(format,share==='share');
});
menuBack.addEventListener('click',()=>page('root'));


menuShare.addEventListener('click',()=>shareDocument(true));
menuPrint.addEventListener('click',()=>void printScan());
for(const [node,format] of [[outWord,'docx'],[outPdf,'pdf'],[outSearchPDF,'searchpdf'],[outTextPDF,'textpdf'],[outJpeg,'jpg'],[outTxt,'txt']])node.addEventListener('click',()=>{const share=menuPage==='share';const withMarks=format==='pdf'&&(savedScan?.paper?.strokes?.length||savedScan?.paper?.texts?.length);void prepareFormat(withMarks?'annotated':format,share);});
dialog.append(more,menu);
async function printScan(){
 if(!selected||running||exportBusy)return;
 closeMenu(true);clearPrepared();
 const win=window.open('','_blank');if(!win){message('Разрешите открытие окна для печати.');return;}
 const token=session,pages=batchPageSnapshot();exportBusy=true;syncMenu();
 try{
  win.opener=null;const d=win.document;d.title=fileBase();
  const paper=pageFormats[pageFormat],mm=paper?.mm;
  const landscape=preview.naturalWidth>preview.naturalHeight,printSize=mm?(landscape?mm[1]+'mm '+mm[0]+'mm':mm[0]+'mm '+mm[1]+'mm'):'auto',maxHeight=mm?Math.max(30,(landscape?mm[0]:mm[1])-28)+'mm':'260mm';
  const style=d.createElement('style');style.textContent='@page{size:'+printSize+';margin:14mm}body{margin:0;color:#171e29;font:12pt/1.5 system-ui,sans-serif}pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}img{display:block;max-width:100%;max-height:'+maxHeight+';margin:auto}@media print{button{display:none}}';d.head.append(style);
  const launch=d.createElement('button');launch.textContent='Печать';launch.addEventListener('click',()=>win.print());d.body.append(launch);
  if(dialog.hasAttribute('data-scan-reading-text')&&!(savedScan?.paper?.strokes?.length||savedScan?.paper?.texts?.length)){const pre=d.createElement('pre');pre.textContent=readableText()||'';d.body.append(pre);}
  else{for(let i=0;i<pages.length;i++){const c=await sourceCanvas(pages.length===1,pages[i].file);if(!dialog.open||token!==session){win.close();return;}const img=d.createElement('img');img.alt='Страница '+(i+1);img.src=c.toDataURL('image/jpeg',.92);if(i<pages.length-1)img.style.breakAfter='page';d.body.append(img);if(!img.complete)await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;});c.width=c.height=1;}}
  win.focus();win.print();
 }catch(e){try{win.close();}catch{}message('Не удалось подготовить печать.');}
 finally{exportBusy=false;syncMenu();}
}
function closeMenu(focus=false){
 menu.hidden=true;more.setAttribute('aria-expanded','false');
 menuPage='root';
 if(focus&&!more.hidden)more.focus({preventScroll:true});
}
function syncMenu(){
 syncTextLayout();
 const available=['pick','photo','edit'].includes(dialog.dataset.step);
 more.hidden=!available||!selected||editingScanText;if(more.hidden)closeMenu();
 const inEdit=dialog.dataset.step==='edit';
 const blocked=!selected||running||exportBusy||scanPreparing||!!angleDraft||brightnessDraft||!!scanView?.pending();
 textDone.hidden=!editingScanText;textDone.disabled=running||exportBusy;
 text.readOnly=running||exportBusy||dialog.hasAttribute('data-scan-reading-text');

 for(const node of new Set(Object.values(groups).flat())){node.hidden=!groups[menuPage].includes(node);node.disabled=blocked&&node!==menuBack;}
 if(menuPage==='root'){
  menuShare.hidden=menuPrint.hidden=menuDelete.hidden=!selected;menuDelete.disabled=blocked||scanPreparing||busy;
  menuRetry.hidden=!(selected&&(!editingScanText)&&(savedScan&&!text.value.trim()||dialog.dataset.ocrLow==='true'||dialog.dataset.ocrFailed==='true'));
  menuSource.hidden=!(selected&&inEdit);menuSaveImage.hidden=!(selected&&!savedScan&&inEdit);menuSaveImage.disabled=blocked||scanPreparing||busy;
  menuEdit.hidden=!(savedScan&&typeof readableText()==='string');
  menuMarkup.hidden=!(selected&&!intoOpenNote)||batchMode();menuWord.hidden=!selected||!!intoOpenNote;menuWord.disabled=blocked;
   if(documentTarget){menuMarkup.hidden=true;menuEdit.hidden=true;menuSaveImage.hidden=true;}
  menuDelete.querySelector('span').textContent=batchMode()?'Удалить страницу':'Удалить скан';
  menuRetry.querySelector('span').textContent=dialog.dataset.ocrFailed==='true'||dialog.dataset.ocrLow==='true'?'Повторить распознавание':'Распознать текст';
 }


 menu.dataset.page=menuPage;

 const hasMarks=!!(savedScan?.paper?.strokes?.length||savedScan?.paper?.texts?.length);
 const shareTextPDF=!!text.value.trim()&&dialog.hasAttribute('data-scan-reading-text')&&!hasMarks;
 outPdf.querySelector('span').textContent=hasMarks?'PDF с разметкой':'PDF';
 outTextPDF.hidden=menuPage!=='share'||!shareTextPDF;
 outPdf.hidden=menuPage!=='share'||shareTextPDF;outSearchPDF.hidden=menuPage!=='share'||!selected||batchMode();if(batchMode()){outWord.hidden=outTxt.hidden=outJpeg.hidden=outTextPDF.hidden=true;}
 const format=outputIntent.split('-')[0];
 textExport.hidden=!inEdit||(!wordRequested&&!['docx','txt','textpdf'].includes(format));
 textExport.disabled=blocked||!text.value.trim();
 textExport.textContent=wordRequested?'Редактировать в Word':(outputIntent.endsWith('-share')?'Подготовить для отправки: ':'Сохранить как ')+(format==='docx'?'Word (.docx)':format==='textpdf'?'PDF':'TXT');
}
more.addEventListener('click',()=>{
 if(consentBox&&!consentBox.hidden){consentBox.hidden=true;pendingScanEdit=false;more.focus({preventScroll:true});return;}
 if(!menu.hidden){closeMenu(true);return;}
 clearPrepared();closeScanTools();page('root');if(more.hidden)return;
 menu.hidden=false;more.setAttribute('aria-expanded','true');
 (menu.querySelector('button:not([hidden]):not(:disabled)')||more).focus({preventScroll:true});
});
dialog.addEventListener('click',event=>{
 if(!prepared.hidden&&!exportBusy&&!prepared.contains(event.target)&&!menu.contains(event.target)&&!more.contains(event.target))clearPrepared();
 if(!menu.hidden&&!menu.contains(event.target)&&!more.contains(event.target))closeMenu();
 if(consentBox&&!consentBox.hidden&&!consentBox.contains(event.target)&&!button.contains(event.target)&&!more.contains(event.target)&&!menu.contains(event.target)){
  consentBox.hidden=true;pendingScanEdit=false;
 }
});
dialog.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&consentBox&&!consentBox.hidden){
  event.preventDefault();event.stopPropagation();$('noteScanConsentNo').click();return;
 }
 if(event.key==='Escape'&&!prepared.hidden){event.preventDefault();event.stopPropagation();clearPrepared();return;}
 if(event.key==='Escape'&&!menu.hidden){event.preventDefault();event.stopPropagation();closeMenu(true);}
});

function setStep(step){
 // Three actual work stages, not transparent overlays or duplicate controls.
 if(step!=='photo')scanView?.reset({silent:true});dialog.dataset.step=step;
 delete dialog.dataset.scanError;delete dialog.dataset.ocrFailed;delete dialog.dataset.ocrLow;
 const guidance=dialog.querySelector(':scope > p:first-of-type');
 if(guidance)guidance.textContent=step==='photo'
  ?'Проверьте снимок, затем распознайте текст.'
  :'Снимите страницу — Сэйви поможет превратить её в текст.';
 if(manualButton)manualButton.hidden=true;
 syncMenu();syncTools();
}
function offerManual(){
 // Only offer manual entry when OCR couldn't find text or failed.
 if(manualButton)manualButton.hidden=false;
}
// Show only usable actions. OCR result remains editable, including manual text.
function syncActions(){
 const showSave=!!(selected&&dialog.dataset.step==='photo'&&!editingScanText);dialog.toggleAttribute('data-scan-batch',batchMode());
 const photoLabel=$('svScanLiveLaunch')?.querySelector('span'),galleryLabel=dialog.querySelector('label[for="noteScanGallery"] > span');
 if(photoLabel)photoLabel.textContent=selected&&!savedScan?'Переснять':'Сканировать';if(galleryLabel)galleryLabel.textContent=selected&&!savedScan?'Заменить фото':'Из галереи';
 saveRow.hidden=!showSave;
 savePdfButton.hidden=!showSave||intoOpenNote;savePdfButton.disabled=pdfIsSaved()||running&&!backgroundRunning||scanPreparing||busy||exportBusy||!!quad||!!angleDraft||brightnessDraft||!!scanView?.pending();savePdfLabel.textContent=pdfIsSaved()?'PDF сохранён':'В Документы · PDF';savePdfMeta.textContent=pdfIsSaved()?'':batchMode()?scanPages.length+' стр.':pageFormats[pageFormat].label;savePdfMeta.hidden=pdfIsSaved();savePdfButton.title='Сохранить PDF · '+pageFormats[pageFormat].label;
 saveImageButton.hidden=documentTarget?.area==='business'||!showSave||!!savedScan;saveImageButton.textContent=intoOpenNote?(batchMode()?'Прикрепить PDF · '+scanPages.length+' стр.':'Прикрепить скан'):'В Блокнот';
 saveImageButton.disabled=running&&!backgroundRunning||scanPreparing||busy||exportBusy||!!quad||!!angleDraft||brightnessDraft||!!scanView?.pending();
 button.disabled=!selected||running||scanPreparing||busy||exportBusy||!!quad||!!angleDraft||brightnessDraft||!!scanView?.pending();
 button.querySelector('span').textContent=backgroundRunning?'Распознаём текст…':(backgroundReady||documentTarget&&!savedScan&&text.value.trim())?(batchMode()?'Текст страницы':'Проверить текст'):(dialog.dataset.ocrFailed==='true'||dialog.dataset.ocrLow==='true')?'Повторить распознавание':'Распознать текст';
 originalToggle.hidden=!(scanSource&&scanCorrected&&!savedScan&&!running&&!scanPreparing&&dialog.dataset.step==='photo'&&!editingScanText);
 if(toPaperButton){toPaperButton.hidden=!!documentTarget;toPaperButton.disabled=!selected||running;}
  if(toTextButton){toTextButton.hidden=!!documentTarget;toTextButton.disabled=!text.value.trim()||running;}
 syncMenu();syncTools();refreshPageStrip();
}
/* Preserve OCR's real line breaks. Reject ONLY short, symbol-heavy phone
   status-bar garbage at the very start; never guess the meaning of a poem. */
function cleanPhoneHeader(value){
 const lines=String(value||'').replace(/\r\n?/g,'\n').split('\n');
 let removed=0;
 while(removed<2&&removed<lines.length){
  const first=lines[removed].trim();
  if(!first){removed++;continue}
  const status=first.match(/^(\d{1,2}[:.]\d{2})\s+(.{2,52})$/);
  if(!status)break;
  const tail=status[2];
  const hasUI= /[@#$%&=|\\\/<>~]|\b(?:wifi|lte|5g|4g|wl|io|o2)\b/i.test(tail);
  const letters=(tail.match(/[А-ЯЁа-яё]/g)||[]).length;
  const codeCount=(tail.match(/[A-Za-z0-9]/g)||[]).length;
  if(!hasUI||letters>0||codeCount>20)break;
  removed++;break;
 }
 return{value:lines.slice(removed).join('\n').replace(/^\n+|\n+$/g,''),removed:removed>0};
}
/* Tesseract v7 blocks → paragraphs → original OCR lines with vertical gaps.
   Fallback to data.text on unsupported/broken block geometry. */
function textInOriginalLines(data){
 const table=typeof window!=='undefined'?window.SEYVEO_OCR_QUALITY?.tableText?.(data):null;if(table)return table;
 const blocks=data&&Array.isArray(data.blocks)?data.blocks:[];
 const lines=[];
 for(const block of blocks){
  for(const paragraph of block.paragraphs||[]){
   for(const line of paragraph.lines||[]){
    const content=String(line?.text||'').replace(/\r\n?/g,'\n').trimEnd();
    if(!content.trim())continue;
    const box=line?.bbox||{};
    lines.push({text:content,top:Number(box.y0),bottom:Number(box.y1)});
   }
  }
 }
 if(lines.length<2)return String(data?.text||'').replace(/\r\n?/g,'\n');
 const heights=lines.map(line=>line.bottom-line.top).filter(n=>Number.isFinite(n)&&n>0);
 const typical=heights.length?heights.sort((a,b)=>a-b)[Math.floor(heights.length/2)]:0;
 let output='';
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(i>0){
   const previous=lines[i-1],gap=line.top-previous.bottom;
   // A visible stanza/paragraph gap should stay a blank line.
   output+='\n';
   if(typical>0&&Number.isFinite(gap)&&gap>typical*1.1)output+='\n';
  }
  output+=line.text;
 }
 return output;
}
function clearTextLayout(){
 layoutKind='lines';
}
function formattedLayout(snapshot){
 const shaped=window.SEYVEO_SCAN_TEXT_LAYOUT?.layout?.(snapshot,'auto');
 const clean=cleanPhoneHeader(shaped?.text||snapshot?.raw||'');
 return {value:clean.value.slice(0,8000),kind:shaped?.kind||'lines',removed:clean.removed};
}
function syncTextLayout(){
 const shown=dialog.dataset.step==='edit';
 // The caption belongs to its own row even for saved/read-only documents;
 // only offer a layout selector while the original OCR evidence is present.
 layoutRow.hidden=!shown;
 if(caption)caption.textContent=layoutKind==='verse'?'Стихотворение':layoutKind==='table'?'Распознанная таблица':'Распознанный текст';
}
window.SEYVEO_SCANNER_FORMAT=Object.freeze({cleanPhoneHeader,textInOriginalLines});
function message(s){status.textContent=s||''}
function clearURL(){if(localURL){URL.revokeObjectURL(localURL);localURL=''}if(markPreviewURL){URL.revokeObjectURL(markPreviewURL);markPreviewURL=''}}
// Delete only the selected scan. A fresh capture has no notebook record;
// discarding its local draft must never delete the original from the gallery.
async function deleteCurrentScan(){
 if(!selected||running&&!backgroundRunning||scanPreparing||busy||exportBusy)return;
 const existing=savedScan,token=session;
 closeMenu();clearPrepared();closeScanTools();
 if(!existing){
  if(batchMode()){if(!window.confirm('Удалить страницу '+(activePage+1)+' из документа?'))return;interruptBackground();snapshotPage();const next=Math.min(activePage,scanPages.length-2);scanPages.splice(activePage,1);activePage=-1;dirtyBatch();restorePage(next);return;}
  if(!window.confirm('Удалить текущий скан?\n\nИсходное фото в галерее останется.'))return;
  session++;reset();return;
 }
 const api=window.SEYVEO_NOTES_API;
 if(!api?.deleteScan){message('Удаление скана недоступно.');return;}
 exportBusy=true;syncActions();
 try{
  const result=await api.deleteScan(existing.id);
  if(!dialog.open||token!==session)return;
  if(result?.ok){dialog.close();return;}
  if(result?.reason!=='cancelled')message('Не удалось удалить скан. Документ остался в Блокноте.');
 }catch{if(dialog.open&&token===session)message('Не удалось удалить скан. Документ остался в Блокноте.');}
 finally{exportBusy=false;if(dialog.open)syncActions();}
}
function reset(){
  wordRequested=false;
 scanView?.reset({silent:true});interruptBackground();clearBrightness();autoCapture=true;clearStripTouch();cancelAnimationFrame(stripScrollFrame);scanPages=[];activePage=-1;batchRevision=0;batchSavedRevision=-1;cameraIntent=fileIntent='replace';dragPage=-1;batchEditFlags=null;pageRenderKey='';pageList.replaceChildren();pageStrip.hidden=true;
 shareCache=null;clearPrepared();outputIntent='';backgroundReady=false;clearTextLayout();editingScanText=false;pendingScanEdit=false;delete dialog.dataset.editScanText;savedScan=null;knownScanText=null;editStartText='';showDocument(false);delete dialog.dataset.savedScan;$('noteScanTitle').textContent='Сканирование';
 viewMode='auto';pageFormat='a4';selected=null;scanSource=null;scanCorrected=null;scanPreparing=false;pdfSavedSource=null;filterBase=filterOutput=null;busy=false;history=[];mode='';panel.hidden=true;hideCorners();originalToggle.hidden=true;autoReadExisting=false;clearURL();preview.removeAttribute('src');preview.hidden=true;
 if(consentBox)consentBox.hidden=true;
 text.value='';text.wrap='soft';button.disabled=true;
 setStep('pick');syncActions();message('');
}
function open(){if(dialog.open)return;documentTarget=null;delete dialog.dataset.scanDestination;intoOpenNote=false;reset();dialog.showModal()}
 function openForDocuments({area,canSave,onSaved}={}){
  if(dialog.open||!['personal','business'].includes(area)||typeof canSave!=='function')return false;
  const target={area,canSave,onSaved};documentTarget=target;
  if(!validDocumentTarget(target)){documentTarget=null;return false;}
  intoOpenNote=false;dialog.dataset.scanDestination='documents';reset();dialog.showModal();return true;
 }
function openSaved(note,options={}){
 if(dialog.open||!note?.paper?.photo)return false;
 try{
  const original=window.SEYVEO_NOTEBOOK_SCREEN?.polishScanExample?.(note)||note;
  const parts=original.paper.photo.split(',');
  if(!/^data:image\/(jpeg|png|webp);base64$/.test(parts[0]))return false;
  const bytes=Uint8Array.from(atob(parts[1]),c=>c.charCodeAt(0));
  intoOpenNote=false;reset();dialog.showModal();
  select(new File([bytes],'document.jpg',{type:parts[0].slice(5,-7)}),{auto:false});
  savedScan=original;pageStrip.hidden=true;dialog.dataset.savedScan='true';
  $('noteScanTitle').textContent=note.title||'Скан документа';
  const known=typeof original.scanText==='string'?original.scanText:window.SEYVEO_NOTEBOOK_SCREEN?.scanExampleText?.(original);
  if(typeof known==='string'){knownScanText=known;text.value=known;}
  message('');showDocument(!options.exportPDF);syncMenu();syncTools();
  if(!options.exportPDF&&typeof known==='string'&&!window.SEYVEO_NOTE_ATTACHMENTS?.scanSourceFor)void warmSharePDF();
  if(options.editText)openTextEditor();
  if(original.paper.strokes?.length||original.paper.texts?.length){
   const token=session;
   Promise.resolve(window.SEYVEO_PAPER?.scanAnnotationImage?.(original)).then(canvas=>canvas?canvasJpeg(canvas):null).then(blob=>{
    if(!blob||!dialog.open||session!==token)return;
    markPreviewURL=URL.createObjectURL(blob);preview.src=markPreviewURL;
   }).catch(()=>{if(dialog.open&&session===token)message('Не удалось показать пометки. Оригинал сохранён.');});
  }
  const finish=()=>{
   if(options.exportPDF)void prepareFormat('annotated');
   else if(!options.editText&&!original.scanImageOnly&&typeof known!=='string'){autoReadExisting=true;button.click();}
  };
  if(window.SEYVEO_NOTE_ATTACHMENTS?.scanSourceFor){
   const token=session;
   scanPreparing=true;syncActions();
   window.SEYVEO_NOTE_ATTACHMENTS.scanSourceFor(original.id).then(file=>{
    if(!file||!dialog.open||token!==session||savedScan?.id!==original.id)return;
    selected=scanSource=file;shareCache=null;
    // The full-size copy is for OCR and plain export; existing vector markup
    // remains displayed on the preserved, coordinate-compatible paper image.
    if(!original.paper.strokes?.length&&!original.paper.texts?.length){
     clearURL();localURL=URL.createObjectURL(file);preview.src=localURL;
    }
   }).catch(()=>{}).finally(()=>{
    if(!dialog.open||token!==session||savedScan?.id!==original.id)return;
    scanPreparing=false;syncActions();if(!options.exportPDF&&typeof known==='string')void warmSharePDF();finish();
   });
  }else finish();
  return true;
 }catch{if(dialog.open)dialog.close();return false;}
}
// Live camera is the scan entry; native file capture remains the fallback.
let priorCameraState=null;
const liveCamera=window.SEYVEO_SCAN_CAMERA?.create({
 dialog,onCapture:(file,corners)=>{const intent=cameraIntent;restoreCameraStep();void select(file,{liveCorners:corners,append:intent==='append'});},
 onNative:()=>{const intent=cameraIntent;restoreCameraStep();fileIntent=intent;$('noteScanCamera').click()},
 onGallery:()=>{const intent=cameraIntent;restoreCameraStep();fileIntent=intent;$('noteScanGallery').click()},
 getAuto:()=>autoCapture,
 setAuto:value=>{autoCapture=!!value}
});
function restoreCameraStep(){
 liveCamera?.stop();cameraIntent='replace';
 if(!priorCameraState)return;
 const prior=priorCameraState;priorCameraState=null;
 $('noteScanTitle').textContent=prior.title||'Сканирование';setStep(prior.step);if(prior.failed)dialog.dataset.ocrFailed='true';if(prior.low)dialog.dataset.ocrLow='true';
 if(manualButton)manualButton.hidden=prior.manualHidden;
 message(prior.status);syncActions();
}
function beginLiveCamera(intent='replace'){
 if(pageBlocked())return false;
 if(intent==='append'&&scanPages.length>=MAX_SCAN_PAGES){message('В одном PDF можно сохранить до 12 страниц.');return false;}
 interruptBackground();snapshotPage();cameraIntent=intent;
 if(!liveCamera){message('Живая камера не загрузилась. Обновите SEYVEO.');return false}
 if(dialog.dataset.step==='camera')return true;
 priorCameraState={step:dialog.dataset.step,title:$('noteScanTitle').textContent,status:status.textContent,failed:dialog.dataset.ocrFailed==='true',low:dialog.dataset.ocrLow==='true',manualHidden:manualButton?.hidden!==false};
 closeMenu();closeScanTools();clearPrepared();
 if(consentBox)consentBox.hidden=true;
 if(intent==='append')$('noteScanTitle').textContent='Страница '+(scanPages.length+1);
 setStep('camera');void liveCamera.start();return true;
}
$('svScanLiveLaunch')?.addEventListener('click',event=>{event.preventDefault();beginLiveCamera()});
function openCamera(){open();return beginLiveCamera();}
function scanIntoNote(){
 if(dialog.open||!$('noteReviewDialog')?.open)return false;
 intoOpenNote=true;reset();dialog.showModal();
 // Start the scanner itself; both live and native camera retain the reviewed OCR flow.
 return beginLiveCamera();
}
async function select(file,{auto=true,liveCorners=null,append=false}={}){
 if(!file)return;
 if(exportBusy||busy||scanPreparing){message('Дождитесь окончания обработки страницы.');return;}
 if(!file.type.startsWith('image/')||file.type==='image/svg+xml'||file.size>15*1024*1024){
  dialog.dataset.scanError='true';
  message('Выберите обычную фотографию до 15 МБ.');return;
 }
 if(append&&scanPages.length>=MAX_SCAN_PAGES){message('В одном PDF можно сохранить до 12 страниц.');return;}
 interruptBackground();snapshotPage();if(append||activePage<0){activePage=scanPages.length;scanPages.push({id:Date.now()+'-'+Math.random().toString(36).slice(2),file,format:'a4'});}else{scanPages[activePage]={id:scanPages[activePage].id,file,format:scanPages[activePage].format||'a4'};}dirtyBatch();
 scanView?.reset({silent:true});clearPrepared();showDocument(false);outputIntent='';session++;viewMode='auto';pageFormat=scanPages[activePage].format||'a4';busy=false;history=[];mode='';panel.hidden=true;hideCorners();scanSource=file;scanCorrected=null;scanPreparing=false;selected=file;rasterModes.set(file,'original');viewMode='original';filterBase=filterOutput=null;clearURL();localURL=URL.createObjectURL(file);preview.src=localURL;
 if(consentBox)consentBox.hidden=true;
 text.value='';backgroundReady=false;clearTextLayout();setStep('photo');
 preview.hidden=false;button.disabled=running;syncActions();
 message('');
 pendingScanEdit=!intoOpenNote;
 if(auto){
  const token=session;scanPreparing=true;button.disabled=true;syncActions();message('Проверяем границы документа…');
  let result=null;try{result=await window.SEYVEO_SCAN_AUTO?.process(file,{liveCorners})}catch{}
  if(token!==session||!dialog.open)return;
  scanPreparing=false;
  if(result?.corrected){scanCorrected=result.file;selected=result.file;rasterModes.set(selected,'auto');viewMode='auto';clearURL();localURL=URL.createObjectURL(selected);preview.src=localURL;originalToggle.textContent='Оригинал';}
  button.disabled=running;syncActions();message(result?.corrected&&!result.boundsFound?'Наклон исправлен, но границы листа не найдены. Проверьте четыре угла.':result?.refined?'Наклон строк исправлен. Проверьте снимок.':result?.trimmed?'Документ выровнен, лишнее обрезано.':result?.bend?'Изгиб строк исправлен. Проверьте снимок.':result?.light?'Документ выровнен, тени ослаблены.':result?.corrected?'Документ выровнен. Проверьте снимок.':'Границы не найдены. Укажите четыре угла в «Выравнивании».');
  if(window.SEYVEO_SCAN_QUALITY){
   const image=selected,quality=await window.SEYVEO_SCAN_QUALITY.inspect(image);
   if(token!==session||!dialog.open||image!==selected)return;
   if(quality&&!quality.ok&&quality.reason!=='unknown')message(window.SEYVEO_SCAN_QUALITY.message(quality.reason)+' Можно переснять или сохранить снимок.');
  }
  // Let the person inspect or adjust the new source before OCR.
 }
 if(auto&&consented&&!busy&&!running&&dialog.open&&dialog.dataset.step==='photo')void recognize({background:true});
}
originalToggle.addEventListener('click',()=>{
 if(!scanSource||!scanCorrected||running||scanPreparing||savedScan)return;
 scanView?.reset({silent:true});clearAngle();filterBase=filterOutput=null;selected=selected===scanSource?scanCorrected:scanSource;viewMode=selected===scanSource?'original':'auto';clearURL();localURL=URL.createObjectURL(selected);preview.src=localURL;originalToggle.textContent=selected===scanSource?'Авто':'Оригинал';text.value='';backgroundReady=false;clearTextLayout();syncActions();message(selected===scanSource?'Исходная фотография.':'Документ выровнен.');
});
function loadEngine(){
 if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);
 if(loading)return loading;
 loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  const timer=window.setTimeout(()=>{script.remove();reject(new Error('Долгая загрузка движка распознавания. Попробуйте ещё раз.'))},25000);
  // Load the runtime from our own origin, including in Safari PWA mode.
  script.src='assets/seyveo-ocr-tesseract.min.js';
  script.async=true;script.crossOrigin='anonymous';
  script.onload=()=>{window.clearTimeout(timer);window.Tesseract?.createWorker?resolve(window.Tesseract):reject(new Error('Движок распознавания недоступен.'))};
  script.onerror=()=>{window.clearTimeout(timer);script.remove();reject(new Error('Не удалось загрузить OCR: проверьте сеть и разрешённые источники скриптов.'))};
  document.head.append(script);
 }).catch(error=>{loading=null;throw error});
 return loading;
}
async function recognize({background=false}={}){
 if(running||scanPreparing||busy||!selected)return;
 const file=selected,token=++session,retainLines=true,refreshModels=dialog.dataset.ocrFailed==='true';clearTextLayout();
 delete dialog.dataset.ocrFailed;delete dialog.dataset.ocrLow;running=true;activeOcrRun=token;backgroundRunning=background;backgroundReady=false;button.disabled=true;
 if(manualButton)manualButton.hidden=true;
 syncActions();
 let worker=null,sendToNotebook=false;
 try{
  const qualityApi=window.SEYVEO_OCR_QUALITY,htr=window.SEYVEO_HTR;
  let result,quality=null,primaryError=null,originalResult=null;
  try{
   message('Загружаем движок распознавания…');
   const lib=await loadEngine();
   if(token!==session)return;
   worker=await window.SEYVEO_OCR_WORKER.create(lib,info=>{
    if(token!==session||!dialog.open)return;
    if(info.status==='recognizing text'&&Number.isFinite(info.progress))
     message('Распознавание: '+Math.round(info.progress*100)+'%');
    else if(info.status==='loading language traineddata')message('Загружаем языковые модели…');
   },{languages:OCR_LANGUAGES.slice(),refresh:refreshModels});
   if(token!==session)return;
   activeOcrWorker=worker;
   if(qualityApi){
    const output=await qualityApi.recognize(worker,file,{retainLines,current:()=>token===session&&dialog.open,report:message});
    result=output.result;quality=output.quality;originalResult=output.original||((output.passes||0)===1?result:null);
   }else{
    await worker.setParameters?.({tessedit_pageseg_mode:'3',preserve_interword_spaces:'0'});
    result=await worker.recognize(file,{},retainLines?{blocks:true}:undefined);
   }
  }catch(error){primaryError=error;}
  if(token!==session||!dialog.open)return;
  // Strong print stays fast. For uncertain or missing text, run a separate
  // literal Cyrillic handwriting model, using only on-device pixels.
  const uncovered=!!(htr&&originalResult&&!htr.shouldTry(result,quality)&&await htr.hasUncoveredInk?.(file,originalResult));
  if(token!==session||!dialog.open)return;
  if(htr&&qualityApi?.assess&&(htr.shouldTry(result,quality)||uncovered)){
   await stopOcrWorker(worker);worker=null;
   if(token!==session||!dialog.open)return;
   try{
    message('Проверяем рукописный текст…');
    worker=htr.create();activeOcrWorker=worker;
    const alternate=await worker.recognize(file,{report:value=>{if(token===session&&dialog.open)message(value);}});
    if(token!==session||!dialog.open)return;
    result=htr.candidate(result,alternate,qualityApi.assess,{uncovered});
    quality=qualityApi.assess(result?.data);
    if(result?.source==='handwriting'&&quality.confidence<83)quality={...quality,low:true};
   }catch(error){
    if(token!==session||!dialog.open)return;
    if(!result?.data?.text?.trim()&&primaryError)throw primaryError;
    if(!result?.data?.text?.trim()&&!result)throw error;
   }
  }
  if(token!==session||!dialog.open)return;
  if(!result&&primaryError)throw primaryError;
  const actual=result?.data,formatter=window.SEYVEO_SCAN_TEXT_LAYOUT;
  const snapshot=formatter?.capture?.(actual,window.SEYVEO_OCR_QUALITY?.tableText?.(actual));
  const clean=snapshot?formattedLayout(snapshot):cleanPhoneHeader(textInOriginalLines(actual));
  const found=clean.value;
  if(snapshot&&found)layoutKind=clean.kind||'lines';
  if(!found){
   autoReadExisting=false;
   dialog.dataset.ocrFailed='true';message('Текст не найден. Попробуйте другой фильтр, язык или повторите распознавание.');
   offerManual();
   return;
  }
  text.value=found.slice(0,8000);
  if(background){
   backgroundReady=true;if(pdfSavedSource===selected){message('PDF сохранён в Документах. Текст готов к проверке.');return;}
   if(quality?.low||quality?.needsRetry&&quality.confidence<70){dialog.dataset.ocrLow='true';message('Текст подготовлен, но есть сомнительные места. Проверьте его или сохраните только снимок.');}
   else message('');
   return;
  }
  if((documentTarget||wordRequested)&&!outputIntent&&!batchMode()){activateTextEditor();if(quality?.low||(quality?.needsRetry&&quality.confidence<70))dialog.dataset.ocrLow='true';message('Проверьте текст перед сохранением.');return;}
   if(batchMode()){const uncertain=quality?.low||(quality?.needsRetry&&quality.confidence<70);activateTextEditor();if(uncertain){dialog.dataset.ocrLow='true';if(batchEditFlags)batchEditFlags.low=true;}message(uncertain?'Есть сомнительные места. Проверьте текст страницы.':'Проверьте текст этой страницы.');return;}
  if(quality?.low||(quality?.needsRetry&&quality.confidence<70)){
   autoReadExisting=false;pendingScanEdit=false;setStep('edit');dialog.dataset.ocrLow='true';syncActions();
   message('Сэйви не уверена в распознавании. Переснимите документ при ровном освещении или повторите попытку. Проверьте текст перед сохранением.');return;
  }
  if(result?.source==='handwriting'){
   autoReadExisting=false;if(outputIntent||intoOpenNote&&!pendingScanEdit){setStep('edit');syncActions();}else activateTextEditor();
   message('Проверьте рукописный текст перед сохранением.');return;
  }
  if(autoReadExisting&&savedScan?.id){
   autoReadExisting=false;
   const api=window.SEYVEO_NOTES_API,list=api?.getNotes?.();
   if(list?.some(n=>n.id===savedScan.id)){
    const next=list.map(n=>n.id===savedScan.id?{...n,scanText:text.value,updatedAt:Date.now()}:n);
    if(api.putNotes(next)){savedScan=next.find(n=>n.id===savedScan.id);showDocument(true);syncActions();message('');return;}
   }
   activateTextEditor();message('Проверьте текст и сохраните документ.');return;
  }
  if(!documentTarget&&!wordRequested&&!intoOpenNote&&!outputIntent){
    sendToNotebook=true;pendingScanEdit=false;
   message('Сохраняю в Блокнот…');return;
  }
  if(pendingScanEdit)activateTextEditor();else setStep('edit');syncActions();
  message(clean.removed?
   'Возможно, удалена строка панели телефона. Проверьте результат перед сохранением.':
   'Проверьте текст и исправьте возможные ошибки перед сохранением.');
 }catch(error){
  if(token===session&&dialog.open){
   autoReadExisting=false;
   dialog.dataset.ocrFailed='true';message((error?.message||'Не удалось распознать текст.')+' Снимок остаётся в редакторе. Можно повторить попытку или ввести текст вручную.');
   offerManual();
  }
 }finally{
  await stopOcrWorker(worker);
  if(activeOcrRun===token){activeOcrRun=0;activeOcrWorker=null;running=false;backgroundRunning=false;button.disabled=!selected;syncActions();}
  if(dialog.open&&token===session&&sendToNotebook)void saveScanText(true);
  else if(!background&&dialog.open&&token===session&&!editingScanText&&!outputIntent)void warmSharePDF();
 }
}
function cancel(){if(dialog.dataset.step==='camera'){restoreCameraStep();return;}if(scanView?.pending()){scanView.reset();return;}if(quad||angleDraft||brightnessDraft){closeScanTools();return;}if(exportBusy)return;if(!prepared.hidden){clearPrepared();return;}if(!consentBox.hidden){consentBox.hidden=true;pendingScanEdit=false;return;}if(running&&backgroundRunning&&batchMode())interruptBackground();if(running){session++;pendingScanEdit=false;autoReadExisting=false;const worker=activeOcrWorker;activeOcrWorker=null;activeOcrRun=0;running=false;backgroundRunning=false;void stopOcrWorker(worker);button.disabled=!selected;message('Распознавание отменено.');offerManual();syncActions();return;}if(editingScanText){if(finishPageText(false))return;if((!savedScan?.id||text.value!==editStartText)&&!window.confirm('Выйти без сохранения документа?'))return;if(!savedScan?.id){dialog.close();return;}text.blur();text.value=readableText()||'';editingScanText=false;delete dialog.dataset.editScanText;setStep('photo');showDocument(true);message('');return;}if(batchMode()&&!pdfIsSaved()&&!window.confirm('Закрыть несохранённый документ из '+scanPages.length+' страниц?'))return;dialog.close()}
function toNote(){
  if(documentTarget){openTextEditor();return;}
  if(batchMode()){finishPageText(true);return;}
 const value=text.value.replace(/^\n+|\n+$/g,'');
 if(!value.trim()){message('Сначала распознайте текст или введите его вручную.');return}
 const appendToEditor=intoOpenNote&&$('noteReviewDialog')?.open;
 intoOpenNote=false;
 dialog.close();
 if(appendToEditor){
  const field=$('noteReviewText'),rich=window.SEYVEO_NOTE_RICH;
  if(rich?.isActive?.())rich.appendText((field.value?'\n\n':'')+value.slice(0,8000));
  else{
   const separator=field.value?'\n\n':'';
   field.value=(field.value+separator+value).slice(0,8000);
   field.dispatchEvent(new Event('input',{bubbles:true}));
  }
  return;
 }
 window.SEYVEO_NOTES_API?.reviewText(value.slice(0,8000),{preserveLines:true,scanOrigin:true});
}
function toPaper(mode){
  if(documentTarget){message('Сохраните PDF, затем откройте разметку в Документах.');return;}
  if(running||exportBusy)return;
 if(batchMode()){message('Сначала сохраните многостраничный PDF.');return;}
 if(!selected){message('Сначала выберите изображение.');return}
 const file=selected,existing=savedScan;
 if(typeof window.SEYVEO_PAPER?.open!=='function'){message('Редактор пометок недоступен.');return;}
 dialog.close();
 if(existing)window.SEYVEO_PAPER.open(existing,{scan:true,exportPDF:mode==='pdf',initialTool:mode==='marker'?'marker':'pen'});
 else{window.SEYVEO_PAPER.open(null,{scan:true,sourceFile:file,exportPDF:mode==='pdf',initialTool:mode==='marker'?'marker':'pen'});window.SEYVEO_PAPER.importPhoto(file);}
}
// Test a real OCR input without needing the camera or gallery.
$('svNoteScanExample')?.addEventListener('click',()=>{
 if(!(scanDemo||window.SEYVEO_DEMO_MODE?.isEnabled?.())||running||!dialog.open)return;
 const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=600;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,1000,1200);
 ctx.fillStyle='#20242b';ctx.font='bold 54px Arial';ctx.fillText('Учебный документ',65,100);
 ctx.font='44px Arial';
 ['Накладная № 014','Бумага — 5 пачек','Папки — 10 шт.','Всего: 2450 рублей','Вымышленный пример SEYVEO'].forEach((line,i)=>ctx.fillText(line,65,195+i*88));
 const token=session;
 canvas.toBlob(blob=>{
  if(!blob||!dialog.open||session!==token)return;
  select(new File([blob],'seyveo-scan-example.jpg',{type:'image/jpeg'}));
 },'image/jpeg',.92);
});
for(const id of ['noteScanCamera','noteScanGallery']){
 $(id)?.addEventListener('click',event=>{if(event.isTrusted)fileIntent='replace';});
 $(id)?.addEventListener('cancel',()=>{fileIntent='replace';});
 $(id)?.addEventListener('change',async event=>{
  const files=Array.from(event.target.files||[]),append=fileIntent==='append';fileIntent='replace';event.target.value='';
  if(!files.length)return;
  const occupied=append?scanPages.length:Math.max(0,scanPages.length-1);
  if(occupied+files.length>MAX_SCAN_PAGES){message('В одном PDF можно сохранить до 12 страниц. Выберите меньше снимков.');return;}
  if(files.some(file=>!file.type.startsWith('image/')||file.type==='image/svg+xml'||file.size>15*1024*1024)){message('Выберите обычные фотографии до 15 МБ каждая.');return;}
  for(let i=0;i<files.length&&dialog.open;i++)await select(files[i],{append:append||i>0});
 });
}
// Soft wrapping only changes how long lines LOOK on a narrow iPhone screen.
// Actual newlines and the user's "preserve lines" OCR choice stay untouched.
// Formatted line and paragraph breaks are preserved in all three modes.
// Use the actual Notebook editor, including its existing keyboard accessory.
function openSharedEditor(event,options={}){
  if(documentTarget){openTextEditor();return;}
  if(!selected||running||exportBusy||!consentBox.hidden||intoOpenNote)return;
 const editor=window.SEYVEO_NOTES_EDITOR,api=window.SEYVEO_NOTES_API;
 if(!editor?.openScan||!api){message('Редактор Блокнота недоступен.');return;}
 const value=readableText();
 if(!savedScan?.id){
  if(typeof value==='string')text.value=value;
  void saveScanText(true);return;
 }
 if(typeof savedScan.scanText!=='string'){
  if(typeof value!=='string'){void saveScanText(true);return;}
  const list=api.getNotes(),next=list.map(n=>n.id===savedScan.id?{...n,scanText:value}:n);
  if(!api.putNotes(next)){message('Не удалось сохранить текст.');return;}
  savedScan=next.find(n=>n.id===savedScan.id);
 }
 const id=savedScan.id;
 const surface=formattedRead.hidden?text:formattedRead;
 const position={focus:options.focus!==false,scrollTop:surface.scrollTop,selectionStart:surface===text?text.selectionStart:null,selectionEnd:surface===text?text.selectionEnd:null};
 if(event?.type==='click'&&surface===formattedRead){position.x=event.clientX;position.y=event.clientY;}
 clearPrepared();closeMenu();
 // Keep the reader in the modal stack, avoiding a flash of the list.
 if(!editor.openScan(id,position))message('Не удалось открыть редактор.');
}
preview.setAttribute('role','button');preview.setAttribute('aria-label','Открыть редактор документа');preview.tabIndex=0;
function tapDocument(event){if(!prepared.hidden){if(!exportBusy)clearPrepared();return;}if(dialog.dataset.step==='photo'&&!editingScanText){if(!savedScan){if(!busy&&!scanPreparing)button.click();}else openSharedEditor(event);}}
preview.addEventListener('click',tapDocument);
formattedRead.addEventListener('click',tapDocument);
formattedRead.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();tapDocument(event);}});
preview.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();tapDocument(event);}});
text.setAttribute('aria-label','Текст документа');
text.addEventListener('click',tapDocument);
text.addEventListener('keydown',event=>{if(dialog.hasAttribute('data-scan-reading-text')&&!editingScanText&&(event.key==='Enter'||event.key===' ')){event.preventDefault();tapDocument(event);}});
text.addEventListener('input',syncActions);
manualButton?.addEventListener('click',()=>{
 if(!selected||running)return;
 if(batchMode()){activateTextEditor();message('Введите текст этой страницы.');text.focus();return;}
 if(documentTarget||wordRequested){activateTextEditor();message('Введите текст вручную.');text.focus();return;}
  if(!intoOpenNote&&!outputIntent){autoReadExisting=false;void saveScanText(true);return;}
 setStep('edit');syncActions();message('Введите текст вручную.');text.focus();
});
button.addEventListener('click',()=>{
 if(running||scanPreparing||busy||!selected||scanView?.pending())return;
 if(documentTarget&&!savedScan&&text.value.trim()){activateTextEditor();message('Проверьте текст перед сохранением.');return;}
  if(backgroundReady){backgroundReady=false;if(batchMode()){activateTextEditor();message('Проверьте текст этой страницы.');}else if(intoOpenNote){setStep('edit');syncActions();message('Проверьте текст перед добавлением.');}else{activateTextEditor();message('Проверьте текст перед сохранением.');}return;}
 if(!consented){
  consentBox.hidden=false;
  $('noteScanConsentYes').focus({preventScroll:true});
  return;
 }
 recognize();
});
$('noteScanConsentNo').addEventListener('click',()=>{
 consentBox.hidden=true;pendingScanEdit=false;autoReadExisting=false;
 if(selected&&!intoOpenNote&&!savedScan){pendingScanEdit=true;offerManual();message(documentTarget?'Можно сохранить PDF без текста или ввести текст вручную.':'Можно сохранить снимок и дополнить текст в Блокноте.');}
 (more.hidden?button:more).focus({preventScroll:true});
});
$('noteScanConsentYes').addEventListener('click',()=>{
 if(!selected||running)return;
 consented=true;try{localStorage.setItem(OCR_PERMISSION,'yes');}catch{}
 consentBox.hidden=true;
 recognize();
});
$('noteScanCancel').addEventListener('click',cancel);
$('noteScanToText').addEventListener('click',toNote);
$('noteScanToPaper').addEventListener('click',toPaper);
$('noteScanBack').addEventListener('click',cancel);
dialog.addEventListener('cancel',event=>{if(dialog.dataset.step==='camera'||quad||!prepared.hidden||editingScanText||running||exportBusy||!consentBox.hidden){event.preventDefault();cancel();}});
dialog.addEventListener('close',()=>{
 liveCamera?.stop();priorCameraState=null;
 const handoff=leavingForDocs||!!documentTarget;leavingForDocs=false;documentTarget=null;delete dialog.dataset.scanDestination;
 session++;reset();intoOpenNote=false;
 if(!handoff&&!$('noteReviewDialog').open&&!$('notePaperDialog').open)
  window.SEYVEO_NOTES_API?.openNotes();
});
window.SEYVEO_NOTE_SCANNER=Object.freeze({open,openCamera,openSaved,scanIntoNote,openForDocuments,refreshSaved:(note,position)=>{
 if(!dialog.open||savedScan?.id!==note?.id)return false;
 savedScan=note;shareCache=null;showDocument(true);syncActions();message('');void warmSharePDF();
 const surface=formattedRead.hidden?text:formattedRead;
 if(Number.isFinite(position))surface.scrollTop=position;
 return true;
},suspendForDrawing:()=>{if(dialog.open){leavingForDocs=true;dialog.close();}},resumePhoto:file=>{if(!file||dialog.open)return false;open();select(file,{auto:false});return true;}});
})();
