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
 assert.match(index,/seyveo-podcasts-v14\.js\?v=20261224-podcast-search-v1/);
});

test('podcast search uses the jade field and a single frosted header',()=>{
 const index=read('index.html'),css=read('assets/seyveo-2030/music-podcasts.css');
 assert.match(index,/music-podcasts\.css\?v=20261224-podcast-search-v1/);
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
