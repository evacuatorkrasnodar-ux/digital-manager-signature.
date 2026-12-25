const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const css=read('assets/seyveo-chrome-standard.css'),html=read('index.html');
test('one Mail reference token drives shared header type, density and dock fade',()=>{
 assert.match(html,/@layer svHomeChooser,svChromeStandard,svHeaderBlend,svRoutePaint/);
 assert.match(html,/seyveo-chrome-standard\.css\?v=20261225-mail-reference-v1/);
 assert.match(css,/--sv-chrome-density:94%/);
 assert.match(css,/--sv-chrome-title-size:clamp\(20px,5\.8vw,27px\)/);
 assert.match(css,/--sv-chrome-content-alpha:rgb\(0 0 0 \/ calc\(100% - var\(--sv-chrome-density\)\)\)/);
 assert.match(css,/--sv-clear-dock-fade:linear-gradient[^;]*var\(--sv-chrome-content-alpha\)/);
 assert.match(read('assets/seyveo-mail-signature.css'),/--mail-glass-density:var\(--sv-chrome-density,94%\)/);
});
test('existing native dock controls retain their original routes and common center axis',()=>{
 assert.match(css,/#assistantButton,\s*html\.sv-vinyl body>#svVinylNav>\[data-vkey=sayvi\]\{left:calc\(50% - 22px\)!important/);
 assert.match(css,/height:44px!important;min-height:44px!important;max-height:44px!important/);
 assert.match(css,/--sv-chrome-stroke:url\("#sv-dock-glass-ink"\)/);
 assert.match(css,/--sv-chrome-stroke:url\("#sv-weather-pearl-24"\)/);
 assert.match(read('assets/seyveo-back-axis.js'),/top:calc\(env\(safe-area-inset-top,0px\) \+ var\(--sv-page-nav-top-gap,8px\)\)/);
 assert.match(read('assets/seyveo-work-header.js'),/sv-work-agenda-glass.*var\(--sv-chrome-icon/);
});

test('deep reading and editing surfaces reuse the shared 94 percent face and fixed icon axis',()=>{
 assert.match(css,/#svNotebookListLabel\{[\s\S]*?var\(--sv-chrome-title-size\)/);
 assert.match(css,/--sv-task-header-height:calc\(60px \+ env/);
 assert.match(css,/--sv-task-glass-dock-height:calc\(44px \+ var\(--sv-chrome-bottom\)\)/);
 assert.match(css,/#svNewTaskVoice\{left:calc\(50% - 22px\)/);
 assert.match(css,/sv-music-head>\.sv-seamless-header-material\{\s*inset:0 auto -16px 50%!important;[\s\S]*?opacity:0!important;background:var\(--sv-chrome-face\)/);
 assert.match(read('assets/seyveo-mail-signature.css'),/sv-mail-reader-nav-title/);
 assert.match(read('assets/sayvi-surfaces.js'),/heading\.append\(backButton,create\('h2','sv-mail-reader-nav-title','Письмо'\)/);
});
test('Music collection keeps the existing count and sort below its titlebar during whole-page scroll',()=>{
 const css=read('assets/seyveo-chrome-standard.css'),glass=read('assets/seyveo-scroll-glass.js');
 assert.match(css,/sv-library-collection\{\s*position:sticky!important;top:var\(--sv-list-nav-top/);
 assert.match(css,/sv-library-controls-pinned/);
 assert.match(glass,/primary\.offsetHeight\|\|60/);
 assert.match(glass,/page\.scrollTop>1&&c\.top<=p\.top\+top\+1\.5/);
});

test('Shared swipe surfaces keep leading artwork visible and preserve text compression',()=>{
 const style=read('assets/seyveo-chrome-standard.css');
 assert.match(style,/sv-doc-folder-file-row\{[\s\S]*?overflow:visible!important/);
 assert.match(style,/100% \+ var\(--note-swipe-offset,0px\)/);
 assert.match(style,/100% \+ var\(--sv-task-swipe-offset,0px\)/);
 assert.match(style,/100% - var\(--sv-inbox-reveal-width\)/);
});

test('Cold boot never paints the uninitialized shared surface or unrelated dock',()=>{
 const surface=read('assets/sayvi-surfaces.js');
 assert.match(html,/#sayviSurfacePage:not\(\[data-sv-surface-ready\]\)\{\s*visibility:hidden!important;opacity:0!important/);
 assert.match(html,/if\(page\(current\)!=='home'\)\{\s*root\.dataset\.svRoutePending=''/);
 assert.match(html,/id="sayviSurfaceTitle" class="sv-deep-heading" tabindex="-1"><\/h1>/);
 assert.match(surface,/delete page\.dataset\.svSurfaceReady;page\.setAttribute\('aria-busy','true'\)/);
 assert.match(surface,/if\(kind==='mail'\)mailView\(\);[\s\S]*?page\.dataset\.svSurfaceReady=kind;page\.removeAttribute\('aria-busy'\)/);
 assert.match(surface,/plane\.width=560;plane\.height=300;plane\.src=/);
 assert.match(html,/surface\.dataset\.svSurfaceReady='error';surface\.removeAttribute\('aria-busy'\)/);
});

test('Home has one calendar row for requested briefs and existing due reminders, with no top duplicate',()=>{
 const ui=read('assets/seyveo-2030/interface.js'),style=read('assets/seyveo-2030/interface.css'),
  reminders=read('assets/calendar-reminders.js'),brief=read('assets/seyveo-today-brief.js');
 assert.match(ui,/SEYVEO_HOME_AGENDA_REMINDER=Object\.freeze/);
 assert.match(ui,/line\.toggleAttribute\('data-reminder',!!reminder\)/);
 assert.match(ui,/line\.toggleAttribute\('data-asked-agenda',!!asked\)/);
 assert.match(brief,/new CustomEvent\('seyveo:home-today-brief',\{detail:/);
 assert.doesNotMatch(brief,/svHomePlanReply|sv-home-plan-active/);
 assert.doesNotMatch(style,/sv-home-plan-active|reminder-title::before/);
 assert.match(style,/html\[data-sv-route-target=home\] body>\.seyveo-reminder\{display:none!important/);
 assert.match(reminders,/if\(!agenda\?\.isHome\?\.\(\)\|\|!agenda\.show\(next\)\)return/);
 assert.match(reminders,/homeKey=next\.key;persist\(next\.key\)/);
 assert.match(reminders,/list=events\(\)/);
 assert.doesNotMatch(reminders,/homeCueItems/);
});

test('My Tasks shows active rows only, preserving daily progress and Calendar records',()=>{
 const work=read('assets/seyveo-work-shell.js'),style=read('assets/seyveo-all-tasks-v2.css');
 assert.match(work,/allToday=all\.filter\(t=>t\.due===dateKey\)/);
 assert.match(work,/const active=visible\.filter\(t=>!t.done\)/);
 assert.match(work,/setCompleted\?\.\(task.id,true\)/);
 assert.doesNotMatch(work,/sv-checklist-history|sv-checklist-completed|completedHistory/);
 assert.match(work,/Недавно удалённые.*30 дней/);
 assert.match(style,/left:calc\(14px \+ \(100% - 28px\) \* var\(--sv-task-progress\)\)/);
});

test('Music uses the local music palette for shared-size header and dock, not Mail paper',()=>{
 assert.match(css,/--sv-chrome-paper:var\(--sv-edge,#e1f3ee\)/);
 assert.match(css,/\[data-music-view=library\]:not\(\[hidden\]\)\) :is\(#sayviMusicPage,#svVinylNav\)\{\s*--sv-chrome-paper:#eaf5f2/);
 assert.match(read('assets/seyveo-2030/music-vinyl.css'),/--vin-page:#eaf5f2;background:#eaf5f2/);
 assert.match(css,/--sv-page-nav-row:60px!important/);
 assert.match(css,/height:44px!important;min-height:44px!important;max-height:44px!important/);
});

test('Music uses Mail scroll glass without a secondary dock wash',()=>{
 assert.match(css,/svVinylNav::before\{\s*content:none!important;display:none!important;background:none!important/);
 assert.match(css,/sv-vinyl-ready:not\(\[hidden\],\[data-music-view=home\],\[data-music-view=player\],\.sv-pl-editor-open,\.sv-pl-picker-open\):not\(:has\([^\n]+\)\)\{\s*-webkit-mask-image:var\(--sv-clear-dock-fade\)!important/);
 assert.match(css,/inset:0 auto -16px 50%!important;width:min\(100vw,840px\)/);
 assert.match(read('assets/seyveo-scroll-glass.js'),/classList\.toggle\('sv-music-chrome-scrolled',deep&&page.scrollTop>2\)/);
});

test('The stationary light player uses its own mint safe-area color without the Android edge wash',()=>{
 const ui=read('assets/seyveo-2030/interface.css');
 assert.match(html,/else if\(home&&s30Scene==='song'&&s30PlayerTheme==='light'\)color='#eaf5f2'/);
 assert.match(ui,/html\[data-sv-android-system-bars\]\.s30-home\[data-s30-scene=song\]\[data-s30-player-theme=light\]:not\(\[data-s30-ocean\]\) #homePage\{\s*background:var\(--wash30\)!important;background-image:none!important/);
 assert.match(ui,/--s30-edge-wash:linear-gradient/);
});
