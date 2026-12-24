/* Document layout recovery from actual OCR bounding boxes. No language model
   or invented text: only reading order, white space and paragraph boundaries. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SEYVEO_SCAN_TEXT_LAYOUT=api;
})(typeof window==='object'?window:globalThis,function(){
 'use strict';
 const median=values=>{const a=values.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:0};
 const percentile=(a,p)=>{const s=a.filter(Number.isFinite).sort((x,y)=>x-y);return s.length?s[Math.min(s.length-1,Math.floor(s.length*p))]:0};
 function capture(data,table=null){
  const rows=[];const blocks=Array.isArray(data?.blocks)?data.blocks:[];
  blocks.forEach((block,bi)=>(block.paragraphs||[]).forEach((paragraph,pi)=>(paragraph.lines||[]).forEach(line=>{
   const text=String(line?.text||'').replace(/\r\n?/g,'\n').trimEnd();if(!text.trim())return;
   const b=line.bbox||{},x0=Number(b.x0),x1=Number(b.x1),y0=Number(b.y0),y1=Number(b.y1);
   rows.push({text,block:bi,para:pi,x0,x1,y0,y1});
  })));
  const raw=String(data?.text||'').replace(/\r\n?/g,'\n').trim();
  return {rows,raw,table:typeof table==='string'&&table.trim()?table:null};
 }
 function layout(snapshot,requested='auto'){
  if(!snapshot)return {text:'',kind:'lines'};
  if(snapshot.table)return {text:snapshot.table,kind:'table'};
  const rows=Array.isArray(snapshot.rows)?snapshot.rows:[];
  // Coordinates from an unsupported OCR build may be missing. Retain the
  // engine's actual line breaks rather than guessing paragraph boundaries.
  if(rows.length<2||rows.some(r=>![r.x0,r.x1,r.y0,r.y1].every(Number.isFinite)||r.x1<=r.x0||r.y1<=r.y0))return {text:snapshot.raw||rows.map(r=>r.text).join('\n'),kind:'lines'};
  const widths=rows.map(r=>r.x1-r.x0),heights=rows.map(r=>r.y1-r.y0);
  const height=Math.max(1,median(heights));
  const baselineSteps=[];
  for(let i=1;i<rows.length;i++){
   const prev=rows[i-1],r=rows[i],step=(r.y0+r.y1-prev.y0-prev.y1)/2;
   if(step>height*.55&&step<height*3.1&&Math.abs(r.x0-prev.x0)<Math.max(widths[i],widths[i-1])*.55)baselineSteps.push(step);
  }
  const pitch=Math.max(height*1.1,median(baselineSteps)||height*1.35);
  const typicalWidth=Math.max(1,percentile(widths,.82)),baseLeft=percentile(rows.map(r=>r.x0),.12);
  const units=rows.map((r,i)=>widths[i]/Math.max(1,[...r.text.trim()].length));const unit=Math.max(1,median(units));
  const counts=rows.map(r=>(r.text.match(/[\p{L}\p{N}]+/gu)||[]).length);
  const listPattern=/^\s*(?:[•◦▪●○☐☑✓]|[-–—]\s|\d{1,3}[.)]\s|[а-яa-z][.)]\s)/iu;
  const listCount=rows.filter(r=>listPattern.test(r.text)).length;
  function heading(i){
   const r=rows[i],s=r.text.trim(),letters=s.match(/\p{L}/gu)||[];
   if(!letters.length||s.length>80||counts[i]>9||/[.!?;]$/.test(s))return false;
   const caps=letters.filter(c=>c===c.toUpperCase()&&c!==c.toLowerCase()).length/letters.length;
   const bigger=heights[i]>height*1.25;
   const centered=r.x0>baseLeft+unit*2&&widths[i]<typicalWidth*.83;
   const next=rows[i+1],step=next?(next.y0+next.y1-r.y0-r.y1)/2:0;
   return (caps>.82&&letters.length>2)||bigger||(i===0&&centered&&step>pitch*1.45);
  }
  const body=rows.map((r,i)=>({r,i})).filter(({i})=>!heading(i));
  const short=body.filter(({i})=>counts[i]<=9).length/Math.max(1,body.length);
  const meanWords=median(body.map(({i})=>counts[i]));
  const long=body.filter(({i})=>counts[i]>=11||rows[i].text.trim().length>=76).length/Math.max(1,body.length);
  const variable=percentile(body.map(({i})=>widths[i]),.25)<typicalWidth*.82;
  const kind=requested==='lines'?'lines':requested==='paragraphs'?'paragraphs':
   listCount>=2||body.length<4&&meanWords<=8?'lines':(body.length>=4&&short>=.68&&(meanWords<=7.5||variable)&&long<.4)?'verse':'paragraphs';
  const keep=kind==='verse'||kind==='lines';
  let output='';
  for(let i=0;i<rows.length;i++){
   const r=rows[i],prev=rows[i-1],isHeading=heading(i),prevHeading=i>0&&heading(i-1);
   let broken=false;
   if(prev){
    const step=(r.y0+r.y1-prev.y0-prev.y1)/2,gap=r.y0-prev.y1;
    const jump=step < -height*.65||Math.abs(r.x0-prev.x0)>typicalWidth*.65;
    const space=step>pitch*1.55&&gap>height*.60;
    const indent=r.x0>baseLeft+unit*2.7&&r.x0-prev.x0>unit*2.2;
    const paragraph=r.block!==prev.block||r.para!==prev.para;
    const prevShort=widths[i-1]<typicalWidth*.67&&/[.!?]$/.test(prev.text.trimEnd());
    broken=isHeading||prevHeading||jump||space;
    if(!keep&&!broken)broken=indent||paragraph&&prevShort&&step>pitch*1.17;
    if(keep&&!broken&&paragraph&&gap>height*1.08)broken=true;
    if(broken)output+='\n\n';
    else if(keep)output+='\n';
    else{
     // Keep the OCR's printed hyphen; never fabricate the unhyphenated
     // spelling. A literal soft hyphen, however, is a line wrap marker.
     const previous=prev.text.trimEnd(),next=r.text.trimStart();
     if(previous.endsWith('\u00ad'))output=output.slice(0,-1);
     else if(!(/[-‐]$/u.test(previous)&&/^\p{Ll}/u.test(next)))output+=' ';
    }
   }
   let line=r.text.trim();
   // Only reconstruct measurable verse indentation, not padding for
   // centred title text or cosmetic whitespace inferred from a word.
   if(keep&&!isHeading){
    const indent=Math.round((r.x0-baseLeft)/unit);
    if(indent>=2&&indent<=12)line=' '.repeat(indent)+line;
   }
   output+=line;
  }
  return {text:output.trimEnd(),kind};
 }
 return Object.freeze({capture,layout});
});
