const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const f=require('../assets/seyveo-scan-text-layout.js');
function capture(lines,table=null){return f.capture({text:lines.map(v=>v[0]).join('\n'),blocks:[{paragraphs:[{lines:lines.map(([text,x,y,w,h])=>({text,bbox:{x0:x,y0:y,x1:x+w,y1:y+(h||20)}}))}]}]},table);}
test('Automatic poetry layout preserves title, line breaks, stanza gap and printed words',()=>{
 const snapshot=capture([['ЗИМНИЙ ВЕЧЕР',150,10,180,28],['Буря мглою небо кроет,',30,65,215],['Вихри снежные крутя;',30,96,180],['То, как зверь, она завоет,',30,127,245],['То заплачет, как дитя,',30,158,195],['То по кровле обветшалой',30,220,230],['Вдруг соломой зашумит,',30,251,205],['То как путник запоздалый',30,282,230],['К нам в окошко застучит.',30,313,215]]);
 const result=f.layout(snapshot);
 assert.equal(result.kind,'verse');
 assert.match(result.text,/ЗИМНИЙ ВЕЧЕР\n\nБуря/);assert.match(result.text,/дитя,\n\nТо по кровле/);
 assert.equal(result.text.split('\n').filter(Boolean).length,9);
 assert.equal(result.text.replace(/\s+/g,' '),snapshot.raw.replace(/\s+/g,' '));
});
test('Prose uses paragraph separation instead of keeping arbitrary page wraps',()=>{
 const snapshot=capture([['ИСТОРИЯ',150,10,100,26],['В начале учебного года школьники приступают к изучению новой темы, которая требует',45,60,650],['внимательного чтения и последовательной работы с фактами, датами и историческими источниками.',25,87,650],['Следующие разделы книги помогают понять причины событий и их основные последствия.',25,114,630],['Второй абзац нужен для того, чтобы отделить самостоятельную мысль от предыдущей.',45,160,650],['Все предложения при этом сохраняют исходные слова и знаки препинания автора.',25,187,620]]);
 const result=f.layout(snapshot);
 assert.equal(result.kind,'paragraphs');assert.match(result.text,/требует внимательного/);assert.match(result.text,/источниками\. Следующие/);assert.match(result.text,/последствия\.\n\nВторой/);
 assert.equal(result.text.replace(/\s+/g,' '),snapshot.raw.replace(/\s+/g,' '));
});
test('Lists and tables do not collapse into prose; unsupported geometry stays unchanged',()=>{
 const list=capture([['1. Первый пункт',20,10,120],['2. Второй пункт',20,40,130],['3. Третий пункт',20,70,120]]);
 assert.equal(f.layout(list).kind,'lines');assert.equal(f.layout(list).text,list.raw);
 const t='Название\tЦена\nСтол\t10\nСтул\t20';assert.equal(f.layout(capture([],t)).text,t);assert.equal(f.layout(capture([],t),'paragraphs').kind,'table');
 assert.equal(f.layout(f.capture({text:'Первый\n\nВторой'}),'paragraphs').text,'Первый\n\nВторой');
});
test('Scanner reformats only unedited OCR output and preserves meaningful line breaks in Notebook',()=>{
 const scan=fs.readFileSync(path.resolve(__dirname,'../assets/notebook-scan.js'),'utf8');
 assert.match(scan,/formatter\?\.capture\?\.\(actual,window\.SEYVEO_OCR_QUALITY\?\.tableText/);
 assert.match(scan,/text\.value!==layoutText/);
 assert.match(scan,/preserveLines:true,scanOrigin:true/);
 assert.doesNotMatch(scan,/svScanResultLayout/);
 assert.match(scan,/scanPrefs.layout='auto';layoutChoice.value='auto'/);
});
