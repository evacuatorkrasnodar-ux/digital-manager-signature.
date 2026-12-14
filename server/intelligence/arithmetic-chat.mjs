/* SEYVEO: bounded, exact arithmetic for explicit numeric expressions.
 * No eval, model, network, files or inferred operands. */
const MAX=10n**30n;
const PREFIX=/^(?:(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[, \u00a0]+)?(?:посчитай|рассчитай|вычисли|найди значение|сколько будет)(?:[ \u00a0]+|:[ \u00a0]*)(?=[0-9(+\-−])/iu;
const abs=n=>n<0n?-n:n;
function gcd(a,b){a=abs(a);b=abs(b);while(b){[a,b]=[b,a%b]}return a||1n}
function rational(n,d=1n){
 if(!d)throw Error('division-by-zero');
 if(d<0n){n=-n;d=-d}
 const g=gcd(n,d);n/=g;d/=g;
 if(abs(n)>MAX||d>MAX)throw Error('range');
 return {n,d};
}
function operation(a,op,b){
 if(op==='+')return rational(a.n*b.d+b.n*a.d,a.d*b.d);
 if(op==='-')return rational(a.n*b.d-b.n*a.d,a.d*b.d);
 if(op==='*')return rational(a.n*b.n,a.d*b.d);
 if(op==='/')return rational(a.n*b.d,a.d*b.n);
 throw Error('operator');
}
export function exactArithmetic(raw){
 if(typeof raw!=='string'||raw.length>180||/[\r\n\t]/u.test(raw))throw Error('expression');
 const s=raw.replace(/[−–]/gu,'-').replace(/×/gu,'*').replace(/÷/gu,'/');
 let i=0;
 const space=()=>{while(i<s.length&&/[ \u00a0]/u.test(s[i]))i++};
 function atom(depth){
  if(depth>16)throw Error('depth');
  space();const ch=s[i];
  if(ch==='+'||ch==='-'){i++;const a=atom(depth+1);return ch==='-'?rational(-a.n,a.d):a}
  if(ch==='('){i++;const a=sum(depth+1);space();if(s[i++]!==')')throw Error('parenthesis');return a}
  const token=s.slice(i).match(/^\d{1,12}(?:[.,]\d{1,6})?/u)?.[0];
  if(!token)throw Error('number');
  i+=token.length;
  const [whole,fraction='']=token.replace(',','.').split('.');
  return rational(BigInt(whole+fraction),10n**BigInt(fraction.length));
 }
 function product(depth){
  let a=atom(depth);space();
  while(s[i]==='*'||s[i]==='/'){const op=s[i++];a=operation(a,op,atom(depth));space()}
  return a;
 }
 function sum(depth){
  let a=product(depth);space();
  while(s[i]==='+'||s[i]==='-'){const op=s[i++];a=operation(a,op,product(depth));space()}
  return a;
 }
 const result=sum(0);space();if(i!==s.length)throw Error('unexpected-token');
 const scale=10n**12n;
 if(scale%result.d!==0n)return result.n.toString()+'/'+result.d.toString();
 const scaled=abs(result.n)*(scale/result.d);
 const whole=scaled/scale,frac=(scaled%scale).toString().padStart(12,'0').replace(/0+$/u,'');
 return (result.n<0n?'-':'')+whole.toString()+(frac?'.'+frac:'');
}
export function arithmeticChatAnswer(message){
 if(typeof message!=='string')return null;
 const input=message.trim(),match=input.match(PREFIX);
 if(!match)return null;
 const expression=input.slice(match[0].length).replace(/\?$/u,'').trim();
 try{
  const exact=exactArithmetic(expression);
  return Object.freeze({status:'calculated',metric:'arithmetic',modelCalled:false,executed:false,externalCallsMade:0,result:{exact},text:'Результат: '+exact+'.\nВыражение: '+expression+'\nВычислено локальным калькулятором, без округления.'});
 }catch(e){
  const reason=e?.message==='division-by-zero'?'Деление на ноль не определено.':'Не удалось разобрать выражение в допустимом формате.';
  return Object.freeze({status:'needs-details',metric:'arithmetic',modelCalled:false,executed:false,text:reason+'\nУкажи только числа, скобки и операции +, −, ×, ÷. Например: «Сэйви, посчитай (125 + 35) × 4».'});
 }
}
