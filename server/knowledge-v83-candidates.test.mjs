// V83: read-only examination of a fixed candidate corpus.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chunkDocument,retrieveKnowledge,knowledgeContext} from './knowledge-engine.mjs';
import {validateSubmission} from './knowledge-intake.mjs';
const cases=[
  [
    "document-workflow",
    "Как проверить реквизиты черновика и согласованной редакции документа?"
  ],
  [
    "business-cash-planning",
    "Как рассчитать остаток денежных средств при задержке поступлений?"
  ],
  [
    "business-project-planning",
    "Как определить зависимости задач, сроки и риски проекта?"
  ],
  [
    "reference-evidence-review",
    "Как отличить независимые источники информации от перепечатки?"
  ],
  [
    "audio-dsp-equalization",
    "Как влияет добротность Q и суммарное усиление эквалайзера на клиппинг?"
  ],
  [
    "audio-home-hifi",
    "Как разместить колонки и сабвуфер в комнате для стерео?"
  ],
  [
    "audio-car-dsp",
    "Как рассчитать задержку ближнего динамика в автомобиле по расстоянию?"
  ],
  [
    "audio-headphones-listening",
    "Как посадка амбушюр влияет на бас и безопасную громкость наушников?"
  ],
  [
    "audio-diagnosis-bass",
    "Почему пропал бас при совместной работе колонок и сабвуфера?"
  ],
  [
    "audio-diagnosis-harshness",
    "Что проверить при резких высоких частотах и утомительном звуке?"
  ],
  [
    "audio-diagnosis-gain",
    "Почему после включения DSP звук стал тише и появились искажения?"
  ],
  [
    "audio-diagnosis-imaging",
    "Почему голос смещён от центра стереосцены в сторону?"
  ],
  [
    "audio-personal-preferences",
    "Как запоминать личные предпочтения чистого вокала и сочного баса?"
  ],
  [
    "audio-preset-comparison",
    "Как сравнить два пресета A/B на одной громкости?"
  ],
  [
    "audio-feedback-learning",
    "Можно ли отменить отрицательную оценку звучания и вернуть пресет?"
  ],
  [
    "audio-adaptive-restraint",
    "Как ограничивать автоматические изменения DSP для сохранения динамики?"
  ],
  [
    "business-crm-basics",
    "Как организовать этапы заявки в CRM?"
  ],
  [
    "business-customer-service",
    "Как ответить недовольному клиенту и уточнить условия доставки?"
  ],
  [
    "business-fundamentals",
    "Чем маржа отличается от наценки и валовой прибыли?"
  ],
  [
    "business-inventory-control",
    "Как сверить фактические товарные остатки и ценники?"
  ],
  [
    "business-team-management",
    "Как дать поручение сотруднику и проверить результат смены?"
  ],
  [
    "legal-document-basics",
    "Какие полномочия подписантов проверить перед подписанием договора?"
  ],
  [
    "psychology-communication-basics",
    "Как вести сложный разговор при конфликте без психологических диагнозов?"
  ],
  [
    "psychology-everyday-planning",
    "Как начать планирование повседневных дел, если трудно начать?"
  ]
];
const negative=["Кто выиграл чемпионат мира по шахматам?","Как варить борщ со свёклой?","Какой прогноз погоды в Краснодаре?","Привет","Как дела?"];
const docs=cases.map(([id])=>{
 const approvedPath=new URL('../knowledge/approved/'+id+'.json',import.meta.url);
 const stage=existsSync(approvedPath)?'approved':'inbox';
 const raw=JSON.parse(readFileSync(new URL('../knowledge/'+stage+'/'+id+'.json',import.meta.url),'utf8'));
 if(stage==='inbox'){
  assert.notEqual(raw.approved,true);
  return {id,...validateSubmission(raw)};
 }
 assert.equal(raw.approved,true);assert.equal(raw.id,id);return raw;
});
const chunks=docs.flatMap(d=>chunkDocument(d));
test('fixed corpus has unique document IDs',()=>assert.equal(new Set(docs.map(d=>d.id)).size,24));
for(const [id,q] of cases)test(id,()=>{
 const results=retrieveKnowledge(q,chunks);
 assert.ok(results.length>0);
 assert.equal(results[0].id.split(':')[0],id);
 const context=knowledgeContext(results);
 assert.ok(context.includes(docs.find(d=>d.id===id).title));
 assert.ok(context.length<=3000);
});
for(const q of negative)test('unrelated: '+q,()=>assert.deepEqual(retrieveKnowledge(q,chunks),[]));
// No files are approved or written; no model, audio or network is invoked.
