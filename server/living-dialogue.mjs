/* Living Dialogue composition root. Experimental; not imported by production.
 * No microphone, network or audio access of its own. Host adapters must provide
 * cancellation, microphone release confirmation and playback completion.
 */
import {createVoiceDialogueSession} from './voice-dialogue-session.mjs';
import {createVoiceReplyRouter} from './voice-reply-router.mjs';
import {createVoiceTurnController} from './voice-turn-controller.mjs';

export function createLivingDialogue({
 understand,personality,isReady,releaseMic,play,executeCommand,askIntelligence,
 existingReply,clarify,onPhase,now,idleMs,requestMs,makeAbort
}){
 for(const adapter of [executeCommand,askIntelligence,existingReply,clarify])
  if(typeof adapter!=='function')throw new TypeError('Missing dialogue response adapter');
 const session=createVoiceDialogueSession({now,idleMs,requestMs});
 const router=createVoiceReplyRouter({understand,personality,isReady});
 const respond=async(route,{signal})=>{
  if(signal.aborted)throw new Error('Cancelled');
  switch(route.kind){
   case 'command':return executeCommand({intent:route.intent,text:route.text},{signal});
   case 'intelligence':return askIntelligence({text:route.text,context:route.context},{signal});
   case 'existing':return existingReply({intent:route.intent,reason:route.reason},{signal});
   case 'clarify':return clarify({reason:route.reason},{signal});
   default:throw new Error('Unsupported voice route');
  }
 };
 return createVoiceTurnController({session,router,releaseMic,respond,play,onPhase,makeAbort});
}
