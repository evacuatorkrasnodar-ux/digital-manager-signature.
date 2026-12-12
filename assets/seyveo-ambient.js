/* SEYVEO Ambient: automatic idle Home listening, independent player appearance. */
(()=>{
'use strict';
const root=document.documentElement,$=id=>document.getElementById(id);
const KEY='seyveo-ambient-v1',palette={sapphire:'#080f23',emerald:'#041613',amethyst:'#160e23',graphite:'#111316',titanium:'#14191f',onyx:'#000000'};
const colors=Object.keys(palette),themes=['ambient','light','dark'];
let prefs={enabled:true,delay:90,theme:'ambient',motion:true};
try{const p=JSON.parse(localStorage.getItem(KEY)||'null');if(p&&themes.includes(p.theme))prefs.theme=p.theme}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}}
function init(){
 const home=$('homePage'),audio=$('sayviMusicAudio'),wakeRow=document.querySelector('#svNowMenu .sv-now-wake-row');if(!home||!audio||$('svAmbientListening'))return;
 const style=document.createElement('style');style.textContent=`
 /* Base overlay; never style the native watch descendants. */
 #svAmbientListening{position:fixed!important;inset:0!important;z-index:2147482000!important;display:grid!important;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);place-items:center;box-sizing:border-box;background:#070d0e!important;color:#a6b3b8;opacity:0;visibility:hidden;pointer-events:none!important;transition:opacity .4s ease,visibility .4s;overflow:hidden;isolation:isolate;touch-action:manipulation;user-select:none}
 #svAmbientListening.is-active{opacity:1;visibility:visible;pointer-events:auto!important;-webkit-tap-highlight-color:transparent}
 #svAmbientListening > [hidden]{display:none!important}
 /* One compact contextual row; settings occupy the same surface, not extra height. */
 html:root body #sayviMusicPage #svNowMenu[data-ambient-page]:not([data-ambient-page="main"]) > :not(#svAmbientSettings){display:none!important}
 html:root body #sayviMusicPage #svNowMenu #svAmbientSettings[hidden]{display:none!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage #svNowMenu:not([hidden]){bottom:max(24px,env(safe-area-inset-bottom,0px))!important;max-height:calc(100dvh - max(24px,env(safe-area-inset-bottom,0px)) - max(12px,env(safe-area-inset-top,0px)))!important;overflow-y:auto!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage.sv-queue-inline #svNowMenu:not([hidden]){bottom:auto!important;top:12px!important;max-height:calc(100dvh - 36px)!important}
 html:root body #sayviMusicPage #svNowMenu #svAmbientOpen{display:flex!important;align-items:center;gap:8px;min-height:40px;width:100%;padding:2px 8px!important;box-sizing:border-box;border:0!important;background:transparent!important;box-shadow:none!important;color:inherit!important;text-align:left;font:400 12px/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;flex-shrink:0}
 #svAmbientOpen>svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round}
 #svAmbientOpen>span{flex:1}
 #svAmbientOpen>small{font-size:10px;color:#aabfbd}
 html:root body #sayviMusicPage #svNowMenu #svAmbientSettings{display:block;color:inherit;font:400 12px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;padding:4px;box-sizing:border-box;flex-shrink:0}
 html:root body #sayviMusicPage #svAmbientSettings button{font:inherit!important;color:inherit!important;background:transparent!important;border:0!important;box-shadow:none!important;transform:none!important;margin:0!important;min-height:40px;box-sizing:border-box;padding:6px!important}
 #svAmbientSettings button::before,#svAmbientSettings button::after{content:none!important;display:none!important}
 #svAmbientSettings .sv-ambient-head{display:grid;place-items:center;min-height:36px;text-align:center}
 #svAmbientSettings .sv-ambient-head strong{font-size:13px!important;font-weight:600;color:#f4f7f6!important}
 #svAmbientSettings .sv-appearance-choice{display:flex;align-items:center;gap:10px;width:100%;text-align:left;min-height:48px!important}
 #svAmbientSettings .sv-appearance-choice>span:nth-child(2){flex:1}
 #svAmbientSettings .sv-appearance-choice[aria-pressed=true]{color:#a6e2d9!important}
 #svAmbientSettings .sv-appearance-check{width:16px;text-align:center;color:#a6e2d9;font-size:16px}
 #svAmbientSettings .sv-appearance-preview{width:34px;height:26px;border-radius:6px;border:1px solid rgba(195,218,216,.45);box-sizing:border-box;flex:none}
 #svAmbientSettings [data-appearance=ambient] .sv-appearance-preview{background:linear-gradient(145deg,#26394f,#216d68,#504264)}
 #svAmbientSettings [data-appearance=light] .sv-appearance-preview{background:#f6f7f7}
 #svAmbientSettings [data-appearance=dark] .sv-appearance-preview{background:#181c20}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage #svNowMenu[data-ambient-page=settings]:not([hidden]){background:#172326!important;background-image:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;color:#f0f4f3!important}
 html:root body #sayviMusicPage #svNowMenu #svAmbientSettings .sv-ambient-done{display:block;width:100%;text-align:center;min-height:36px;color:#d9e7e4!important;font-weight:500!important;border-top:1px solid rgba(195,218,216,.14)!important;border-radius:0!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light]{background:#f4f6f6!important;background-image:none!important;color:#243b3d!important;--sv-now-secondary:#52696b;--sv-range-empty:rgba(38,63,65,.2);--sv-range-filled:#216d68}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=dark]{background:#15191b!important;background-image:none!important;color:#eef3f3!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player]:is([data-player-appearance=light],[data-player-appearance=dark]) > :is(.sv-now-ambient,.sv-now-backdrop){display:none!important;animation:none!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] :is(#sayviMusicTrack,#sayviMusicArtist,.sv-music-times,#sayviMusicElapsed,#sayviMusicDuration,#svNowMixing,#svNowVolumeRow,.sv-now-tools>button,.sv-music-head button,.sv-music-controls button,.sv-music-track-bar button){color:#314e50!important;opacity:1!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] #sayviMusicSeek{--sv-range-empty:rgba(38,63,65,.22)!important;--sv-range-filled:#216d68!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] .sv-player-close-handle{background:#738786!important}

 /* Light appearance: queue owns its own palette, including selected controls. */
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light]{--sv-now-secondary:#52696b!important;--secondary:#52696b!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]){--sv-collection-ink:#243b3d!important;--sv-collection-muted:#52696b!important;color:var(--sv-collection-ink)!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) :is(.sv-music-row-title,.sv-queue-section-head>strong,.sv-queue-section-action,.sv-queue-footer-action,.sv-queue-current-more,.sv-queue-current-star,.sv-queue-mode){color:var(--sv-collection-ink)!important;-webkit-text-fill-color:currentColor!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) :is(.sv-collection-copy small,.sv-queue-handle,.sv-queue-empty){color:var(--sv-collection-muted)!important;-webkit-text-fill-color:currentColor!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-queue-mode:not([hidden]){background:rgba(38,63,65,.09)!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-queue-mode[aria-pressed=true]{background:#216d68!important;color:#fff!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-queue-current-star[aria-pressed=true],html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] > .sv-music-track-bar > #sayviMusicFavorite[aria-pressed=true]{color:#216d68!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) > .sv-collection-head > .sv-queue-grabber > span{background:#738786!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) #svNowQueue[aria-pressed=true]{background:#216d68!important;color:#fff!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] #svNowKaraoke[aria-pressed=true]{color:#216d68!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] #svNowVolume .sv-volume-track{background:linear-gradient(to right,#216d68 0%,#216d68 var(--sv-volume-progress,100%),#c6cfce var(--sv-volume-progress,100%),#c6cfce 100%)!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-music-track-row.sv-queue-target{box-shadow:inset 0 -2px 0 #216d68!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-music-track-row.sv-queue-target.sv-queue-target-before{box-shadow:inset 0 2px 0 #216d68!important}
 /* Separate fallback for Care exercises and Sound Lab; no watch styling. */
 #svAmbientListening > .sv-ambient-content{display:grid;justify-items:center;gap:10px;width:min(88vw,580px);max-height:100%;padding:12px;box-sizing:border-box;text-align:center;overflow:auto}
 #svAmbientListening > .sv-ambient-content > .sv-ambient-brand{font:500 11px/1.4 system-ui;letter-spacing:.24em;color:#9eb1ad}
 #svAmbientListening .sv-ambient-scene{position:relative;display:grid;place-items:center;width:min(74vw,410px);height:clamp(92px,28vh,245px)}
 #svAmbientListening .sv-ambient-art{position:absolute;width:100%;height:100%;inset:0;pointer-events:none}
 #svAmbientListening .sv-ambient-orb{width:clamp(70px,22vw,140px);aspect-ratio:1;position:relative}
 #svAmbientListening .sv-ambient-orb > :is(canvas,svg){width:100%;height:100%;position:absolute;inset:0}
 #svAmbientListening .sv-ambient-orb > [hidden],#svAmbientListening > .sv-ambient-content > [hidden]{display:none!important}
 #svAmbientListening .sv-ambient-orb canvas{filter:brightness(.65) saturate(.78)}
 #svAmbientListening > .sv-ambient-content > .sv-ambient-heading{font:500 clamp(20px,4.4vw,30px)/1.2 system-ui;color:#d9e5e0;margin:0}
 #svAmbientListening > .sv-ambient-content > .sv-ambient-copy{max-width:390px;font:400 clamp(12px,2.7vw,15px)/1.5 system-ui;color:#95aaa5;margin:0}
 #svAmbientListening .sv-ambient-meta{display:grid;justify-items:center;gap:4px;width:100%;min-width:0}
 #svAmbientListening .sv-ambient-meta > strong{font:500 clamp(17px,4vw,25px)/1.3 system-ui;color:#c8d8d2}
 #svAmbientListening .sv-ambient-meta > small{font:400 12px/1.4 system-ui;color:#8fa4a0}
 #svAmbientListening[data-mode="care"] .sv-ambient-meta > strong{font:300 clamp(38px,12vw,76px)/1.1 system-ui;font-variant-numeric:tabular-nums}
 #svAmbientListening > .sv-ambient-content > .sv-ambient-presence{font:400 11px/1.4 system-ui;color:#9bb2ab}
 #svAmbientListening .sv-ambient-voice{min-height:44px;background:transparent;border:0;color:#a6c5bc}
 #svAmbientListening .sv-ambient-hint,#svAmbientListening .sv-ambient-motto{font:400 11px/1.4 system-ui;color:#82948f}
 #svAmbientListening .sv-ambient-listening-clock{font:300 20px/1.1 system-ui;color:#9eb3aa}
 /* Clean watch shell: its own labels, separate slot for the original gallery. */
 #svAmbientListening[data-signature-watch="true"]{background:radial-gradient(ellipse at 50% 43%,var(--sv-watch-bg-mid,#19243a),var(--sv-watch-bg-edge,#080f23) 88%)!important}
 #svAmbientWatchShell{--sv-watch-ink:#dfe6ec;--sv-watch-muted:#a1b0c2}
 #svAmbientListening[data-watch-palette="white"]:not([data-chameleon="true"]) #svAmbientWatchShell{--sv-watch-ink:#243e3c;--sv-watch-muted:#526b67}
 #svAmbientWatchShell{position:relative;width:100%;height:100%;min-height:0;box-sizing:border-box;display:grid;grid-template-rows:28px 42px minmax(0,1fr) 22px;justify-items:center;align-items:center;gap:2px;padding:max(12px,env(safe-area-inset-top,0px)) 16px max(12px,env(safe-area-inset-bottom,0px));text-align:center;overflow:hidden}
 #svAmbientWatchShell > [hidden]{display:none!important}
 #svAmbientWatchPresence{grid-row:1;position:relative;display:block;white-space:nowrap;max-width:100%;padding:4px 8px;border:0!important;box-shadow:none!important;background:transparent!important;color:var(--sv-watch-ink);font:540 12px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:.13em;text-transform:uppercase;cursor:pointer}
 #svAmbientWatchPresence::after{content:attr(data-shine-text);position:absolute;inset:4px 8px;display:block;color:transparent;-webkit-text-fill-color:transparent;background-image:linear-gradient(105deg,transparent 35%,#bde4fa 47%,#fff 50%,#bce2f9 53%,transparent 65%);background-size:230% 100%;background-position:100% 50%;background-clip:text;-webkit-background-clip:text;opacity:0;pointer-events:none}
 #svAmbientWatchPresence.is-light-pass::after{animation:svAmbientStatusLight 1.65s ease both}
 @keyframes svAmbientStatusLight{0%{background-position:100% 50%;opacity:0}12%{opacity:1}88%{opacity:1}100%{background-position:0% 50%;opacity:0}}
 #svAmbientWatchMain{grid-row:3;align-self:center;display:grid;grid-template-rows:minmax(0,1fr) 46px;justify-items:center;width:100%;height:min(100%,730px);min-height:0;min-width:0}
 #svAmbientWatchSlot{grid-row:1;width:100%;height:100%;min-width:0;min-height:0;position:relative;display:grid;place-items:center;pointer-events:none}
 #svAmbientWatchCaption{grid-row:4;color:var(--sv-watch-muted);font:400 10px/1.35 system-ui;letter-spacing:.11em}
 #svAmbientWatchInfo{grid-row:2;align-self:start;display:grid;gap:3px;justify-items:center;min-width:0;max-width:min(100%,440px)}
 #svAmbientWatchMain > [hidden]{display:none!important}
 #svAmbientWatchInfo > :is(strong,small){display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #svAmbientWatchInfo > strong{font:500 14px/1.25 system-ui;color:var(--sv-watch-ink)}
 #svAmbientWatchInfo > small{font:400 11px/1.3 system-ui;color:var(--sv-watch-muted)}
 #svAmbientWatchRestart{grid-row:2;min-height:36px;border:0!important;box-shadow:none!important;background:transparent!important;color:#8ac7b5;font:400 12px/1.3 system-ui;cursor:pointer}
 #svAmbientReview{grid-row:2;min-height:36px;max-width:min(86vw,350px);display:grid;justify-items:center;align-content:center;gap:3px;padding:4px 10px!important;border:0!important;background:transparent!important;box-shadow:none!important;color:var(--sv-watch-ink);font:400 12px/1.35 system-ui;cursor:pointer}
 #svAmbientReviewDetail[hidden]{display:none!important}
 #svAmbientReviewCount{display:flex;align-items:center;gap:6px;max-width:100%}
 #svAmbientReviewCount::before{content:'';width:5px;height:5px;border-radius:50%;background:#87c5b0;flex:none}
 #svAmbientReviewDetail{color:var(--sv-watch-muted);font-size:12px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 html.sv-listening-ambient body .seyveo-reminder{z-index:2147482100!important;left:50%!important;right:auto!important;transform:translateX(-50%);width:min(390px,calc(100vw - 28px))!important;top:calc(44px + env(safe-area-inset-top,0px))!important;padding:10px 14px 8px!important;background:#19243a!important;color:#dfe6ec!important;border:1px solid #40547a!important;border-radius:20px!important;--secondary:#a1b0c2;--text:#dfe6ec;--line:#40547a;--card2:#222f47}
 @media(max-height:500px){#svAmbientWatchShell{grid-template-rows:20px 24px minmax(0,1fr) 14px;padding:4px 10px;gap:1px}#svAmbientWatchMain{grid-template-rows:minmax(0,1fr) 30px}#svAmbientWatchPresence{font-size:10px;padding:2px 6px}#svAmbientReview{min-height:24px;font-size:10px}#svAmbientWatchInfo>strong{font-size:11px}#svAmbientWatchInfo>small{font-size:9px}#svAmbientWatchCaption{font-size:9px}}
 @media(prefers-reduced-motion:reduce){#svAmbientListening{transition:none!important}#svAmbientWatchPresence.is-light-pass::after{animation:none!important}}
 `;document.head.append(style);
 const overlay=document.createElement('div');overlay.id='svAmbientListening';overlay.setAttribute('role','button');overlay.setAttribute('aria-label','Вернуться к обычному экрану');overlay.setAttribute('aria-hidden','true');overlay.tabIndex=-1;
 overlay.setAttribute('role','region');overlay.setAttribute('aria-label','SEYVEO Ambient');
 overlay.innerHTML='<div class="sv-ambient-content"><span class="sv-ambient-brand">SEYVEO · AMBIENT</span><span class="sv-ambient-listening-clock" hidden></span><div class="sv-ambient-scene"><svg class="sv-ambient-art" viewBox="0 0 420 250" aria-hidden="true" fill="none"><defs><linearGradient id="svAmbientWave"><stop stop-color="#22423e" stop-opacity="0"/><stop offset=".5" stop-color="#4f8175" stop-opacity=".55"/><stop offset="1" stop-color="#22423e" stop-opacity="0"/></linearGradient><radialGradient id="svAmbientHalo"><stop stop-color="#386e61" stop-opacity=".28"/><stop offset="1" stop-color="#152a27" stop-opacity="0"/></radialGradient></defs><ellipse cx="210" cy="125" rx="148" ry="115" fill="url(#svAmbientHalo)"/><g stroke="url(#svAmbientWave)" stroke-width=".8"><ellipse cx="210" cy="125" rx="82" ry="78"/><ellipse cx="210" cy="125" rx="103" ry="96" opacity=".65"/><ellipse cx="210" cy="125" rx="125" ry="114" opacity=".4"/><path d="M0 130C65 130 72 69 139 87S204 178 269 153 353 111 420 130"/><path d="M0 142C62 142 82 92 143 104S205 162 271 142 358 124 420 142" opacity=".65"/><path d="M0 115C62 115 82 57 143 73S205 184 271 168 358 100 420 115" opacity=".5"/></g></svg><div class="sv-ambient-orb"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="#263d40"/><path d="M56 7C15 29 24 46 58 58S77 80 46 94C67 66 32 67 18 47C13 30 30 11 56 7Z" fill="#216d68"/><path d="M56 7C15 29 24 46 58 58S77 80 46 94" fill="none" stroke="#719c92" stroke-width="4" opacity=".65"/></svg><canvas hidden aria-hidden="true"></canvas></div></div><h2 class="sv-ambient-heading"></h2><p class="sv-ambient-copy"></p><div class="sv-ambient-meta"><strong></strong><small></small></div><span class="sv-ambient-presence">Сэйви на связи</span><button type="button" class="sv-ambient-voice" hidden>Поговорить с Сэйви</button><span class="sv-ambient-hint">Коснитесь экрана, чтобы вернуться</span><span class="sv-ambient-motto">The Intelligence of Sound.</span></div>';
 const fallbackContent=overlay.querySelector('.sv-ambient-content');
 const watchShell=document.createElement('div');watchShell.id='svAmbientWatchShell';watchShell.hidden=true;
 watchShell.innerHTML='<button type="button" id="svAmbientWatchPresence" aria-label="Сэйви на связи. Выбрать оформление часов">Сэйви · на связи</button><div id="svAmbientWatchMain"><div id="svAmbientWatchSlot"></div><div id="svAmbientWatchInfo" hidden><strong></strong><small></small></div><button type="button" id="svAmbientWatchRestart" hidden>Музыка закончилась · включить снова</button></div><span id="svAmbientWatchCaption">Ambient · режим экономии</span>';
 overlay.append(watchShell);document.body.append(overlay);
 const watchSlot=watchShell.querySelector('#svAmbientWatchSlot'),watchPresence=watchShell.querySelector('#svAmbientWatchPresence'),watchInfo=watchShell.querySelector('#svAmbientWatchInfo'),watchRestart=watchShell.querySelector('#svAmbientWatchRestart');
 const title=overlay.querySelector('.sv-ambient-meta strong'),sub=overlay.querySelector('.sv-ambient-meta small'),canvas=overlay.querySelector('canvas'),fallback=overlay.querySelector('.sv-ambient-orb svg'),heading=overlay.querySelector('.sv-ambient-heading'),copy=overlay.querySelector('.sv-ambient-copy'),brand=overlay.querySelector('.sv-ambient-brand'),presence=overlay.querySelector('.sv-ambient-presence'),voiceButton=overlay.querySelector('.sv-ambient-voice'),listeningClock=overlay.querySelector('.sv-ambient-listening-clock');
 let nativeWatch=null,ambientRoute='';
 const signatureMode=mode=>['home','standby','music','radio'].includes(mode);
 const nativeWatchActive=()=>!!nativeWatch?.active?.();
 const reviewButton=document.createElement('button');reviewButton.type='button';reviewButton.id='svAmbientReview';reviewButton.hidden=true;
 const reviewCountLabel=document.createElement('span');reviewCountLabel.id='svAmbientReviewCount';
 const reviewDetail=document.createElement('span');reviewDetail.id='svAmbientReviewDetail';reviewDetail.hidden=true;reviewDetail.setAttribute('aria-live','polite');
 reviewButton.append(reviewCountLabel,reviewDetail);watchPresence.after(reviewButton);
 let lastReviewTotal=null,lastReviewDemo=null,reviewUntil=0,reviewRecommendation=null;
 function reviewNoun(n){const k=n%10,h=n%100;return h>=11&&h<=14?'уведомлений':k===1?'уведомление':k>=2&&k<=4?'уведомления':'уведомлений'}
 function reviewDiscreet(){try{return localStorage.getItem('seyveo-discreet-mode-v1')==='on'||window.SEYVEO_DISCREET_MODE===true}catch{return window.SEYVEO_DISCREET_MODE===true}}
 function updateReview(){
  if(!active||overlay.dataset.signatureWatch!=='true'){reviewButton.hidden=true;reviewDetail.hidden=true;return}
  let total=0,demo=0;try{demo=Math.max(0,Math.floor(Number(window.SEYVEO_LIVING_MOMENT?.reviewCount?.())||0));const count=window.SEYVEO_REVIEW_CARDS?.count;const badge=Number($('navTasks')?.getAttribute('data-sv-review-count'))||0;total=Math.max(demo,Math.floor(Number(typeof count==='function'?count():badge)||0))}catch{total=demo}
  const now=Date.now(),increased=lastReviewTotal!==null&&(total>lastReviewTotal||demo>lastReviewDemo);
  if(increased&&total){const allDemo=demo===total;let message=allDemo?'Новое учебное уведомление':'Новое уведомление Сэйви';
   const item=reviewRecommendation;
   if(item&&now-item.at<15000&&item.isDemo===allDemo&&!reviewDiscreet())message=(item.isDemo?'Учебное · ':'')+item.title;
   setText(reviewDetail,message);reviewUntil=now+8000;
  }
  if(!total||total<(lastReviewTotal??0)){reviewUntil=0}
  lastReviewTotal=total;lastReviewDemo=demo;
  reviewButton.hidden=!total;
  if(!total){reviewDetail.hidden=true;return}
  const label=total+' '+reviewNoun(total)+(demo===total?' · учебные':demo?' · '+demo+' учебн.':'');
  setText(reviewCountLabel,label);reviewButton.setAttribute('aria-label',label+'. Открыть карточки');reviewDetail.hidden=now>=reviewUntil;
 }
 window.addEventListener('seyveo:home-recommendation-changed',e=>{const d=e.detail;if(d&&typeof d.title==='string')reviewRecommendation={title:d.title.trim().slice(0,100),isDemo:d.isDemo===true,at:Date.now()};else reviewRecommendation=null});
 window.addEventListener('seyveo:review-count',updateReview);
 const timeFormat=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',hour12:false}),dateFormat=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'});
 let active=false,armedAt=0,timer=0,grace=0,rotateTimer=0,shiftTimer=0,colorIndex=0,previousFocus=null,motionReady=false,gravity=null,motionSamples=0,activeAt=0;
 const onHome=()=>!home.hidden&&(!location.hash||location.hash==='#home')&&!root.classList.contains('seyveo-conversation')&&!root.classList.contains('sv-global-search-open')&&!document.querySelector('dialog[open]')&&!$('orbCluster')?.hasAttribute('data-home-care')&&!home.querySelector('#svHomeFavorites.is-editing')&&(!$('ask')||$('ask').hidden);
 const listening=()=>{const state=window.SEYVEO_MUSIC?.state?.();return !!(state?.playing||(!audio.paused&&!audio.ended&&audio.readyState>0))&&!audio.ended&&!audio.error};
 const visible=el=>!!el&&el.isConnected&&el.getClientRects().length>0&&!el.closest('[hidden]');
 let currentMode='',armedMode='',manualLab='',metaTimer=0,voiceBusy=false;
 const musicOpen=()=>{const p=$('sayviMusicPage');return !!p&&!p.hidden&&location.hash==='#sayvi-music'&&['player','radio'].includes(p.dataset.musicView)&&!p.classList.contains('sv-queue-inline')&&!p.classList.contains('sv-music-lyrics-mode')&&!p.classList.contains('sv-karaoke-active')&&!visible($('svNowMenu'))};
 const careInfo=()=>{const d=$('calendarSpaceDialog');if(!d?.open)return null;for(const [kind,clock,stage,start,stop] of [['breath','pwBreathClock','pwBreathStage','pwBreathStart','pwBreathStop']])if(visible($(stop))&&!$(stop).hidden&&$(start)?.textContent.trim()==='Пауза')return {kind,clock,stage};if(visible($('pwHabitTimer'))&&$('pwHabitStart')?.textContent.trim()==='Пауза'&&['Медитация','Цифровой отдых','Время без телефона','Без экрана'].includes($('pwHabitTitle')?.textContent.trim()))return {kind:'habit',clock:'pwHabitClock',stage:'pwHabitTitle'};return null};
 const labMode=()=>{const d=$('svSoundLabDialog');if(!d?.open)return '';const env=$('svSoundLabFrame')?.shadowRoot?.querySelector('.sv-lab-responsive[data-environment]')?.dataset.environment;return ['hifi','cinema'].includes(env)?env:''};
 function scenario(){
  if(active&&nativeWatch){
   if(!prefs.enabled||document.hidden||!nativeWatchActive()||location.hash!==ambientRoute||root.classList.contains('sv-review-open')||root.classList.contains('seyveo-conversation')||root.classList.contains('sv-global-search-open'))return '';
   if([...document.querySelectorAll('dialog[open]')].some(d=>d!==nativeWatch.element))return '';
   return currentMode;
  }
  if(!prefs.enabled||document.hidden||root.classList.contains('sv-review-open')||voiceBusy||(window.SEYVEO_WAKE?.state?.()?.armed||window.SEYVEO_WAKE?.state?.()?.replying)||root.classList.contains('seyveo-conversation')||root.classList.contains('sv-global-search-open'))return '';
  const dialogs=[...document.querySelectorAll('dialog[open]')];
  if(dialogs.length){
   if(dialogs.length!==1)return '';
   const d=dialogs[0];if(d.id==='svWatchGallery')return '';
   if(d.id==='calendarSpaceDialog'&&careInfo())return 'care';
   if(d.id==='svSoundLabDialog'&&manualLab&&manualLab===labMode()&&listening())return manualLab;
   return '';
  }
  if(onHome())return listening()?'home':'standby';
  if(!listening())return active&&signatureMode(currentMode)&&musicOpen()?'standby':'';
  if(musicOpen())return window.SEYVEO_MUSIC?.state?.()?.source==='radio'?'radio':'music';
  return '';
 }
 const canRun=()=>!!scenario();
 const mobileScreen=()=>/iPhone|iPad|iPod|Android/i.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)||matchMedia('(pointer:coarse)').matches;
 const delayFor=mode=>mode==='care'?20:mode==='watch'?120:mobileScreen()?15:prefs.delay;
 // Reserve the screen during real playback, before the idle timer expires.
 // Do not change manual preferences; release automatic retention on leaving.
 function syncAwake(){const homeRoute=!location.hash||location.hash==='#home',musicRoute=location.hash==='#sayvi-music';window.SEYVEO_SCREEN_AWAKE?.setAmbient?.(prefs.enabled&&!document.hidden&&((nativeWatchActive()||(homeRoute&&onHome()))||(musicRoute&&(listening()||(active&&signatureMode(currentMode)&&window.SEYVEO_MUSIC?.state?.()?.queueFinished))&&!$('sayviMusicPage')?.hidden)))}
 const isListeningMode=mode=>['home','music','radio','hifi','cinema'].includes(mode);
 const homeMode=mode=>signatureMode(mode);
 function parentFor(mode){return mode==='watch'?$('svWatchGallery'):mode==='care'?$('calendarSpaceDialog'):['hifi','cinema'].includes(mode)?$('svSoundLabDialog'):document.body}
 let lastStatusMinute=-1;
 function updatePresence(){if(overlay.dataset.signatureWatch==='true'){watchPresence.hidden=false;const online=navigator.onLine!==false,status=online?'Сэйви · на связи':'Сэйви · нет связи';setText(watchPresence,status);watchPresence.dataset.shineText=status;const minute=Math.floor(Date.now()/60000);if(online&&lastStatusMinute!==minute){lastStatusMinute=minute;watchPresence.classList.remove('is-light-pass');if(!matchMedia('(prefers-reduced-motion: reduce)').matches){void watchPresence.offsetWidth;watchPresence.classList.add('is-light-pass')}}else if(!online)watchPresence.classList.remove('is-light-pass');voiceButton.hidden=true;return}const wake=window.SEYVEO_WAKE?.state?.();const eligible=['home','music','radio','standby'].includes(currentMode);presence.hidden=currentMode==='care';presence.textContent=eligible&&wake?.active?(wake.ready?'Позовите: «Сэйви» или «Сэй»':'Подключаю микрофон…'):navigator.onLine===false?'Сэйви · нет сети':'Сэйви на связи';voiceButton.hidden=!(eligible&&wake?.supported);voiceButton.textContent=wake?.active?'Выключить вызов голосом':'Включить вызов голосом';}
 function setText(el,value){if(el.textContent!==value)el.textContent=value}

 const WATCH_BACKGROUND=Object.freeze({white:['#e4eeeb','#c4d5d1'],graphite:['#252d34','#101418'],emerald:['#172b27','#081411'],sapphire:['#192b44','#080f23'],plum:['#34292a','#171111']});
 let lastWatchBackground='';
 function updateWatchChrome(){
  const state=nativeWatch?.state?.();if(!state)return;
  const palette=state.palette||'emerald',dynamic=state.chameleon?.top&&state.chameleon?.bottom;
  const colors=dynamic?[state.chameleon.top,state.chameleon.bottom]:(WATCH_BACKGROUND[palette]||WATCH_BACKGROUND.emerald);
  overlay.dataset.watchPalette=palette;overlay.dataset.chameleon=String(!!dynamic);
  const backgroundKey=colors.join('|');
  if(backgroundKey!==lastWatchBackground){lastWatchBackground=backgroundKey;overlay.style.setProperty('--sv-watch-bg-mid',colors[0]);overlay.style.setProperty('--sv-watch-bg-edge',colors[1]);overlay.style.setProperty('background','radial-gradient(ellipse at 50% 43%,var(--sv-watch-bg-mid),var(--sv-watch-bg-edge) 88%)','important')}
  const music=window.SEYVEO_MUSIC?.state?.(),show=!state.remoteOpen&&!state.editing&&!state.careOpen&&listening();
  // Track text is passive information, not an extra player on non-music faces.
  watchInfo.hidden=!show;watchRestart.hidden=!(state.hasPlayer&&!state.remoteOpen&&!state.editing&&music?.queueFinished&&!listening());
  if(show){let info={};try{info=window.SEYVEO_MUSIC?.diagnostics?.()||{}}catch{}const radio=music?.source==='radio',station=radio?window.SEYVEO_RADIO?.currentStation?.():null;setText(watchInfo.querySelector('strong'),String(radio?(station?.name||'Радио'):(music?.title||music?.track?.title||info.title||$('sayviMusicTrack')?.textContent||'Музыка')));setText(watchInfo.querySelector('small'),String(radio?'Радио':(music?.artist||music?.track?.artist||info.artist||$('sayviMusicArtist')?.textContent||'')))}
 }
 document.addEventListener('seyveo:watch-palette',()=>{if(nativeWatchActive())updateWatchChrome()});
 watchPresence.addEventListener('click',()=>{if(nativeWatch?.editing?.())nativeWatch.closePicker();else nativeWatch?.openPicker?.();updateWatchChrome()});
 watchRestart.addEventListener('click',()=>{window.SEYVEO_MUSIC?.restartCurrentQueue?.();updateWatchChrome()});
 function updateMeta(force=false){const now=new Date();if(overlay.dataset.signatureWatch==='true'&&nativeWatchActive()){updateWatchChrome();updateReview();return}if(currentMode==='standby'||currentMode==='watch'){setText(title,timeFormat.format(now));setText(sub,dateFormat.format(now));return}if(!listeningClock.hidden)setText(listeningClock,timeFormat.format(now));if(currentMode==='care'){const c=careInfo();if(c){setText(title,$(c.clock)?.textContent||'');setText(sub,$(c.stage)?.textContent||'')}return}const state=window.SEYVEO_MUSIC?.state?.(),radio=state?.source==='radio',station=radio?window.SEYVEO_RADIO?.currentStation?.():null;const t=radio?(station?.name||'Радио'):($('sayviMusicTrack')?.textContent||'Музыка');const a=radio?['Радио',station?.quality].filter(Boolean).join(' · '):($('sayviMusicArtist')?.textContent||'');if(title.textContent!==t)title.textContent=t;if(sub.textContent!==a)sub.textContent=a}
 function paintColor(){if(nativeWatchActive())updateWatchChrome()}
 function paintMode(mode){overlay.dataset.mode=mode;const signature=signatureMode(mode)&&nativeWatchActive();overlay.dataset.signatureWatch=String(signature);watchShell.hidden=!signature;fallbackContent.hidden=signature;if(signature){updateWatchChrome();updatePresence();return}listeningClock.hidden=!['home','music','radio'].includes(mode);const labels={standby:['STANDBY','Сэйви рядом','Экран в спокойном режиме. Коснитесь или поднимите телефон, чтобы продолжить.'],home:['AMBIENT','Сэйви позаботилась о вашем комфорте','Экран приглушён для комфорта и экономии энергии на OLED. Музыка продолжает играть.'],music:['LISTENING','Музыка звучит.','Экран отдыхает. Наслаждайтесь любимой музыкой без лишних деталей.'],radio:['ON AIR','Эфир продолжается.','Экран приглушён. Любимая радиостанция остаётся с вами.'],watch:['PRESENCE','Время для себя.','Спокойный экран времени. Коснитесь, чтобы вернуться к циферблату.'],care:['CARE','Время для отдыха.','Практика продолжается. Коснитесь экрана, если нужно изменить или завершить её.'],hifi:['HI-FI','Время услышать музыку.','Интерфейс приглушён. Воспроизведение продолжается, настройки звука не меняются.'],cinema:['CINEMA','Погрузитесь в звучание.','Интерфейс приглушён. Настройки звука остаются без изменений.']};const [name,h,c]=labels[mode];setText(brand,'SEYVEO · '+name);setText(heading,h);setText(copy,c);updatePresence()}

 function capture(){canvas.hidden=true;fallback.hidden=false;const source=$('orb')?.querySelector('canvas[data-seyveo-signature]');if(!source?.width||!source.height||source.width<4)return;try{const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;const ratio=Math.min(1,256/Math.max(source.width,source.height));canvas.width=Math.max(1,Math.round(source.width*ratio));canvas.height=Math.max(1,Math.round(source.height*ratio));ctx.drawImage(source,0,0,canvas.width,canvas.height);if(!ctx.getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0))return;canvas.hidden=false;fallback.hidden=true}catch{}}
 function notify(){document.dispatchEvent(new CustomEvent('seyveo:ambient-state',{detail:{active}}))}
 function exit(rearm=true){clearTimeout(timer);timer=0;clearTimeout(grace);grace=0;clearInterval(rotateTimer);clearInterval(shiftTimer);clearInterval(metaTimer);metaTimer=0;armedAt=0;armedMode='';manualLab='';reviewButton.hidden=true;reviewDetail.hidden=true;lastReviewTotal=null;lastReviewDemo=null;reviewUntil=0;if(active){lastStatusMinute=-1;watchPresence.classList.remove('is-light-pass');active=false;currentMode='';const mounted=nativeWatch;nativeWatch=null;mounted?.close?.();watchShell.hidden=true;fallbackContent.hidden=false;overlay.dataset.signatureWatch='false';overlay.style.removeProperty('background');lastWatchBackground='';delete overlay.dataset.chameleon;root.classList.remove('sv-listening-ambient');overlay.classList.remove('is-active');overlay.setAttribute('aria-hidden','true');overlay.tabIndex=-1;if(document.activeElement===overlay||overlay.contains(document.activeElement)){if(previousFocus?.isConnected&&visible(previousFocus))previousFocus.focus({preventScroll:true});else overlay.blur()}previousFocus=null;gravity=null;motionSamples=0;notify();if(overlay.parentNode!==document.body)document.body.append(overlay)}if(rearm)sync()}
 function enter(){timer=0;const mode=scenario();if(!mode||active||mode!==armedMode){armedAt=0;armedMode='';sync();return}const parent=parentFor(mode);if(!parent)return;active=true;currentMode=mode;ambientRoute=location.hash;activeAt=performance.now();gravity=null;motionSamples=0;colorIndex=0;previousFocus=document.activeElement;if(overlay.parentNode!==parent)parent.append(overlay);if(signatureMode(mode)){watchShell.hidden=false;fallbackContent.hidden=true;try{nativeWatch=window.SEYVEO_WATCH?.mountAmbient?.(watchSlot)||null}catch(error){console.warn('SEYVEO Ambient: native watch unavailable',error);nativeWatch=null}if(!nativeWatch){exit(false);watchShell.hidden=true;fallbackContent.hidden=false;return}}paintMode(mode);if(!nativeWatch)capture();updateMeta(true);paintColor();overlay.setAttribute('aria-hidden','false');overlay.tabIndex=0;overlay.classList.add('is-active');root.classList.toggle('sv-listening-ambient',isListeningMode(mode)||mode==='standby');notify();if(!nativeWatch)overlay.focus({preventScroll:true});metaTimer=setInterval(sync,1000);let step=0;shiftTimer=setInterval(()=>{step++;overlay.style.setProperty('--sv-ambient-x',[-4,4,0][step%3]+'px');overlay.style.setProperty('--sv-ambient-y',[3,-3,0][step%3]+'px')},180000)}
 function sync(){syncAwake();const mode=scenario();if(!mode){if(active||armedAt||timer)exit(false);return}if(active){if(mode!==currentMode){if(homeMode(mode)&&homeMode(currentMode)){currentMode=mode;paintMode(mode);updateMeta(true);notify();return}exit(false);sync();return}updateMeta();updatePresence();return}if(armedMode!==mode){clearTimeout(timer);timer=0;if(!homeMode(armedMode)||!homeMode(mode))armedAt=0;armedMode=mode}if(!armedAt)armedAt=Date.now();if(!timer)timer=setTimeout(enter,Math.max(0,delayFor(mode)*1000-(Date.now()-armedAt)))}
 function activity(e){if(e&&!e.isTrusted)return;if(active){if(e?.type==='pointerdown'){e.preventDefault();e.stopPropagation()}exit(true)}else if(armedAt){clearTimeout(timer);timer=0;armedAt=0;sync()}}
 overlay.addEventListener('pointerdown',e=>{e.stopPropagation()});
 // Safari does not always synthesize a click for a passive, non-button
 // fullscreen surface. Wake on a completed trusted touch, before other UI
 // handlers; keep review/restart/voice buttons and actual reminder actions.
 function ownsAmbientAction(target){
  if(target?.closest('.seyveo-reminder,#svAmbientWatchPresence,#svAmbientWatchRestart'))return true;
  return !!target?.closest('#svWatchGallery.is-ambient-presentation :is(button,input,select,textarea,[role="button"],.sw-care-wheel,.sw-queue-list,.sw-remote,.sw-care-wheel-panel)');
 }
 function activateAmbient(e){
  if(!active||!e.isTrusted)return;
  const target=e.target?.closest?e.target:e.target?.parentElement;
  // Only actual native controls keep the event. Blank clock/background taps wake Home.
  if(ownsAmbientAction(target))return;
  if(nativeWatch?.ownsGesture?.()&&target?.closest('#svWatchGallery'))return;
  if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();
  if(target?.closest('#svAmbientReview')&&!reviewButton.hidden){exit(false);if(!location.hash||location.hash==='#home'){window.dispatchEvent(new Event('seyveo:open-card-review'));}else{location.hash='#home';let attempts=0;const openReview=()=>{if(!home.hidden&&(!location.hash||location.hash==='#home'))window.dispatchEvent(new Event('seyveo:open-card-review'));else if(++attempts<20)setTimeout(openReview,50)};setTimeout(openReview,0)}return}const voice=target?.closest('.sv-ambient-voice')&&!voiceButton.hidden;const homeWake=signatureMode(currentMode);exit(false);if(homeWake&&location.hash!=='#home')location.hash='#home';sync();if(voice)window.SEYVEO_WAKE?.offer?.()
 }
 let ambientTouch=null,watchTouchUntil=0;
 for(const type of ['touchstart','touchend','touchcancel','pointerdown','pointerup'])window.addEventListener(type,e=>{if(active&&e.target?.closest?.('#svWatchGallery.is-ambient-presentation'))watchTouchUntil=performance.now()+1000},{capture:true,passive:true});
 window.addEventListener('touchstart',e=>{
  if(!active||!e.isTrusted||e.touches.length!==1||ownsAmbientAction(e.target)){ambientTouch=null;return}
  const t=e.touches[0];ambientTouch={id:t.identifier,x:t.clientX,y:t.clientY,at:performance.now()};
 },{capture:true,passive:true});
 window.addEventListener('touchcancel',()=>{ambientTouch=null},{capture:true,passive:true});
 window.addEventListener('touchend',e=>{
  const start=ambientTouch;ambientTouch=null;if(!active||!start||!e.isTrusted)return;
  const t=Array.from(e.changedTouches).find(t=>t.identifier===start.id);
  if(!t||performance.now()-start.at>=450||Math.hypot(t.clientX-start.x,t.clientY-start.y)>24)return;
  activateAmbient(e);
 },{capture:true,passive:false});
 // Desktop and keyboard-generated button clicks remain supported.
 window.addEventListener('click',activateAmbient,{capture:true,passive:false});
 overlay.addEventListener('keydown',e=>{if(ownsAmbientAction(e.target))return;if((e.target===voiceButton||e.target===reviewButton)&&e.key!=='Escape')return;if(['Enter',' ','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();exit(true)}});
 for(const name of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(name,e=>{if(!active&&!overlay.contains(e.target))activity(e)},{capture:true,passive:true});
 document.addEventListener('pointermove',e=>{if(!active&&e.pointerType==='mouse'&&(Math.abs(e.movementX)+Math.abs(e.movementY)>2))activity(e)},{passive:true});
 function motion(e){if(nativeWatch?.editing?.()||voiceBusy||performance.now()<watchTouchUntil||!active||!prefs.motion||!motionReady||performance.now()-activeAt<1200)return;const a=e.accelerationIncludingGravity;if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;const v=[a.x,a.y,a.z],n=Math.hypot(...v);if(n<5||n>16)return;if(!gravity){gravity=v;return}const delta=Math.hypot(...v.map((x,i)=>x-gravity[i]));const dynamic=e.acceleration;const shake=dynamic&&[dynamic.x,dynamic.y,dynamic.z].every(Number.isFinite)?Math.hypot(dynamic.x,dynamic.y,dynamic.z):0;if(delta>3.5||shake>3.5){if(++motionSamples>=2){const homeWake=signatureMode(currentMode);exit(true);if(homeWake&&location.hash&&location.hash!=='#home')location.hash='#home'}}else motionSamples=0}
 if('DeviceMotionEvent'in window&&typeof window.DeviceMotionEvent.requestPermission!=='function')motionReady=true;
 window.addEventListener('devicemotion',motion,{passive:true});
 const musicPage=$('sayviMusicPage');
 const themeLabels={ambient:'Ambient',light:'Светлая',dark:'Тёмная'};
 function applyTheme(){if(musicPage)musicPage.dataset.playerAppearance=prefs.theme;paintColor()}
 applyTheme();
 let motionAsked=false;
 async function requestMotion(){if(motionAsked||motionReady||!('DeviceMotionEvent'in window))return;motionAsked=true;try{motionReady=typeof window.DeviceMotionEvent.requestPermission==='function'?await window.DeviceMotionEvent.requestPermission()==='granted':true}catch{motionReady=false}}
 // iOS requires a real user gesture; request only on a relevant interaction.
 document.addEventListener('click',e=>{if(e.isTrusted&&!motionReady&&!motionAsked&&(onHome()||e.target.closest?.('#svAmbientOpen')))void requestMotion()},{capture:true,passive:true});
 if(wakeRow){
 const menu=$('svNowMenu'),opener=document.createElement('button'),settings=document.createElement('div');
 opener.type='button';opener.id='svAmbientOpen';opener.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z"/></svg><span>Оформление</span><small></small>';wakeRow.after(opener);
 settings.id='svAmbientSettings';settings.hidden=true;menu.append(settings);
 function syncOpener(){opener.querySelector('small').textContent=themeLabels[prefs.theme]}
 function setPage(next,focus=true){
  menu.dataset.ambientPage=next;settings.hidden=next==='main';syncOpener();
  if(next==='main'){if(focus)opener.focus({preventScroll:true});return}
  settings.innerHTML='<div class="sv-ambient-head"><strong>Оформление</strong></div>'+themes.map(v=>'<button type="button" class="sv-appearance-choice" data-appearance="'+v+'" aria-pressed="'+(prefs.theme===v)+'"><span class="sv-appearance-preview" aria-hidden="true"></span><span>'+themeLabels[v]+'</span><span class="sv-appearance-check" aria-hidden="true">'+(prefs.theme===v?'✓':'')+'</span></button>').join('')+'<button type="button" class="sv-ambient-done" data-ambient-action="back">Готово</button>';
  menu.scrollTop=0;if(focus)settings.querySelector('button[aria-pressed=true]')?.focus({preventScroll:true});
 }
 opener.addEventListener('click',e=>{e.stopPropagation();setPage('settings')});
 settings.addEventListener('click',e=>{const btn=e.target.closest('button');if(!btn)return;e.stopPropagation();
 if(btn.dataset.ambientAction==='back'){setPage('main');return}
 if(themes.includes(btn.dataset.appearance)){prefs.theme=btn.dataset.appearance;save();applyTheme();setPage('settings')}
 });
 new MutationObserver(()=>{if(menu.hidden)setPage('main',false)}).observe(menu,{attributes:true,attributeFilter:['hidden']});
 syncOpener();
 }
 for(const name of ['playing','play','pause','ended','error','emptied'])audio.addEventListener(name,sync);
 document.addEventListener('seyveo:wake-state',e=>{if(e.detail?.armed||e.detail?.replying){if(!nativeWatchActive())exit(false)}else if(active){updatePresence()}else sync()});
 window.addEventListener('seyveo:wellness-changed',()=>{if(active&&overlay.dataset.signatureWatch==='true')updateMeta(true)});
 document.addEventListener('seyveo:music-state',sync);document.addEventListener('seyveo:music-metadata',sync);document.addEventListener('seyveo:music-view',sync);document.addEventListener('visibilitychange',()=>{if(document.hidden){window.SEYVEO_SCREEN_AWAKE?.setAmbient?.(false);exit(false)}else sync()});
 document.addEventListener('seyveo:assistant-presence',e=>{const phase=e.detail?.phase;if(['listening','thinking','speaking'].includes(phase)){voiceBusy=true;if(!nativeWatchActive())exit(false)}else if(['end','listening-end','idle','stop','ack'].includes(phase)){voiceBusy=false;sync()}});
 window.addEventListener('seyveo:manual-voice',()=>{if(!nativeWatchActive())exit(false)});
 document.addEventListener('seyveo:voice-status',e=>{const stage=e.detail?.stage;if(['preparing','playing'].includes(stage)){voiceBusy=true;if(!nativeWatchActive())exit(false)}else if(['idle','error'].includes(stage)){voiceBusy=false;sync()}});
 for(const name of ['online','offline'])window.addEventListener(name,()=>{if(active)updatePresence()});
 document.addEventListener('click',()=>setTimeout(sync,0),true);

 for(const name of ['hashchange','seyveo:route-changed','seyveo:screen-awake-state','pageshow'])window.addEventListener(name,sync);
 window.addEventListener('pagehide',()=>{window.SEYVEO_SCREEN_AWAKE?.setAmbient?.(false);exit(false)});window.addEventListener('resize',()=>{if(active&&!nativeWatchActive())exit(true)});
 new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['hidden']});
 if($('ask'))new MutationObserver(sync).observe($('ask'),{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
 const musicObserver=new MutationObserver(sync);if(musicPage)musicObserver.observe(musicPage,{attributes:true,attributeFilter:['hidden','class','data-music-view']});if($('svNowMenu'))musicObserver.observe($('svNowMenu'),{attributes:true,attributeFilter:['hidden']});
 if($('orbCluster'))musicObserver.observe($('orbCluster'),{attributes:true,attributeFilter:['data-home-care']});
 document.addEventListener('close',e=>{if(e.target?.open)return;if(active&&nativeWatchActive()&&e.target!==nativeWatch.element)return;if(active)exit(false);sync()},true);
 document.addEventListener('cancel',e=>{if(active&&overlay.parentNode===e.target){e.preventDefault();exit(true)}},true);
 function installLabAction(){
  const d=$('svSoundLabDialog');if(!d?.open)return;
  const shadow=$('svSoundLabFrame')?.shadowRoot,head=shadow?.querySelector('.sv-lab-header-player');
  if(!head)return;
  let b=head.querySelector('[data-sv-ambient-lab]');
  if(!b){b=document.createElement('button');b.type='button';b.dataset.svAmbientLab='';b.textContent='Экран ожидания';b.setAttribute('aria-label','Включить Ambient для прослушивания');b.style.cssText='display:block;margin:0 auto 2px;padding:4px 12px;min-height:32px;background:transparent;border:0;color:#216d68;font:500 12px system-ui;cursor:pointer';b.addEventListener('click',()=>{const mode=labMode();if(!mode||!listening())return;exit(false);manualLab=mode;armedMode=mode;enter()});head.append(b)}
  b.hidden=!labMode()||!listening();b.style.display=b.hidden?'none':'block';
 }
 let labRetry=0,labAttempts=0;
 function probeLab(){clearTimeout(labRetry);if(!$('svSoundLabDialog')?.open)return;installLabAction();if(++labAttempts<20)labRetry=setTimeout(probeLab,500)}
 document.addEventListener('seyveo:music-state',installLabAction);
 document.addEventListener('click',()=>setTimeout(installLabAction,0),true);
 new MutationObserver(records=>{if(records.some(r=>r.target.tagName==='DIALOG')){sync();if($('svSoundLabDialog')?.open){labAttempts=0;probeLab()}}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});

 window.SEYVEO_AMBIENT=Object.freeze({active:()=>active,mode:()=>currentMode,settings:()=>({...prefs}),exit:()=>exit(true)});sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();