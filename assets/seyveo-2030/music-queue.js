/* SEYVEO queue. Keep the engine's rows, file references and gesture handlers.
   Queue rebuilds are synchronous. Mount once per new current row, before paint. */
(()=>{
 'use strict';
 const panel=document.getElementById('sayviMusicCollection'),audio=document.getElementById('sayviMusicAudio');
 if(!panel||!audio||document.getElementById('svQueueOptions'))return;
 const player=()=>window.SEYVEO_MUSIC;
 const find=selector=>panel.querySelector(selector);
 const glyph=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
 const button=label=>{
  const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);return b;
 };
 const dialog=document.createElement('dialog');
 dialog.id='svQueueOptions';dialog.setAttribute('aria-label','Действия с очередью');
 document.body.append(dialog);
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 function options(anchor){
  const head=document.createElement('div'),title=document.createElement('strong'),close=button('Закрыть');
  head.className='vq-menu-head';title.textContent='Очередь';
  close.innerHTML=glyph('M6 6l12 12M6 18 18 6');close.onclick=()=>dialog.close();
  head.append(title,close);dialog.replaceChildren(head);
  const action=(text,path,run,source)=>{
   const b=button(text),label=document.createElement('span');
   b.className='vq-option';label.textContent=text;b.innerHTML=glyph(path);b.append(label);
   if(source){
    b.disabled=source.disabled;
    if(source.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',source.getAttribute('aria-pressed'));
   }
   b.onclick=()=>{dialog.close();run()};
   dialog.append(b);
  };
  const proxy=(selector,text,path)=>{
   const target=find(selector);
   if(target)action(text||target.title||target.getAttribute('aria-label'),path,()=>target.click(),target);
  };
  proxy('.sv-queue-footer-action:not(.sv-queue-history)','Добавить песни','M12 4v16M4 12h16');
  proxy('.sv-queue-history','Недавно слушали','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2');
  const [shuffle,repeat]=panel.querySelectorAll('.sv-queue-mode[data-mode-source]');
  if(shuffle)action('Перемешать','M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3',()=>shuffle.click(),shuffle);
  if(repeat)action(repeat.title||'Повтор','M4 11V9a3 3 0 0 1 3-3h13l-3-3m3 3-3 3M20 13v2a3 3 0 0 1-3 3H4l3 3m-3-3 3-3',()=>repeat.click(),repeat);
  proxy('.sv-queue-autoplay','Автовоспроизведение','M12 12c-3-4-4-4-6-4a4 4 0 0 0 0 8c5 0 7-8 12-8a4 4 0 0 1 0 8c-2 0-3 0-6-4Z');
  proxy('.sv-queue-current-star','','m12 2.4 3.06 6.24 6.9.98-5 4.86 1.18 6.86L12 18.1l-6.14 3.24 1.18-6.86-5-4.86 6.9-.98Z');
  if(player()?.openTrackContextById)action('Действия с песней','M5 6h14M5 12h14M5 18h9',()=>{
   const p=player();p.openTrackContextById(p.state().trackId,anchor);
  });
  dialog.showModal();
 }
 const fmt=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
 let current=null,slider=null,preview=null;
 function paint(){
  if(!slider||panel.hidden||document.hidden)return;
  const {position,duration}=player()?.playbackPosition?.()||{};
  const total=Number.isFinite(duration)&&duration>0?duration:0;
  const time=preview===null?Math.min(total,Math.max(0,Number(position)||0)):preview*total;
  const progress=total?time/total:0;
  const {elapsed,remain,input}=slider;
  input.disabled=!total;
  if(preview===null)input.value=String(Math.round(progress*1000));
  input.style.setProperty('--vq-filled',(progress*100)+'%');
  const a=fmt(time),b='−'+fmt(total-time);
  if(elapsed.textContent!==a)elapsed.textContent=a;
  if(remain.textContent!==b)remain.textContent=b;
  input.setAttribute('aria-valuetext',a+' из '+fmt(total));
 }
 function seekbar(){
  const line=document.createElement('div'),elapsed=document.createElement('span');
  const remain=document.createElement('span'),input=document.createElement('input');
  line.className='vq-seek';input.type='range';input.min='0';input.max='1000';input.step='1';
  input.setAttribute('aria-label','Перемотка текущей песни');
  slider={elapsed,remain,input};preview=null;
  input.addEventListener('input',()=>{preview=Number(input.value)/1000;paint()});
  input.addEventListener('change',()=>{
   if(slider?.input!==input||input.disabled)return;
   preview=null;player()?.studioSeek?.(Number(input.value)/1000);paint();
  });
  const cancel=()=>{preview=null;paint()};
  input.addEventListener('pointercancel',cancel);input.addEventListener('blur',cancel);
  line.append(elapsed,input,remain);paint();return line;
 }
 // Native thumbnails replace .sv-track-fallback asynchronously. The CSS
 // only supplies a scene while that class is present, never over a real cover.
 const landscapes=['lake','moon','coast','peaks','aurora','forest','city','dunes','ocean'];
 const assigned=new WeakMap();
 let next=0;
 function pictures(){
  const order=player()?.studioQueue?.()||[];
  const front=document.querySelector('#svVinyl .vin-front .vin-print[data-current]')?.dataset.print;
  let previous='';
  for(const row of panel.querySelectorAll('[data-queue-index]')){
   const file=order[Number(row.dataset.queueIndex)];
   const art=row.querySelector('.sv-collection-art');
   if(!art)continue;
   const active=row.getAttribute('aria-current')==='true';
   let print=active&&landscapes.includes(front)?front:assigned.get(file);
   if(!print||print===previous)print=landscapes[next++%landscapes.length];
   if(print===previous)print=landscapes[next++%landscapes.length];
   if(file&&typeof file==='object')assigned.set(file,print);
   art.dataset.vqPrint=previous=print;
  }
 }
 function update(){
  const row=!panel.hidden&&panel.dataset.collectionMode==='tracks'&&find('.sv-queue-current-row');
  if(row&&row===current)return;
  if(dialog.open)dialog.close();
  current=slider=preview=null;
  const head=row&&find('.sv-collection-head'),back=head&&head.querySelector('.sv-music-panel-close');
  const mix=row&&find('.sv-queue-mix');
  if(!row||!back||!mix){delete panel.dataset.vq;return}
  current=row;panel.dataset.vq='page';
  if(!head.querySelector('.vq-more')){
   back.innerHTML=glyph('m15.5 4-8 8 8 8');back.title='Назад';
   const more=button('Действия с очередью');more.className='vq-more';
   more.setAttribute('aria-haspopup','dialog');more.setAttribute('aria-controls',dialog.id);
   more.innerHTML=glyph('M4 12h.01M12 12h.01M20 12h.01');
   more.onclick=()=>options(more);head.append(more);
   const toggle=document.createElement('i');toggle.setAttribute('aria-hidden','true');mix.append(toggle);
   const handlePath='M4 9h16M4 15h16';
   for(const handle of panel.querySelectorAll('.sv-queue-handle svg path'))handle.setAttribute('d',handlePath);
  }
  find('.vq-seek')?.remove();
  row.after(seekbar());pictures();
 }
 new MutationObserver(update).observe(panel,{childList:true,attributes:true,attributeFilter:['hidden','data-collection-mode']});
 for(const type of ['timeupdate','durationchange','loadedmetadata','seeked','emptied'])audio.addEventListener(type,paint);
 document.addEventListener('visibilitychange',paint);
 update();
})();
