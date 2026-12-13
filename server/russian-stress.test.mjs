import test from 'node:test';
import assert from 'node:assert/strict';
import {previewRussianStress,russianStressPreviewEnabled} from './russian-stress.mjs';

test('different meanings get different stress marks',()=>{
 assert.match(previewRussianStress('Старинный замок.'),/за́мок/);
 assert.match(previewRussianStress('Дверной замок.'),/замо́к/);
 assert.match(previewRussianStress('Пшеничная мука.'),/мука́/);
 assert.match(previewRussianStress('Сильная мука.'),/му́ка/);
 assert.match(previewRussianStress('Географический атлас.'),/а́тлас/);
 assert.match(previewRussianStress('Шёлковый атлас.'),/атла́с/);
});
test('unknown context remains exactly unchanged',()=>{
 assert.equal(previewRussianStress('Замок закрыт.'),'Замок закрыт.');
 assert.equal(previewRussianStress('Открой замок.'),'Открой замок.');
});
test('pronunciation preview cannot silently alter approved voice path',()=>{
 assert.equal(russianStressPreviewEnabled({}),false);
 assert.equal(russianStressPreviewEnabled({SEYVEO_RU_STRESS_PREVIEW:'0'}),false);
 assert.equal(russianStressPreviewEnabled({SEYVEO_RU_STRESS_PREVIEW:'1'}),true);
});

const additionalCases=[
  [
    "Я плачу за покупку картой.",
    "Я плачу́ за покупку картой."
  ],
  [
    "Я плачу от радости.",
    "Я пла́чу от радости."
  ],
  [
    "Эта дорога ведёт к дому.",
    "Эта доро́га ведёт к дому."
  ],
  [
    "Ты мне очень дорога.",
    "Ты мне очень дорога́."
  ],
  [
    "Нужно вести переговоры.",
    "Нужно вести́ переговоры."
  ],
  [
    "Вести сообщили прогноз.",
    "Ве́сти сообщили прогноз."
  ],
  [
    "Он стоит возле магазина.",
    "Он стои́т возле магазина."
  ],
  [
    "Товар стоит недорого.",
    "Товар сто́ит недорого."
  ],
  [
    "Плачу. Дорога. Вести. Стоит.",
    "Плачу. Дорога. Вести. Стоит."
  ],
  [
    "Она звонит и читает каталог.",
    "Она звони́т и читает катало́г."
  ],
  [
    "Договоры и каталоги.",
    "Догово́ры и катало́ги."
  ],
  [
    "Старинный замок. Дверной замок.",
    "Старинный за́мок. Дверной замо́к."
  ]
];
for(const [input,expected] of additionalCases)test('stress: '+input,()=>assert.equal(previewRussianStress(input),expected));
