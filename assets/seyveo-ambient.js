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
 #svAmbientListening{position:fixed!important;inset:0!important;z-index:2147482000!important;display:grid!important;place-items:center!important;box-sizing:border-box!important;background:var(--sv-ambient-bg,#080f23)!important;color:#a6b3b8!important;opacity:0;visibility:hidden;pointer-events:none!important;transition:opacity .55s ease,background-color 3s ease,visibility .55s!important;overflow:hidden!important;isolation:isolate;touch-action:manipulation;user-select:none}
 #svAmbientListening.is-active{opacity:1;visibility:visible;pointer-events:auto!important;cursor:pointer;-webkit-tap-highlight-color:transparent}
 #svAmbientListening.is-active .sv-ambient-content{pointer-events:auto!important;touch-action:manipulation}
 #svAmbientListening .sv-ambient-content{display:grid;justify-items:center;gap:14px;width:min(78vw,360px);text-align:center;transform:translate(var(--sv-ambient-x,0px),var(--sv-ambient-y,0px));transition:transform 1s ease}
 #svAmbientListening .sv-ambient-brand{font:500 10px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:.24em;color:#84969b}
 #svAmbientListening .sv-ambient-orb{width:clamp(100px,31vw,168px);height:auto;aspect-ratio:1;display:grid;place-items:center;position:relative;margin:12px 0}
 #svAmbientListening .sv-ambient-orb canvas,#svAmbientListening .sv-ambient-orb svg{width:100%;height:100%;display:block;position:absolute;inset:0}
 #svAmbientListening .sv-ambient-orb canvas{filter:brightness(.46) saturate(.83);object-fit:contain}
 #svAmbientListening .sv-ambient-orb canvas[hidden],#svAmbientListening .sv-ambient-orb svg[hidden]{display:none!important}
 #svAmbientListening strong{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:500 clamp(17px,4vw,23px)/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#c1cdce}
 #svAmbientListening small{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 12px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#84969b}
 #svAmbientListening .sv-ambient-hint{margin-top:24px;font:400 11px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#84969b}
 #svAmbientListening:focus-visible{outline:2px solid #84969b!important;outline-offset:-4px}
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
 /* Ambient Modes: static sound artwork, restrained OLED-friendly palette. */
 #svAmbientListening{background:radial-gradient(ellipse at 50% 40%,rgba(33,109,104,.16),transparent 52%),#070d0e!important}
 #svAmbientListening .sv-ambient-content{position:relative;width:min(88vw,580px);gap:10px;padding:12px;box-sizing:border-box;max-height:100%;overflow:auto}
 #svAmbientListening .sv-ambient-brand{font-size:11px;letter-spacing:.28em;color:#9eb1ad}
 #svAmbientListening .sv-ambient-scene{position:relative;display:grid;place-items:center;width:min(74vw,410px);height:clamp(112px,28vh,245px);margin:5px 0}
 #svAmbientListening .sv-ambient-art{position:absolute;width:100%;height:100%;inset:0;pointer-events:none}
 #svAmbientListening .sv-ambient-orb{width:clamp(78px,22vw,140px);margin:0;animation:svAmbientBreathe 12s ease-in-out infinite}
 #svAmbientListening .sv-ambient-orb canvas{filter:brightness(.65) saturate(.78)}
 #svAmbientListening .sv-ambient-heading{font:500 clamp(20px,4.4vw,30px)/1.2 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:-.03em;color:#d9e5e0;margin:0;text-wrap:balance}
 #svAmbientListening .sv-ambient-copy{max-width:390px;font:400 clamp(12px,2.7vw,15px)/1.5 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#95aaa5;margin:0}
 #svAmbientListening .sv-ambient-meta{display:grid;justify-items:center;gap:4px;width:100%;margin-top:8px;min-width:0}
 #svAmbientListening .sv-ambient-meta strong{font-size:clamp(17px,4vw,25px);color:#c8d8d2;max-width:100%}
 #svAmbientListening .sv-ambient-meta small{color:#8fa4a0}
 #svAmbientListening .sv-ambient-presence{display:flex;align-items:center;gap:7px;font:400 11px/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:.04em;color:#9bb2ab;margin-top:8px}
 #svAmbientListening .sv-ambient-presence::before{content:'';width:5px;height:5px;border-radius:50%;background:#79a99d}
 #svAmbientListening .sv-ambient-voice{min-height:44px;padding:0 12px;color:#a6c5bc;background:transparent;border:0;border-bottom:1px solid #28413b;font:400 13px/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;cursor:pointer}
 #svAmbientListening .sv-ambient-voice[hidden],#svAmbientListening .sv-ambient-presence[hidden]{display:none!important}
 #svAmbientListening .sv-ambient-hint{margin:4px 0 0;color:#82948f;font-size:12px}
 #svAmbientListening .sv-ambient-motto{font:400 10px/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:.11em;color:#667e78;margin-top:4px}
 #svAmbientListening[data-mode=watch] .sv-ambient-meta strong,#svAmbientListening[data-mode=care] .sv-ambient-meta strong{font-variant-numeric:tabular-nums;font-size:clamp(38px,12vw,76px);letter-spacing:-.04em;font-weight:300}
 #svAmbientListening[data-mode=watch] .sv-ambient-art,#svAmbientListening[data-mode=care] .sv-ambient-art{opacity:.55}
 #svAmbientListening[data-mode=care] .sv-ambient-orb{animation:none}
 #svAmbientListening[data-mode=care] .sv-ambient-motto{display:none}
 /* Signature Standby: real local time, minute-only updates, no video or seconds animation. */
 #svAmbientListening[data-mode=standby]{background:#050a0a!important}
 #svAmbientListening[data-mode=standby] .sv-ambient-content{display:flex;flex-direction:column;align-items:center;width:min(90vw,560px);gap:10px;padding:20px 12px}
 #svAmbientListening[data-mode=standby] .sv-ambient-brand{order:0;color:#7f9690;letter-spacing:.32em;font-size:10px}
 #svAmbientListening[data-mode=standby] .sv-ambient-scene{order:1;width:90px;height:90px;margin:12px 0 2px}
 #svAmbientListening[data-mode=standby] .sv-ambient-art{display:none}
 #svAmbientListening[data-mode=standby] .sv-ambient-orb{width:72px;animation:none}
 #svAmbientListening[data-mode=standby] .sv-ambient-meta{order:2;gap:7px;margin:0 0 18px}
 #svAmbientListening[data-mode=standby] .sv-ambient-meta strong{font:250 clamp(64px,18vw,126px)/1 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:-.07em;font-variant-numeric:tabular-nums;color:#c1d5cf;overflow:visible}
 #svAmbientListening[data-mode=standby] .sv-ambient-meta small{font-size:clamp(13px,3.8vw,18px);color:#829e95;white-space:normal;text-transform:none}
 #svAmbientListening[data-mode=standby] .sv-ambient-heading{order:3;font-size:clamp(18px,4vw,23px);color:#b4c8c0}
 #svAmbientListening[data-mode=standby] .sv-ambient-copy{order:4;max-width:320px;color:#81958d;font-size:13px}
 #svAmbientListening[data-mode=standby] .sv-ambient-presence{order:5;margin-top:8px}
 #svAmbientListening[data-mode=standby] .sv-ambient-voice{order:6}
 #svAmbientListening[data-mode=standby] .sv-ambient-hint{order:7;color:#768c84}
 #svAmbientListening[data-mode=standby] .sv-ambient-motto{order:8;margin-top:10px}
 #svAmbientListening .sv-ambient-listening-clock{font:300 20px/1.1 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#9eb3aa;font-variant-numeric:tabular-nums;letter-spacing:.06em}
 #svAmbientListening .sv-ambient-listening-clock[hidden]{display:none!important}
 @media(max-height:500px){#svAmbientListening[data-mode=standby] .sv-ambient-content{gap:4px;padding:6px}#svAmbientListening[data-mode=standby] .sv-ambient-scene{width:54px;height:54px;margin:0}#svAmbientListening[data-mode=standby] .sv-ambient-orb{width:50px}#svAmbientListening[data-mode=standby] .sv-ambient-meta{margin:0 0 4px}#svAmbientListening[data-mode=standby] .sv-ambient-meta strong{font-size:clamp(45px,12vh,76px)}#svAmbientListening[data-mode=standby] .sv-ambient-copy{display:none}}
 /* Original SEYVEO watch faces, without a second player or decorative artwork. */
 #svAmbientListening[data-signature-watch="true"]{background:radial-gradient(ellipse at 50% 43%,#19243a 0%,#101724 56%,#080f23 100%)!important}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-content{display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;align-content:center;justify-items:center;align-items:center;width:100%;height:100%;max-height:100%;padding:max(22px,env(safe-area-inset-top,0px)) 18px max(24px,env(safe-area-inset-bottom,0px));gap:12px;box-sizing:border-box;overflow:hidden}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-brand{font:400 11px/1.5 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:.11em;text-transform:none;color:#91aaa4}
 #svAmbientListening[data-signature-watch="true"] :is(.sv-ambient-scene,.sv-ambient-heading,.sv-ambient-copy,.sv-ambient-meta,.sv-ambient-hint,.sv-ambient-motto,.sv-ambient-listening-clock,.sv-ambient-voice){display:none!important}
 #svAmbientWatch{width:min(88vw,64vh,560px);aspect-ratio:1;align-self:center;justify-self:center;flex:none;pointer-events:none}
 #svAmbientWatch[hidden],#svAmbientRestart[hidden]{display:none!important}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-presence{margin:0;color:#9bb2ab;font-size:12px;letter-spacing:.035em;justify-content:center;min-height:20px}
 #svAmbientRestart{display:grid;justify-items:center;gap:0;align-content:center;min-height:58px;color:#b0c1bd}
 #svAmbientRestart>span{font:400 14px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}
 #svAmbientRestart button{font:400 13px/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;min-height:44px;background:transparent!important;color:#89bdb0!important;border:0!important;box-shadow:none!important;padding:4px 15px;cursor:pointer}
 #svAmbientRestart button:focus-visible{outline:1px solid #89bdb0;border-radius:12px}
 @media(max-height:500px){#svAmbientListening[data-signature-watch="true"] .sv-ambient-content{gap:4px;padding:8px 12px}#svAmbientWatch{width:min(76vw,67vh,560px)}#svAmbientListening[data-signature-watch="true"][data-queue-finished="true"] #svAmbientWatch{width:min(76vw,52vh,560px)}#svAmbientRestart{min-height:48px}#svAmbientRestart button{min-height:32px}}
 /* Ambient information uses the existing Watch spectrum and existing reminder panel. */
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-content{grid-template-rows:auto minmax(0,1fr) auto auto auto;gap:8px}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-brand{grid-row:1}
 #svAmbientListening[data-signature-watch="true"] #svAmbientWatch{grid-row:2;min-height:0}
 #svAmbientListening[data-signature-watch="true"] #svAmbientNow{grid-row:3}
 #svAmbientListening[data-signature-watch="true"] #svAmbientRestart{grid-row:4}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-presence{grid-row:5}
 #svAmbientListening[data-now-playing="true"] #svAmbientWatch{width:min(88vw,60vh,560px,max(110px,calc(100dvh - 174px)))}
 #svAmbientNow{display:grid;justify-items:center;gap:3px;min-width:0;width:min(84vw,440px);text-align:center}
 #svAmbientNow[hidden],#svAmbientNowSpectrum[hidden]{display:none!important}
 #svAmbientNow strong{font:500 clamp(13px,3.8vw,19px)/1.25 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#c5d3d0;max-width:100%}
 #svAmbientNow small{font:400 12px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#8da7a0;max-width:100%}
 #svAmbientNowSpectrum{width:min(44vw,175px);height:24px;display:block;overflow:visible}
 #svAmbientNowSpectrum rect{fill:#77b7a5}
 #svAmbientWatch #swa-bars rect{fill:#87c5b0}
 /* Keep the track attached to the dial, with a quiet status at the bottom. */
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-content{position:relative;grid-template-rows:auto auto;align-content:center;row-gap:clamp(12px,2.4vh,24px);padding-top:max(56px,calc(env(safe-area-inset-top,0px) + 32px));padding-bottom:max(56px,calc(env(safe-area-inset-bottom,0px) + 32px))}
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-brand{position:absolute;top:max(22px,env(safe-area-inset-top,0px));left:0;right:0;text-align:center}
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] #svAmbientWatch{grid-row:1;width:min(88vw,60vh,560px,max(84px,calc(100vh - 222px)));width:min(88vw,60dvh,560px,max(84px,calc(100dvh - 222px)))}
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] #svAmbientNow{grid-row:2;gap:4px}
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-presence{position:absolute;bottom:max(24px,env(safe-area-inset-bottom,0px));left:0;right:0}
 #svAmbientNow strong{color:#d1dce5}
 #svAmbientNow small{color:#a1b0c2}
 #svAmbientNowSpectrum rect{fill:#87c5b0}
 @media(max-height:500px){
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-content{row-gap:5px;padding-top:30px;padding-bottom:30px}
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-brand{top:8px}
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-presence{bottom:8px}
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] #svAmbientWatch{width:min(76vw,58vh,max(84px,calc(100vh - 130px)))}
 }
 html.sv-listening-ambient body .seyveo-reminder{z-index:2147482100!important;left:50%!important;right:auto!important;transform:translateX(-50%);width:min(390px,calc(100vw - 28px))!important;background:#20282c!important;color:#dce7e4!important;border:1px solid #52645f!important;box-shadow:0 10px 30px rgba(0,0,0,.25)!important;--secondary:#a5bab3;--text:#dce7e4;--line:#52645f;--card2:#293632}
 html.sv-listening-ambient body .seyveo-reminder-caption{color:#9bc0b4}
 html.sv-listening-ambient body .seyveo-reminder-actions button{color:#dce7e4!important}
 @media(max-height:500px){#svAmbientListening[data-signature-watch="true"] .sv-ambient-content{gap:3px}#svAmbientNowSpectrum{height:16px}#svAmbientNow small{font-size:10px}#svAmbientListening[data-now-playing="true"] #svAmbientWatch{width:min(76vw,58vh,max(100px,calc(100dvh - 120px)))}}
 /* Signature status and mode caption are anchored to the viewport, not a grid cell. */
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-content{position:relative;grid-template-rows:minmax(0,1fr) auto;align-content:center;padding:max(52px,calc(env(safe-area-inset-top,0px) + 35px)) 18px max(52px,calc(env(safe-area-inset-bottom,0px) + 32px))}
 #svAmbientListening[data-signature-watch="true"] #svAmbientWatch{grid-row:1}
 #svAmbientListening[data-signature-watch="true"] #svAmbientRestart{grid-row:2}
 #svAmbientListening[data-signature-watch="true"] #svAmbientNow{grid-row:2}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-presence,
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-presence{position:absolute!important;grid-area:auto!important;inset:auto 0 auto 0!important;top:calc(13px + env(safe-area-inset-top,0px))!important;justify-self:stretch;justify-content:center;text-align:center;display:block;margin:0;font:540 12px/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;letter-spacing:.13em;text-transform:uppercase;color:#dfe6ec;min-height:0;pointer-events:none;white-space:nowrap}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-presence::before{display:none}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-presence::after{content:attr(data-shine-text);position:absolute;inset:0;display:block;color:transparent;-webkit-text-fill-color:transparent;background-image:linear-gradient(105deg,transparent 35%,rgba(160,207,234,.2) 41%,rgba(189,228,250,.96) 47%,#fff 50%,rgba(188,226,249,.96) 53%,rgba(160,207,234,.2) 59%,transparent 65%);background-size:230% 100%;background-position:100% 50%;-webkit-background-clip:text;background-clip:text;opacity:0}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-presence.is-light-pass::after{animation:svAmbientStatusLight 1.65s cubic-bezier(.26,.06,.2,1) 1 both}
 @keyframes svAmbientStatusLight{0%{background-position:100% 50%;opacity:0}12%{opacity:1}88%{opacity:1}100%{background-position:0% 50%;opacity:0}}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-brand,
 #svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-brand{position:absolute!important;grid-area:auto!important;inset:auto 0 max(20px,calc(env(safe-area-inset-bottom,0px) + 7px)) 0!important;text-align:center;justify-self:stretch;font-size:10px;color:#91a1b6;pointer-events:none}
 html.sv-listening-ambient body .seyveo-reminder{top:calc(44px + env(safe-area-inset-top,0px))!important;padding:10px 14px 8px!important;background:#19243a!important;border:1px solid #40547a!important;border-radius:20px!important;--secondary:#a1b0c2;--text:#dfe6ec;--line:#40547a;--card2:#222f47}
 html.sv-listening-ambient body .seyveo-reminder-caption{font-size:10px;color:#b5c5dc;letter-spacing:.08em}
 html.sv-listening-ambient body .seyveo-reminder-title{margin-top:5px;font-size:14px}
 html.sv-listening-ambient body .seyveo-reminder-copy{margin:3px 0 5px}
 html.sv-listening-ambient body .seyveo-reminder-actions{gap:6px}
 html.sv-listening-ambient body .seyveo-reminder-actions button{background:transparent!important;box-shadow:none!important;border-color:#40547a!important}
 @media(max-width:649px) and (pointer:coarse){#svAmbientListening[data-signature-watch="true"] .sv-ambient-presence{font-size:13px}}
 @media(max-height:500px){
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-content{padding-top:30px;padding-bottom:30px}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-presence,#svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-presence{top:6px!important}
 #svAmbientListening[data-signature-watch="true"] .sv-ambient-brand,#svAmbientListening[data-signature-watch="true"][data-now-playing="true"] .sv-ambient-brand{bottom:6px!important}
 html.sv-listening-ambient body .seyveo-reminder{top:calc(28px + env(safe-area-inset-top,0px))!important}
 }
 @media(prefers-reduced-motion:reduce){#svAmbientListening .sv-ambient-presence.is-light-pass::after{animation:none!important}}
 /* Stable standby geometry: the dial never follows the changing music text.
    Both track metadata and the restart action occupy the same reserved slot. */
 #svAmbientListening#svAmbientListening[data-signature-watch="true"] .sv-ambient-content{
  --sv-ambient-dial-size:min(88vw,60vh,560px,max(84px,calc(100vh - 222px)));
  --sv-ambient-dial-size:min(88vw,60dvh,560px,max(84px,calc(100dvh - 222px)));
  --sv-ambient-info-gap:clamp(12px,2.4vh,24px);
  display:grid!important;grid-template-rows:minmax(0,1fr) var(--sv-ambient-dial-size) minmax(0,1fr)!important;
  align-content:stretch!important;gap:0!important;
  padding:max(52px,calc(env(safe-area-inset-top,0px) + 35px)) 18px max(52px,calc(env(safe-area-inset-bottom,0px) + 32px))!important
 }
 #svAmbientListening#svAmbientListening[data-signature-watch="true"] #svAmbientWatch{grid-row:2!important;grid-column:1;align-self:center;justify-self:center;width:var(--sv-ambient-dial-size)!important;height:var(--sv-ambient-dial-size)!important}
 #svAmbientListening#svAmbientListening[data-signature-watch="true"] :is(#svAmbientNow,#svAmbientRestart){grid-row:3!important;grid-column:1;align-self:start;justify-self:center;margin:var(--sv-ambient-info-gap) 0 0!important;min-height:0}
 #svAmbientListening[data-signature-watch="true"] #svAmbientRestart:not([hidden]),#svAmbientListening[data-signature-watch="true"] #svAmbientNow:not([hidden]){animation:svAmbientInfoReveal .32s ease-out both}
 @keyframes svAmbientInfoReveal{from{opacity:0}to{opacity:1}}
 @media(max-height:500px){
  #svAmbientListening#svAmbientListening[data-signature-watch="true"] .sv-ambient-content{--sv-ambient-dial-size:min(76vw,50vh,560px,max(76px,calc(100vh - 190px)));--sv-ambient-info-gap:4px;padding:26px 12px!important}
  #svAmbientListening#svAmbientListening[data-signature-watch="true"] #svAmbientRestart button{min-height:32px}
 }
 @media(prefers-reduced-motion:reduce){#svAmbientListening[data-signature-watch="true"] #svAmbientRestart:not([hidden]),#svAmbientListening[data-signature-watch="true"] #svAmbientNow:not([hidden]){animation:none!important}}
 /* Real review count, with an explicit training label. No duplicated card data. */
 #svAmbientListening[data-signature-watch="true"] #svAmbientReview{position:absolute!important;grid-area:auto!important;top:calc(40px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);width:min(86vw,350px);min-height:44px;display:grid;justify-items:center;align-content:center;gap:3px;padding:4px 10px!important;box-sizing:border-box;border:0!important;background:transparent!important;box-shadow:none!important;color:#b5c5dc;font:400 12px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;text-align:center;z-index:2;cursor:pointer}
 #svAmbientReview[hidden],#svAmbientReviewDetail[hidden]{display:none!important}
 #svAmbientReviewCount{display:flex;align-items:center;gap:6px;max-width:100%}
 #svAmbientReviewCount::before{content:'';width:5px;height:5px;border-radius:50%;background:#87c5b0;flex:none}
 #svAmbientReviewDetail{display:block;color:#dfe6ec;font-size:13px;font-weight:450;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;animation:svAmbientInfoReveal .32s ease-out both}
 #svAmbientReview:focus-visible{outline:1px solid #87c5b0;border-radius:12px}
 html.sv-listening-ambient body:has(.seyveo-reminder) #svAmbientReview{visibility:hidden!important;pointer-events:none!important}
 @media(max-height:500px){#svAmbientListening[data-signature-watch="true"] #svAmbientReview{top:22px;min-height:32px;font-size:11px}#svAmbientReviewDetail{font-size:11px}}
 @media(prefers-reduced-motion:reduce){#svAmbientReviewDetail{animation:none!important}}
 @keyframes svAmbientBreathe{0%,100%{transform:scale(.97)}50%{transform:scale(1.025)}}
 @media(max-height:500px){#svAmbientListening .sv-ambient-scene{height:92px;margin:0}#svAmbientListening .sv-ambient-orb{width:70px}#svAmbientListening .sv-ambient-content{gap:5px}#svAmbientListening .sv-ambient-motto{display:none}}
 @media(prefers-reduced-motion:reduce){#svAmbientListening,#svAmbientListening .sv-ambient-content{transition:none!important}#svAmbientListening .sv-ambient-orb{animation:none!important}}
 @media(max-height:360px){#svAmbientListening .sv-ambient-scene{display:none}}
 `;document.head.append(style);
 const overlay=document.createElement('div');overlay.id='svAmbientListening';overlay.setAttribute('role','button');overlay.setAttribute('aria-label','Вернуться к обычному экрану');overlay.setAttribute('aria-hidden','true');overlay.tabIndex=-1;
 overlay.setAttribute('role','region');overlay.setAttribute('aria-label','SEYVEO Ambient');
 overlay.innerHTML='<div class="sv-ambient-content"><span class="sv-ambient-brand">SEYVEO · AMBIENT</span><div id="svAmbientWatch" hidden role="img"></div><div id="svAmbientRestart" hidden><span>Музыка закончилась</span><button type="button" aria-label="Включить музыку снова">Включить снова?</button></div><span class="sv-ambient-listening-clock" hidden></span><div class="sv-ambient-scene"><svg class="sv-ambient-art" viewBox="0 0 420 250" aria-hidden="true" fill="none"><defs><linearGradient id="svAmbientWave"><stop stop-color="#22423e" stop-opacity="0"/><stop offset=".5" stop-color="#4f8175" stop-opacity=".55"/><stop offset="1" stop-color="#22423e" stop-opacity="0"/></linearGradient><radialGradient id="svAmbientHalo"><stop stop-color="#386e61" stop-opacity=".28"/><stop offset="1" stop-color="#152a27" stop-opacity="0"/></radialGradient></defs><ellipse cx="210" cy="125" rx="148" ry="115" fill="url(#svAmbientHalo)"/><g stroke="url(#svAmbientWave)" stroke-width=".8"><ellipse cx="210" cy="125" rx="82" ry="78"/><ellipse cx="210" cy="125" rx="103" ry="96" opacity=".65"/><ellipse cx="210" cy="125" rx="125" ry="114" opacity=".4"/><path d="M0 130C65 130 72 69 139 87S204 178 269 153 353 111 420 130"/><path d="M0 142C62 142 82 92 143 104S205 162 271 142 358 124 420 142" opacity=".65"/><path d="M0 115C62 115 82 57 143 73S205 184 271 168 358 100 420 115" opacity=".5"/></g></svg><div class="sv-ambient-orb"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="#263d40"/><path d="M56 7C15 29 24 46 58 58S77 80 46 94C67 66 32 67 18 47C13 30 30 11 56 7Z" fill="#216d68"/><path d="M56 7C15 29 24 46 58 58S77 80 46 94" fill="none" stroke="#719c92" stroke-width="4" opacity=".65"/></svg><canvas hidden aria-hidden="true"></canvas></div></div><h2 class="sv-ambient-heading"></h2><p class="sv-ambient-copy"></p><div class="sv-ambient-meta"><strong></strong><small></small></div><span class="sv-ambient-presence">Сэйви на связи</span><button type="button" class="sv-ambient-voice" hidden>Поговорить с Сэйви</button><span class="sv-ambient-hint">Коснитесь экрана, чтобы вернуться</span><span class="sv-ambient-motto">The Intelligence of Sound.</span></div>';
 document.body.append(overlay);
 const title=overlay.querySelector('.sv-ambient-meta strong'),sub=overlay.querySelector('.sv-ambient-meta small'),canvas=overlay.querySelector('canvas'),fallback=overlay.querySelector('.sv-ambient-orb svg'),heading=overlay.querySelector('.sv-ambient-heading'),copy=overlay.querySelector('.sv-ambient-copy'),brand=overlay.querySelector('.sv-ambient-brand'),presence=overlay.querySelector('.sv-ambient-presence'),voiceButton=overlay.querySelector('.sv-ambient-voice'),listeningClock=overlay.querySelector('.sv-ambient-listening-clock');
 const signatureHost=overlay.querySelector('#svAmbientWatch'),restart=overlay.querySelector('#svAmbientRestart'),restartButton=restart.querySelector('button');let signatureFace=null;const signatureMode=mode=>['home','standby','music','radio'].includes(mode);
 const nowPlaying=document.createElement('div');nowPlaying.id='svAmbientNow';nowPlaying.hidden=true;
 const nowTitle=document.createElement('strong'),nowArtist=document.createElement('small');
 const nowSpectrum=document.createElementNS('http://www.w3.org/2000/svg','svg');
 nowSpectrum.id='svAmbientNowSpectrum';nowSpectrum.setAttribute('viewBox','55 206 210 50');nowSpectrum.setAttribute('aria-hidden','true');nowSpectrum.setAttribute('hidden','');
 nowPlaying.append(nowTitle,nowArtist,nowSpectrum);signatureHost.after(nowPlaying);
 const spectrumBands=new Float32Array(31),spectrumSmooth=new Float32Array(31);let spectrumTimer=0,ambientBars=[],harmonyBars=[];
 function stopSpectrum(){clearInterval(spectrumTimer);spectrumTimer=0;spectrumSmooth.fill(0);spectrumBands.fill(0);for(const r of [...ambientBars,...harmonyBars]){r.setAttribute('height','2');r.setAttribute('y','252');r.setAttribute('opacity','.18')}}
 function setupSpectrum(){if(ambientBars.length)return;const original=signatureHost.querySelector('#swa-bars');if(!original)return;ambientBars=[...original.querySelectorAll('[data-band]')];const clone=original.cloneNode(true);clone.removeAttribute('id');nowSpectrum.replaceChildren(clone);harmonyBars=[...clone.querySelectorAll('[data-band]')]}
 function paintAmbientSpectrum(){
  if(!active||document.hidden||!listening()||overlay.dataset.signatureWatch!=='true'){stopSpectrum();return}
  let valid=false;try{valid=window.SEYVEO_MOBILE_AUDIO?.readOutputSpectrum?.(spectrumBands)===true}catch{}
  if(!valid)spectrumBands.fill(0);
  const bars=['harmony','classic'].includes(signatureHost.dataset.face)?harmonyBars:ambientBars;
  for(let i=0;i<31;i++){const value=Number(spectrumBands[i])||0;spectrumSmooth[i]=valid?Math.max(Math.min(1,Math.max(0,value)),spectrumSmooth[i]*.78):0;const r=bars[i];if(!r)continue;const h=2+spectrumSmooth[i]*44;r.setAttribute('height',h.toFixed(2));r.setAttribute('y',(254-h).toFixed(2));r.setAttribute('opacity',valid?'.9':'.18')}
 }
 function updateNowPlaying(){
  setupSpectrum();const state=window.SEYVEO_MUSIC?.state?.(),show=overlay.dataset.signatureWatch==='true'&&listening()&&!signatureFace?.remoteOpen?.()&&!signatureFace?.editing?.();
  if(nowPlaying.hidden===show)nowPlaying.hidden=!show;if(overlay.dataset.nowPlaying!==String(show))overlay.dataset.nowPlaying=String(show);
  const original=signatureHost.querySelector('#swa-bars'),externalSpectrum=['harmony','classic'].includes(signatureHost.dataset.face);if(original)original.style.display=show&&!externalSpectrum&&signatureHost.dataset.face!=='pixel'?'':'none';
  if(!show){nowSpectrum.setAttribute('hidden','');if(spectrumTimer)stopSpectrum();return}
  let info={};try{info=window.SEYVEO_MUSIC?.diagnostics?.()||{}}catch{}
  const radio=state?.source==='radio',station=radio?window.SEYVEO_RADIO?.currentStation?.():null;
  setText(nowTitle,String(radio?(station?.name||info.title||'Радио'):(info.title||$('sayviMusicTrack')?.textContent||'Музыка')));
  setText(nowArtist,String(radio?['Радио',station?.quality||state?.quality].filter(Boolean).join(' · '):(info.artist||$('sayviMusicArtist')?.textContent||'')));
  nowArtist.hidden=!nowArtist.textContent.trim();
  if(externalSpectrum)nowSpectrum.removeAttribute('hidden');else nowSpectrum.setAttribute('hidden','');
  if(!spectrumTimer&&!matchMedia('(prefers-reduced-motion: reduce)').matches){paintAmbientSpectrum();spectrumTimer=setInterval(paintAmbientSpectrum,125)}
 }
 const reviewButton=document.createElement('button');reviewButton.type='button';reviewButton.id='svAmbientReview';reviewButton.hidden=true;
 const reviewCountLabel=document.createElement('span');reviewCountLabel.id='svAmbientReviewCount';
 const reviewDetail=document.createElement('span');reviewDetail.id='svAmbientReviewDetail';reviewDetail.hidden=true;reviewDetail.setAttribute('aria-live','polite');
 reviewButton.append(reviewCountLabel,reviewDetail);presence.after(reviewButton);
 let lastReviewTotal=null,lastReviewDemo=null,reviewUntil=0,reviewRecommendation=null;
 function reviewNoun(n){const k=n%10,h=n%100;return h>=11&&h<=14?'уведомлений':k===1?'уведомление':k>=2&&k<=4?'уведомления':'уведомлений'}
 function reviewDiscreet(){try{return localStorage.getItem('seyveo-discreet-mode-v1')==='on'||window.SEYVEO_DISCREET_MODE===true}catch{return window.SEYVEO_DISCREET_MODE===true}}
 function updateReview(){
  if(!active||overlay.dataset.signatureWatch!=='true'){reviewButton.hidden=true;reviewDetail.hidden=true;return}
  let total=0,demo=0;try{total=Math.max(0,Math.floor(Number(window.SEYVEO_REVIEW_CARDS?.count?.())||0));demo=Math.min(total,Math.max(0,Math.floor(Number(window.SEYVEO_LIVING_MOMENT?.reviewCount?.())||0)))}catch{}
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
 const listening=()=>window.SEYVEO_MUSIC?.state?.()?.playing===true&&!audio.ended&&!audio.error;
 const visible=el=>!!el&&el.isConnected&&el.getClientRects().length>0&&!el.closest('[hidden]');
 let currentMode='',armedMode='',manualLab='',metaTimer=0,voiceBusy=false;
 const musicOpen=()=>{const p=$('sayviMusicPage');return !!p&&!p.hidden&&location.hash==='#sayvi-music'&&['player','radio'].includes(p.dataset.musicView)&&!p.classList.contains('sv-queue-inline')&&!p.classList.contains('sv-music-lyrics-mode')&&!p.classList.contains('sv-karaoke-active')&&!visible($('svNowMenu'))};
 const careInfo=()=>{const d=$('calendarSpaceDialog');if(!d?.open)return null;for(const [kind,clock,stage,start,stop] of [['breath','pwBreathClock','pwBreathStage','pwBreathStart','pwBreathStop']])if(visible($(stop))&&!$(stop).hidden&&$(start)?.textContent.trim()==='Пауза')return {kind,clock,stage};if(visible($('pwHabitTimer'))&&$('pwHabitStart')?.textContent.trim()==='Пауза'&&['Медитация','Цифровой отдых','Время без телефона','Без экрана'].includes($('pwHabitTitle')?.textContent.trim()))return {kind:'habit',clock:'pwHabitClock',stage:'pwHabitTitle'};return null};
 const labMode=()=>{const d=$('svSoundLabDialog');if(!d?.open)return '';const env=$('svSoundLabFrame')?.shadowRoot?.querySelector('.sv-lab-responsive[data-environment]')?.dataset.environment;return ['hifi','cinema'].includes(env)?env:''};
 function scenario(){
  if(!prefs.enabled||document.hidden||root.classList.contains('sv-review-open')||voiceBusy||(window.SEYVEO_WAKE?.state?.()?.armed||window.SEYVEO_WAKE?.state?.()?.replying)||root.classList.contains('seyveo-conversation')||root.classList.contains('sv-global-search-open'))return '';
  const dialogs=[...document.querySelectorAll('dialog[open]')];
  if(dialogs.length){
   if(dialogs.length!==1)return '';
   const d=dialogs[0];if(d.id==='svWatchGallery'&&!d.querySelector('.is-remote-open,.is-watch-listening,.is-care-open')&&!d.querySelector('.sw-care-overlay:not([hidden])'))return 'watch';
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
 function syncAwake(){const homeRoute=!location.hash||location.hash==='#home',musicRoute=location.hash==='#sayvi-music';window.SEYVEO_SCREEN_AWAKE?.setAmbient?.(prefs.enabled&&!document.hidden&&((homeRoute&&onHome())||(musicRoute&&(listening()||(active&&signatureMode(currentMode)&&window.SEYVEO_MUSIC?.state?.()?.queueFinished))&&!$('sayviMusicPage')?.hidden)))}
 const isListeningMode=mode=>['home','music','radio','hifi','cinema'].includes(mode);
 const homeMode=mode=>signatureMode(mode);
 function parentFor(mode){return mode==='watch'?$('svWatchGallery'):mode==='care'?$('calendarSpaceDialog'):['hifi','cinema'].includes(mode)?$('svSoundLabDialog'):document.body}
 let lastStatusMinute=-1;
 function updatePresence(){if(overlay.dataset.signatureWatch==='true'){presence.hidden=false;const online=navigator.onLine!==false,status=online?'Сэйви · на связи':'Сэйви · нет связи';setText(presence,status);presence.dataset.shineText=status;const minute=Math.floor(Date.now()/60000);if(online&&lastStatusMinute!==minute){lastStatusMinute=minute;presence.classList.remove('is-light-pass');if(!matchMedia('(prefers-reduced-motion: reduce)').matches){void presence.offsetWidth;presence.classList.add('is-light-pass')}}else if(!online)presence.classList.remove('is-light-pass');voiceButton.hidden=true;return}const wake=window.SEYVEO_WAKE?.state?.();const eligible=['home','music','radio','standby'].includes(currentMode);presence.hidden=currentMode==='care';presence.textContent=eligible&&wake?.active?(wake.ready?'Позовите: «Сэйви» или «Сэй»':'Подключаю микрофон…'):navigator.onLine===false?'Сэйви · нет сети':'Сэйви на связи';voiceButton.hidden=!(eligible&&wake?.supported);voiceButton.textContent=wake?.active?'Выключить вызов голосом':'Включить вызов голосом';}
 function setText(el,value){if(el.textContent!==value)el.textContent=value}

 function updateMeta(force=false){const now=new Date();if(overlay.dataset.signatureWatch==='true'&&signatureFace){signatureFace.paint(now,force);updateNowPlaying();updateReview();const finished=!signatureFace?.remoteOpen?.()&&!listening()&&window.SEYVEO_MUSIC?.state?.()?.queueFinished===true;if(restart.hidden===finished)restart.hidden=!finished;if(overlay.dataset.queueFinished!==String(finished))overlay.dataset.queueFinished=String(finished);return}if(currentMode==='standby'||currentMode==='watch'){setText(title,timeFormat.format(now));setText(sub,dateFormat.format(now));return}if(!listeningClock.hidden)setText(listeningClock,timeFormat.format(now));if(currentMode==='care'){const c=careInfo();if(c){setText(title,$(c.clock)?.textContent||'');setText(sub,$(c.stage)?.textContent||'')}return}const state=window.SEYVEO_MUSIC?.state?.(),radio=state?.source==='radio',station=radio?window.SEYVEO_RADIO?.currentStation?.():null;const t=radio?(station?.name||'Радио'):($('sayviMusicTrack')?.textContent||'Музыка');const a=radio?['Радио',station?.quality].filter(Boolean).join(' · '):($('sayviMusicArtist')?.textContent||'');if(title.textContent!==t)title.textContent=t;if(sub.textContent!==a)sub.textContent=a}
 function paintColor(){overlay.style.setProperty('--sv-ambient-bg','#070d0e')}
 function paintMode(mode){overlay.dataset.mode=mode;if(signatureMode(mode)&&!signatureFace){try{signatureFace=window.SEYVEO_WATCH?.mountAmbientFace?.(signatureHost)||null}catch{signatureFace=null}}const signature=signatureMode(mode)&&!!signatureFace;overlay.dataset.signatureWatch=String(signature);signatureHost.hidden=!signature;if(!signature){nowPlaying.hidden=true;overlay.dataset.nowPlaying='false';stopSpectrum();restart.hidden=true;overlay.dataset.queueFinished='false'}if(signature){setText(brand,'Ambient · режим экономии');updatePresence();return}listeningClock.hidden=!['home','music','radio'].includes(mode);const labels={standby:['STANDBY','Сэйви рядом','Экран в спокойном режиме. Коснитесь или поднимите телефон, чтобы продолжить.'],home:['AMBIENT','Сэйви позаботилась о вашем комфорте','Экран приглушён для комфорта и экономии энергии на OLED. Музыка продолжает играть.'],music:['LISTENING','Музыка звучит.','Экран отдыхает. Наслаждайтесь любимой музыкой без лишних деталей.'],radio:['ON AIR','Эфир продолжается.','Экран приглушён. Любимая радиостанция остаётся с вами.'],watch:['PRESENCE','Время для себя.','Спокойный экран времени. Коснитесь, чтобы вернуться к циферблату.'],care:['CARE','Время для отдыха.','Практика продолжается. Коснитесь экрана, если нужно изменить или завершить её.'],hifi:['HI-FI','Время услышать музыку.','Интерфейс приглушён. Воспроизведение продолжается, настройки звука не меняются.'],cinema:['CINEMA','Погрузитесь в звучание.','Интерфейс приглушён. Настройки звука остаются без изменений.']};const [name,h,c]=labels[mode];setText(brand,'SEYVEO · '+name);setText(heading,h);setText(copy,c);updatePresence()}

 function capture(){canvas.hidden=true;fallback.hidden=false;const source=$('orb')?.querySelector('canvas[data-seyveo-signature]');if(!source?.width||!source.height||source.width<4)return;try{const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;const ratio=Math.min(1,256/Math.max(source.width,source.height));canvas.width=Math.max(1,Math.round(source.width*ratio));canvas.height=Math.max(1,Math.round(source.height*ratio));ctx.drawImage(source,0,0,canvas.width,canvas.height);if(!ctx.getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0))return;canvas.hidden=false;fallback.hidden=true}catch{}}
 function notify(){document.dispatchEvent(new CustomEvent('seyveo:ambient-state',{detail:{active}}))}
 function exit(rearm=true){clearAmbientHold();ambientGesture=null;clearTimeout(timer);timer=0;clearTimeout(grace);grace=0;clearInterval(rotateTimer);clearInterval(shiftTimer);clearInterval(metaTimer);metaTimer=0;stopSpectrum();nowPlaying.hidden=true;overlay.dataset.nowPlaying='false';armedAt=0;armedMode='';manualLab='';reviewButton.hidden=true;reviewDetail.hidden=true;lastReviewTotal=null;lastReviewDemo=null;reviewUntil=0;if(active){lastStatusMinute=-1;presence.classList.remove('is-light-pass');signatureFace?.reset?.();active=false;currentMode='';root.classList.remove('sv-listening-ambient');overlay.classList.remove('is-active');overlay.setAttribute('aria-hidden','true');overlay.tabIndex=-1;if(document.activeElement===overlay||overlay.contains(document.activeElement)){if(previousFocus?.isConnected&&visible(previousFocus))previousFocus.focus({preventScroll:true});else overlay.blur()}previousFocus=null;gravity=null;motionSamples=0;notify();if(overlay.parentNode!==document.body)document.body.append(overlay)}if(rearm)sync()}
 function enter(){timer=0;const mode=scenario();if(!mode||active||mode!==armedMode){armedAt=0;armedMode='';sync();return}const parent=parentFor(mode);if(!parent)return;active=true;currentMode=mode;activeAt=performance.now();gravity=null;motionSamples=0;colorIndex=0;previousFocus=document.activeElement;if(overlay.parentNode!==parent)parent.append(overlay);paintMode(mode);capture();if(overlay.dataset.signatureWatch==='true')signatureFace?.capture?.(canvas.hidden?null:canvas);updateMeta(true);paintColor();overlay.setAttribute('aria-hidden','false');overlay.tabIndex=0;overlay.classList.add('is-active');root.classList.toggle('sv-listening-ambient',isListeningMode(mode)||mode==='standby');notify();overlay.focus({preventScroll:true});metaTimer=setInterval(sync,1000);let step=0;shiftTimer=setInterval(()=>{step++;overlay.style.setProperty('--sv-ambient-x',[-4,4,0][step%3]+'px');overlay.style.setProperty('--sv-ambient-y',[3,-3,0][step%3]+'px')},180000)}
 function sync(){syncAwake();const mode=scenario();if(!mode){if(active||armedAt||timer)exit(false);return}if(active){if(mode!==currentMode){if(homeMode(mode)&&homeMode(currentMode)){currentMode=mode;paintMode(mode);updateMeta(true);notify();return}exit(false);sync();return}updateMeta();updatePresence();return}if(armedMode!==mode){clearTimeout(timer);timer=0;if(!homeMode(armedMode)||!homeMode(mode))armedAt=0;armedMode=mode}if(!armedAt)armedAt=Date.now();if(!timer)timer=setTimeout(enter,Math.max(0,delayFor(mode)*1000-(Date.now()-armedAt)))}
 function activity(e){if(e&&!e.isTrusted)return;if(active){if(e?.type==='pointerdown'){e.preventDefault();e.stopPropagation()}exit(true)}else if(armedAt){clearTimeout(timer);timer=0;armedAt=0;sync()}}
 overlay.addEventListener('pointerdown',e=>{e.stopPropagation()});
 // Safari does not always synthesize a click for a passive, non-button
 // fullscreen surface. Wake on a completed trusted touch, before other UI
 // handlers; keep review/restart/voice buttons and actual reminder actions.
 function activateAmbient(e){
  if(!active||!e.isTrusted)return;
  const target=e.target?.closest?e.target:e.target?.parentElement;
  if(target?.closest('.seyveo-reminder,.sw-ambient-picker'))return;
  if(performance.now()<ambientGestureSuppress){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();return}
  if(signatureFace?.editing?.()){
   if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();
   if(!target?.closest('#svAmbientWatch')){signatureFace.closePicker(true);updateMeta(true)}return;
  }
  // Real controls must receive their own click/input events, including on iOS.
  if(target?.closest('#svAmbientWatch .sw-remote')&&signatureFace?.remoteOpen?.())return;
  if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();
  if(target?.closest('#svAmbientWatch')&&overlay.dataset.signatureWatch==='true'){
   if(signatureFace?.remoteOpen?.()){signatureFace.closeRemote();updateMeta(true);return}
   if(signatureFace?.openRemote?.()){updateMeta(true);return}
  }
  if(target?.closest('#svAmbientReview')&&!reviewButton.hidden){exit(false);if(!location.hash||location.hash==='#home'){window.dispatchEvent(new Event('seyveo:open-card-review'));}else{location.hash='#home';let attempts=0;const openReview=()=>{if(!home.hidden&&(!location.hash||location.hash==='#home'))window.dispatchEvent(new Event('seyveo:open-card-review'));else if(++attempts<20)setTimeout(openReview,50)};setTimeout(openReview,0)}return}if(target?.closest('#svAmbientRestart button')&&!restart.hidden){window.SEYVEO_MUSIC?.restartCurrentQueue?.();sync();return}const voice=target?.closest('.sv-ambient-voice')&&!voiceButton.hidden;const homeWake=signatureMode(currentMode);exit(true);if(homeWake&&location.hash&&location.hash!=='#home')location.hash='#home';if(voice)window.SEYVEO_WAKE?.offer?.()
 }
 let ambientTouch=null,ambientGesture=null,ambientHold=0,ambientGestureSuppress=0;
 function clearAmbientHold(){clearTimeout(ambientHold);ambientHold=0}
 window.addEventListener('pointerdown',e=>{
  if(!active||!e.isTrusted||e.button!==0||e.isPrimary===false||!e.target?.closest?.('#svAmbientWatch')||signatureFace?.remoteOpen?.())return;
  clearAmbientHold();ambientGesture={id:e.pointerId,x:e.clientX,y:e.clientY,held:false};
  signatureFace?.holdPicker?.(e.pointerId);
  if(!signatureFace?.editing?.())ambientHold=setTimeout(()=>{
   if(!active||!ambientGesture)return;ambientGesture.held=true;signatureFace?.openPicker?.();signatureFace?.holdPicker?.(ambientGesture.id);updateMeta(true);
  },550);
 },{capture:true,passive:true});
 window.addEventListener('pointermove',e=>{if(ambientGesture?.id===e.pointerId&&Math.hypot(e.clientX-ambientGesture.x,e.clientY-ambientGesture.y)>12)clearAmbientHold()},{capture:true,passive:true});
 window.addEventListener('pointerup',e=>{
  const g=ambientGesture;if(!g||g.id!==e.pointerId)return;ambientGesture=null;clearAmbientHold();signatureFace?.releasePicker?.(e.pointerId);
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(g.held){ambientGestureSuppress=performance.now()+450;return}
  if(signatureFace?.editing?.()&&Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)*1.3){signatureFace.stepPicker(dx<0?1:-1);ambientGestureSuppress=performance.now()+450;updateMeta(true)}
 },{capture:true,passive:true});
 window.addEventListener('pointercancel',e=>{ambientGesture=null;clearAmbientHold();signatureFace?.releasePicker?.(e.pointerId)},{capture:true,passive:true});
 signatureHost.addEventListener('contextmenu',e=>{if(!active||signatureFace?.remoteOpen?.())return;e.preventDefault()});
 signatureHost.addEventListener('keydown',e=>{if(!active)return;if(signatureFace?.editing?.()&&['ArrowLeft','ArrowRight','Escape','Enter'].includes(e.key)){e.preventDefault();e.stopPropagation();if(e.key==='ArrowLeft'||e.key==='ArrowRight')signatureFace.stepPicker(e.key==='ArrowRight'?1:-1);else signatureFace.closePicker(e.key==='Enter');updateMeta(true)}else if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();e.stopPropagation();signatureFace?.openPicker?.();updateMeta(true)}});

 window.addEventListener('touchstart',e=>{
  if(!active||!e.isTrusted||e.touches.length!==1||e.target?.closest?.('.seyveo-reminder')){ambientTouch=null;return}
  const t=e.touches[0];ambientTouch={id:t.identifier,x:t.clientX,y:t.clientY};
 },{capture:true,passive:true});
 window.addEventListener('touchcancel',()=>{ambientTouch=null},{capture:true,passive:true});
 window.addEventListener('touchend',e=>{
  const start=ambientTouch;ambientTouch=null;if(!active||!start||!e.isTrusted)return;
  const t=Array.from(e.changedTouches).find(t=>t.identifier===start.id);
  if(!t||Math.hypot(t.clientX-start.x,t.clientY-start.y)>24)return;
  activateAmbient(e);
 },{capture:true,passive:false});
 // Desktop and keyboard-generated button clicks remain supported.
 window.addEventListener('click',activateAmbient,{capture:true,passive:false});
 overlay.addEventListener('keydown',e=>{if(signatureFace?.editing?.()){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();signatureFace.closePicker(false);updateMeta(true)}return}if(e.target?.closest?.('#svAmbientWatch .sw-remote')){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();signatureFace?.closeRemote?.();updateMeta(true)}return}if((e.target===voiceButton||e.target===restartButton||e.target===reviewButton)&&e.key!=='Escape')return;if(['Enter',' ','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();exit(true)}});
 for(const name of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(name,e=>{if(!active&&!overlay.contains(e.target))activity(e)},{capture:true,passive:true});
 document.addEventListener('pointermove',e=>{if(!active&&e.pointerType==='mouse'&&(Math.abs(e.movementX)+Math.abs(e.movementY)>2))activity(e)},{passive:true});
 function motion(e){if(signatureFace?.editing?.()||!active||!prefs.motion||!motionReady||performance.now()-activeAt<1200)return;const a=e.accelerationIncludingGravity;if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;const v=[a.x,a.y,a.z],n=Math.hypot(...v);if(n<5||n>16)return;if(!gravity){gravity=v;return}const delta=Math.hypot(...v.map((x,i)=>x-gravity[i]));const dynamic=e.acceleration;const shake=dynamic&&[dynamic.x,dynamic.y,dynamic.z].every(Number.isFinite)?Math.hypot(dynamic.x,dynamic.y,dynamic.z):0;if(delta>3.5||shake>3.5){if(++motionSamples>=2){const homeWake=signatureMode(currentMode);exit(true);if(homeWake&&location.hash&&location.hash!=='#home')location.hash='#home'}}else motionSamples=0}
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
 document.addEventListener('seyveo:wake-state',e=>{if(e.detail?.armed||e.detail?.replying){exit(false)}else if(active){updatePresence()}else sync()});
 window.addEventListener('seyveo:wellness-changed',()=>{if(active&&overlay.dataset.signatureWatch==='true')updateMeta(true)});
 document.addEventListener('seyveo:music-state',sync);document.addEventListener('seyveo:music-metadata',sync);document.addEventListener('seyveo:music-view',sync);document.addEventListener('visibilitychange',()=>{if(document.hidden){window.SEYVEO_SCREEN_AWAKE?.setAmbient?.(false);exit(false)}else sync()});
 document.addEventListener('seyveo:assistant-presence',e=>{const phase=e.detail?.phase;if(['listening','thinking','speaking'].includes(phase)){voiceBusy=true;exit(false)}else if(['end','listening-end','idle','stop','ack'].includes(phase)){voiceBusy=false;sync()}});
 window.addEventListener('seyveo:manual-voice',()=>exit(false));
 document.addEventListener('seyveo:voice-status',e=>{const stage=e.detail?.stage;if(['preparing','playing'].includes(stage)){voiceBusy=true;exit(false)}else if(['idle','error'].includes(stage)){voiceBusy=false;sync()}});
 for(const name of ['online','offline'])window.addEventListener(name,()=>{if(active)updatePresence()});
 document.addEventListener('click',()=>setTimeout(sync,0),true);

 for(const name of ['hashchange','seyveo:route-changed','seyveo:screen-awake-state','pageshow'])window.addEventListener(name,sync);
 window.addEventListener('pagehide',()=>{window.SEYVEO_SCREEN_AWAKE?.setAmbient?.(false);exit(false)});window.addEventListener('resize',()=>{if(active)exit(true)});
 new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['hidden']});
 if($('ask'))new MutationObserver(sync).observe($('ask'),{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
 const musicObserver=new MutationObserver(sync);if(musicPage)musicObserver.observe(musicPage,{attributes:true,attributeFilter:['hidden','class','data-music-view']});if($('svNowMenu'))musicObserver.observe($('svNowMenu'),{attributes:true,attributeFilter:['hidden']});
 if($('orbCluster'))musicObserver.observe($('orbCluster'),{attributes:true,attributeFilter:['data-home-care']});
 document.addEventListener('close',()=>{if(active)exit(false);sync()},true);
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