/* SEYVEO local search: cross-script, keyboard layout, partial words and bounded typos. */
(function(host,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 if(host)host.SEYVEO_SEARCH_MATCH=Object.freeze(api);
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 const norm=v=>String(v||'').normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[’'"]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const ru='йцукенгшщзхъфывапролджэячсмитьбю',en='qwertyuiop[]asdfghjkl;\'zxcvbnm,.';
 const swap=(v,from,to)=>Array.from(v,c=>{const i=from.indexOf(c);return i<0?c:to[i]}).join('');
 const letters={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
 const roman=v=>v.replace(/[а-я]/g,c=>letters[c]??c);
 const phon=v=>roman(v).replace(/(?:ee|ea)/g,'i').replace(/oo/g,'u').replace(/ph/g,'f').replace(/ck/g,'k').replace(/w/g,'v').replace(/qu/g,'kv').replace(/([a-z])\1+/g,'$1');
 // Explicit common pronunciation aliases supplement the general transliterator.
 // They are spellings only, never recommendations or invented library entries.
 const aliases=[
  ['ed sheeran','эд ширан','эда ширана','ed shiran'],
  ['shape of you','шейп оф ю','шейп оф юу'],
  ['the weeknd','зе уикенд','викенд','уикенд'],
  ['taylor swift','тейлор свифт','тейлор свифт'],
  ['billie eilish','билли айлиш','билли эйлиш'],
  ['adele','адель'],['rihanna','рианна'],['eminem','эминем'],
  ['imagine dragons','имэджин дрэгонс','имаджин драгонс'],
  ['michael jackson','майкл джексон','майкла джексона'],
  ['bruno mars','бруно марс'],['dua lipa','дуа липа'],
  ['dance monkey','дэнс манки','денс манки'],
  ['perfect','перфект'],['shaman','шаман','шамана']
 ].map(group=>[...new Set(group.map(norm))]);
 const cache=new Map();
 function forms(value){
  const n=norm(value);if(!n)return [];
  if(cache.has(n))return cache.get(n);
  const a=new Set([n,roman(n),phon(n)]);
  for(const group of aliases)if(group.some(x=>x===n))for(const x of group){a.add(x);a.add(roman(x));a.add(phon(x))}
  const result=[...a].filter(Boolean);
  if(n.length<=200){if(cache.size>=2400)cache.clear();cache.set(n,result)}
  return result;
 }
 function queryForms(value){
  const raw=String(value||'').normalize('NFKC').toLocaleLowerCase('ru-RU').trim();
  const values=[raw];
  if(/[a-z]/.test(raw))values.push(swap(raw,en,ru));
  if(/[а-яё]/.test(raw))values.push(swap(raw,ru,en));
  return [...new Set(values.flatMap(forms))];
 }
 function distance(a,b,limit){
  if(Math.abs(a.length-b.length)>limit)return limit+1;
  let older=null,prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
   const row=[i];
   for(let j=1;j<=b.length;j++){
    row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],older[j-2]+1);
   }
   older=prev;prev=row;
  }
  return prev[b.length];
 }
 function compare(target,q,fuzzy){
  if(target===q)return 100;
  if(target.startsWith(q))return 86;
  if(target.includes(q))return 72;
  const qs=q.split(' '),ts=target.split(' ').slice(0,100);
  if(qs.length>1&&qs.every(x=>ts.some(t=>t.startsWith(x))))return 68;
  // Short queries are too ambiguous for edit-distance guesses. Keep exact,
  // prefix, transliteration and keyboard-layout matches, but no fuzzy guesses.
  if(!fuzzy||q.length<5||q.length>72||qs.length>6)return 0;
  if(qs.every(x=>ts.some(t=>{
   if(t.startsWith(x))return true;
   if(x.length<5||t.length>80)return false;
   const limit=x.length>=8?2:1;
   return distance(x,t,limit)<=limit||(t.length>x.length&&distance(x,t.slice(0,x.length),limit)<=limit);
  })))return 46;
  return 0;
 }
 function prepare(value){
  const q=norm(value),qs=queryForms(value);
  return (target,{fuzzy=true}={})=>{
   const n=norm(target);if(!q||!n||q.length<2)return 0;
   let best=compare(n,q,fuzzy);
   if(best>=86)return best;
   // Direct matching still supports long local notes. Bound fuzzy work.
   for(const t of forms(n.slice(0,1600)))for(const x of qs){
    if(x.length<2)continue;
    const score=compare(t,x,fuzzy);
    best=Math.max(best,score?Math.max(1,score-8):0);
   }
   return best;
  };
 }
 const score=(target,query,options)=>prepare(query)(target,options);
 return {norm,prepare,score};
});
