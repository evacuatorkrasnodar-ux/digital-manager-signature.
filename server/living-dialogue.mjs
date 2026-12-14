/* Living Dialogue composition root. Experimental; not imported by production.
 * No microphone, network or audio access of its own. Host adapters must provide
 * cancellation, microphone release confirmation and playback completion.
 */
import {createVoiceDialogueSession} from './voice-dialogue-session.mjs';
import {createVoiceReplyRouter} from './voice-reply-router.mjs';
import {createVoiceTurnController} from './voice-turn-controller.mjs';
import {requiresMusicFocus} from './spoken-language-extension.mjs';

import {createIntentClarification} from './intent-clarification.mjs';

import {createVoiceCharacter} from './voice-character.mjs';

import {createVoiceInitiative} from './voice-initiative.mjs';

import {createVoiceExpression} from './voice-expression.mjs';

import {createVoiceRecovery} from './voice-recovery.mjs';

// Exact conversational follow-ups. Never reconstruct or repeat an action.
export function routeConversationFollowup(raw,{dialogue=false,context=[]}={}){
 if(!dialogue||typeof raw!=='string'||raw.length>180||/[\r\n;"«»]/u.test(raw))return null;
 const q=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim()
  .replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!?:\s]+/u,'')
  .replace(/[,.!?…-]+/g,' ').replace(/\s+/g,' ').trim()
  .replace(/^(?:(?:ну|слушай|так|вот|хм|эм)\s+){1,2}/u,'')
  .replace(/\s+(?:пожалуйста|плиз)$/u,'');
 // Explicit topic switches reset only the volatile conversation, not stored notes.
 if(/^(?:сменим тему|давай сменим тему|давай о другом|поговорим о другом|давай поговорим о другом|новая тема|начнем новую тему|закроем эту тему|забудь эту тему)$/u.test(q))
  return {kind:'conversation-reply',answer:'Хорошо, сменим тему. О чём поговорим?',retain:false,resetContext:true};
 const last=Array.isArray(context)?context.at(-1):null;
 const available=typeof last?.question==='string'&&typeof last?.answer==='string'&&last.answer.trim();
 if(/^(?:повтори ответ|повтори свой ответ|повтори что ты сказала|что ты только что сказала|повтори последнее объяснение|можешь повторить ответ|скажи еще раз свой ответ|еще раз объясни что ты сказала)$/u.test(q))
  return available?{kind:'conversation-reply',answer:last.answer,retain:false}:{kind:'conversation-reply',answer:'Пока нет предыдущего ответа. Что хочешь обсудить?',retain:false};
 if(/^(?:объясни проще|объясни по другому|объясни иначе|скажи проще|расскажи подробнее|можно подробнее|а подробнее|продолжи мысль|а что дальше|а дальше|а почему|почему именно так|не поняла|не понял|можно попроще|объясни своими словами|а можно по другому|а если подробнее|расскажи чуть подробнее|приведи пример|можно пример|а пример|что ты имеешь в виду|что это значит|в смысле|я не понял|я не поняла)$/u.test(q)){
  if(!available)return {kind:'conversation-reply',answer:'Уточни, пожалуйста, о чём речь.',retain:false};
  return {kind:'intelligence',text:raw,context:context.slice(-3)};
 }
 if(/^(?:ты меня не так поняла|ты меня не так понял|нет я не это имел в виду|нет я не это имела в виду|я не это имел в виду|я не это имела в виду|нет не так|нет я про другое|я про другое|не об этом речь|я не об этом)$/u.test(q))
  return {kind:'conversation-reply',answer:'Поняла. Уточни, пожалуйста, что именно ты имеешь в виду.',retain:false};
 return null;
}

export function createLivingDialogue({
 understand,personality,isReady,releaseMic,play,executeCommand,askIntelligence,
 existingReply,clarify,onPhase,now,idleMs,requestMs,makeAbort,confirmTopics=false,topics,characterEnabled=false,initiativeEnabled=false,expressionEnabled=false,recoveryEnabled=false,spokenExtension=null
}){
 for(const adapter of [executeCommand,askIntelligence,existingReply,clarify])
  if(typeof adapter!=='function')throw new TypeError('Missing dialogue response adapter');
 const session=createVoiceDialogueSession({now,idleMs,requestMs});
 const character=characterEnabled?createVoiceCharacter():null;
 const baseRouter=createVoiceReplyRouter({understand,personality,isReady,character});
 const confirmation=confirmTopics?createIntentClarification({understand,topics,now}):null;
 const initiative=initiativeEnabled?createVoiceInitiative():null;
 const expression=expressionEnabled?createVoiceExpression():null;
 const router={route:(raw,options)=>{
  const confirmed=confirmation?.route(raw);
  if(confirmed)return confirmed;
  const followup=routeConversationFollowup(raw,options);
  if(followup)return followup;
  // This lab has no verified playback focus. Never let the base parser bypass it.
  if(spokenExtension&&requiresMusicFocus(raw))return {kind:'clarify',reason:'music-focus-required'};
  const routingOptions={...options,questions:initiative?.snapshot().enabled??true};
  let base=baseRouter.route(raw,routingOptions);
  // Repair unresolved speech only. No assumed playback context.
  if(spokenExtension&&['intelligence','clarify'].includes(base.kind)){
   const candidate=spokenExtension.interpret(raw,{active:options.active,musicFocus:false});
   if(candidate.kind==='known'&&candidate.mode==='normal'&&candidate.text!==raw&&understand(candidate.text)===candidate.intent){
    const repaired=baseRouter.route(candidate.text,routingOptions);
    if(repaired.kind==='command'&&repaired.intent===candidate.intent)base=repaired;
   }
  }
  const withInitiative=initiative?initiative.route(raw,base,options):base;
  return expression?expression.route(raw,withInitiative,{...options,style:character?.snapshot().style}):withInitiative;
 }};
 const recovery=recoveryEnabled?createVoiceRecovery():null;
 const dispatch=async(route,{signal})=>{
  if(signal.aborted)throw new Error('Cancelled');
  switch(route.kind){
   case 'conversation-reply':return {text:route.answer,retain:route.retain};
   case 'expression-reply':case 'initiative-reply':case 'character-reply':case 'confirmation-request':case 'confirmation-cancelled':return {text:route.answer};
   case 'command':return executeCommand({intent:route.intent,text:route.text},{signal});
   case 'intelligence':return askIntelligence({text:route.text,context:route.context,...(character||initiative||route.suppressQuestions?{voiceStyle:{style:character?.snapshot().style||'balanced',humor:character?.snapshot().humor??true,questions:route.suppressQuestions?false:(initiative?.snapshot().enabled??true)}}:{})},{signal});
   case 'existing':return existingReply({intent:route.intent,reason:route.reason},{signal});
   case 'clarify':return clarify({reason:route.reason},{signal});
   default:throw new Error('Unsupported voice route');
  }
 };
 const respond=(route,options)=>recovery?recovery.respond(route,dispatch,options):dispatch(route,options);
 const controller=createVoiceTurnController({session,router,releaseMic,respond,play,
  onCompleted:result=>{if(!result.recovered&&result.route==='confirmation-request')confirmation?.played();else confirmation?.clear()},
  onPhase:p=>{if(p==='closed')confirmation?.clear();onPhase?.(p)},makeAbort});
 let generation=0;
 const reset=()=>{++generation;confirmation?.clear()};
 return Object.freeze({
  open(preferences={}){reset();character?.reset(preferences);initiative?.reset(preferences);expression?.reset();controller.open()},
  close(){reset();character?.reset();initiative?.reset();expression?.reset();controller.close()},
  interrupt(){reset();return controller.interrupt()},
  snapshot:controller.snapshot,
  async accept(raw,options){
   if(controller.snapshot().state!=='listening'){if(controller.snapshot().state==='closed')reset();return {kind:'ignored'}}
   const token=++generation;
   const result=await controller.accept(raw,options);
   if(token===generation){
    if(result.kind!=='answered'&&result.kind!=='ignored')confirmation?.clear();
   }
   return result;
  }
 });
}
