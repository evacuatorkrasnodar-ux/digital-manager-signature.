/* Client-side inventory snapshot; only verified entries can be selected.
 * The existing TTS endpoint rechecks voice identity and clip presence. */
const groups=['hello','morning','day','evening','night','mood','presence','thanks','praise','identity','joke','cheer','compliment','tired','laugh'];
export function createReadyVoiceInventory(){
 const personality=Object.create(null);
 let ready=new Set();
 function clear(){for(const key of groups)delete personality[key];ready=new Set()}
 function update(data){
  clear();
  if(data?.version!==1||data.approved!==true||!data.groups||typeof data.groups!=='object')return false;
  for(const group of groups){
   const phrases=data.groups[group];
   if(!Array.isArray(phrases))continue;
   personality[group]=[...new Set(phrases.slice(0,20).filter(x=>typeof x==='string'&&x.length>=2&&x.length<=170))];
   for(const phrase of personality[group])ready.add(phrase);
  }
  return true;
 }
 return Object.freeze({personality,isReady:phrase=>ready.has(phrase),update,clear});
}
