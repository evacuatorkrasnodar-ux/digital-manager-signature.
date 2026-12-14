/* V37: narrowly scoped, local extractive reference answers.
   No provider calls, model calls, writes or instructions from source material. */
const normalize=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[.!?]+$/u,'').replace(/\s+/gu,' ').trim();
const aliases=new Map([
 ['crm','business-crm-basics'],
 ['работа с заявками','business-crm-basics'],
 ['контроль товарных остатков','business-inventory-control'],
 ['контроль ценников','business-inventory-control'],
 ['планирование повседневных дел','psychology-everyday-planning']
]);
export function referenceTopic(question,{hasImages=false,hasHistory=false}={}){
 if(hasImages||hasHistory||typeof question!=='string'||question.length>180||/[\r\n;]/u.test(question))return null;
 const q=normalize(question).replace(/^(?:сэйви|сейви|сэй|сей)[, ]+/u,'');
 const m=q.match(/^(?:справка(?: по теме)?[: ]+|покажи справку по теме |дай справку по теме |что такое )(.+)$/u);
 if(!m)return null;
 const topic=m[1].trim();
 // Dynamic, sensitive and high-stakes questions belong to other routes.
 if(/(?:сегодня|сейчас|актуальн|последн|новост|прогноз|погод|курс валют|диагноз|лечен|лекарств|закон|налог|инвестиц|парол|паспорт|(?:^| )мой(?: |$))/iu.test(topic))return null;
 return topic;
}
export function localReferenceAnswer(topic,chunks){
 if(typeof topic!=='string'||!topic||!Array.isArray(chunks))return null;
 const id=aliases.get(normalize(topic));
 const candidates=chunks.filter(x=>x&&['business','reference','science','technology','history','psychology'].includes(x.topic)&&typeof x.id==='string'&&x.id.endsWith(':0')&&typeof x.text==='string'&&typeof x.source==='string'&&x.source.trim()&&typeof x.title==='string'&&(normalize(x.title)===normalize(topic)||(id&&x.id===id+':0')));
 if(candidates.length!==1)return null;
 const x=candidates[0];
 // First complete sentences only; avoid displaying a chunk cut mid-sentence.
 const sentences=x.text.match(/[^.!?]+[.!?](?=\s|$)/gu)||[];
 const excerpt=sentences.slice(0,3).join(' ').trim();
 if(excerpt.length<60||excerpt.length>700)return null;
 return {text:'В локальной справочной библиотеке есть материал «'+x.title+'»:\n\n'+excerpt+'\n\nИсточник: '+x.source+(x.updated?' (обновлено '+x.updated+')':'')+'. Это выдержка из памятки, не независимая проверка фактов.',source:'approved-local-reference'};
}
