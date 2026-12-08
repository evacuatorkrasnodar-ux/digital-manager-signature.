/* SEYVEO Studio · shared tool appearance and color controls. No drawing state. */
(()=>{
'use strict';
const colors=Object.freeze([['Чёрный','#20262d'],['Белый','#ffffff'],['Красный','#ff3b30'],['Оранжевый','#ff9500'],['Жёлтый','#ffcc00'],['Зелёный','#216d68'],['Бирюзовый','#32ade6'],['Синий','#007aff'],['Фиолетовый','#af52de']].map(Object.freeze));
const normalize=v=>/^#[0-9a-f]{6}$/i.test(String(v))?String(v).toLowerCase():null;
const rgb=v=>{const h=normalize(v);return h?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):null};
const hex=values=>Array.isArray(values)&&values.length===3&&values.every(v=>Number.isInteger(v)&&v>=0&&v<=255)?'#'+values.map(v=>v.toString(16).padStart(2,'0')).join(''):null;
let serial=0;
function toolArt(kind,color='#216d68'){
 // Vertical matte tools for the Apple-style compact tray, independent of legacy artwork.
 const v=normalize(color)||'#216d68',uid='sv-matte-'+(++serial);
 const g='url(#'+uid+')',metal='url(#'+uid+'m)';
 const R=(x,y,w,h,rx,f)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+f+'"/>';
 const P=(d,f)=>'<path d="'+d+'" fill="'+f+'"/>';
 const L=(d,c,o=.4)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-opacity="'+o+'" stroke-width=".8" stroke-linecap="round"/>';
 const band=(y,w=20)=>R((48-w)/2,y,w,4,1,v);
 const barrel=(y,w=18)=>R((48-w)/2,y,w,112-y,3,g);
 const art={
 pen:barrel(65)+P('M15 66L19 34L22 17H26L29 34L33 66Z',g)+P('M22 17L24 8L26 17Z',v)+band(64,20),
 pencil:barrel(66,15)+P('M16.5 68L19 29L24 10L29 29L31.5 68Z',g)+P('M21 22L24 8L27 22Z',v)+L('M20 31L20 65','#929a9c',.45),
 marker:barrel(59,22)+P('M13 60L17 37V25H31V37L35 60Z',g)+P('M17 25V14L31 7V25Z',v)+band(59,23),
 eraser:barrel(37,23)+R(12.5,12,23,30,6,'#dfa3a5')+L('M15 17H31','#fff',.24)+L('M13 43H35','#111',.7),
 brush:barrel(68,16)+P('M16 70L14 44H34L32 70Z',metal)+P('M14 44Q8 30 24 11Q40 30 34 44Z',g)+P('M19 20L24 11L29 20Q24 18 19 20Z',v),
 spray:barrel(58,18)+R(13,42,22,17,3,metal)+R(19,31,10,12,2,g)+R(21,17,6,14,2,metal)+R(22,11,4,7,1,v)+R(32,34,10,10,3,g),
 oil:barrel(68,18)+P('M15 70L12 42H36L33 70Z',metal)+P('M12 42L11 14L37 10L36 42Z',g)+P('M11 14L37 10L37 18L11 21Z',v)+L('M16 23V39M21 22V39M27 21V39M32 20V39','#91989a',.6),
 watercolor:barrel(67,14)+P('M17 68L15 43H33L31 68Z',metal)+P('M15 43Q13 28 24 9Q35 28 33 43Z',g)+P('M21 17L24 9L27 17Z',v)+L('M19 39Q18 29 24 14','#a6abad',.42),
 calligraphy:barrel(62,18)+P('M15 64L17 43L24 9L31 43L33 64Z',metal)+L('M24 13V36','#25292a',.9)+R(22,35,4,4,2,'#24282a')+band(61,20)
 }[kind];
 if(!art)return '';
 return '<svg class="sv-studio-tool-art" viewBox="0 0 48 112" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="'+uid+'" x1="0%" y1="0%" x2="100%" y2="0%"><stop stop-color="#1b1e20"/><stop offset=".24" stop-color="#34383a"/><stop offset=".48" stop-color="#454a4c"/><stop offset=".75" stop-color="#2e3234"/><stop offset="1" stop-color="#1c2022"/></linearGradient><linearGradient id="'+uid+'m" x1="0%" y1="0%" x2="100%" y2="0%"><stop stop-color="#555c5e"/><stop offset=".35" stop-color="#9ca4a5"/><stop offset=".65" stop-color="#737b7d"/><stop offset="1" stop-color="#474d50"/></linearGradient></defs>'+art+'</svg>';

}

function colorControl({get,set}){
 const wrap=document.createElement('div');wrap.className='sv-studio-color-control';
 const field=document.createElement('input');field.type='color';field.setAttribute('aria-label','Выбрать цвет');
 const code=document.createElement('input');code.type='text';code.maxLength=7;code.setAttribute('aria-label','Код цвета HEX');code.spellcheck=false;code.autocomplete='off';
 const channels=['R','G','B'].map(label=>{const n=document.createElement('input');n.type='number';n.min='0';n.max='255';n.step='1';n.setAttribute('aria-label',label+' 0–255');return n});
 const row=document.createElement('div');row.className='sv-studio-rgb';row.append(...channels);
 const line=document.createElement('div');line.className='sv-studio-hex';line.append(field,code);wrap.append(line,row);
 function sync(){const h=normalize(get())||'#20262d';field.value=h;code.value=h.toUpperCase();code.setCustomValidity('');rgb(h).forEach((v,i)=>channels[i].value=String(v));}
 function apply(h){if(!h||set(h)===false)return false;sync();return true}
 field.addEventListener('input',()=>apply(normalize(field.value)));
 code.addEventListener('change',()=>{if(!apply(normalize(code.value)))code.setCustomValidity('Введите HEX, например #216D68')});
 code.addEventListener('input',()=>code.setCustomValidity(''));
 channels.forEach(n=>n.addEventListener('change',()=>{const h=channels.every(x=>x.value.trim()!=='')?hex(channels.map(x=>Number(x.value))):null;if(!apply(h))sync()}));
 sync();return {element:wrap,sync};
}
window.SEYVEO_STUDIO=Object.freeze({colors,normalize,rgb,hex,toolArt,colorControl});
})();
