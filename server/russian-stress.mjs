/* SEYVEO pronunciation experiments. This module DOES NOT touch approved voice. */
/* Stress mark U+0301; legacy Qwen3-TTS may ignore it. OFF by default. */
const ACUTE='\u0301';
const CONTEXTS = [
 {pattern:/(?<![\p{L}])(старинный|древний|средневековый)\s+замок(?![\p{L}])/giu,stressed:'за'+ACUTE+'мок'},
 {pattern:/(?<![\p{L}])(дверной|навесной|электронный)\s+замок(?![\p{L}])/giu,stressed:'замо'+ACUTE+'к'},
 {pattern:/(?<![\p{L}])(пшеничная|ржаная|рисовая)\s+мука(?![\p{L}])/giu,stressed:'мука'+ACUTE},
 {pattern:/(?<![\p{L}])(сильная|невыносимая|душевная)\s+мука(?![\p{L}])/giu,stressed:'му'+ACUTE+'ка'},
 {pattern:/(?<![\p{L}])(географический|школьный|исторический)\s+атлас(?![\p{L}])/giu,stressed:'а'+ACUTE+'тлас'},
 {pattern:/(?<![\p{L}])(шёлковый|шелковый|гладкий)\s+атлас(?![\p{L}])/giu,stressed:'атла'+ACUTE+'с'},
];
// Narrow contexts only: the same spelling can carry different meanings.
CONTEXTS.push(
 {pattern:/(?<![\p{L}])(?:я\s+)?плачу(?=\s+(?:за\s+покупку|картой|наличными)(?![\p{L}]))/giu,stressed:'плачу'+ACUTE},
 {pattern:/(?<![\p{L}])(?:я\s+)?плачу(?=\s+от\s+(?:радости|горя|обиды)(?![\p{L}]))/giu,stressed:'пла'+ACUTE+'чу'},
 {pattern:/(?<![\p{L}])(?:эта|дальняя|широкая|асфальтированная)\s+дорога(?![\p{L}])/giu,stressed:'доро'+ACUTE+'га'},
 {pattern:/(?<![\p{L}])ты\s+мне\s+(?:очень\s+)?дорога(?![\p{L}])/giu,stressed:'дорога'+ACUTE},
 {pattern:/(?<![\p{L}])(?:надо|нужно|будем)\s+вести(?=\s+переговоры(?![\p{L}]))/giu,stressed:'вести'+ACUTE},
 {pattern:/(?<![\p{L}])вести(?=\s+сообщили(?![\p{L}]))/giu,stressed:'ве'+ACUTE+'сти'},
 {pattern:/(?<![\p{L}])стоит(?=\s+(?:возле|около)\s+(?:дома|магазина|двери)(?![\p{L}]))/giu,stressed:'стои'+ACUTE+'т'},
 {pattern:/(?<![\p{L}])стоит(?=\s+(?:недорого|дорого)(?![\p{L}]))/giu,stressed:'сто'+ACUTE+'ит'}
);
const SINGLE=new Map([
 ['каталог','катало'+ACUTE+'г'],['договор','догово'+ACUTE+'р'],
 ['звонит','звони'+ACUTE+'т'],['звонишь','звони'+ACUTE+'шь'],
 ['красивее','краси'+ACUTE+'вее'],['торты','то'+ACUTE+'рты'],
 ['свекла','свёкла'],['жалюзи','жалюзи'+ACUTE],
 ['квартал','кварта'+ACUTE+'л'],['средства','сре'+ACUTE+'дства'],
 ['договоры','догово'+ACUTE+'ры'],['каталоги','катало'+ACUTE+'ги'],['средств','сре'+ACUTE+'дств'],
 ['звонят','звоня'+ACUTE+'т'],['звоню','звоню'+ACUTE],['тортов','то'+ACUTE+'ртов'],
 ['баловать','балова'+ACUTE+'ть'],['облегчить','облегчи'+ACUTE+'ть'],['включит','включи'+ACUTE+'т'],
 ['повторит','повтори'+ACUTE+'т'],['принудить','прину'+ACUTE+'дить'],['досуг','досу'+ACUTE+'г']
]);
const AMBIGUOUS=new Set(['замок','мука','атлас','стоит','плачу','дорога','вести','уже','передохнуть']);
export function stressCandidates(text){
 if(typeof text!=='string'||text.length>2000)return [];
 const found=[];
 for(const rule of CONTEXTS){
  for(const m of text.matchAll(rule.pattern)){
   const original=m[0].split(/\s+/u).at(-1);
   found.push({word:original,accented:rule.stressed,kind:'context',at:m.index+m[0].length-original.length});
  }
 }
 for(const m of text.matchAll(/[а-яё]+/giu)){
  const lower=m[0].toLowerCase();
  if(AMBIGUOUS.has(lower)||!SINGLE.has(lower))continue;
  found.push({word:m[0],accented:SINGLE.get(lower),kind:'dictionary',at:m.index});
 }
 return found.sort((a,b)=>a.at-b.at).filter((x,i,arr)=>i===0||x.at!==arr[i-1].at);
}
export function previewRussianStress(text){
 if(typeof text!=='string'||text.length>2000)return text;
 const hits=stressCandidates(text);
 let out='',previous=0;
 for(const x of hits){
  out+=text.slice(previous,x.at);
  let spoken=x.accented;
  if(x.word[0]===x.word[0].toUpperCase())spoken=spoken[0].toUpperCase()+spoken.slice(1);
  out+=spoken;previous=x.at+x.word.length;
 }
 return out+text.slice(previous);
}
/* The existing synthesis path MUST explicitly opt in after audio A/B review. */
export function russianStressPreviewEnabled(env=process.env){return env.SEYVEO_RU_STRESS_PREVIEW==='1'};
