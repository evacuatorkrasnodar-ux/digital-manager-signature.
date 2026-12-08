/* Local PDF markup: original bytes never change. Export is an explicitly rasterized copy. */
(()=>{
'use strict';
const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;};
function button(label,fn,cls=''){const n=el('button',cls,label);n.type='button';n.addEventListener('click',fn);return n;}
const MAX_PAGES=12,MAX_FILE=20*1024*1024;
const stylusPressure=e=>e.pointerType==='pen'&&Number.isFinite(e.pressure)?Math.max(.12,Math.min(1,e.pressure)):.5;
const stylusWeight=p=>.35+1.3*(Number.isFinite(p)?p:.5);
const stylusSamples=e=>{const a=typeof e.getCoalescedEvents==='function'?e.getCoalescedEvents():[];return a.length?[...a,e]:[e];};
const palmTouch=(e,until)=>e.pointerType==='touch'&&(Date.now()<until||Math.max(e.width||0,e.height||0)>27);

async function imageFrom(page){
 const url=URL.createObjectURL(new Blob([page.jpegBytes],{type:'image/jpeg'}));
 try{const img=new Image();img.src=url;await img.decode();return img;}finally{URL.revokeObjectURL(url);}
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function size(w,h){const k=Math.min(1,1600/w,2200/h);return [Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k))];}
async function jpeg(c){const b=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.9));if(!b)throw Error('Не удалось собрать страницу.');return {width:c.width,height:c.height,jpegBytes:new Uint8Array(await b.arrayBuffer())};}
function open(file,{parent,loadPdf,onSave,shared=null,onClose,onSaved,onText,initialMode='view'}={}){
 if(!parent?.isConnected||!window.SEYVEO_DOCS_EXPORT||!window.SEYVEO_EDITOR_CAPSULE)return false;
 const capsule=window.SEYVEO_EDITOR_CAPSULE;
 if(!shared||!shared.stage||!shared.rail||!shared.done)return false;
 const d=el('div','sv-pdf-markup-body');d.setAttribute('aria-label','Рисование и подпись');
 const glyph=(name)=>{const n=el('span','sv-pdf-markup-icon');n.innerHTML=window.SEYVEO_DOCUMENT_ICONS?.markup(name)||'';return n;};
 const round=(label,kind,fn)=>{const b=button('',fn,'sv-pdf-markup-round');b.setAttribute('aria-label',label);b.title=label;b.append(glyph(kind));return b;};
 let closed=false,busy=true,dirty=false,mode='view',index=0,pdfTask=null,pages=[],drawing=null,ink='#20262d';
 const save=shared.done;save.onclick=()=>{finishText();if(!dirty&&!busy){closeMarkup();return;}void exportCopy();};save.disabled=true;
 const status={set textContent(value){shared.notice?.(value,value==='Подготавливаем страницы…'||value==='Сохраняем копию…'?0:3500);}};
 status.textContent='Подготавливаем страницы…';
 const viewport=el('div','sv-pdf-markup-viewport'),paper=el('div','sv-pdf-markup-paper');viewport.append(paper);
 let zoom=1,pinch=null,touchLock=false,penUntil=0;
 const pager=el('div','sv-pdf-markup-pager'),count=el('span','','');
 const prev=round('Предыдущая страница','back',()=>go(-1)),next=round('Следующая страница','back',()=>go(1));next.classList.add('sv-pdf-markup-next');pager.append(prev,count,next);
 let editing=null;
 const input=el('input','sv-pdf-inline-text');input.type='text';input.maxLength=240;input.autocomplete='off';input.setAttribute('aria-label','Текст на странице');
 const rail=capsule.attach(shared.rail,'pdf');rail.classList.add('svdv-ink-rail');rail.replaceChildren();
 const switchText=assistant=>{finishText();if(busy)return;if(dirty){status.textContent='Сначала сохраните пометки галочкой.';return;}closeMarkup();onText?.(assistant);};
 const textMode=capsule.button('text','Редактировать текст',undefined,()=>switchText(false));
 const sayvi=capsule.button('sayvi','Сэйви',undefined,()=>switchText(true));
 const tools=[];
 const palette=el('div','sv-pdf-ink-palette svdv-ink-menu');palette.hidden=true;
 const hideMenus=()=>{palette.hidden=true;color.setAttribute('aria-expanded','false');};
 const tool=(label,id,art)=>{const b=capsule.button(id,label,art,()=>setMode(id));b.setAttribute('aria-pressed','false');b.title=label+' · повторное нажатие выключает инструмент';tools.push([id,b]);return b;};
 const pen=tool('Перо','pen'),marker=tool('Маркер','marker'),eraser=tool('Ластик','eraser');
 const studio=window.SEYVEO_STUDIO;
 let colorPanel=null;
 const applyInk=value=>{ink=value;rail.style.setProperty('--sv-editor-ink',value);for(const b of palette.querySelectorAll('button[data-color]'))b.setAttribute('aria-pressed',String(b.dataset.color===ink));return true};
 const color=capsule.button('color','Цвет разметки',undefined,()=>{const show=palette.hidden;hideMenus();palette.hidden=!show;color.setAttribute('aria-expanded',String(show));if(show)colorPanel?.sync();});
 color.setAttribute('aria-expanded','false');
 const swatches=el('div','sv-studio-swatches');palette.append(swatches);
 for(const [name,value] of studio?.colors||[['Чёрный','#20262d'],['Синий','#176ab4'],['Красный','#c7353c'],['Зелёный','#21834a'],['Жёлтый','#f2c500']]){
  const swatch=button('',()=>{applyInk(value);colorPanel?.sync();hideMenus();});
  swatch.dataset.color=value;swatch.style.setProperty('--swatch',value);swatch.setAttribute('aria-label',name);swatch.setAttribute('aria-pressed',String(value===ink));swatches.append(swatch);
 }
 if(studio){colorPanel=studio.colorControl({get:()=>ink,set:applyInk});palette.append(colorPanel.element);palette.classList.add('sv-studio-palette');}
 const signature=capsule.button('signature','Рукописная подпись',undefined,()=>void addSignature());tools.push(['signature',signature]);
 async function addSignature(){
  if(busy||closed||!pages[index])return;finishText();hideMenus();
  const page=pages[index],api=window.SEYVEO_HANDWRITTEN_SIGNATURE;if(!api){status.textContent='Редактор подписи недоступен.';return;}
  busy=true;sync();
  try{const c=canvas(page.base.width,page.base.height),ctx=c.getContext('2d');ctx.drawImage(page.base,0,0);ctx.drawImage(page.overlay,0,0);
   const mark=await api.open(c,{area:shared.area});if(closed||!mark)return;
   remember(page);page.ops.push({kind:'signature-image',...mark});dirty=true;mode='view';paint(page);status.textContent='Рукописная подпись добавлена.';
  }catch(e){if(!closed)status.textContent=e?.message||'Не удалось добавить подпись.';}finally{busy=false;if(!closed)sync();}
 }
 const annotation=tool('Добавить надпись','text','<span class="svdv-add-text-symbol">T<sup>+</sup></span>');
 function remember(p){p.undo.push(p.ops.slice());if(p.undo.length>60)p.undo.shift();p.redo.length=0;}
 const history=(direction)=>{finishText();const p=pages[index];if(!p||drawing||busy)return;const from=direction==='undo'?p.undo:p.redo,to=direction==='undo'?p.redo:p.undo;if(!from.length)return;to.push(p.ops.slice());p.ops=from.pop();dirty=pages.some(x=>x.ops.length);paint(p);sync();};
 const undo=capsule.button('undo','Отменить действие',undefined,()=>history('undo'));
 const redo=capsule.button('redo','Повторить действие',undefined,()=>history('redo'));
 // One continuous rail: every supported editing action is immediately available.
 rail.replaceChildren(textMode,sayvi,pen,marker,eraser,color,signature,annotation,undo,redo);
 rail.setAttribute('aria-label','Инструменты документа. Листайте вправо, чтобы увидеть остальные.');
 rail.scrollLeft=0;
 const dismiss=e=>{if(!shared.controls.contains(e.target))hideMenus();};
 const wheel=e=>{if(rail.scrollWidth<=rail.clientWidth||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.deltaY)return;e.preventDefault();rail.scrollLeft+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?rail.clientWidth:1);};
 shared.controls.insertBefore(palette,rail);
 document.addEventListener('pointerdown',dismiss,true);
 rail.addEventListener('wheel',wheel,{passive:false});
 d.append(viewport,pager);shared.stage.append(d);
 const releaseViewport=capsule.viewport(shared.viewport);
 function sync(){
  prev.disabled=busy||index===0;next.disabled=busy||index>=pages.length-1;count.textContent=pages.length?(index+1)+' из '+pages.length:'';
  pager.hidden=pages.length<=1;save.disabled=busy;textMode.disabled=busy;undo.disabled=busy||!pages[index]?.undo.length;redo.disabled=busy||!pages[index]?.redo.length;color.disabled=busy;sayvi.disabled=busy;
  for(const [id,b] of tools){b.disabled=busy;b.setAttribute('aria-pressed',String(mode===id));}
  paper.dataset.mode=mode;
 }
 function setMode(value){if(busy)return;finishText();mode=mode===value&&value!=='view'?'view':value;value=mode;hideMenus();sync();status.textContent=value==='text'?'Коснитесь места для надписи.':value==='signature'?'Распишитесь на листе. Это не электронная подпись.':'';}
 function paint(p){
  const c=p.overlay,ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
  for(const op of p.ops){
   if(op.kind==='signature-image'){ctx.drawImage(op.image,op.x*c.width,op.y*c.height,op.w*c.width,op.h*c.height);continue;}
   if(op.kind==='text'){
    if(editing?.p===p&&editing.original===op)continue;
    ctx.fillStyle=op.color||'#20262d';ctx.font=op.font+'px Arial, sans-serif';ctx.textBaseline='top';
    ctx.fillText(op.text,op.x,op.y,Math.max(1,c.width-op.x-3));continue;
   }
   ctx.save();if(op.kind==='eraser')ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=op.kind==='marker'?.32:1;ctx.strokeStyle=op.color||'#20262d';ctx.lineWidth=op.width;ctx.lineCap='round';ctx.lineJoin='round';
   if(op.pressureSensitive&&op.kind==='pen'){
    for(let j=0;j<op.points.length;j++){const a=op.points[Math.max(0,j-1)],b=op.points[j];ctx.lineWidth=op.width*stylusWeight((a.p+b.p)/2);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x+(j===0?.01:0),b.y);ctx.stroke();}
   }else{ctx.beginPath();ctx.moveTo(op.points[0].x,op.points[0].y);for(const pt of op.points.slice(1))ctx.lineTo(pt.x,pt.y);if(op.points.length===1)ctx.lineTo(op.points[0].x+.1,op.points[0].y);ctx.stroke();}
   ctx.restore();
  }
 }
 function show(){const p=pages[index];if(!p)return;paper.replaceChildren(p.base,p.overlay);paint(p);zoom=1;paper.style.width='100%';viewport.scrollTop=0;viewport.scrollLeft=0;sync();}
 function go(delta){if(busy||drawing)return;finishText();index=Math.max(0,Math.min(pages.length-1,index+delta));show();}
 function anchorAt(x,y){const r=paper.getBoundingClientRect();return {u:(x-r.left)/Math.max(1,r.width),v:(y-r.top)/Math.max(1,r.height)};}
 function zoomAt(value,x,y,anchor=anchorAt(x,y)){
  zoom=Math.max(1,Math.min(4,value));paper.style.width=(zoom*100)+'%';
  const r=paper.getBoundingClientRect();viewport.scrollLeft+=r.left+anchor.u*r.width-x;viewport.scrollTop+=r.top+anchor.v*r.height-y;
 }
 function cancelStroke(){if(!drawing)return;const {p,op,oldUndo,oldRedo}=drawing;drawing=null;p.ops=p.ops.filter(x=>x!==op);p.undo=oldUndo;p.redo=oldRedo;dirty=pages.some(x=>x.ops.length);d.classList.remove('svdv-ink-stroking');paint(p);sync();}
 const fingers=e=>{const a=e.touches[0],b=e.touches[1];return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,dist:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};};
 viewport.addEventListener('touchstart',e=>{
  if(busy||e.touches.length!==2||drawing?.pointerKind==='pen')return;cancelStroke();finishText(true);touchLock=true;
  const f=fingers(e);pinch={start:zoom,dist:Math.max(1,f.dist),anchor:anchorAt(f.x,f.y)};d.classList.add('svdv-pinching');if(e.cancelable)e.preventDefault();
 },{passive:false,capture:true});
 viewport.addEventListener('touchmove',e=>{
  if(!pinch||e.touches.length!==2)return;if(e.cancelable)e.preventDefault();const f=fingers(e);zoomAt(pinch.start*f.dist/pinch.dist,f.x,f.y,pinch.anchor);
 },{passive:false,capture:true});
 function endPinch(e){if(e.touches.length<2){pinch=null;d.classList.remove('svdv-pinching');}if(!e.touches.length)touchLock=false;}
 viewport.addEventListener('touchend',endPinch,{passive:true});viewport.addEventListener('touchcancel',endPinch,{passive:true});
 viewport.addEventListener('wheel',e=>{if(busy||drawing||!(e.ctrlKey||e.metaKey))return;e.preventDefault();zoomAt(zoom*Math.exp(-e.deltaY*.008),e.clientX,e.clientY);},{passive:false});
 viewport.addEventListener('dblclick',e=>{if(busy||mode!=='view'||e.target===input)return;zoomAt(zoom>1?1:2,e.clientX,e.clientY);});
 function point(event,c){const r=c.getBoundingClientRect();return {x:Math.max(0,Math.min(c.width-1,(event.clientX-r.left)*c.width/r.width)),y:Math.max(0,Math.min(c.height-1,(event.clientY-r.top)*c.height/r.height)),p:stylusPressure(event)};}
 function finishText(cancel=false){
  if(!editing)return;
  const {p,original,op}=editing;const value=input.value.trim();editing=null;input.remove();
  if(!cancel&&(value!==String(original?.text||''))){
   remember(p);
   if(original){const i=p.ops.indexOf(original);if(i>=0){if(value)p.ops[i]={...op,text:value};else p.ops.splice(i,1);}}
   else if(value)p.ops.push({...op,text:value});
   dirty=pages.some(x=>x.ops.length);
  }
  paint(p);sync();
 }
 function textAt(p,pt){
  const ctx=p.overlay.getContext('2d');
  return [...p.ops].reverse().find(op=>{
   if(op.kind!=='text')return false;
   ctx.font=op.font+'px Arial, sans-serif';
   const w=Math.min(ctx.measureText(op.text).width,p.overlay.width-op.x-3);
   return pt.x>=op.x-8&&pt.x<=op.x+w+8&&pt.y>=op.y-8&&pt.y<=op.y+op.font+8;
  });
 }
 function startText(p,pt){
  finishText();
  const c=p.overlay,r=c.getBoundingClientRect(),scale=r.width/c.width;
  const original=textAt(p,pt);
  const font=original?.font||Math.max(12*c.width/595,16/Math.max(scale,.01));
  const op=original?{...original}:{kind:'text',font,color:ink,x:Math.min(pt.x,c.width-Math.min(c.width*.4,100/Math.max(scale,.01))),y:Math.min(pt.y,Math.max(0,c.height-font-4))};
  editing={p,original,op};input.value=original?.text||'';
  input.style.left=(op.x/c.width*100)+'%';input.style.top=(op.y/c.height*100)+'%';
  input.style.width=Math.max(1,100-op.x/c.width*100-1)+'%';
  input.style.fontSize=Math.max(16,op.font*scale)+'px';input.style.color=op.color;
  paper.append(input);paint(p);sync();input.focus({preventScroll:true});input.setSelectionRange(input.value.length,input.value.length);
 }
 input.addEventListener('blur',()=>finishText());
 input.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();finishText(e.key==='Escape');}});
 function connect(p){
  const c=p.overlay;
  c.addEventListener('pointerdown',e=>{
   if(e.pointerType==='pen'){penUntil=Date.now()+2800;if(drawing?.pointerKind==='touch')cancelStroke();}
   if(busy||drawing||touchLock||pinch||mode==='view'||e.button!==0||!e.isPrimary||palmTouch(e,penUntil))return;
   e.preventDefault();const pt=point(e,c),factor=c.width/595;
   if(mode==='text'){
    startText(p,pt);return;
   }
   const op={kind:mode,width:(mode==='eraser'?16:mode==='marker'?12:1.8)*factor,color:mode==='marker'&&ink==='#20262d'?'#f2c500':ink,pressureSensitive:e.pointerType==='pen',points:[pt]};const oldUndo=p.undo.slice(),oldRedo=p.redo.slice();remember(p);
   drawing={id:e.pointerId,p,op,oldUndo,oldRedo,pointerKind:e.pointerType};d.classList.add('svdv-ink-stroking');p.ops.push(op);c.setPointerCapture?.(e.pointerId);dirty=true;paint(p);sync();
  });
  c.addEventListener('pointermove',e=>{if(e.pointerType==='pen')penUntil=Date.now()+2800;if(drawing?.id!==e.pointerId||drawing.p!==p)return;for(const sample of stylusSamples(e))drawing.op.points.push(point(sample,c));paint(p);});
  const finish=e=>{if(drawing?.id===e.pointerId){drawing=null;d.classList.remove('svdv-ink-stroking');sync();}};
  c.addEventListener('pointerup',finish);c.addEventListener('pointercancel',finish);c.addEventListener('lostpointercapture',finish);
 }
 function closeMarkup(){if(closed)return;closed=true;document.removeEventListener('pointerdown',dismiss,true);palette.remove();rail.removeEventListener('wheel',wheel);rail.classList.remove('svdv-ink-rail');rail.style.removeProperty('--sv-editor-ink');releaseViewport();shared.viewport.classList.remove('sv-editor-keyboard-open');try{void pdfTask?.destroy()?.catch?.(()=>{});}catch{}d.remove();rail.replaceChildren();save.onclick=null;save.disabled=false;shared.notice?.('');onClose?.();}
 function requestClose(){finishText();if(busy&&dirty)return;if(dirty&&!window.confirm('Выйти без сохранения пометок? Исходный PDF не изменится.'))return;closeMarkup();}
 async function exportCopy(){
  finishText();if(busy||!dirty||drawing)return;
  if(!window.confirm('Сохранить отдельную копию PDF? Все страницы станут изображениями: поиск текста, ссылки и интерактивные поля в копии могут исчезнуть. Оригинал останется без изменений.'))return;
  busy=true;sync();status.textContent='Сохраняем копию…';
  try{
   const output=[];
   for(const p of pages){if(closed)return;const c=canvas(p.base.width,p.base.height);const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(p.base,0,0);ctx.drawImage(p.overlay,0,0);output.push(await jpeg(c));}
   const blob=window.SEYVEO_DOCS_EXPORT.pdfFromJpegs(output);if(blob.size>MAX_FILE)throw Error('Копия больше 20 МБ.');
   const copy=new File([blob],file.name.replace(/\.pdf$/i,'')+' — с пометками.pdf',{type:'application/pdf'});
   if(closed)return;
   let id='';if(onSave){id=await onSave(copy);}else{const url=URL.createObjectURL(copy);const a=el('a');a.href=url;a.download=copy.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
   dirty=false;closeMarkup();onSaved?.(copy,id,output);
  }catch(e){if(!closed)status.textContent=e?.message||'Не удалось сохранить копию.';}finally{busy=false;if(!closed)sync();}
 }
 async function prepare(){
  try{
   let scanned=null;try{scanned=await window.SEYVEO_DOCS_EXPORT.readScanPdf(file);}catch{}
   if(closed)return;
   if(scanned?.length){
    for(const page of scanned){if(closed)return;const img=await imageFrom(page);if(closed)return;const [w,h]=size(img.naturalWidth,img.naturalHeight),base=canvas(w,h);base.getContext('2d',{alpha:false}).drawImage(img,0,0,w,h);add(base);}
   }else{
    const lib=await loadPdf();if(closed)return;
    const data=new Uint8Array(await file.arrayBuffer());if(closed)return;
    pdfTask=lib.getDocument({data,useSystemFonts:true,isEvalSupported:false,disableAutoFetch:true,disableStream:true});const doc=await pdfTask.promise;
    if(doc.numPages>MAX_PAGES)throw Error('Разметка пока доступна для PDF до 12 страниц.');
    for(let n=1;n<=doc.numPages;n++){if(closed)return;const page=await doc.getPage(n);if(closed)return;const v=page.getViewport({scale:1}),k=Math.min(2.5,1600/v.width,2200/v.height),vp=page.getViewport({scale:k}),base=canvas(Math.ceil(vp.width),Math.ceil(vp.height));await page.render({canvasContext:base.getContext('2d',{alpha:false}),viewport:vp}).promise;if(closed)return;page.cleanup();add(base);}
   }
   if(!pages.length)throw Error('Нет доступных страниц.');
   busy=false;show();
   const startMode=['signature','pen'].includes(initialMode)?initialMode:'view';
   if(startMode==='signature'){mode='view';sync();void addSignature();}else setMode(startMode);
   if(startMode==='view')status.textContent='';
   else{
    const activeTool=tools.find(([id])=>id===startMode)?.[1];
    if(activeTool){const a=activeTool.getBoundingClientRect(),r=rail.getBoundingClientRect();if(a.left<r.left||a.right>r.right)rail.scrollLeft+=a.left-r.left-(r.width-a.width)/2;}
   }
  }catch(e){if(!closed){status.textContent=e?.message||'Не удалось открыть страницы.';busy=false;sync();for(const [,b] of tools)b.disabled=true;}}
 }
 function add(base){base.className='sv-pdf-markup-base';const overlay=canvas(base.width,base.height);overlay.className='sv-pdf-markup-overlay';overlay.setAttribute('aria-label','Слой разметки страницы');const p={base,overlay,ops:[],undo:[],redo:[]};connect(p);pages.push(p);}
 sync();void prepare();return {requestClose,destroy:closeMarkup};
}
window.SEYVEO_PDF_MARKUP=Object.freeze({open});
})();
