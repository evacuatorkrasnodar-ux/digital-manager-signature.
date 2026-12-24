const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('podcasts no longer render a duplicate Sayvi or the promotional intro',()=>{
 const index=read('index.html'),js=read('assets/seyveo-podcasts-v14.js');
 const panel=index.slice(index.indexOf('<section id="svMusicPodcasts"'),index.indexOf('</section>',index.indexOf('<section id="svMusicPodcasts"')));
 assert.doesNotMatch(panel,/svPodcastIntro|sv-sayvi-symbol|Слушай то, что интересно/);
 assert.doesNotMatch(js,/get\('svPodcastIntro'\)/);
 assert.match(panel,/Мои подписки/);
 assert.match(js,/get\('svPodcastTopics'\)\.hidden=!!state.feeds.length/);
});
test('all six real podcast topic searches retain their labels and get accessible jade icons',()=>{
 const index=read('index.html'),js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css');
 for(const label of ['Истории','Наука','Психология','Бизнес','Музыка','Юмор']){
  assert.match(index,new RegExp('data-podcast-topic="'+label+'"><svg[^>]*aria-hidden="true"[^>]*>[\\s\\S]*?<\\/svg><span>'+label+'<\\/span><\\/button>'));
 }
 assert.match(js,/searchInput.value=b.dataset.podcastTopic;search\(searchInput.value\)/);
 assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/background:var\(--sv-frost-menu\)/);
 assert.match(css,/data-theme=dark/);
 assert.match(index,/seyveo-podcasts-v14\.js\?v=20261224-music-atomic-handoff-v2/);
});

test('podcast search uses the jade field and a single frosted header',()=>{
 const index=read('index.html'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.match(index,/music-podcasts\.css\?v=20261224-podcast-tool-axis-v1/);
 assert.match(css,/#svPodcastSearchBar:not\(\[hidden\]\)\{[\s\S]*?background:transparent!important;[\s\S]*?backdrop-filter:none!important/);
 assert.match(css,/--sv-pod-field:linear-gradient/);
 assert.match(css,/button\.sv-podcast-follow\{[\s\S]*?width:44px!important;height:44px!important/);
 assert.match(css,/button\.sv-podcast-follow\[data-state=following\]>svg>circle\{fill:currentColor/);
});
test('subscription control preserves its target and accessible state during load and success',()=>{
 const js=read('assets/seyveo-podcasts-v14.js');
 const code=js.slice(js.indexOf('function paintPodcastFollow('),js.indexOf('async function search(term)'));
 const paint=new Function(code+';return paintPodcastFollow')();
 const attrs={},button={dataset:{},setAttribute:(name,value)=>attrs[name]=value};
 paint(button,'add','Лента');
 assert.equal(button.disabled,false);assert.equal(attrs['aria-label'],'Подписаться на Лента');assert.match(button.innerHTML,/M12 7v10M7 12h10/);
 paint(button,'busy','Лента');assert.equal(button.disabled,true);assert.equal(attrs['aria-busy'],'true');
 paint(button,'following','Лента');assert.equal(button.disabled,true);assert.equal(attrs['aria-busy'],'false');assert.match(button.innerHTML,/m8 12 2.7 2.8/);
 paint(button,'add','Лента');assert.equal(button.disabled,false);
 assert.match(js,/await load\(feed.id,feed\)/);
});

test('podcasts scroll through one sticky frosted header using the playlist scrollport',()=>{
 const index=read('index.html'),shell=read('assets/seyveo-2030/podcasts-design.css'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.match(index,/podcasts-design\.css\?v=20261224-podcast-library-shelves-v1/);
 assert.match(shell,/display:block!important;[\s\S]*?overflow-x:hidden!important;overflow-y:auto!important/);
 assert.match(shell,/position:sticky!important;top:0!important/);
 assert.match(shell,/background:var\(--sv-frost-header\)!important/);
 assert.match(shell,/#svMusicPodcasts:not\(\[hidden\]\)\{[\s\S]*?overflow:visible!important;[\s\S]*?mask-image:none!important/);
 assert.match(css,/\.sv-music-head>\.sv-pod-select-bar\{[\s\S]*?grid-row:1!important;[\s\S]*?position:static!important;[\s\S]*?backdrop-filter:none!important/);
});
test('subscription and history selection use the same header and are cleaned on route exit',()=>{
 const js=read('assets/seyveo-podcasts-v14.js');
 assert.match(js,/page.querySelector\(':scope > \.sv-music-head'\)\.append\(bar\)/);
 assert.match(js,/page.querySelector\(':scope > \.sv-music-head > \.sv-pod-select-bar'\)\?\.remove\(\)/);
 assert.match(js,/delete panel.dataset.podcastBulk/);
 assert.match(js,/bulkScope==='feeds'\?'Подписки':bulkScope==='history'\?'История'/);
 assert.match(js,/function endPodcastBulk\(\)[\s\S]*?page.scrollTop=0/);
});

test('subscription bulk header has the same one-row selection axis as playlists',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.match(js,/bar.append\(done,center,trash\)/);
 assert.match(js,/center.append\(count,all\)/);
 assert.match(js,/for\(const \[id,check\] of rows\)check.checked=bulkKeys.has\(id\)/);
 assert.match(css,/grid-template-columns:44px minmax\(0,1fr\) 44px!important/);
 assert.match(css,/\.sv-music-head:has\(>\.sv-pod-select-bar\)>:is\(\.sv-music-inner-back,\.sv-music-inner-title/);
});

test('fullscreen podcast uses Signature shell with complete original artwork and actual controls',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.match(js,/fullHead.append\(fullBack,fullTitle\);player.prepend\(fullHead\)/);
 assert.match(css,/--pod-player-page:#eaf5f2/);
 assert.match(css,/sv-podcast-art img:not\(\.sv-podcast-art-ambient\)\{[\s\S]*?object-fit:contain!important;[\s\S]*?mask-image:none!important/);
 assert.match(css,/\.sv-podcast-art-ambient\{display:none!important\}/);
 assert.match(css,/grid-template-columns:repeat\(5,minmax\(44px,1fr\)\)/);
 assert.match(js,/volume.addEventListener\('input',\(\)=>\{audio.volume=Number\(volume.value\)/);
 assert.match(js,/placePlayerMenu\(sleepPop,sleepQuick\)/);
 assert.match(js,/placePlayerMenu\(speedPop,speedQuick\)/);
 assert.doesNotMatch(js,/morePop|moreButton|queuePop/);
 assert.match(js,/placePlayerMenu\(transcriptPop,transcriptButton,true\)/);
});

test('podcast progress and volume use the same glass knob and native continuous tracks',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.doesNotMatch(js,/sv-podcast-wave-seek|seekWave/);
 assert.doesNotMatch(css,/sv-podcast-wave-marks|--pod-time-tick-mask/);
 assert.match(css,/:is\(#svPodcastSeek,\.sv-podcast-volume input\)::-webkit-slider-thumb\{[^}]*width:17px!important;height:17px!important;[\s\S]*?margin-top:-7px!important;\s*background:var\(--pod-player-knob\)!important/);
 assert.match(css,/:is\(#svPodcastSeek,\.sv-podcast-volume input\)::-moz-range-thumb\{\s*width:17px!important;height:17px!important/);
 assert.match(js,/seek.style.setProperty\('--sv-podcast-progress',progress\)/);
 assert.match(js,/seek.addEventListener\('input',\(\)=>\{if\(Number.isFinite\(audio.duration\)\)\{audio.currentTime=Number\(seek.value\)/);
});

test('legacy inline seek CSS cannot override the common jade rail',()=>{
 const index=read('index.html'),js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.doesNotMatch(index,/^#svPodcastSeek::-/m);
 assert.match(js,/seek.style.setProperty\('--sv-value',progress\)/);
 assert.match(css,/:is\(#svPodcastSeek,\.sv-podcast-volume input\)::-webkit-slider-runnable-track\{[\s\S]*?background:linear-gradient\(to right,var\(--pod-player-control\) var\(--sv-pod-rail-progress\),var\(--pod-player-quiet\) var\(--sv-pod-rail-progress\)\)!important/);
 assert.equal((css.match(/::-webkit-slider-thumb\{/g)||[]).length,2);
});

test('fullscreen podcast reuses the actual Music dock, the exact Signature surface and no duplicate player button',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css'),design=read('assets/seyveo-2030/podcasts-design.css');
 assert.doesNotMatch(design,/sv-podcast-full-open body>#svVinylNav\{display:none/);
 assert.match(css,/sv-podcast-full-open[^\n]*body>#svVinylNav\{[\s\S]*?z-index:2147483001!important/);
 assert.match(css,/padding:[^\n]*calc\(12px \+ var\(--pod-player-dock\)\)/);
 assert.match(css,/\[data-vkey=podcast-player\],\[data-active-music-player\]/);
 assert.match(js,/if\(key&&\['sections','sayvi','search'\]\.includes\(key.dataset.vkey\)\)closeFull\(\{restoreFocus:false\}\)/);
 assert.match(js,/page.inert=true/);
 assert.match(js,/page.inert=podcastPageInert/);
 assert.doesNotMatch(js,/createElement\('nav'\)/);
});

test('podcast appearance is a saved local preference with the direct theme button and dock',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.match(js,/appearance:'auto'/);
 assert.match(js,/\['light','Светлый'\],\['ocean','Ocean'\],\['auto','Как в SEYVEO'\]/);
 assert.match(js,/appearanceButton.id='svPodcastAppearance'/);
 assert.match(js,/state.appearance=next\[0\];persist\(\);applyPodcastAppearance\(!overlay.hidden\)/);
 assert.match(js,/overlay.dataset.podcastAppearance=value/);
 assert.match(js,/delete root.dataset.svPodcastAppearance/);
 assert.doesNotMatch(js,/root.dataset.theme\s*=/);
 assert.match(css,/#svPodcastViewport\[data-podcast-appearance=ocean\]/);
 assert.match(css,/html\[data-theme=dark\] #svPodcastViewport:not\(\[data-podcast-appearance=light\]\)/);
 assert.match(css,/sv-podcast-full-open\[data-sv-podcast-appearance=ocean\]/);
 assert.match(css,/background:var\(--pod-player-menu-face\)!important/);
});

test('podcasts share horizontal library shelves and full lists without losing episode actions',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/podcasts-design.css');
 for(const mode of ['feeds','resume','news','recs'])assert.match(css,new RegExp('data-podcast-shelf-view='+mode));
 assert.match(js,/paintEpisodeShelf\(resume,'resume'/);
 assert.match(js,/paintEpisodeShelf\(news,'news'/);
 assert.match(js,/paintEpisodeShelf\(recs,'recs'/);
 assert.match(js,/for\(const x of items\)target.append\(episodeCard/);
 assert.match(js,/shelfView=selected\?returnShelf:''/);
 assert.match(css,/flex:0 0 clamp\(91px,26vw,152px\)!important/);
 assert.match(css,/overflow-x:auto!important;overflow-y:hidden!important/);
 assert.match(js,/shelfDrag.rail.classList.remove\('is-shelf-dragging'\)/);
});

test('podcast inline queue replaces the cover with one independently scrolling list',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.match(js,/fullCover.after\(inlineQueue\)/);
 assert.match(js,/inlineQueue.hidden=!next;fullCover.hidden=next/);
 assert.match(js,/queueRows.has\(ep.id\)\)syncInlineQueue\(\)/);
 assert.match(js,/if\(current\?\.id===ep.id&&podcastOwnsAudio\)\{get\('svPodcastToggle'\).click\(\);return\}play\(feed,ep\)/);
 assert.match(css,/:is\(#svPodcastFullCover,#svPodcastInlineQueue\)\[hidden\]\{display:none!important\}/);
 assert.match(css,/\.sv-podcast-inline-list\{[\s\S]*?overflow:auto;overscroll-behavior:contain/);
 assert.match(js,/if\(!full\)setInlineQueue\(false\)/);
 assert.doesNotMatch(js,/sv-podcast-queue-pop|svPodcastMore|sv-podcast-more-pop/);
});
test('favorite, share and appearance are direct tools; unsupported output remains absent',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.match(js,/player.querySelector\('\.sv-podcast-now-identity'\).append\(favButton\)/);
 assert.match(js,/bottom.append\(queueButton\)/);
 assert.match(js,/bottom.append\(shareButton,transcriptButton\)/);
 assert.match(js,/fullHead.append\(appearanceButton\)/);
 assert.match(js,/shareButton.addEventListener\('click',sharePodcast\)/);
 assert.match(js,/if\(canOutput\)\{const output=/);
 assert.match(css,/grid-template-columns:repeat\(3,16% 12%\) 16%!important/);
});

test('podcast header has symmetrical direct appearance control and independent Signature jade/porcelain glyphs',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css'),index=read('index.html');
 assert.match(js,/fullHead.append\(appearanceButton\)/);
 assert.match(css,/#svPodcastAppearance\{grid-column:3;grid-row:1\}/);
 assert.match(css,/#svPodcastCollapse\{grid-column:1;grid-row:1\}/);
 for(const id of ['sv-signature-control-jade','sv-signature-control-pearl']){
   assert.match(index,new RegExp('id="'+id+'"'));
   assert.ok(css.includes("url('#"+id+"')"));
 }
 assert.match(css,/--sv-star-outline:var\(--pod-player-glyph\)/);
 assert.match(css,/stroke:var\(--pod-player-paint\)!important/);
 assert.match(css,/fill:var\(--pod-player-paint\)!important/);
});

test('podcast actions follow the musical player positions without shifting if output is unavailable',()=>{
 const js=read('assets/seyveo-podcasts-v14.js'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.ok(js.indexOf('bottom.append(queueButton)')<js.indexOf('bottom.append(output)'));
 assert.ok(js.indexOf('bottom.append(output)')<js.indexOf('bottom.append(shareButton,transcriptButton)'));
 for(const [id,col] of [['svPodcastQueueToggle',1],['svPodcastOutput',3],['svPodcastShare',5],['svPodcastTranscriptToggle',7]])assert.ok(css.includes('#'+id+'{grid-column:'+col+'!important}'));
});
