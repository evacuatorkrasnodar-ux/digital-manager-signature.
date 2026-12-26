const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const studio=fs.readFileSync(path.join(__dirname,'../assets/seyveo-docs-studio.js'),'utf8');
const search=fs.readFileSync(path.join(__dirname,'../assets/seyveo-global-search.js'),'utf8');
test('create reuses the shared search and existing template controls',()=>{
 assert.match(studio,/scope:'document-create',studioDialog:scannerSheet/);
 assert.match(studio,/searchContent\.replaceChildren\(sectionTitle,examples,templateDots,templateEmpty,resume\)/);
 assert.match(studio,/library\(\)\.listTemplates\(area\)/);
 assert.match(studio,/library\(\)\.getTemplate\(area,item\.id\)/);
});
test('document create search deliberately separates private templates and internet',()=>{
 assert.match(search,/if\(documentTopic\)\{\s*if\(!isDocumentPublicLookup\(query\)\)return;\s*if\(!window\.confirm/);
 assert.match(search,/documentCreatePicker\.render\(results,raw\)/);
 assert.match(search,/if\(await picker\.leave\(\)\)\{if\(active\)close\(\);openSayvi\(query\?'Создай документ: '\+query:/);
 assert.match(search,/documentCreatePicker&&studioSearchDialog\?\.contains\(event\.target\)/);
});

test('create search uses a content-sized bottom sheet bounded by the visual viewport',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../assets/seyveo-documents-signature.css'),'utf8');
 assert.match(css,/inset:auto 0 var\(--sv-doc-search-bottom,0px\)!important/);
 assert.match(css,/height:auto!important;min-height:0!important;\s*max-height:calc\(var\(--sv-search-visible-height,100dvh\) - 16px\)!important/);
 assert.match(css,/@keyframes svDocCreateSearchRise\{from\{translate:0 100%\}to\{translate:0 0\}\}/);
 assert.match(search,/studioSearchDialog\.style\.setProperty\('--sv-doc-search-bottom',Math\.max\(0,Math\.round\(window\.innerHeight-top-height\)\)/);
});

test('document creation has one inline microphone and a sorted complete template library',()=>{
 assert.match(search,/if\(documentCreatePicker\)\{[\s\S]*?field\.parentElement\.append\(searchVoice\)/);
 assert.match(search,/mark\.src='assets\/seyveo-2030\/sayvi-dock-glossy\.png/);
 assert.match(studio,/new Intl\.Collator\('ru',\{sensitivity:'base',numeric:true\}\)/);
 assert.match(studio,/examples\.dataset\.templateLibrary=expanded\?'all':'rail'/);
 assert.match(studio,/examples\.append\(myCard,\.\.\.\(expanded\?orderedCards:cards\)/);
});

test('document create uses native pearl material and fixed-width centered icon tracks',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../assets/seyveo-documents-signature.css'),'utf8');
 assert.match(css,/background:var\(--sv-doc-polish-page,#f3efed\)!important;background-image:none!important/);
 assert.match(css,/data-document-create-search\]::before\{display:none!important;content:none!important/);
 assert.match(css,/data-template-library=rail\] \.sv-doc-template-card:not\(\[hidden\]\)\{\s*display:grid!important;grid-template-columns:minmax\(0,1fr\)!important/);
 assert.match(css,/stroke-width:1\.2px!important;filter:var\(--sv-doc-search-relief\)!important/);
});

test('thin document icons use actual enamel gradient and measured height transition',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../assets/seyveo-documents-signature.css'),'utf8');
 assert.match(search,/linearGradient id="svDocSearchJade" gradientUnits="userSpaceOnUse"/);
 assert.match(css,/stroke:url\(#svDocSearchJade\)!important;stroke-width:1\.2px!important/);
 assert.match(search,/function fitDocumentSearch\(\)\{/);
 assert.match(search,/screen\.style\.setProperty\('--sv-doc-search-fit-height','auto'\)/);
 assert.match(css,/height:var\(--sv-doc-search-fit-height,auto\)!important;\s*transition:height \.34s/);
 assert.match(css,/animation:svDocCreateSearchRise \.38s/);
});

test('template swipe hint tracks real pages and disappears from all/filter modes',()=>{
 assert.match(studio,/pageCount=Math\.ceil\(\(cards\.length\+1\)\/4\)/);
 assert.match(studio,/examples\.addEventListener\('scroll',syncTemplateDots,\{passive:true\}\)/);
 assert.match(studio,/templateDots\.hidden=expanded\|\|pageCount<=1/);
 assert.match(studio,/aria-current','page'/);
});
