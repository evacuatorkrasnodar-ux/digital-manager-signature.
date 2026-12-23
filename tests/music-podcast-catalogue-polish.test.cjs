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
 assert.match(index,/seyveo-podcasts-v14\.js\?v=20261224-podcast-clean-v1/);
});
