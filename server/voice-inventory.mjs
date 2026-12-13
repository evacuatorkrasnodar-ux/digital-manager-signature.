/* Read-only inventory of fixed conversational clips. No synthesis, writes,
 * arbitrary client text, audio bytes or file paths are exposed. */
export const conversationGroups=Object.freeze(['hello','morning','day','evening','night','mood','presence','thanks','praise','identity','joke','cheer','compliment','tired','laugh']);
export function createVoiceInventory({cache,personality,isFixedVoicePhrase}){
 let pending=null;
 async function scan(){
  const groups=Object.create(null);
  if(!await cache.approved())return {version:1,approved:false,groups:{}};
  const verified=new Map();
  for(const name of conversationGroups){
   const pool=Array.isArray(personality?.[name])?personality[name].slice(0,20):[];
   groups[name]=[];
   for(const phrase of new Set(pool)){
    if(typeof phrase!=='string'||phrase.length<2||phrase.length>170||!isFixedVoicePhrase(phrase))continue;
    if(!verified.has(phrase)){
     let ready=false;
     try{const wav=await cache.readPreparedClip(phrase);ready=wav instanceof Uint8Array&&wav.length>=44}catch{}
     verified.set(phrase,ready);
    }
    if(verified.get(phrase))groups[name].push(phrase);
   }
  }
  if(!await cache.approved())return {version:1,approved:false,groups:{}};
  return {version:1,approved:true,groups};
 }
 function read(){
  if(!pending)pending=scan().finally(()=>{pending=null});
  return pending;
 }
 return Object.freeze({read});
}
