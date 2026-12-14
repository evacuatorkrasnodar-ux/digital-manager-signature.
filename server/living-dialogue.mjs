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
  // This lab has no verified playback focus. Never let the base parser bypass it.
  if(spokenExtension&&requiresMusicFocus(raw))return {kind:'clarify',reason:'music-focus-required'};
  let base=baseRouter.route(raw,options);
  // Repair unresolved speech only. No assumed playback context.
  if(spokenExtension&&['intelligence','clarify'].includes(base.kind)){
   const candidate=spokenExtension.interpret(raw,{active:options.active,musicFocus:false});
   if(candidate.kind==='known'&&candidate.mode==='normal'&&candidate.text!==raw&&understand(candidate.text)===candidate.intent){
    const repaired=baseRouter.route(candidate.text,options);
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
   case 'expression-reply':case 'initiative-reply':case 'character-reply':case 'confirmation-request':case 'confirmation-cancelled':return {text:route.answer};
   case 'command':return executeCommand({intent:route.intent,text:route.text},{signal});
   case 'intelligence':return askIntelligence({text:route.text,context:route.context,...(character||initiative?{voiceStyle:{style:character?.snapshot().style||'balanced',humor:character?.snapshot().humor??true,questions:initiative?.snapshot().enabled??true}}:{})},{signal});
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
