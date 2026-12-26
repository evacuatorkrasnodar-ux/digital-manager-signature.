const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const js=read('assets/seyveo-health-next.js'),passport=read('assets/seyveo-medical-passport.css');
function excerpt(a,b){const from=js.indexOf(a),to=js.indexOf(b,from+1);assert.ok(from>=0&&to>from);return js.slice(from,to)}
test('signature health uses the native material, compact dock, and scroll-responsive header',()=>{
 assert.match(js,/--paper:#f3f5f2;--soft:#e9efea/);
 assert.match(js,/--paper:#102b2c;--soft:#183736/);
 assert.match(js,/data-scrolled\] \.health-header-glass\{opacity:1\}/);
 assert.match(js,/toggleAttribute\('data-scrolled',main\.scrollTop>1\)/);
 assert.match(js,/data-go="summary"[^>]*>\$\{ico\('heart'\)\}Сводка/);
 assert.match(js,/data-go="passport"[^>]*>\$\{ico\('file'\)\}Медпаспорт/);
 assert.match(js,/scope:'health',source:searchTrigger/);
 assert.match(js,/health-sayvi[^;]*;portrait\.src='assets\/seyveo-2030\/sayvi-dock-glossy\.png/);
 assert.match(passport,/--med-paper:#f3f5f2;--med-ink:#172522/);
 assert.match(passport,/--med-paper:#102b2c;--med-ink:#f3f8f5/);
});
test('health glyphs have their own gradient identifiers, without altering medical chart paths',()=>{
 const env={paths:{heart:'M3 3L7 7'}};vm.createContext(env);
 vm.runInContext(excerpt('let glyphId=0;','root.innerHTML')+'\nthis.icon=ico;',env);
 const a=env.icon('heart'),b=env.icon('heart');
 assert.match(a,/id="sv-health-jade-1"/);assert.match(b,/id="sv-health-jade-2"/);
 assert.match(a,/stroke="url\(#sv-health-jade-1\)" d="M3 3L7 7"/);
 const chart={};vm.runInNewContext(excerpt('function healthSparkSVG(','function metric('),chart);
 const svg=chart.healthSparkSVG([[120,80],[130,85],[118,79]],'pressure');
 assert.match(svg,/spark-line/);assert.match(svg,/spark-dot/);assert.doesNotMatch(svg,/\bC\d|\bQ\d/);
 assert.match(js,/if\(series\.length>1\)\{/);
});
test('urgent guidance and unencrypted local storage disclosure remain visible',()=>{
 const env={day:()=> '2026-12-26',dateText:x=>x};vm.runInNewContext(excerpt('function pressureInsight(','function summary('),env);
 assert.equal(env.pressureInsight({s:185,d:121,date:'2026-12-26'}).level,'urgent');
 assert.match(env.pressureInsight({s:185,d:121,date:'2026-12-26'}).message,/немедленно вызовите экстренную помощь/);
 assert.match(js,/Ручной ввод\. Записи хранятся в этом браузере без шифрования\. Сводка не заменяет консультацию врача\./);
 assert.match(js,/hero-guidance','При боли в груди/);
});
test('pressure is a clean emerald and pearl chart of recorded values only',()=>{
 const graph=excerpt('function pressurePlot(rows,parent){','function pressureOverview(');
 assert.match(graph,/if\(!rows.length\)return/);
 assert.match(graph,/if\(sorted.length>1\)/);
 assert.match(graph,/const pts=sorted.map\(row=>\[xx\(row\),yy\(row\[key\]\)\]\)/);
 assert.match(graph,/\[x0\+dx,y0,x1-dx,y1,x1,y1\]/);
 assert.match(graph,/svBpEmeraldBead/);assert.match(graph,/svBpGoldBead/);
 assert.doesNotMatch(graph,/chart-grid|chart-pair|polyline/);
 assert.doesNotMatch(graph,/localStorage\.(setItem|removeItem)/);
 const view=excerpt('function pressure(){','function pressureLog(');
 assert.match(view,/pearl-pressure-options/);assert.match(view,/pop.append\(stats\)/);
 assert.match(view,/Скачать отчёт CSV/);assert.match(view,/Добавить замер/);
 assert.match(read('index.html'),/seyveo-health-next\.js\?v=[^"]*pressure-pearl-v1/);
});
test('the reference summary uses five dedicated outline icons without changing the cycle icon',()=>{
 const env={paths:{heart:'M3 3L7 7'}};vm.createContext(env);
 vm.runInContext(excerpt('const summaryReferencePaths={','root.innerHTML')+'\nthis.icon=ico;',env);
 for(const key of ['summary-pressure','summary-sleep','summary-meds','summary-mood','summary-passport']){
  const svg=env.icon(key);assert.match(svg,new RegExp('data-summary-icon="'+key+'"'));assert.match(svg,/stroke="currentColor"/);assert.doesNotMatch(svg,/linearGradient/);
 }
 assert.match(env.icon('heart'),/linearGradient/);
 const summary=excerpt('function summary(){','function form(');
 assert.match(summary,/'summary-pressure','pressure'/);assert.match(summary,/'summary-sleep','sleep-summary'/);assert.match(summary,/'summary-meds','meds'/);
 assert.match(summary,/moodIcon.innerHTML=ico\('summary-mood'\)/);assert.match(summary,/'summary-passport','passport'/);
 assert.match(summary,/'Личный календарь','cycle','cycle'/);
 assert.match(read('index.html'),/seyveo-health-next\.js\?v=[^"]*summary-icons-v1/);
});
