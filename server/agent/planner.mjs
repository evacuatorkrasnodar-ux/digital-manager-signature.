/* SEYVEO Agent Core · v0.1
 * A deterministic, auditable first layer between Sayvi and external tools.
 * Plans only: NEVER performs a side effect, model call, file read or network request.
 * Untrusted LLM text must not be treated as permission to execute tools.
 */
import {normalizeMessage,classify} from '../hybrid-core.mjs';

export const AGENT_VERSION='0.2.0';
export const AGENT_TOOLS=Object.freeze([
 Object.freeze({id:'calendar.draft',kind:'draft',permission:'confirm-before-save'}),
 Object.freeze({id:'tasks.draft',kind:'draft',permission:'confirm-before-save'}),
 Object.freeze({id:'document.draft',kind:'draft',permission:'review-before-export'}),
 Object.freeze({id:'notebook.draft',kind:'draft',permission:'confirm-before-save'}),
 Object.freeze({id:'mail.draft',kind:'draft',permission:'confirm-before-send'}),
 Object.freeze({id:'business.research-plan',kind:'plan',permission:'review-sources'}),
 Object.freeze({id:'code.proposal',kind:'plan',permission:'review-diff'})
]);

const FORBIDDEN=/(?:оплат[иь]|заплат[иь]|перевед[иу]|спиши\s+деньг|удал[иь]|очист[иь]\s+(?:все|всё|данн|файл)|подпиш[ьи]\s+(?:договор|контракт)|разошли\s+всем|рассылк[ауи])/iu;
const ACTION=/(?:созда[йть]|запланир|запиш[ьи]|состав[ьи]|подготов[ьи]|напиш[ьи]|сдела[йть]|проверь|найд[иь]|исправ[ьи]|проанализир|разработа[йть]|отправ[ьи]|покаж[ьи]|помог[иь]|добав[ьи]|поручи|постав[ьи]|хочу|нужен|нужна)/iu;
const INTENTS=Object.freeze([
 {id:'tasks',tool:'tasks.draft',pattern:/(?:поручени|задач[ауеи]|список\s+дел)/iu,
  title:'Черновик поручения',steps:[
   'Выделить конкретное действие, ответственного и срок, только если они указаны',
   'Уточнить недостающие условия и критерий готовности, не назначая человека самостоятельно',
   'Показать черновик дела; сохранение или назначение — только через подтверждённый обработчик']},
 {id:'document',tool:'document.draft',pattern:/(?:документ|заявлени|доверенност|договор|служебн\w*\s+записк|отч[её]т)/iu,
  title:'Черновик документа',steps:[
   'Определить назначение и тип документа, сохранить указанные реквизиты',
   'Подготовить полный текст; неизвестные реквизиты обозначить полями для заполнения',
   'Показать текст для проверки и ручного экспорта; не утверждать, что файл создан, отправлен или подписан']},
 {id:'calendar',tool:'calendar.draft',pattern:/(?:встреч|календар|запланир|напоминани|событи)/iu,
  title:'Черновик события',steps:[
   'Уточнить дату, время, название и участников, если этих данных нет',
   'Подготовить черновик события для предварительного просмотра',
   'Сохранить в календарь только после отдельного подтверждения владельца']},
 {id:'mail',tool:'mail.draft',pattern:/(?:письм|почт|email|e-mail|клиенту\s+ответ)/iu,
  title:'Черновик письма',steps:[
   'Уточнить адресата и цель письма без доступа к почте',
   'Подготовить текст письма для проверки человеком',
   'Отправить только после подключения почты и отдельного подтверждения']},
 {id:'notebook',tool:'notebook.draft',pattern:/(?:заметк|блокнот|запиш[ьи]|сохран[ьи]\s+(?:мысль|текст|идею))/iu,
  title:'Черновик заметки',steps:[
   'Выделить текст заметки, не меняя смысл и форматирование',
   'Показать заметку человеку перед сохранением',
   'Записать в Блокнот только после отдельного подтверждения']},
 {id:'code',tool:'code.proposal',pattern:/(?:github|гитхаб|репозитор|код|исходник|программ|ошибк|баг|сайт)/iu,
  title:'План разработки',steps:[
   'Изучить только явно разрешённые файлы и требования',
   'Подготовить предложение изменений и отдельный diff',
   'Проверить тесты и запросить подтверждение до изменения исходников']},
 {id:'business',tool:'business.research-plan',pattern:/(?:бизнес|открыть\s+(?:кафе|салон|магазин)|рынок|конкурент|маркетинг|продаж|финанс)/iu,
  title:'План бизнес-анализа',steps:[
   'Согласовать цель, город, бюджет и необходимые ограничения',
   'Собрать источники и проверить актуальность данных после подключения поиска',
   'Подготовить расчёты, риски и рекомендации без выдуманных рыночных цифр']}
]);

function common(message,status){
 return {
  version:AGENT_VERSION,
  request:message,
  status,
  executionAllowed:false,
  executed:false,
  toolsUsed:[],
  changesMade:[],
  approval:{required:true,granted:false},
  modelUsed:false
 };
}

/**
 * Safe structured planning only. A proposed step is never evidence of execution.
 * A user saying "разрешаю" inside a prompt is NOT an authorization token.
 * Only a future separately authenticated execution API may handle approvals.
 */
export function planAgentTask(message){
 const input=normalizeMessage(message);
 const signals=classify(input);
 if(FORBIDDEN.test(input)){
  return Object.freeze({
   ...common(input,'blocked'),
   intent:'restricted-action',tool:null,title:'Требуется защищённое подтверждение',
   explanation:'Опасные или необратимые действия недоступны. Я не выполнял платежей, удалений, подписаний или рассылок.',
   steps:['Уточнить цель и показать безопасный предварительный вариант',
          'Подключить проверенный инструмент и отдельную систему подтверждений до исполнения'],
   sensitive:signals.private
  });
 }
 if(!ACTION.test(input)){
  return Object.freeze({
   ...common(input,'conversation'),
   intent:'conversation',tool:null,title:'Свободный разговор',
   explanation:'Это обычный вопрос. Передаю его текстовому интеллекту; никаких действий не предлагаю.',
   steps:[],sensitive:signals.private
  });
 }
 // Prefer explicitly requested artifacts over incidental topic words.
 const explicit=[
  ['mail',/(?:напиши|подготовь|составь|создай|отправь)\s+(?:черновик\s+)?письмо/iu],
  ['document',/(?:напиши|подготовь|составь|создай)\s+(?:черновик\s+)?(?:документ|заявление|доверенность|договор|отч[её]т)/iu],
  ['tasks',/(?:создай|добавь|запиши|поставь|составь|подготовь)\s+(?:новую\s+)?(?:задачу|дело|поручение|список дел)|(?:^|\s)поручи\s/iu],
  ['calendar',/(?:создай|добавь|запиши|запланируй)\s+(?:новую\s+)?(?:встречу|событие|напоминание)/iu],
  ['notebook',/(?:создай|добавь|запиши|сохрани)\s+(?:новую\s+)?(?:заметку|мысль|идею)/iu]
 ].filter(([,pattern])=>pattern.test(input));
 if(explicit.length>1)return Object.freeze({
  ...common(input,'clarification-needed'),intent:'multiple-tasks',tool:null,title:'Несколько поручений',
  explanation:'В запросе несколько разных действий. Ни одно не выполнено.',
  steps:['Разделить запрос на отдельные черновики для проверки'],sensitive:signals.private
 });
 const matched=explicit.length===1?INTENTS.find(item=>item.id===explicit[0][0]):INTENTS.find(item=>item.pattern.test(input));
 if(!matched){
  return Object.freeze({
   ...common(input,'clarification-needed'),
   intent:'unknown',tool:null,title:'Нужно уточнить задачу',
   explanation:'Пока не определён подходящий проверенный инструмент. Можно продолжить обычный диалог.',
   steps:['Уточнить ожидаемый результат и нужный раздел приложения'],
   sensitive:signals.private
  });
 }
 return Object.freeze({
  ...common(input,'draft'),
  intent:matched.id,tool:matched.tool,title:matched.title,
  explanation:'Это проект плана, а не выполненное поручение. Работа с внешними данными ещё не подключена.',
  steps:[...matched.steps],sensitive:signals.private,
  nextStep:'Подтвердить подготовленный результат после подключения проверенного инструмента'
 });
}
