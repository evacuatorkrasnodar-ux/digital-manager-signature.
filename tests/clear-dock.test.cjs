const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const css=fs.readFileSync('assets/seyveo-2030/clear-dock.css','utf8');
test('the common clear dock loads after the podcast reference styles',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(html.indexOf('clear-dock.css?v=')>html.indexOf('podcasts-design.css?v='));
});
test('shared music, work, calendar, notebook and world navigation faces are transparent',()=>{
 for(const selector of ['footer.dock.sv-shared-dock','#svVinylNav','.s30-nav','#svAgendaFlatDock','#svCalendarTools','.sv-new-task-flat-dock','.sv-note-home-dock-row'])assert.ok(css.includes(selector),selector);
 assert.match(css,/background:transparent!important;box-shadow:none!important;border-color:transparent!important/);
 assert.doesNotMatch(css,/pointer-events\s*:/);
});
test('scroll fading keeps queue editors and overlays separate, with bottom clearance',()=>{
 assert.match(css,/--sv-clear-dock-fade:linear-gradient/);
 assert.match(css,/not\(:has\(>#sayviMusicCollection:not\(\[hidden\]\)/);
 assert.match(css,/scroll-padding-bottom:calc\(var\(--vin-bottom\)/);
 assert.match(css,/prefers-reduced-transparency:reduce/);
 assert.match(css,/mask-image:none!important/);
});

test('standalone queue and favorites use the playlist fog with full dock clearance',()=>{
 const queue=css.match(/#sayviMusicCollection:is\(\[data-vq=page\],\[data-vq=favorites\]\):not\(\[hidden\]\)>\.sv-collection-list\{([^}]+)\}/s)[1];
 assert.match(queue,/padding-bottom:calc\(var\(--vin-bottom\) \+ 24px\)!important/);
 assert.match(queue,/mask-image:var\(--sv-clear-dock-fade\)!important/);
 assert.doesNotMatch(css,/has\(\.sv-queue-playback-modes:not/);
});
