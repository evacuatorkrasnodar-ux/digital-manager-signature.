#!/usr/bin/env node
/* SEYVEO Auto School: one-shot automatic synthetic lesson generation.
 * Uses local Ollama only. Run manually or via Windows Task Scheduler.
 * NEVER trains model weights, uses user conversations or deploys an update.
 */
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {curriculumFor,teacherPrompt,judgePrompt,runAutonomousSchool} from './core.mjs';
import {createLocalOllama,DEFAULT_TEACHER,DEFAULT_STUDENT} from './ollama.mjs';
import {createSchoolStore} from './store.mjs';
import {createApiTeacher} from './api-teacher.mjs';
import {describeExam} from './report.mjs';
import {describeProgress,progressFor,LOCAL_LIMIT} from './progress.mjs';

export function parseArgs(args){
 const options={count:8,dryRun:false,check:false,help:false,teacherApi:false,track:'conversation',batches:1,progress:false};
 for(const arg of args){
  if(arg==='--dry-run')options.dryRun=true;
  else if(arg==='--teacher-api')options.teacherApi=true;
  else if(arg==='--check')options.check=true;
  else if(arg==='--track=conversation'||arg==='--track=classic')options.track=arg.split('=')[1];
  else if(arg==='--help')options.help=true;
  else if(arg==='--progress')options.progress=true;
  else if(/^--batches=\d+$/.test(arg))options.batches=Number(arg.split('=')[1]);
  else if(/^--count=\d+$/.test(arg))options.count=Number(arg.split('=')[1]);
  else throw Error('Неизвестный параметр: '+arg);
 }
 if(options.count<1||options.count>24)throw Error('Допустимо от 1 до 24 уроков за запуск.');
 if(options.batches<1||options.batches>12)throw Error('Допустимо от 1 до 12 учебных сессий.');
 return options;
}
export async function run(args=process.argv.slice(2),{output=console.log,createClient=createLocalOllama,createStore=createSchoolStore}={}){
 const options=parseArgs(args);
 if(options.help){
  output('SEYVEO Auto School\nnode server/seyveo-auto-school/run.mjs --check\nnode server/seyveo-auto-school/run.mjs --dry-run\nnode server/seyveo-auto-school/run.mjs --count=8\n--track=conversation (по умолчанию) или --track=classic\n--batches=1..12 (по умолчанию 1); --progress (без запуска моделей)');
  return {mode:'help'};
 }
 if(options.progress){const state=await createStore().load();output(describeProgress(state));return {mode:'progress',progress:progressFor(state)};}
 if(options.dryRun){
  output('План учебной сессии (без вызова моделей и без записи данных):');
  const curriculum=curriculumFor(options.track);
  for(let i=0;i<options.count;i++)output((i+1)+'. '+curriculum[i%curriculum.length].title);
  return {mode:'dry-run',count:options.count};
 }
 const client=createClient(),store=createStore();
 const apiTeacher=options.teacherApi?createApiTeacher():null;
 output('SEYVEO · автошкола | учитель: '+(apiTeacher?apiTeacher.model+' (API)':client.models.teacher)+'; ученица: '+client.models.student+'; экзаменатор: '+client.models.examiner);
 await client.verifyInstalled();
 if(options.check){output('✓ Нужные модели установлены. Облачных вызовов нет.');return {mode:'check'}}
 return store.locked(async()=>{
  let result,saved,batchesCompleted=0,rejectedStreak=0;
  for(let batch=0;batch<options.batches;batch++){
  const state=await store.load();const progress=progressFor(state);
  if(progress.total+options.count>LOCAL_LIMIT){output('Достигнут предел локальной партии. Сначала проверьте и архивируйте набор; данные не удалены.');break;}
  let sessionIndex=1;
  output('Учебная сессия '+(batch+1)+' / '+options.batches);
  output('Программа: '+(options.track==='conversation'?'Русский язык и общение':'Классическая программа')+'. План: '+options.count+' экзаменов. Результаты и ответы будут видны после каждого экзамена.');
  result=await runAutonomousSchool({
   count:options.count,track:options.track,sequenceStart:progress.attempts,
   generate:async(topic,sequence)=>apiTeacher?apiTeacher.generate(teacherPrompt(topic,sequence)):client.teacherJson(teacherPrompt(topic,sequence)),
   grade:async(lesson,answer,context)=>client.examinerJson(judgePrompt(lesson,answer,context)),
   studentAnswer:async(question)=>client.studentText(question),
   onStart:({topic,index,total})=>output('\nУрок '+index+' из '+total+' · '+topic.title+' — учитель составляет вопрос, Сэйви отвечает, идёт оценка…'),
   onResult:async(record)=>output(describeExam(record,sessionIndex++,options.count))
  });
  saved=await store.appendRun(result,result.results);batchesCompleted++;
  output('ИТОГ: проверено '+result.processed+', новых экспериментальных примеров '+saved.added+
    ', всего '+saved.total+'.');
  output('Данные: '+saved.exportFile);
  output('ПОДРОБНЫЙ ДНЕВНИК: '+saved.reportHtmlFile);
  output('Открой его двойным нажатием — там все вопросы, ответы, оценки и замечания.');
  output('Текстовый отчёт: '+saved.reportTextFile);
  output('Веса модели НЕ изменены. Никакого автоматического выпуска в приложение нет.');
  output('Накопительный прогресс: '+saved.progressFile);
  rejectedStreak=result.counts.rejected===result.processed?rejectedStreak+1:0;
  if(rejectedStreak>=2){output('Остановка: две сессии полностью отклонены. Проверьте учителя и экзаменатора.');break;}
  }
  return {mode:'run',result,storage:saved,batchesCompleted};
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 run().catch(error=>{
  console.error('SEYVEO School: '+String(error?.message||error));
  if(String(error?.message||'').startsWith('models-not-installed:')){
   console.error('Установи учителя: ollama pull '+DEFAULT_TEACHER);
   console.error('Установи ученицу: ollama pull '+DEFAULT_STUDENT);
  }
  process.exitCode=1;
 });
}
