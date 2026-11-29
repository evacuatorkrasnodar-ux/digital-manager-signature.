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
 input.placeholder='Песня, исполнитель или ссылка';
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
 const style=document.createElement('style');style.id='svVideoSharedPolishV14';style.textContent=`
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

/* Music source: use the existing music header and dock, no second navigation. */
#svMusicYouTube[hidden],#svMusicYouTube [hidden],#sayviVideoPage [hidden]{display:none!important}
#sayviMusicPage[data-music-view="youtube"] [data-title-view="youtube"]{display:block!important}
html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="youtube"]>.sv-music-head>.sv-music-inner-back{display:grid!important;grid-column:1;grid-row:1;place-items:center;width:44px;height:44px;padding:0;border:0!important;background:transparent!important;box-shadow:none!important;color:var(--text);transform:none!important}
#sayviMusicPage #svMusicYouTube:not([hidden]){display:flex!important;flex-direction:column;gap:12px;width:100%;max-width:680px;margin:0 auto;min-width:0;box-sizing:border-box}
html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="youtube"]{overflow-y:auto!important;padding-bottom:calc(140px + env(safe-area-inset-bottom,0px))!important;scroll-padding-bottom:140px!important}
#svMusicYouTube .sv-video-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
#svMusicYouTube .sv-video-form{display:grid;gap:4px;min-width:0}
#svMusicYouTube .sv-video-search-field{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:1px solid var(--soft-line);border-radius:24px;background:var(--card2,var(--card));color:var(--secondary)}
#svMusicYouTube .sv-video-search-field svg{width:20px;height:20px}
html body #svMusicYouTube .sv-video-search-field input{width:100%;min-width:0;min-height:44px;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important;font-size:16px!important;color:var(--text)}
#svMusicYouTube .sv-video-primary-actions{display:flex;justify-content:flex-end}
html body :is(#svMusicYouTube,#sayviVideoPage) .sv-yt-action{display:grid!important;place-items:center;min-height:44px!important;min-width:44px;padding:0 5px!important;border:0!important;background:transparent!important;box-shadow:none!important;transform:none!important;color:var(--text)!important;font:500 13px/1.2 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}
html body #svMusicYouTube #sayviVideoWatch{color:#007aff!important;border:0!important;background:transparent!important;box-shadow:none!important;min-height:44px!important;font-size:14px!important;padding:0 4px!important}
#svMusicYouTube .sv-video-hint,#svMusicYouTube .sv-video-status{font-size:12px;line-height:1.45;color:var(--secondary);margin:0;overflow-wrap:anywhere}
#svMusicYouTube.sv-video-loaded .sv-video-hint{display:none!important}
#svMusicYouTube .sv-video-player{position:relative;width:100%;min-width:200px;min-height:200px;aspect-ratio:16/9;overflow:hidden;border-radius:12px;background:#000;flex:none}
#svMusicYouTube .sv-video-iframe{position:absolute;inset:0;width:100%;height:100%;border:0;min-height:200px}
#svMusicYouTube #sayviVideoMore{display:none!important}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-transport{display:grid;grid-template-columns:repeat(5,minmax(44px,1fr));align-items:center;justify-items:center;gap:0}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-action svg{width:22px;height:22px}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-transport .sv-yt-toggle svg{width:32px;height:32px}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-action:disabled{opacity:.35}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-action[aria-pressed=true]{color:#ce4167!important}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-library{display:grid;gap:8px;min-width:0}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-tabs{display:flex;gap:4px;border-radius:20px;padding:3px;background:var(--card2,var(--card));min-width:0}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-tabs button{flex:1;min-width:0;font-size:12px!important}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-tabs button[aria-pressed=true]{background:var(--card,#fff)!important;border-radius:17px!important}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-row{display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--soft-line);min-height:52px}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-row .sv-yt-name{display:flex!important;flex:1;min-width:0;justify-content:flex-start;align-items:center;gap:9px;text-align:left;overflow:hidden}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-row .sv-yt-name span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-row .sv-yt-remove{color:#e5484d!important}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-empty{margin:8px 0;font-size:13px;color:var(--secondary);text-align:center}

:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-external{display:flex;justify-content:center}
html body :is(#svMusicYouTube,#sayviVideoPage) .sv-yt-external .sv-yt-action{display:flex!important;align-items:center;gap:8px;text-decoration:none!important;color:var(--secondary)!important}
html body :is(#svMusicYouTube,#sayviVideoPage) .sv-yt-external svg{width:18px;height:18px}

:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-catalogue{display:grid;gap:10px;min-width:0;margin:6px 0}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-catalogue h2{margin:0;font:600 17px/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:var(--text);letter-spacing:-.02em}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
html body :is(#svMusicYouTube,#sayviVideoPage) .sv-yt-grid>.sv-yt-tile{display:flex!important;flex-direction:column;justify-content:center;align-items:flex-start;gap:5px;min-width:0;min-height:100px!important;padding:12px!important;border-radius:14px!important;background:linear-gradient(145deg,var(--yt-a),var(--yt-b))!important;color:#fff!important;text-align:left!important;text-decoration:none!important}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-tile>strong{font-size:15px;font-weight:650;line-height:1.15}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-tile>small{font-size:10px;opacity:.9;line-height:1.25}
:is(#svMusicYouTube,#sayviVideoPage) .sv-yt-tile svg{width:24px;height:24px;margin-bottom:3px}

/* Catalogue and library must retain their natural height in the shared scroll area. */
html:root[data-theme].sv-video-screen body #sayviVideoPage{min-height:0!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch}
html:root body :is(#sayviVideoPage,#svMusicYouTube)>:is(.sv-video-form,.sv-video-player,.sv-video-status,.sv-video-hint,.sv-yt-error-actions,.sv-yt-transport,.sv-yt-external,.sv-yt-catalogue,.sv-yt-library){flex:0 0 auto!important;flex-shrink:0!important}
html:root body :is(#sayviVideoPage,#svMusicYouTube) .sv-video-status{font:400 13px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;color:var(--secondary)!important;margin:0 2px!important}
:is(#sayviVideoPage,#svMusicYouTube) .sv-yt-error-actions{display:flex;justify-content:center}
html body :is(#sayviVideoPage,#svMusicYouTube) .sv-yt-error-actions>.sv-yt-action{display:flex!important;align-items:center;gap:8px;color:#007aff!important}
:is(#sayviVideoPage,#svMusicYouTube) .sv-yt-error-actions[hidden]{display:none!important}
`;document.head.append(style);
 const KEY='seyveo-video-saved-link-v1';
 const SAMPLE='M7lc1UVf-VE'; // Example used in the official YouTube IFrame docs.
 let chosen=null,playingFrame=null,lastRoute='',lastKnownHash='',musicMode=false,yt=null,ytReady=false,ytPlaying=false,apiPromise=null,observer=null,session=0,tab='queue',activePlaylist=null,videoError=false;
 const LIB='seyveo-youtube-library-v1',musicPage=$('sayviMusicPage'),originalNodes=[form,hint,screen,status].filter(Boolean);
 let library={queue:[],favorites:[],history:[]},labels={};try{const data=JSON.parse(localStorage.getItem(LIB+'-labels')||'{}');for(const [id,value] of Object.entries(data||{}))if(core.videoId(id)===id&&typeof value==='string')labels[id]=value.slice(0,120)}catch{}
 try{const saved=JSON.parse(localStorage.getItem(LIB)||'null');for(const key of Object.keys(library))if(Array.isArray(saved?.[key]))library[key]=[...new Set(saved[key].map(core.videoId).filter(Boolean))].slice(0,200);const old=core.videoId(localStorage.getItem(KEY));if(old&&!library.favorites.includes(old))library.favorites.push(old)}catch{}
 const persistLibrary=()=>{try{localStorage.setItem(LIB,JSON.stringify(library))}catch{message('Не удалось сохранить список.')}};
 const playlistId=value=>{try{const u=new URL(String(value).trim());if(!['https:','http:'].includes(u.protocol)||!['www.youtube.com','youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(u.hostname)||u.username||u.password||u.port)return null;const id=u.searchParams.get('list');return id&&/^PL[A-Za-z0-9_-]{10,80}$/.test(id)?id:null}catch{return null}};
 const collections=[
 ['Мировой топ','YouTube Music Global Charts','PL4fGSI1pDJn5kI81J1fYWK5eZRl1zJ5kM','#334d70','#778aab','M4 17 10 11l4 4 6-9M15 6h5v5'],
 ['Новинки','Redlist - Biggest Songs','PL3oW2tjiIxvQ1BZS58qtot3-p-lD32oWT','#87566f','#bc8b9b','M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z'],
 ['Популярное','YouTube','PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI','#386b72','#7ba8a7','M12 21a7 7 0 0 0 7-7c0-4-3-7-5-9 0 3-2 4-2 4S9 6 9 3c-3 3-4 7-4 11a7 7 0 0 0 7 7z'],
 ['Поп-хиты','Redlist - Just Hits','PLMC9KNkIncKtPzgY-5rmhvj7fax8fdxoj','#655d8b','#9c93bb','M9 18V5l11-2v13M9 8l11-2M9 18a3 2 0 1 1-3-2c2 0 3 1 3 2zm11-2a3 2 0 1 1-3-2c2 0 3 1 3 2z'],
 ['Хиты 80-х','Публичная подборка','PLCD0445C57F2B7F41','#80624e','#c29e76','M3 5h18v14H3zM7 16h10l-2-4H9zM8 9h.01M16 9h.01']
 ];
 const host=()=>musicMode?$('svMusicYouTube'):page;
 const make=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n};
 const action=(label,d,fn)=>{const b=make('button','sv-yt-action');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML=glyph(d);b.addEventListener('click',fn);return b};
 const heartPath='M20.3 5.5a5 5 0 0 0-7.2 0L12 6.6l-1.1-1.1a5 5 0 0 0-7.2 7.2L12 21l8.3-8.3a5 5 0 0 0 0-7.2Z',playPath='m9 5 11 7-11 7z',pausePath='M9 5v14m6-14v14';
 const transport=make('div','sv-yt-transport');transport.hidden=true;
 const prev=action('Предыдущее','M6 5v14m13-14L8 12l11 7z',()=>step(-1));
 const toggle=action('Воспроизвести',playPath,()=>{if(!ytReady)return;try{if(ytPlaying)yt.pauseVideo();else if(playerVisible())yt.playVideo()}catch{}});toggle.classList.add('sv-yt-toggle');
 const next=action('Следующее','M18 5v14M5 5l11 7-11 7z',()=>step(1));
 const favorite=action('В избранное',heartPath,()=>{if(!chosen)return;library.favorites=library.favorites.includes(chosen)?library.favorites.filter(x=>x!==chosen):[chosen,...library.favorites].slice(0,200);persistLibrary();renderLibrary()});
 const share=action('Поделиться','M12 15V3m-4 4 4-4 4 4M7 10H5v11h14V10h-2',()=>void shareVideo());
 transport.append(favorite,prev,toggle,next,share);
 const errorActions=make('div','sv-yt-error-actions');errorActions.hidden=true;
 const skipUnavailable=action('Следующий ролик','M18 5v14M5 5l11 7-11 7z',()=>skipBlocked());const skipLabel=make('span');skipLabel.textContent='Следующий ролик';skipUnavailable.append(skipLabel);errorActions.append(skipUnavailable);
 function showVideoError(value){videoError=!!value;errorActions.hidden=!videoError||!activePlaylist||!ytReady;}
 const externalRow=make('div','sv-yt-external');externalRow.hidden=true;const externalLink=make('a','sv-yt-action');externalLink.target='_blank';externalLink.rel='noopener noreferrer';externalLink.innerHTML=glyph('M13 4h7v7m0-7L10 14M10 5H5v15h15v-5');const extLabel=make('span');extLabel.textContent='Открыть в YouTube';externalLink.append(extLabel);externalRow.append(externalLink);
 const addQueue=action('Добавить в очередь','M4 6h13M4 12h13M4 18h8m7-3v6m-3-3h6',()=>{const id=core.videoId(input.value.trim());if(!id){message('Вставьте ссылку на видео.');return}if(!library.queue.includes(id)){library.queue.push(id);library.queue=library.queue.slice(-200);persistLibrary()}tab='queue';renderLibrary();message('Добавлено в очередь.')});
 form.querySelector('.sv-video-primary-actions')?.prepend(addQueue);
 const catalogue=make('section','sv-yt-catalogue'),catalogueTitle=make('h2'),catalogueGrid=make('div','sv-yt-grid');catalogueTitle.textContent='Музыкальные подборки';catalogue.hidden=true; // Music catalogue retired; preserve implementation for future review.catalogue.append(catalogueTitle,catalogueGrid);
 for(const [name,source,id,c,d,icon] of collections){const tile=action(name,icon,()=>playCollection(id,name));tile.classList.add('sv-yt-tile');tile.style.setProperty('--yt-a',c);tile.style.setProperty('--yt-b',d);const label=make('strong');label.textContent=name;const by=make('small');by.textContent=source;tile.append(label,by);catalogueGrid.append(tile)}
 const channel=make('a','sv-yt-action sv-yt-tile');channel.href='https://www.youtube.com/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ';channel.target='_blank';channel.rel='noopener noreferrer';channel.style.setProperty('--yt-a','#535b68');channel.style.setProperty('--yt-b','#9098a4');channel.innerHTML=glyph('M13 4h7v7m0-7L10 14M10 5H5v15h15v-5');const channelName=make('strong');channelName.textContent='Больше музыки';const channelSub=make('small');channelSub.textContent='Канал YouTube ↗';channel.append(channelName,channelSub);catalogueGrid.append(channel);
 const libraryBox=make('section','sv-yt-library'),tabs=make('div','sv-yt-tabs'),rows=make('div');libraryBox.append(tabs,rows);const tabButtons={};
 for(const [key,label] of [['queue','Очередь'],['favorites','Избранное'],['history','История']]){const b=make('button','sv-yt-action');b.type='button';b.textContent=label;b.addEventListener('click',()=>{tab=key;renderLibrary()});tabs.append(b);tabButtons[key]=b}
 page.append(errorActions,transport,externalRow,catalogue,libraryBox);
 function renderLibrary(){for(const key of Object.keys(tabButtons))tabButtons[key].setAttribute('aria-pressed',String(key===tab));rows.replaceChildren();if(!library[tab].length){const p=make('p','sv-yt-empty');p.textContent={queue:'Добавь видео по ссылке в очередь.',favorites:'Здесь будут избранные видео.',history:'Здесь будут просмотренные видео.'}[tab];rows.append(p)}
 for(const id of library[tab]){const row=make('div','sv-yt-row'),open=action('Открыть видео '+id,'m9 5 11 7-11 7z',()=>play(id));open.classList.add('sv-yt-name');const label=make('span');label.textContent=labels[id]||'YouTube · '+id;open.append(label);const rename=action('Название видео','M4 20l4-.8L20 7l-4-4L4 15zM13 6l4 4',()=>{const name=prompt('Название видео',labels[id]||'');if(name===null)return;if(name.trim())labels[id]=name.trim().slice(0,120);else delete labels[id];try{localStorage.setItem(LIB+'-labels',JSON.stringify(labels))}catch{}renderLibrary()});const remove=action('Удалить из списка','M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7',()=>{library[tab]=library[tab].filter(x=>x!==id);persistLibrary();renderLibrary()});remove.classList.add('sv-yt-remove');row.append(open,rename,remove);rows.append(row)}
 const i=library.queue.indexOf(chosen);prev.disabled=activePlaylist?!ytReady:i<=0;next.disabled=activePlaylist?!ytReady:!library.queue.length||i===library.queue.length-1;favorite.disabled=!chosen;share.disabled=!chosen&&!activePlaylist;favorite.setAttribute('aria-pressed',String(!!chosen&&library.favorites.includes(chosen)));favorite.setAttribute('aria-label',library.favorites.includes(chosen)?'Убрать из избранного':'В избранное');favorite.querySelector('svg')?.setAttribute('fill',library.favorites.includes(chosen)?'currentColor':'none');toggle.disabled=!ytReady;toggle.innerHTML=glyph(ytPlaying?pausePath:playPath);toggle.setAttribute('aria-label',ytPlaying?'Пауза':'Воспроизвести')}
 function skipBlocked(){if(!activePlaylist||!ytReady||!active())return;try{const list=yt.getPlaylist?.(),i=yt.getPlaylistIndex?.();if(Array.isArray(list)&&Number.isInteger(i)&&i>=0&&i>=list.length-1){message('Подборка закончилась. Выбери другую.');return}screen.scrollIntoView({block:'nearest',behavior:'auto'});if(!playerVisible()){message('Вернись к видеоплееру и нажми ещё раз.');return}showVideoError(false);message('');if(Array.isArray(list)&&Number.isInteger(i)&&i>=0)yt.playVideoAt(i+1);else yt.nextVideo()}catch{showVideoError(true);message('Не удалось открыть следующий ролик. Выбери другую подборку.')}}
 function step(delta){if(activePlaylist){if(delta>0&&videoError){skipBlocked();return}if(ytReady&&playerVisible())try{delta<0?yt.previousVideo():yt.nextVideo()}catch{};return}const i=library.queue.indexOf(chosen),id=library.queue[i+delta];if(id)play(id)}
 function playCollection(id,name='Подборка YouTube'){if(!/^PL[A-Za-z0-9_-]{10,80}$/.test(id)||!active())return false;chosen=null;input.value='https://www.youtube.com/playlist?list='+id;const ok=play(null,id);if(ok){message(name);requestAnimationFrame(()=>screen.scrollIntoView({block:'nearest',behavior:'auto'}))}return ok}
 async function shareVideo(){if(!chosen&&!activePlaylist)return;const url=chosen?'https://www.youtube.com/watch?v='+chosen:'https://www.youtube.com/playlist?list='+activePlaylist;try{if(navigator.share){await navigator.share({url});return}}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(url);message('Ссылка скопирована.')}catch{window.prompt('Скопируйте ссылку',url)}}
 function playerVisible(){if(!active()||document.hidden||screen.hidden)return false;const r=screen.getBoundingClientRect();return r.width>=200&&r.height>=200&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth}
 function pauseOther(){for(const id of ['sayviMusicAudio','svPodcastAudio']){const a=$(id);if(a&&!a.paused)a.pause()}}
 function loadAPI(){if(window.YT?.Player)return Promise.resolve(window.YT);if(apiPromise)return apiPromise;apiPromise=new Promise((resolve,reject)=>{let script=document.querySelector('script[src="https://www.youtube.com/iframe_api"]');if(!script){script=make('script');script.src='https://www.youtube.com/iframe_api';document.head.append(script)}let ticks=0;const timer=setInterval(()=>{if(window.YT?.Player){clearInterval(timer);resolve(window.YT)}else if(++ticks>100){clearInterval(timer);reject(Error('API unavailable'))}},100)}).catch(e=>{apiPromise=null;throw e});return apiPromise}
 function mountMusic(value){const panel=$('svMusicYouTube');if(value===musicMode||value&&!panel)return;dispose();musicMode=value;if(value){if(more)more.open=false;panel.append(...originalNodes,errorActions,transport,externalRow,catalogue,libraryBox);panel.classList.remove('sv-video-loaded')}else{page.append(...originalNodes,errorActions,transport,externalRow,catalogue,libraryBox)}renderLibrary()}
 document.addEventListener('seyveo:music-view',e=>mountMusic(e.detail?.view==='youtube'));
 for(const id of ['sayviMusicAudio','svPodcastAudio'])$(id)?.addEventListener('play',()=>{if(playingFrame)dispose()});
 // The HTML is the single source of markup; no duplicate toolbar or player.
 input.addEventListener('input',()=>{
  watch.textContent=core.videoId(input.value.trim())||playlistId(input.value)?'Смотреть':'Найти на YouTube';
 });
 const active=()=>musicMode?location.hash==='#sayvi-music'&&musicPage?.dataset.musicView==='youtube'&&!$('svMusicYouTube')?.hidden:location.hash==='#sayvi-video'&&!page.hidden;
 const message=(value)=>{status.textContent=value;status.hidden=!value};
 const safeLoad=()=>{
  try{const id=localStorage.getItem(KEY);return core.videoId(id)}catch{return null}
 };
 const setExternal=()=>{
  external.hidden=!chosen;externalRow.hidden=!chosen&&!activePlaylist;if(chosen)externalLink.href='https://www.youtube.com/watch?v='+chosen;else if(activePlaylist)externalLink.href='https://www.youtube.com/playlist?list='+activePlaylist;else externalLink.removeAttribute('href');
  if(chosen)external.href='https://www.youtube.com/watch?v='+chosen;
  else external.removeAttribute('href');
  const hasSaved=!!safeLoad();
  if(more)more.hidden=!chosen&&!hasSaved;
  resume.hidden=!hasSaved;
  forget.hidden=!hasSaved;
  save.disabled=!chosen;
 };
 function dispose(){
  session++;activePlaylist=null;showVideoError(false);observer?.disconnect();observer=null;ytReady=false;ytPlaying=false;const old=yt;yt=null;try{old?.destroy()}catch{};transport.hidden=true;host()?.classList.remove('sv-video-loaded');renderLibrary();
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
  setExternal();renderLibrary();
  return true;
 }
 function play(id,listId=null){
  if(!active())return false;
  if(id&&!choose(id))return false;
  if(!chosen&&!listId)return false;
  const src=listId?'https://www.youtube-nocookie.com/embed?listType=playlist&list='+encodeURIComponent(listId)+'&controls=1&autoplay=0&playsinline=1':core.embed(chosen);
  if(!src)return false;
  dispose();activePlaylist=listId;setExternal();
  // Prevent two audio streams in the same space; never delete the local queue.
  pauseOther();
  const frame=document.createElement('iframe');
  frame.className='sv-video-iframe';
  frame.title='YouTube · официальный видеоплеер';
  const url=new URL(src);url.searchParams.set('enablejsapi','1');if(/^https?:$/.test(location.protocol))url.searchParams.set('origin',location.origin);frame.src=url.href;
  frame.setAttribute('allow','encrypted-media; accelerometer; gyroscope; picture-in-picture; web-share');
  frame.setAttribute('allowfullscreen','');
  frame.setAttribute('loading','eager');
  frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
  frame.addEventListener('load',()=>{
   if(frame===playingFrame&&!videoError)message('');
  },{once:true});
  screen.hidden=false;
  host()?.classList.add('sv-video-loaded');
  if(more)more.open=false;
  screen.append(frame);
  playingFrame=frame;transport.hidden=false;renderLibrary();
  const token=++session;
  loadAPI().then(YT=>{if(token!==session||playingFrame!==frame||!active())return;yt=new YT.Player(frame,{events:{onReady:()=>{if(token!==session)return;ytReady=true;showVideoError(videoError);renderLibrary()},onStateChange:e=>{if(token!==session)return;ytPlaying=e.data===1;if(ytPlaying){showVideoError(false);message('');if(!playerVisible()){try{e.target.pauseVideo()}catch{};return}pauseOther();if(activePlaylist){try{const actual=core.videoId(e.target.getVideoUrl());if(actual){chosen=actual;setExternal()}}catch{}}if(chosen){library.history=[chosen,...library.history.filter(x=>x!==chosen)].slice(0,200);persistLibrary()}}if(e.data===0&&!activePlaylist&&playerVisible()){const i=library.queue.indexOf(chosen);if(i>=0&&i<library.queue.length-1){const nextId=library.queue[i+1];play(nextId);message('Следующее видео готово к воспроизведению.');return}}renderLibrary()},onError:e=>{if(token!==session)return;ytPlaying=false;showVideoError(true);const code=Number(e.data);message(code===153?'YouTube не подтвердил источник воспроизведения.':code===100?'Ролик удалён или недоступен.':activePlaylist?'Ролик недоступен. Можно открыть следующий.':'Ролик недоступен для просмотра здесь.');renderLibrary()}}})}).catch(()=>{if(token===session){message('Управляйте воспроизведением в видеоплеере YouTube.');renderLibrary()}});
  if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(token!==session||document.fullscreenElement||document.webkitFullscreenElement)return;if(entries.some(e=>!e.isIntersecting)){if(ytReady){try{yt.pauseVideo()}catch{}}else dispose()}},{threshold:0});observer.observe(screen)}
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
  if(!inside&&!musicMode){
   if(more)more.open=false;
   dispose();
   watch.textContent='Найти на YouTube';
   if(lastKnownHash==='#sayvi-video')message('');
  }
  lastKnownHash=location.hash;
 }
 function open({from=null,id=null}={}){
  if(from==='music'&&location.hash==='#sayvi-music'&&window.SEYVEO_MUSIC_DOCK?.show?.('youtube')){if(id)choose(core.videoId(id));return true}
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
  const listId=playlistId(typed);if(listId){playCollection(listId);return}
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
 setExternal();renderLibrary();route();
})();
