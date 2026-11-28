/* SEYVEO PLAY · one official YouTube iframe, created only by a user gesture.
 * No feed scraping, autoplay, media downloading, CSS overlays or second dock.
 * On leaving/locking: destroy iframe to release decoding and stop playback.
 * PWA: native media decoding is delegated to the browser, not owned by SEYVEO. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),core=window.SEYVEO_VIDEO_CORE;
 const page=$('sayviVideoPage'),form=$('sayviVideoForm'),
  input=$('sayviVideoUrl'),watch=$('sayviVideoWatch'),
  demo=$('sayviVideoExample'),back=$('sayviVideoBack'),
  screen=$('sayviVideoPlayer'),status=$('sayviVideoStatus'),
  save=$('sayviVideoSave'),resume=$('sayviVideoSaved'),
  forget=$('sayviVideoForget'),external=$('sayviVideoExternal'),
  more=$('sayviVideoMore');
 if(!core||!page||!form||!input||!screen||!status)return;
 // Use the same quiet header and smart input language as other SEYVEO sections.
 const title=page.querySelector('.sv-video-header h1');if(title)title.textContent='YouTube';
 if(back)back.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>';
 const hint=page.querySelector('.sv-video-hint');if(hint)hint.textContent='Поиск откроется в YouTube. Видео по ссылке можно смотреть здесь.';
 if(demo)demo.hidden=true;
 input.placeholder='Название или ссылка';
 const field=document.createElement('div');field.className='sv-video-search-field';input.before(field);
 const lens=document.createElement('span');lens.setAttribute('aria-hidden','true');lens.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.4 15.4 4.8 4.8"/></svg>';field.append(lens,input);
 const header=page.querySelector('.sv-video-header'),summary=more?.querySelector('summary'),menu=more?.querySelector('.sv-video-saved'),disclaimer=more?.querySelector('.sv-video-disclaimer');
 const glyph=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
 const decorate=(node,label,d)=>{if(!node)return;node.innerHTML=glyph(d);const span=document.createElement('span');span.textContent=label;node.append(span)};
 if(summary&&header&&menu){
  summary.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.45"/><circle cx="12" cy="12" r="1.45"/><circle cx="19" cy="12" r="1.45"/></svg>';
  summary.setAttribute('aria-label','Действия с видео');header.append(more);
  decorate(save,'Сохранить ссылку','M6 4h12v17l-6-4-6 4z');
  decorate(resume,'Открыть сохранённое','M4 12a8 8 0 1 1 2.4 5.7M4 5v7h7M12 8v4l3 2');
  decorate(forget,'Удалить сохранённое','M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7');forget.classList.add('sv-video-destructive');
  decorate(external,'Открыть в YouTube','M13 4h7v7m0-7L10 14M10 5H5v15h15v-5');
  if(disclaimer){disclaimer.textContent='Некоторые видео доступны только на YouTube. При сворачивании просмотр останавливается.';menu.append(disclaimer)}
  document.addEventListener('pointerdown',e=>{if(more.open&&!more.contains(e.target))more.open=false},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&more.open){more.open=false;summary.focus()}});
  menu.addEventListener('click',e=>{if(e.target.closest('button,a'))more.open=false});
 }
 const style=document.createElement('style');style.id='svVideoSharedPolishV9';style.textContent=`
html:root.sv-video-screen body #sayviVideoPage{gap:12px!important;padding-top:0!important;padding-left:14px!important;padding-right:14px!important}
html:root body #sayviVideoPage .sv-video-header{position:sticky!important;top:0;z-index:5;display:grid!important;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;min-height:56px!important;margin:0 -14px 0!important;padding:0 14px!important;box-sizing:border-box;border:0!important;border-bottom:1px solid var(--soft-line,rgba(0,0,0,.06))!important;background:var(--sv-white-pearl-solid,#f7f7f8);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
html:root[data-theme="dark"] body #sayviVideoPage .sv-video-header{background:rgba(28,28,30,.86)}
html:root body #sayviVideoPage .sv-video-header h1{grid-column:2;grid-row:1;margin:0!important;font-size:17px!important;font-weight:600!important;letter-spacing:0!important;line-height:1.2;color:var(--text);text-align:center}
html:root body #sayviVideoPage #sayviVideoBack{position:static!important;grid-column:1;grid-row:1;display:grid!important;place-items:center;align-self:center;width:44px!important;height:44px!important;min-height:44px!important;min-width:44px!important;margin:0!important;padding:0!important;background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;transform:none!important;color:var(--text)!important}
html:root body #sayviVideoPage #sayviVideoBack::before,html:root body #sayviVideoPage #sayviVideoBack::after{display:none!important;content:none!important}
html:root body #sayviVideoPage #sayviVideoBack svg{width:22px;height:22px}
#sayviVideoPage .sv-video-form{gap:4px}
#sayviVideoPage .sv-video-search-field{display:flex;align-items:center;min-height:44px;padding:0 12px;gap:8px;box-sizing:border-box;background:var(--card2,var(--card,#f3f4f5));border:1px solid var(--soft-line,rgba(0,0,0,.08));border-radius:24px;color:var(--secondary)}
#sayviVideoPage .sv-video-search-field>span{display:grid;place-items:center;flex:0 0 20px}
#sayviVideoPage .sv-video-search-field svg{width:20px;height:20px}
html:root body #sayviVideoPage .sv-video-search-field input{flex:1;min-width:0;width:100%;min-height:44px!important;padding:0!important;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;font-size:16px!important}
#sayviVideoPage .sv-video-primary-actions{justify-content:flex-end;margin:0}
html:root body #sayviVideoPage #sayviVideoWatch{min-height:44px!important;padding:0 4px!important;border:0!important;box-shadow:none!important;background:transparent!important;color:#007aff!important;font-size:14px!important;font-weight:500!important;text-decoration:none!important}
#sayviVideoPage .sv-video-hint{margin:0 2px!important;font-size:12px!important;line-height:1.45;color:var(--secondary)}
#sayviVideoPage #sayviVideoExample[hidden]{display:none!important}

html:root[data-theme].sv-video-screen body #sayviVideoPage{padding-top:0!important;gap:12px!important}
html:root[data-theme].sv-video-screen body #sayviVideoPage>.sv-video-header{min-height:60px!important;margin-top:0!important;border:0!important;box-shadow:none!important;border-radius:0!important;background:var(--sv-white-pearl-header-face,rgba(247,247,248,.75))!important;-webkit-backdrop-filter:blur(18px) saturate(115%)!important;backdrop-filter:blur(18px) saturate(115%)!important}
html:root[data-theme="dark"].sv-video-screen body #sayviVideoPage>.sv-video-header{background:rgba(28,28,30,.8)!important}
html:root[data-theme].sv-video-screen body #sayviVideoPage>.sv-video-header::before,html:root[data-theme].sv-video-screen body #sayviVideoPage>.sv-video-header::after,html:root[data-theme].sv-video-screen body #sayviVideoPage #sayviVideoBack::before,html:root[data-theme].sv-video-screen body #sayviVideoPage #sayviVideoBack::after{content:none!important;display:none!important}
html:root[data-theme].sv-video-screen body #sayviVideoPage>.sv-video-header #sayviVideoBack{background:none!important;box-shadow:none!important;border:0!important;filter:none!important;transform:none!important}
html:root[data-theme].sv-video-screen body #sayviVideoPage>.sv-video-header #sayviVideoBack svg{fill:none!important;stroke:currentColor!important;opacity:1!important;filter:none!important}
html:root[data-theme].sv-video-screen body #sayviVideoPage .sv-video-form{border:0!important;box-shadow:none!important;margin-top:0!important}
html:root[data-theme].sv-video-screen body #sayviVideoPage .sv-video-form::before,html:root[data-theme].sv-video-screen body #sayviVideoPage .sv-video-form::after{content:none!important;display:none!important}

/* Keep the actual YouTube iframe untouched. All app actions live in the header. */
html:root[data-theme].sv-video-screen body #sayviVideoPage{gap:9px!important;overflow-y:auto!important;scroll-padding-bottom:110px!important;padding-bottom:calc(110px + env(safe-area-inset-bottom,0px))!important}
html:root body #sayviVideoPage>.sv-video-header{flex:0 0 auto;overflow:visible!important}
html:root body #sayviVideoPage .sv-video-form,html:root body #sayviVideoPage .sv-video-player{flex:0 0 auto}
html:root body #sayviVideoPage .sv-video-player{border-radius:12px!important;min-height:200px;aspect-ratio:16/9}
html:root body #sayviVideoPage .sv-video-hint{margin:0 2px 4px!important}
html:root body #sayviVideoPage.sv-video-loaded .sv-video-hint{display:none!important}
html:root body #sayviVideoPage>.sv-video-header>#sayviVideoMore{position:relative;grid-column:3;grid-row:1;justify-self:end;width:44px;height:44px;margin:0!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important;color:var(--text)}
html:root body #sayviVideoPage #sayviVideoMore>summary{display:grid!important;place-items:center;box-sizing:border-box;width:44px;height:44px;min-height:44px;padding:0!important;margin:0!important;background:transparent!important;border:0!important;box-shadow:none!important;color:var(--text);list-style:none}
#sayviVideoPage #sayviVideoMore>summary::after,#sayviVideoPage #sayviVideoMore>summary::-webkit-details-marker{display:none!important;content:none!important}
#sayviVideoPage #sayviVideoMore>summary svg{width:22px;height:22px}
html:root body #sayviVideoPage #sayviVideoMore>.sv-video-saved{position:absolute;right:0;top:calc(100% + 5px);z-index:10;display:grid;gap:0;box-sizing:border-box;width:min(254px,calc(100vw - 32px));margin:0!important;padding:5px 12px!important;border-radius:20px;border:1px solid var(--soft-line,#8883);background:var(--sv-white-pearl-menu-face,rgba(247,248,250,.95));-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:0 4px 15px #0001;color:var(--text)}
html:root[data-theme="dark"] body #sayviVideoPage #sayviVideoMore>.sv-video-saved{background:rgba(28,28,30,.96)}
html:root body #sayviVideoPage #sayviVideoMore:not([open])>.sv-video-saved{display:none!important}
html:root body #sayviVideoPage #sayviVideoMore .sv-video-saved>:is(button,a):not([hidden]){display:grid!important;grid-template-columns:20px minmax(0,1fr);align-items:center;gap:10px;width:100%;min-height:44px!important;margin:0!important;padding:0 4px!important;border:0!important;border-bottom:1px solid var(--soft-line,#8882)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;transform:none!important;text-align:left!important;font-size:14px!important;font-weight:400!important;text-decoration:none!important;color:var(--text)!important}
#sayviVideoPage #sayviVideoMore .sv-video-saved svg{width:20px;height:20px}
html:root body #sayviVideoPage #sayviVideoMore .sv-video-saved>.sv-video-destructive:not([hidden]){color:#e5484d!important}
html:root body #sayviVideoPage #sayviVideoMore .sv-video-disclaimer{margin:7px 4px!important;font-size:11px!important;line-height:1.35;color:var(--secondary)}
`;document.head.append(style);
 const KEY='seyveo-video-saved-link-v1';
 const SAMPLE='M7lc1UVf-VE'; // Example used in the official YouTube IFrame docs.
 let chosen=null,playingFrame=null,lastRoute='',lastKnownHash='';
 // The HTML is the single source of markup; no duplicate toolbar or player.
 input.addEventListener('input',()=>{
  watch.textContent=core.videoId(input.value.trim())?'Смотреть':'Найти на YouTube';
 });
 const active=()=>location.hash==='#sayvi-video'&&!page.hidden;
 const message=(value)=>{status.textContent=value;status.hidden=!value};
 const safeLoad=()=>{
  try{const id=localStorage.getItem(KEY);return core.videoId(id)}catch{return null}
 };
 const setExternal=()=>{
  external.hidden=!chosen;
  if(chosen)external.href='https://www.youtube.com/watch?v='+chosen;
  else external.removeAttribute('href');
  const hasSaved=!!safeLoad();
  if(more)more.hidden=!chosen&&!hasSaved;
  resume.hidden=!hasSaved;
  forget.hidden=!hasSaved;
  save.disabled=!chosen;
 };
 function dispose(){
  if(!playingFrame)return;
  // Removing the iframe stops playback and releases the remote video decoder.
  playingFrame.removeAttribute('src');
  playingFrame.remove();
  playingFrame=null;
  screen.hidden=true;
  page.classList.remove('sv-video-loaded');
  screen.replaceChildren();
 }
 function choose(id){
  if(!id)return false;
  if(playingFrame)dispose();
  chosen=id;
  input.value='https://www.youtube.com/watch?v='+id;
  setExternal();
  return true;
 }
 function play(id){
  if(!active())return false;
  if(id&&!choose(id))return false;
  if(!chosen)return false;
  const src=core.embed(chosen);
  if(!src)return false;
  dispose();
  // Prevent two audio streams in the same space; never delete the local queue.
  const music=$('sayviMusicAudio');
  if(music&&!music.paused)music.pause();
  const frame=document.createElement('iframe');
  frame.className='sv-video-iframe';
  frame.title='YouTube · официальный видеоплеер';
  frame.src=src;
  frame.setAttribute('allow','encrypted-media; accelerometer; gyroscope; picture-in-picture; web-share');
  frame.setAttribute('allowfullscreen','');
  frame.setAttribute('loading','eager');
  frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
  frame.addEventListener('load',()=>{
   if(frame===playingFrame)message('');
  },{once:true});
  screen.hidden=false;
  page.classList.add('sv-video-loaded');
  if(more)more.open=false;
  screen.append(frame);
  playingFrame=frame;
  message('');
  watch.textContent='Смотреть';
  return true;
 }
 function route(){
  const inside=location.hash==='#sayvi-video';
  document.documentElement.classList.toggle('sv-video-screen',inside);
  if(inside&&back){
   back.classList.remove('sv-nav-back','sv-nav-arrow','sv-header-material-circle');
   back.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>';
   for(const [key,value] of Object.entries({background:'transparent','background-image':'none',border:'0','box-shadow':'none',filter:'none','backdrop-filter':'none','-webkit-backdrop-filter':'none',transform:'none',opacity:'1','border-radius':'0',color:'var(--text)'}))back.style.setProperty(key,value,'important');
  }
  if(!inside){
   if(more)more.open=false;
   dispose();
   watch.textContent='Найти на YouTube';
   if(lastKnownHash==='#sayvi-video')message('');
  }
  lastKnownHash=location.hash;
 }
 function open({from=null,id=null}={}){
  if(!active()&&location.hash!=='#sayvi-video')
   lastRoute=from==='life'||location.hash==='#life'?'#life'
    :from==='music'||location.hash==='#sayvi-music'?'#sayvi-music':'';
  if(id)choose(core.videoId(id));
  if(location.hash!=='#sayvi-video')location.hash='#sayvi-video';
  else route();
  return true;
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const typed=input.value.trim();
  if(!typed){message('Напишите название видео или вставьте ссылку.');input.focus();return}
  const id=core.videoId(typed);
  if(id){choose(id);play();return;}
  // Official YouTube embedded search was removed. The full in-app catalogue
  // needs a separately authorized Data API integration. Never fake results.
  if(typed.length>120){message('Название слишком длинное. Сократите запрос.');return}
  if(/^(?:https?:|javascript:|data:|www\.)/i.test(typed)){
   message('Это не ссылка на видео YouTube. Проверьте адрес.');return;
  }
  const url='https://www.youtube.com/results?search_query='+encodeURIComponent(typed);
  const searchLink=document.createElement('a');
  searchLink.href=url;searchLink.target='_blank';
  searchLink.rel='noopener noreferrer';
  searchLink.click();
  message('Нашли ролик? В YouTube нажмите «Поделиться → Копировать ссылку», затем вернитесь сюда и вставьте её в это же поле.');
 });
 demo?.addEventListener('click',()=>{choose(SAMPLE);play()});
 back?.addEventListener('click',()=>{
  dispose();
  if(lastRoute==='#life'||lastRoute==='#sayvi-music')location.hash=lastRoute;
  else $('navHome')?.click();
 });
 save?.addEventListener('click',()=>{
  if(!chosen)return;
  try{localStorage.setItem(KEY,chosen);message('Ссылка сохранена.')}
  catch{message('Не удалось сохранить ссылку на этом устройстве.')}
  setExternal();
 });
 resume?.addEventListener('click',()=>{
  const id=safeLoad();
  if(!id)return;
  choose(id);
  message('Видео готово. Нажмите «Смотреть».');
 });
 forget?.addEventListener('click',()=>{
  try{localStorage.removeItem(KEY)}catch{}
  setExternal();
  message('Ссылка удалена.');
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&playingFrame){
   dispose();
   watch.textContent='Смотреть';
   message('Видео остановлено при сворачивании — экономим батарею. Нажмите «Смотреть», чтобы продолжить.');
  }
 });
 window.addEventListener('pagehide',dispose);
 window.addEventListener('hashchange',route);
 window.addEventListener('seyveo:route-changed',route);
 // A named action is available to the existing Sayvi input and Music sources.
 window.SEYVEO_VIDEO=Object.freeze({open,understand:core.understand,
  hasPlayer:()=>!!playingFrame,state:()=>Object.freeze({
   opened:active(),loaded:!!playingFrame,source:'official-youtube-embed',
   externalDataLoadedOnlyAfterPlay:true,
   saved:!!safeLoad()
  })});
 setExternal();route();
})();
