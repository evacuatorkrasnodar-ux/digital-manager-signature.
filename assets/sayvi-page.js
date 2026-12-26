/* SEYVEO: old Sayvi chat removed. Fresh chat lives in sayvi-chat-new.html. */
(()=>{
'use strict';
const origin=location.origin,marker='seyveoSayviFrame';
let frame=null,overlay=null,previousFocus=null,afterClose=null,readyTimer=0,ready=false,pendingToday=null;
function destination(handoff=''){
 const params=new URLSearchParams({embed:'player',v:String(Date.now())});
 if(handoff==='seyveoSharedChat'||handoff==='attachmentHandoff')params.set(handoff,'1');
 return 'sayvi-chat-new.html?'+params;
}
function release(){
 if(!overlay)return;
 clearTimeout(readyTimer);readyTimer=0;
 try{frame?.contentWindow?.dispatchEvent(new frame.contentWindow.Event('pagehide'))}catch{}
 const current=overlay;overlay=null;frame=null;ready=false;pendingToday=null;
 try{current.close()}catch{}current.remove();
 try{previousFocus?.focus({preventScroll:true})}catch{}previousFocus=null;
 const action=afterClose;afterClose=null;if(action)action();
}
function close(action){
 if(!overlay)return false;
 afterClose=typeof action==='function'?action:null;
 if(history.state?.[marker])history.back();else release();
 return true;
}
window.addEventListener('popstate',()=>{if(overlay&&!history.state?.[marker])release();else if(!overlay&&history.state?.[marker])open(false)});
function open(push=true,handoff=''){
 if(overlay)return true;
 previousFocus=document.activeElement;ready=false;
 const dialog=document.createElement('dialog');dialog.id='seyveoPersistentChat';dialog.setAttribute('aria-label','Чат Сэйви');
 Object.assign(dialog.style,{position:'fixed',inset:'0',width:'100%',height:'100%',maxWidth:'none',maxHeight:'none',margin:'0',padding:'0',border:'0',borderRadius:'0',overflow:'hidden',background:'var(--bg,#fff)'});
 const iframe=document.createElement('iframe');iframe.title='Чат Сэйви';iframe.setAttribute('allow','microphone; autoplay');iframe.style.cssText='display:block;width:100%;height:100%;border:0;background:transparent';
 iframe.src=destination(handoff);dialog.append(iframe);document.body.append(dialog);overlay=dialog;frame=iframe;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 try{dialog.showModal()}catch{dialog.setAttribute('open','')}
 if(push)history.pushState({...history.state,[marker]:true},'',location.href);
 readyTimer=setTimeout(()=>{
  if(!overlay||ready)return;
  // No automatic full navigation: that would silently stop the music.
  const button=document.createElement('button');button.textContent='Чат не загрузился · Назад';button.style.cssText='position:absolute;top:24px;left:16px;z-index:2;padding:12px;border-radius:20px;border:1px solid #999;background:#fff;color:#222';button.onclick=()=>close();dialog.append(button);
 },8000);
 return true;
}
window.addEventListener('message',event=>{
 if(event.origin!==origin||!frame||event.source!==frame.contentWindow)return;
 const data=event.data;if(!data||data.channel!=='seyveo-chat-player')return;
 if(data.type==='ready'){ready=true;clearTimeout(readyTimer);overlay?.querySelector('button')?.remove();sendToday();return}
 if(data.type==='close'){close();return}
 if(data.type==='world'){close(()=>document.getElementById('navPicture')?.click());return}
 if(data.type==='search'){close(()=>window.SEYVEO_GLOBAL_SEARCH?.open({focus:false}));return}
 if(data.type!=='navigate'||typeof data.url!=='string')return;
 let url;try{url=new URL(data.url,location.href)}catch{return}
 if(url.origin!==origin||!url.pathname.endsWith('/index.html'))return;
 const query=(url.searchParams.get('seyveoBrowserSearch')||'').trim().slice(0,240);
 const raw=(url.searchParams.get('seyveoBrowserUrl')||'').slice(0,1800);
 const routes=new Set(['#home','#tasks','#sayvi-documents','#calendar']);
 close(()=>{
  if(query||raw){let safe='';try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password)safe=u.href}catch{}if(safe||query)window.SEYVEO_BROWSER?.open?.(safe||'https://yandex.ru/search/?text='+encodeURIComponent(query));return}
  if(url.hash==='#calendar'){
   const brief=window.SEYVEO_TODAY_BRIEF,date=url.searchParams.get('seyveoCalendarDate');
   if(brief?.openCalendar)brief.openCalendar(brief.validDate(date)?date:brief.dateKey(new Date()));
   else location.hash='#calendar';
   return;
  }
  if(routes.has(url.hash))location.hash=url.hash;
  if(url.searchParams.get('seyveoLiveAction')==='1'&&url.hash==='#home')
   window.SEYVEO_LIVE_ACTION?.consumeHandoffs?.();
 });
});
function preparePublicSearch(question){
 const query=String(question||'').trim().slice(0,600);
 if(!query)return;
 // Only an explicitly submitted public question; no URL history or files.
 try{sessionStorage.setItem('seyveo.sayvi.search-handoff.v1',JSON.stringify({question:query,at:Date.now()}))}catch{}
}
function sendToday(){
 if(!pendingToday||!ready||!frame?.contentWindow)return;
 frame.contentWindow.postMessage({channel:'seyveo-chat-player',type:'today-question',...pendingToday},origin);
 pendingToday=null;
}
window.SEYVEO_CONVERSATION={
 open,close,
 showTodayQuestion(question,spoken=false){
  if(window.SEYVEO_TODAY_BRIEF?.intent?.(question)!=='today')return false;
  pendingToday={question:String(question).slice(0,240),spoken:spoken===true};
  open();sendToday();return true;
 },
 openHandoff(kind){if(overlay||!['seyveoSharedChat','attachmentHandoff'].includes(kind))return false;return open(true,kind)},
 renderTurns(){},status(){},beginStream(question){preparePublicSearch(question);return open()},updateStream(){},endStream(){},
 beginBusinessIntroduction(){return open()},
 showSearchResults(){return open()},
 showRichAnswer(){return open()}
};
window.SEYVEO_CHAT_ACTIVITY={begin(){return false},finish(){},cancel(){return false},isBusy(){return false}};
document.getElementById('openSayviBusinessIntro')?.addEventListener('click',open);
})();
