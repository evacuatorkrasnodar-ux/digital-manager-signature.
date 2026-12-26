const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const js=read('assets/sayvi-surfaces.js'),css=read('assets/seyveo-mail-signature.css');
test('the mail overview has one real folder panel, separate search and the original connection gateway',()=>{
 assert.match(js,/folderPanel\.append\(scopeNav,contactsInvite,nav,extraNav,guardTrigger\)/);
 assert.match(js,/section\.append\(top,hero,connect,inboxBar,info,content\)/);
 assert.match(js,/connect\.addEventListener\('click',openConnect\)/);
 assert.doesNotMatch(js,/sv-mail-signature-search-action/);
 assert.match(js,/function searchInCurrentMail\(query,scope='inbox'\)/);
 assert.match(js,/globalSearch\.addEventListener\('click',\(\)=>\$\('navManage'\)\?\.click\(\)\)/);
 assert.match(js,/if\(folderPanelOpen\)\{setFolderPanel\(false\);return true;\}/);
 assert.doesNotMatch(js,/sv-mail-signature-review-badge/);
 assert.match(js,/worldDock\.addEventListener\('click',\(\)=>\{\$\('navPicture'\)\?\.click\(\);\}\)/);
 assert.match(js,/signatureDock\.hidden=mailEditorOpen/);
});
test('mail uses the real shared assistant and the Calendar/Tasks viewport dock contract',()=>{
 assert.match(js,/document\.body\.append\(signatureDock\)/);
 assert.match(js,/mailGuardListenerAbort\.signal\.addEventListener\('abort',\(\)=>\{signatureDock\.remove\(\);folderPanel\.remove\(\);\}/);
 assert.match(js,/sayviDock\.addEventListener\('click',\(\)=>window\.SEYVEO_CONVERSATION_TOGGLE_VOICE\?\.\(\)\)/);
 assert.match(js,/globalSearch\.addEventListener\('click',\(\)=>\$\('navManage'\)\?\.click\(\)\)/);
 assert.match(read('assets/seyveo-signature-r162.js'),/#svMailSignatureDock \[data-mail-dock=sayvi\]/);
 const work=read('assets/seyveo-work-dock-axis.css');
 assert.match(work,/#svMailSignatureDock:not\(\[hidden\]\),[\s\S]*?#svAgendaFlatDock:not\(\[hidden\]\)\{[^}]*position:fixed!important/);
 assert.match(css,/#svAppDock,#svMailIndependentSearch/);
});
test('the pearl list preserves swipe actions and narrow folders, and the plane is decorative',()=>{
 assert.match(css,/\.sv-mail-swipe-shell:not\(\.is-actions-open\) \.sv-mail-swipe-actions\{visibility:hidden!important\}/);
 assert.match(css,/sv-mail-extra-folders\)\{display:grid!important;grid-template-columns:minmax\(0,1fr\)!important/);
 assert.match(js,/plane\.setAttribute\('aria-hidden','true'\)/);
 assert.match(read('assets/seyveo-2030/mail-origami.svg'),/<linearGradient id="under"/);
 assert.match(read('index.html'),/seyveo-mail-signature\.css\?v=20261224-mail-signature-v1/);
});

test('Mail overview owns the aligned titlebar even on the mobile viewport',()=>{
 const axis=read('assets/seyveo-back-axis.js');
 assert.ok(axis.includes('#sayviSurfacePage:not([data-sv-subject="mail"][data-sv-mail-mode="overview"]) #sayviSurfaceBack'));
 assert.match(css,/\.sv-mail-pinned-head\{[\s\S]*?background:transparent!important/);
 assert.match(css,/grid-template-columns:44px minmax\(0,1fr\) 44px!important/);
});

 test('mail dock paints no side edges; the scrollport uses the existing shared fade',()=>{
 const work=read('assets/seyveo-work-dock-axis.css');
 assert.match(work,/#svMailSignatureDock:not\(\[hidden\]\),[\s\S]*?#svAgendaFlatDock:not\(\[hidden\]\)\{[^}]*background:transparent!important/);
 assert.match(work,/#svMailSignatureDock > button:not\(\[hidden\]\),[\s\S]*?pointer-events:auto!important/);
 assert.match(css,/#sayviSurfaceBody\{[\s\S]*?-webkit-mask-image:var\(--mail-dock-matte-fade\)!important/);
 assert.match(css,/body\{\s*background:var\(--mail-scene\)!important/);
 });

test('Mail overrides the old 430px workspace constraint and disables the global silk overlay',()=>{
 assert.match(css,/body>\.app>#sayviSurfacePage\[data-sv-subject=mail\]\[data-sv-mail-mode=overview\]:not\(\[hidden\]\)\{[^}]*width:min\(100%,var\(--mail-frame-max,840px\)\)!important/);
 assert.match(css,/body::before,[\s\S]*?body>\.app::after\{\s*content:none!important;display:none!important;background:none!important/);
});

test('Mail has a uniform pearl/sapphire canvas without side vignette or dock tint',()=>{
 assert.equal((css.match(/--mail-scene:var\(--mail-pearl\)/g)||[]).length,2);
 assert.doesNotMatch(css,/--mail-scene:(?:radial|linear)-gradient/);
 assert.match(css,/body\{\s*background:var\(--mail-scene\)!important;background-image:none!important/);
});

test('Mail shares the dock axis and uses a slightly stronger content-only matte fade',()=>{
 const work=read('assets/seyveo-work-dock-axis.css');
 assert.match(work,/#svMailSignatureDock > button:first-child\{left:0!important;right:auto!important\}/);
 assert.match(work,/#svMailSignatureDock > \[data-mail-dock=sayvi\]\{left:calc\(50% - 22px\)!important/);
 assert.match(work,/#svMailSignatureDock > button:last-child\{right:0!important;left:auto!important\}/);
 assert.match(css,/padding:0 0 var\(--mail-dock-matte-depth\)/);
 assert.match(css,/mask-image:var\(--mail-dock-matte-fade\)!important/);
});

test('Avatar shadows remain free in both closed and open swipe rows; only text clips',()=>{
 assert.match(css,/\.sv-mail-swipe-shell\.is-actions-open\{overflow:visible!important\}/);
 assert.doesNotMatch(css,/\.sv-mail-swipe-shell\.is-actions-open\{overflow:hidden!important\}/);
 assert.match(css,/sv-mail-letter-details,[\s\S]*?sv-mail-draft-copy\{min-width:0!important;overflow:hidden!important\}/);
});

test('Mail polishing uses refined vector porcelain highlights and single subtle separators',()=>{
 const art=read('assets/seyveo-2030/mail-origami.svg');
 assert.match(art,/id="orbitSpark"/);
 assert.match(art,/id="floorAmbient"/);
 assert.match(css,/height:\.7px!important;background:var\(--mail-hair\)/);
 assert.match(css,/\.sv-mail-letter\.is-unread \.sv-mail-letter-sender\{font-weight:650!important/);
 assert.match(css,/font:450 clamp\(12px,3\.35vw,13\.5px\)/);
});

test('Phone account tags are compact without losing the full accessible account label',()=>{
 assert.match(js,/tag\.dataset\.short=item\.account==='business'\?'Раб\.':'Лич\.'/);
 assert.match(js,/tag\.title=mailAccountName\(item\.account\)/);
 assert.match(css,/@media\(max-width:420px\)\{\s*#sayviSurfacePage[^}]*\.sv-mail-account-tag\[data-short\]\{font-size:0!important/);
 assert.match(css,/\.sv-mail-account-tag\[data-short\]::after\{content:attr\(data-short\)/);
});

test('Mail overview uses the reference outline glyphs without moving the shared dock',()=>{
 assert.match(js,/const mailSignatureGlyphs=Object.freeze/);
 assert.match(js,/compose\.append\(mailSignatureIcon\('pencil'\)\)/);
 assert.match(js,/folderMenu\.append\(mailSignatureIcon\('more'\)\)/);
 assert.match(js,/inboxBar\.append\(inboxHeading,folderMenu\)/);
 assert.doesNotMatch(js,/sv-mail-signature-fold-arrow/);
 assert.match(js,/globalSearch\.append\(mailSignatureIcon\('search'\)\)/);
 assert.match(js,/worldDock\.append\(mailSignatureIcon\('folders'\)\)/);
 assert.match(css,/--mail-jade:#124e32/);
 assert.match(css,/--nb-jade:var\(--mail-jade\)/);
});

test('Mail avatar initials are neutral dark, not button green',()=>{
 assert.match(css,/--mail-avatar-ink:#29302b/);
 assert.match(css,/box-shadow:var\(--mail-avatar-shadow\)!important;color:var\(--mail-avatar-ink\)!important/);
});

test('Mail preserves avatar size and uses the Family porcelain',()=>{
 assert.match(css,/--mail-avatar:linear-gradient\(140deg,#fffdfa,#e5ddd4\)/);
 assert.match(css,/--mail-avatar-rim:#cfab69/);
 assert.match(css,/box-sizing:border-box!important;border:1\.3px solid var\(--mail-avatar-rim\)!important;border-radius:50%!important;/);
 assert.match(css,/background:var\(--mail-avatar\)!important/);
});

test('scrolled Mail header has a 94 percent dense glass face with a feathered lower edge',()=>{
 assert.match(css,/\.sv-mail-pinned-head\{[^}]*isolation:isolate!important/);
 assert.match(css,/\.sv-mail-pinned-head::after\{content:none!important;display:none!important\}/);
 assert.match(css,/\.sv-mail-scrolled \.sv-mail-pinned-head::before\{[^}]*inset:0 auto -16px 50%!important/);
 assert.match(css,/\.sv-mail-scrolled \.sv-mail-pinned-head::before\{[^}]*background:color-mix\(in srgb,var\(--mail-pearl\) var\(--mail-glass-density\),transparent\)!important/);
 assert.match(css,/mask-image:linear-gradient\(to bottom,#000 0%,#000 calc\(100% - 16px\),#000b calc\(100% - 10px\),transparent 100%\)!important/);
 assert.match(css,/\.sv-mail-scrolled \.sv-mail-pinned-head::before\{[^}]*backdrop-filter:none!important/);
 assert.doesNotMatch(css,/background:color-mix\(in srgb,var\(--mail-pearl\) 97%,transparent\)/);
});

test('Gold-rim avatars remain face-on with the Family porcelain material',()=>{
 const rule=css.match(/\.sv-mail-avatar:not\(\.sv-mail-bulk-avatar\)\{([^}]+)\}/)[1];
 assert.match(rule,/width:clamp\(39px,12vw,50px\)!important;height:clamp\(39px,12vw,50px\)!important/);
 assert.match(rule,/transform:none!important/);
 assert.doesNotMatch(rule,/rotateX|perspective/);
 assert.match(css,/--mail-avatar-shadow:0 3px 6px #49351e24/);
 assert.match(rule,/background:var\(--mail-avatar\)!important/);
});

test('The reference avatar uses a directional face, fine gold rim and restrained lower contact shadow',()=>{
 assert.match(css,/--mail-avatar:linear-gradient\(140deg,#fffdfa,#e5ddd4\)/);
 assert.match(css,/--mail-avatar-shadow:0 3px 6px #49351e24;/);
 assert.match(css,/--mail-avatar:#26433f;/);
});

 test('Mail reuses Notebook pencil and Music star contours and one menu trigger',()=>{
 const notebook=read('assets/seyveo-work-shell.js').match(/class="sv-work-notebook-pencil"[^>]*><path d="([^"]+)"/)[1];
 const music=read('index.html').match(/id="sayviMusicFavorite"[^>]*><svg[^>]*><path d="([^"]+)"/)[1];
 assert.ok(js.includes('pencil:\'<path d="'+notebook+'"')); // same source geometry
 assert.ok(js.includes('starred:\'<path d="'+music+'"'));
 assert.match(js,/folderMenu\.addEventListener\('click',toggleFolders\)/);
 assert.match(js,/document\.body\.append\(folderPanel\)/);
 assert.match(js,/sv-mail-signature-folders sv-track-popover/);
 assert.match(js,/function placeFolderPanel\(\)/);
 assert.doesNotMatch(js,/if\(folderPanelOpen\)\{hero\.hidden=true/);
 assert.match(css,/grid-template-rows:44px!important;column-gap:4px!important/);
 assert.match(css,/height:var\(--sv-page-nav-row,60px\)!important/);
 });

test('Mail contextual menu uses the pearl/sapphire canvas and the Music translucency with relief icons',()=>{
 assert.match(css,/background:color-mix\(in srgb,var\(--mail-pearl,#f4f0ef\) 58%,transparent\)!important/);
 assert.match(css,/backdrop-filter:blur\(20px\) saturate\(125%\)!important/);
 assert.match(css,/--mail-menu-jade:#124e32/);
 assert.match(css,/--mail-menu-jade:#e9dfcc/);
 assert.match(css,/button\.sv-track-popover-action>svg\{[^}]*filter:var\(--mail-menu-relief\)!important/);
});

test('Mail contextual menu uses readable Apple-style system text and touch rows',()=>{
 assert.match(css,/font:400 16px\/1\.25 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif!important/);
 assert.match(css,/@media\(pointer:coarse\)\{body>#svMailSignatureFolders button\.sv-track-popover-action\{min-height:44px!important/);
 assert.match(css,/font:500 13px\/1\.25 -apple-system/);
});

test('Mail dock World uses native navigation, with a deeper content fade and no slab',()=>{
 assert.match(js,/worldDock\.setAttribute\('aria-label','Мой мир'\)/);
 assert.match(js,/signatureDock\.append\(worldDock,sayviDock,globalSearch\)/);
 assert.match(css,/--mail-dock-matte-depth:calc\(var\(--sv-work-dock-depth\) \+ 22px\)/);
 assert.match(css,/--mail-glass-density:var\(--sv-chrome-density,94%\)/);
 assert.match(css,/--mail-glass-content:rgb\(0 0 0 \/ calc\(100% - var\(--mail-glass-density\)\)\)/);
 assert.match(css,/var\(--mail-glass-content\) calc\(100% - var\(--sv-work-dock-bottom\) - 44px\),var\(--mail-glass-content\) calc\(100% - var\(--sv-work-dock-bottom\)\)/);
 assert.match(css,/#svMailSignatureDock::before,#svMailSignatureDock::after\{content:none!important;display:none!important\}/);
});

test('Mail softer raised folder title, unread sender relief, Music gradient on detail and dock icons',()=>{
 assert.match(css,/font:600 clamp\(20px,5\.1vw,27px\)/);
 assert.match(css,/\.sv-mail-signature-folder-name\{[^}]*text-shadow:var\(--mail-section-relief\)!important/);
 assert.match(css,/\.sv-mail-letter\.is-unread \.sv-mail-letter-sender\{[^}]*text-shadow:var\(--mail-unread-relief\)!important/);
 assert.match(css,/--mail-detail-material:url\("#sv-dock-glass-ink"\)/);
 assert.match(css,/--mail-dock-material:url\("#sv-weather-pearl-24"\)/);
 assert.match(css,/\.sv-mail-letter-meta svg\{[^}]*stroke:var\(--mail-detail-material\)!important;filter:var\(--mail-detail-relief\)!important/);
 assert.match(css,/body>#svMailSignatureDock>button>svg\{stroke:var\(--mail-dock-material\)!important;filter:var\(--nb-glyph-relief\)!important/);
 assert.match(read('index.html'),/id="sv-dock-glass-ink"/);
 assert.match(read('index.html'),/id="sv-weather-pearl-24"/);
});

test('Android Mail camera area uses the same scene and native system bar with safe inset',()=>{
 assert.match(css,/--sv-route-edge:var\(--mail-pearl\)!important/);
 assert.match(css,/--mail-safe-top:env\(safe-area-inset-top,0px\)/);
 assert.match(css,/padding-top:var\(--mail-safe-top,env\(safe-area-inset-top,0px\)\)!important/);
 const html=read('index.html');
 assert.match(html,/if\(mailOverview\)color=theme==='dark'\?'#0b2d31':'#f4f0ef'/);
 assert.match(html,/attributeFilter:\['open','hidden','data-active','data-work-view','data-sv-subject','data-sv-mail-mode'\]/);
 assert.match(html,/viewport-fit=cover/);
});

test('Mail has one smart dock search and one protection-mode selector, no duplicate switch',()=>{
 assert.doesNotMatch(js,/const localSearch=create\(/);
 assert.doesNotMatch(js,/sv-mail-protection-switch/);
 assert.match(js,/entry\('shield','Защита почты','advanced',MAIL_GATE_MODES\[mode\]/);
 assert.match(js,/guardView==='advanced'/);
 assert.match(css,/#svMailProtectionMenu:not\(\[hidden\]\)\{[\s\S]*?border-radius:24px!important/);
 assert.match(js,/document\.body\.append\(guardPanel\)/);
});

test('Mail protection has three distinct policies; legacy Basic migrates without losing trusted addresses',()=>{
 const vm=require('node:vm');
 const store={personal:{mode:'basic',trusted:['@example.com']},business:{mode:'strict',trusted:['projects@example.com']}};
 const sandbox={localStorage:{getItem:()=>JSON.stringify(store),setItem:()=>{}},sampleBlocked:item=>!!item.blocked};
 const gate=js.slice(js.indexOf('const MAIL_GATE_KEY='),js.indexOf('function mailView(){'));
 vm.runInNewContext(gate+'\nthis.api={mailGate,gateCategory,MAIL_GATE_MODES};',sandbox);
 const {mailGate,gateCategory,MAIL_GATE_MODES}=sandbox.api;
 assert.deepEqual(Object.keys(MAIL_GATE_MODES),['smart','contacts','strict']);
 assert.equal(mailGate.personal.mode,'smart');
 assert.equal(mailGate.personal.trusted[0],'@example.com');
 assert.equal(mailGate.business.mode,'strict');
 mailGate.business.trusted=['finance@example.com'];
 const category=(id,extra={})=>gateCategory({account:'business',id,...extra});
 for(const mode of Object.keys(MAIL_GATE_MODES)){
  mailGate.business.mode=mode;
  assert.equal(category('example-suspicious'),'review');
  assert.equal(category('example-promo'),'promotions');
  assert.equal(category('example-finance'),'inbox');
  assert.equal(category('example-project',{blocked:true}),'spam');
  assert.equal(category('example-project'),mode==='strict'?'review':'inbox');
  assert.equal(category('example-andrey'),mode==='smart'?'inbox':'review');
 }
 assert.equal(mailGate.personal.mode,'smart');
});

test('Mail contacts use the settings portal with one account chooser and no disconnected permission controls',()=>{
 const contacts=read('assets/seyveo-smart-contacts.js');
 assert.match(js,/host:section,inline:true/);
 assert.match(js,/smartContacts\.open\(account\);\s*guardPanel\.append\(smartContacts\.node\)/);
 assert.match(contacts,/if\(!inline\)page\.append\(tabs\)/);
 assert.match(contacts,/if\(inline&&!mailConnected\)return/);
 assert.match(contacts,/isOpen\(\)\{return open&&!inline\}/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) auto!important/);
 assert.match(css,/\.sv-mail-gate-form>button::before/);
});
test('The gold mail orbit is an accessible date navigator with the supplied pearl and fixed graduations',()=>{
 assert.match(js,/sv-mail-orbit-pearl',role:'slider'/);
 assert.match(js,/mail-orbit-pearl\.webp\?v=1/);
 assert.match(js,/M424 109c128 3 138 56 48 109-94 55-242 69-362 64/);
 assert.match(read('assets/seyveo-2030/mail-origami.svg'),/M22 236C104 155 262 105 424 109c128 3 138 56 48 109-94 55-242 69-362 64/);
 assert.match(js,/setPointerCapture\?\.\(event\.pointerId\)/);
 assert.match(js,/visibleSampleMail\(\)\.filter\(orbitMailMatch\)/);
 assert.match(js,/За этот период писем пока нет/);
 assert.match(css,/\.sv-mail-orbit-track\{stroke:transparent;stroke-width:44;pointer-events:stroke;touch-action:none/);
 assert.match(css,/\.sv-mail-orbit-ticks/);
 assert.match(read('index.html'),/sayvi-surfaces\.js\?v=[^"]*orbit-time-v2-smooth/);
});
test('The orbit projects continuously onto cached segments and snaps along the curve without motion for reduced-motion users',()=>{
 assert.match(js,/orbitSamples=Array\.from\(\{length:193\}/);
 assert.match(js,/\(n\+t\)\/192/);
 assert.match(js,/orbitFrame=requestAnimationFrame\(step\)/);
 assert.match(js,/ease=1-\(1-t\)\*\*3/);
 assert.match(js,/orbitReduced\(\)/);
 assert.match(js,/orbitListMotion=content\.animate/);
});
test('The native Mail body scrolls its hero away while the measured inbox row pins under the existing titlebar',()=>{
 assert.match(js,/sv-mail-inbox-pinned/);
 assert.match(js,/primary\?\.offsetHeight\|\|60/);
 assert.match(js,/mailHeaderResize\.observe\(pinnedMailHead\)/);
 assert.match(css,/position:sticky!important;top:var\(--sv-mail-subhead-top/);
 assert.match(css,/sv-mail-inbox-pinned \.sv-mail-signature-inbox-head::before/);
});
test('Inbox title is a native accessible jump-to-start button, not a folder or date reset',()=>{
 assert.match(js,/inboxJump=create\('button','sv-mail-signature-folder-title'\)/);
 assert.match(js,/body\.scrollTo\(\{top:0,behavior:matchMedia\('\(prefers-reduced-motion: reduce\)'\).matches\?'auto':'smooth'\}\)/);
 assert.match(js,/inboxJump\.setAttribute\('aria-label',inboxName\.textContent/);
});
test('The Mail overview reserves the dock clearance only once on its native scrollport',()=>{
 assert.match(css,/padding:0 0 var\(--mail-dock-matte-depth\)!important/);
 assert.match(css,/\.sv-mail-workspace \.sv-mail-list\{padding-bottom:0!important\}/);
});
test('The clean compose uses the shared signature paperclip and live pearl dock while preserving file and polish actions',()=>{
 assert.match(js,/name==='paperclip'/);
 assert.match(js,/sv-signature-paperclip/);
 assert.doesNotMatch(css,/Courier New/);
 assert.match(css,/sv-mail-sender-option::before/);
 assert.match(css,/sv-mail-compose-tools-portal/);
 assert.match(js,/actions.append\(composeWorld,polish,composeSearch\)/);
 assert.match(js,/subj.parentElement.append\(attachButton\)/);
 assert.match(read('assets/seyveo-signature-r162.js'),/sv-mail-compose-tools-portal \.sv-mail-polish-trigger/);
 const html=read('index.html');assert.equal((html.match(/svg class="sv-signature-paperclip"/g)||[]).length,3);
 assert.match(read('assets/seyveo-chrome-standard.css'),/svg\.sv-signature-paperclip/);
});

test('The flat sender switch never attaches to the sliding capsule engine',()=>{
 assert.doesNotMatch(read('assets/seyveo-segment-motion.js'),/\.sv-mail-sender-options/);
 assert.match(css,/sv-mail-sender-options::before/);
 assert.match(css,/sv-mail-sender-option\[aria-pressed=true\][\s\S]*?text-shadow:none!important/);
});

test('The reader uses one dock sphere and flat semantic message actions',()=>{
 assert.match(js,/reply.replaceChildren\(mailIcon\('reply'\),create\('span','','Ответить'\)\)/);
 assert.match(js,/help.replaceChildren\(create\('span','','Помощь Сэйви'\)\)/);
 assert.match(css,/sv-mail-mode=detail[\s\S]*?sv-mail-detail-actions/);
});

test('All folders use the existing sticky folder row and no duplicate counter outside search',()=>{
 assert.match(js,/if\(!footer&&mailSearch\)toolbar.append\(countLabel\)/);
 assert.match(js,/inboxBar.insertBefore\(change,folderMenu\)/);
 assert.match(js,/inboxBar.append\(toolbar\)/);
 assert.match(js,/inboxBar.append\(bar\)/);
 assert.match(css,/sv-mail-bulk-avatar/);
});

test('The combined mailbox hides the connection invitation after either verified connection and collapses its space',()=>{
 const prompts=read('assets/seyveo-connection-prompts.js');
 assert.match(prompts,/verified\('mail','personal'\)\|\|verified\('mail','business'\)/);
 assert.match(prompts,/yes\('mail','personal'\)&&yes\('mail','business'\)/);
 assert.match(css,/sv-mail-connect\[hidden\]\{display:none!important/);
 assert.match(js,/if\(connect.dataset.svConnectionPrompt!=='true'\)connect.hidden/);
});

test('The mail swipe rail is compact and paints only native action icons',()=>{
 assert.match(css,/--sv-mail-swipe-rail:116px/);
 assert.match(css,/width:calc\(100% - var\(--sv-mail-swipe-rail\)\)!important/);
 assert.match(css,/sv-mail-draft-swipe-delete\)::after\{content:none!important;display:none!important/);
 assert.match(js,/other.querySelector\('\.sv-mail-swipe-actions'\)\?\.setAttribute\('aria-hidden','true'\)/);
});

test('Mail attachments share one local store for file, photo and camera; outgoing messages have no sender verification',()=>{
 assert.match(js,/picker.setAttribute\('capture','environment'\)/);
 assert.match(js,/\[attachmentPicker,photoPicker,cameraPicker\]/);
 assert.match(js,/if\(!outgoing\)panel.append\(inspectButton,inspectPanel\)/);
 assert.match(css,/--mail-context-density:97%/);
 assert.match(css,/var\(--mail-pearl\) var\(--mail-context-density\),transparent/);
});

test('Only the global search and inline settings are retained; draft storage failures are reported',()=>{
 assert.doesNotMatch(js,/svMailQuickSearch|guardBackdrop|mailContactsExitHandler|function removeDraft\(/);
 assert.match(js,/const saved=persistMailDrafts\(\)/);
 assert.match(js,/Не удалось сохранить черновик в браузере/);
});

test('Reader and editor share the full-width mail scrollport and dock axis',()=>{
 assert.match(js,/Math.min\(808,Math.max\(88,right-left-2\*gutter\)\)/);
 assert.match(css,/padding-top:0!important;padding-inline:0!important/);
 assert.match(js,/if\(body.scrollLeft\)body.scrollLeft=0/);
});

test('Undo lives in the folder header; the unread filter clearly returns to all mail',()=>{
 assert.match(js,/inboxBar.append\(undoNotice\)/);
 assert.match(css,/#svMailUndoNotice:not\(\[hidden\]\)/);
 assert.match(js,/mailUnreadOnly\?'Все письма':'Непрочитанные'/);
 assert.match(js,/trash.textContent='Удалить'/);
});

test('Desktop Mail rows support mouse drag and long hold without a synthetic click opening the letter',()=>{
 assert.match(js,/function bindMailMouseGestures/);
 assert.match(js,/event.pointerType!=='mouse'/);
 assert.match(js,/setPointerCapture\(event.pointerId\)/);
 assert.match(js,/onHold\(\);[\s\S]*?500\)/);
 assert.match(js,/stopImmediatePropagation\(\)/);
 assert.match(js,/bindMailMouseGestures\(row,/);
 assert.match(js,/bindMailMouseGestures\(edit,/);
});

test('Mail and Family share the approved light avatar face, gold ring and lower shadow',()=>{
 const family=read('assets/seyveo-2030/porcelain.css');
 assert.match(family,/background:linear-gradient\(140deg,#fffdfa,#e5ddd4\)!important;border:1\.3px solid #cfab69!important;box-shadow:0 3px 6px #49351e24!important/);
 assert.equal((css.match(/--mail-avatar:linear-gradient\(140deg,#fffdfa,#e5ddd4\)/g)||[]).length,2);
 assert.equal((css.match(/--mail-avatar-shadow:0 3px 6px #49351e24/g)||[]).length,4);
 assert.match(css,/--mail-avatar-ink:#29302b/);assert.match(css,/font:500 clamp\(17px,5vw,23px\)\/1 system-ui!important/);
 assert.match(read('index.html'),/seyveo-mail-signature\.css\?v=[^"]*family-avatar-v1/);
});
test('the initial Inbox previews only five recent letters, while bulk selection and search keep full results',()=>{
 assert.match(js,/const MAIL_OVERVIEW_LIMIT=5/);
 assert.match(js,/const compactOverview=mailFolder==='overview'&&orbitIndex===0&&!q&&!mailBulkSelecting/);
 assert.match(js,/const compactLimit=compactOverview&&!mailOverviewExpanded\?MAIL_OVERVIEW_LIMIT:limit/);
 assert.match(js,/renderMailBulkBar\(matched\)/);
 assert.match(js,/matched.sort\(\(a,b\)=>\(orbitMailAge\(a,now\)\?\?Infinity\)-\(orbitMailAge\(b,now\)\?\?Infinity\)\|\|minutes\(b\)-minutes\(a\)\)/);
 assert.match(js,/if\(compactOverview&&matched.length>MAIL_OVERVIEW_LIMIT\)/);
 assert.match(js,/more.setAttribute\('aria-expanded',String\(mailOverviewExpanded\)\)/);
 assert.match(js,/mailOverviewExpanded=expand;const prior=body.scrollTop;\s*paintList\(\)/);
 assert.match(css,/\.sv-mail-show-all\{/);
 assert.match(read('index.html'),/sayvi-surfaces\.js\?v=[^"]*compact-inbox-v1/);
});
