// Local pilot budget, not public account billing. No prompts or personal data.
import {mkdirSync,openSync,closeSync,readFileSync,writeFileSync,renameSync,unlinkSync,fsyncSync} from 'node:fs';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';

export function dailyBudget({file,limit=5,now=Date.now}){
 if(!file||!Number.isInteger(limit)||limit<1||limit>100)throw Error('invalid-budget');
 function operate(reserve){
  mkdirSync(dirname(file),{recursive:true,mode:0o700});
  const lock=file+'.lock';
  // Fail closed on concurrent access or an interrupted writer.
  const lockFd=openSync(lock,'wx',0o600);
  try{
   const day=new Date(now()).toISOString().slice(0,10);
   let state={day,used:0};
   try{
    const parsed=JSON.parse(readFileSync(file,'utf8'));
    if(!parsed||! /^\d{4}-\d{2}-\d{2}$/.test(parsed.day)||!Number.isSafeInteger(parsed.used)||parsed.used<0||parsed.day>day)throw Error('invalid-budget-state');
    if(parsed.day===day)state=parsed;
   }catch(e){if(e.code!=='ENOENT')throw e}
   const allowed=state.used<limit;
   if(reserve&&allowed){
    state={day,used:state.used+1};
    const tmp=file+'.'+randomUUID()+'.tmp';
    let fd;
    try{
     fd=openSync(tmp,'wx',0o600);
     writeFileSync(fd,JSON.stringify(state),'utf8');
     fsyncSync(fd);closeSync(fd);fd=undefined;
     renameSync(tmp,file);
    }finally{
     if(fd!==undefined)closeSync(fd);
     try{unlinkSync(tmp)}catch(e){if(e.code!=='ENOENT')throw e}
    }
   }
   return {allowed,limit,remaining:Math.max(0,limit-state.used),resetAt:new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString()};
  }finally{closeSync(lockFd);unlinkSync(lock)}
 }
 return {status:()=>operate(false),reserve:()=>operate(true)};
}
