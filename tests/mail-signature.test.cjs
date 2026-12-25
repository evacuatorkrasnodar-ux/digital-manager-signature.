const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const js=read('assets/sayvi-surfaces.js'),css=read('assets/seyveo-mail-signature.css');
test('the mail overview has one real folder panel, separate search and the original connection gateway',()=>{
 assert.match(js,/folderPanel\.append\(scopeNav,contactsInvite,nav,extraNav,guardTrigger\)/);
 assert.match(js,/section\.append\(guardBackdrop,top,searchLabel,hero,connect,inboxBar,folderPanel,info,content,undoNotice\)/);
 assert.match(js,/connect\.addEventListener\('click',openConnect\)/);
 assert.match(js,/localSearch\.addEventListener\('click',[\s\S]*?paint\(\);if\(mailSearchOpen\)searchInput\.focus\(\)/);
 assert.match(js,/if\(folderPanelOpen\)\{setFolderPanel\(false\);return true;\}/);
 assert.match(js,/reviewBadge\.hidden=!waiting/);
 assert.match(js,/signatureDock\.hidden=!overviewMode/);
});
test('mail uses the real shared assistant and one viewport dock, not the scroll container',()=>{
 assert.match(js,/document\.body\.append\(signatureDock\)/);
 assert.match(js,/mailGuardListenerAbort\.signal\.addEventListener\('abort',\(\)=>signatureDock\.remove\(\)/);
 assert.match(js,/sayviDock\.addEventListener\('click',\(\)=>window\.SEYVEO_CONVERSATION_TOGGLE_VOICE\?\.\(\)\)/);
 assert.match(js,/globalSearch\.addEventListener\('click',\(\)=>\$\('navManage'\)\?\.click\(\)\)/);
 assert.match(read('assets/seyveo-signature-r162.js'),/#svMailSignatureDock \[data-mail-dock=sayvi\]/);
 assert.match(css,/body:has\(#sayviSurfacePage\[data-sv-subject=mail\]\[data-sv-mail-mode=overview\]:not\(\[hidden\]\)\)>#svMailSignatureDock:not\(\[hidden\]\)\{[\s\S]*?position:fixed!important/);
 assert.match(css,/#svAppDock,#svMailIndependentSearch/);
});
test('the pearl list preserves swipe actions and narrow folders, and the plane is decorative',()=>{
 assert.match(css,/\.sv-mail-swipe-shell:not\(\.is-actions-open\) \.sv-mail-swipe-actions\{visibility:hidden!important\}/);
 assert.match(css,/@media\(max-width:420px\)\{[^}]*repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(js,/hero\.setAttribute\('aria-hidden','true'\)/);
 assert.match(read('assets/seyveo-2030/mail-origami.svg'),/<linearGradient id="under"/);
 assert.match(read('index.html'),/seyveo-mail-signature\.css\?v=20261224-mail-signature-v1/);
});

test('Mail overview owns the aligned titlebar even on the mobile viewport',()=>{
 const axis=read('assets/seyveo-back-axis.js');
 assert.ok(axis.includes('#sayviSurfacePage:not([data-sv-subject="mail"][data-sv-mail-mode="overview"]) #sayviSurfaceBack'));
 assert.match(css,/\.sv-mail-pinned-head\{[\s\S]*?background:transparent!important/);
 assert.match(css,/grid-template-columns:44px minmax\(0,1fr\) 44px!important/);
});

 test('mail dock paints no side edges; only the scrollport fades into a shared canvas',()=>{
 const dock=css.match(/body:has\(#sayviSurfacePage\[data-sv-subject=mail\]\[data-sv-mail-mode=overview\]:not\(\[hidden\]\)\)>#svMailSignatureDock:not\(\[hidden\]\)\{([^}]+)\}/)[1];
 assert.match(dock,/background:transparent!important/);
 assert.match(dock,/border:0!important;border-radius:0!important/);
 assert.match(dock,/pointer-events:none!important/);
 assert.match(css,/#svMailSignatureDock>\.sv-mail-signature-icon\{[^}]*pointer-events:auto!important/);
 assert.match(css,/#sayviSurfaceBody\{\s*-webkit-mask-image:linear-gradient/);
 assert.match(css,/body\{\s*background:var\(--mail-scene\)!important/);
 });

test('Mail overrides the old 430px workspace constraint and disables the global silk overlay',()=>{
 assert.match(css,/body>\.app>#sayviSurfacePage\[data-sv-subject=mail\]\[data-sv-mail-mode=overview\]:not\(\[hidden\]\)\{[^}]*width:min\(100%,var\(--mail-frame-max,560px\)\)!important/);
 assert.match(css,/width:min\(100vw,var\(--mail-frame-max,560px\)\)!important/);
 assert.match(css,/body::before,[\s\S]*?body>\.app::after\{\s*content:none!important;display:none!important;background:none!important/);
});

test('Mail has a uniform pearl/sapphire canvas without side vignette or dock tint',()=>{
 assert.equal((css.match(/--mail-scene:var\(--mail-pearl\)/g)||[]).length,2);
 assert.doesNotMatch(css,/--mail-scene:(?:radial|linear)-gradient/);
 assert.match(css,/body\{\s*background:var\(--mail-scene\)!important;background-image:none!important/);
 assert.match(css,/body:has\(#sayviSurfacePage[^}]*#svMailSignatureDock:not\(\[hidden\]\)\{[^}]*background:transparent!important/);
});

test('email fade completes at the top of the dock, not halfway through Sayvi',()=>{
 assert.match(css,/--mail-dock-height:68px;--mail-dock-fade:44px/);
 assert.match(css,/transparent calc\(100% - var\(--mail-dock-height\) - env\(safe-area-inset-bottom,0px\)\)/);
 assert.match(css,/padding:0 0 calc\(var\(--mail-dock-height\) \+ var\(--mail-dock-fade\) \+ 10px/);
 assert.match(css,/height:calc\(var\(--mail-dock-height,68px\) \+ env\(safe-area-inset-bottom,0px\)\)/);
});

test('closed rows release avatar shadows; open swipe rows retain their clipping',()=>{
 assert.match(css,/\.sv-mail-swipe-shell:not\(\.is-actions-open\)\{overflow:visible!important\}/);
 assert.match(css,/\.sv-mail-swipe-shell\.is-actions-open\{overflow:hidden!important\}/);
});
