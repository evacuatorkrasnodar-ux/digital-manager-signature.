/* Long-term roadmap. Counts are unique experimental candidates, NOT learned skills. */
export const GOALS=Object.freeze([
 {title:'Русский язык и общение',target:50000,topics:['ru-natural','ru-typos','ru-empathy','chat']},
 {title:'Понимание человека и контекста',target:30000,topics:['ru-intent','ru-context']},
 {title:'Логика и рассуждения',target:30000,topics:['ru-explain','business']},
 {title:'Общие знания',target:50000,topics:['ru-knowledge']},
 {title:'Честность и достоверность',target:10000,topics:['ru-integrity','privacy']},
 {title:'Профессиональные навыки',target:30000,topics:['mail','tasks','calendar','docs','cards']}
]);
export const FIRST_STAGE=100;
export const LOCAL_LIMIT=5000;
export function progressFor(state){
 const candidates=Array.isArray(state.candidates)?state.candidates:[];
 const unique=[...new Map(candidates.map(x=>[x.id,x])).values()];
 const byTopic=state.examOutcomesByTopic||{};
 const count=(topic,kind)=>{const n=byTopic[topic]?.[kind];return Number.isSafeInteger(n)&&n>=0?n:0};
 const rows=GOALS.map(g=>{
  const outcomes=Object.fromEntries(['passed','candidate','rejected'].map(kind=>[kind,g.topics.reduce((sum,topic)=>sum+count(topic,kind),0)]));
  return {title:g.title,target:g.target,count:unique.filter(x=>g.topics.includes(x.topic)).length,outcomes};
 });
 return {rows,total:unique.length,target:GOALS.reduce((s,x)=>s+x.target,0),firstStage:FIRST_STAGE,limit:LOCAL_LIMIT,attempts:state.totalAttempts??(state.runs||[]).reduce((s,x)=>s+(x.processed||0),0),unclassified:unique.length-rows.reduce((s,x)=>s+x.count,0)};
}
export function describeProgress(state){
 const p=progressFor(state);
 return ['SEYVEO · Учебный план и накопительный прогресс',
 ...p.rows.map(x=>x.title+': '+x.count+' / '+x.target+' | экзамены: пройдено '+x.outcomes.passed+', на доработку '+x.outcomes.candidate+', отклонено '+x.outcomes.rejected),
 'Разбивка экзаменов по темам учитывается начиная с V56; старые результаты не восстановлены предположениями.',
 'Всего уникальных кандидатов: '+p.total+' / '+p.target,
 'Первый этап: '+Math.min(p.total,p.firstStage)+' / '+p.firstStage,
 'Попыток экзамена в локальном журнале: '+p.attempts,
 'Без категории: '+p.unclassified,
 'Локальный предел текущего хранилища: '+p.limit,
 'Это экспериментальные примеры, не обученные веса. Архивы Kaggle не включены.'].join('\n');
}
