/* SEYVEO Studio · shared tool appearance and color controls. No drawing state. */
(()=>{
'use strict';
const colors=Object.freeze([['Чёрный','#20262d'],['Белый','#ffffff'],['Красный','#ff3b30'],['Оранжевый','#ff9500'],['Жёлтый','#ffcc00'],['Зелёный','#216d68'],['Бирюзовый','#32ade6'],['Синий','#007aff'],['Фиолетовый','#af52de']].map(Object.freeze));
const normalize=v=>/^#[0-9a-f]{6}$/i.test(String(v))?String(v).toLowerCase():null;
const rgb=v=>{const h=normalize(v);return h?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):null};
const hex=values=>Array.isArray(values)&&values.length===3&&values.every(v=>Number.isInteger(v)&&v>=0&&v<=255)?'#'+values.map(v=>v.toString(16).padStart(2,'0')).join(''):null;
let serial=0;
function toolArt(kind,color='#216d68'){
 const ink=normalize(color)||'#216d68',id='sv-studio-'+(++serial);
 const body='<rect x="3" y="12" width="70" height="18" rx="8" fill="url(#'+id+')"/><path d="M10 15h58" stroke="#fff" stroke-opacity=".16" stroke-linecap="round"/>';
 const band='<rect x="67" y="12" width="4" height="18" rx="1" fill="'+ink+'"/>';
 const tip={
 pen:'<path d="M71 12 86 18v6l-15 6z" fill="#394345"/><path d="m86 18 10 3-10 3z" fill="'+ink+'"/>',
 pencil:'<path d="M71 12 91 19v4l-20 7z" fill="#c6a785"/><path d="m91 19 6 2-6 2z" fill="'+ink+'"/>',
 brush:'<path d="M71 12h10v18H71z" fill="#919b9c"/><path d="M81 12q12 1 16 9-4 8-16 9z" fill="'+ink+'"/>',
 marker:'<path d="M71 12h10v18H71z" fill="#495354"/><path d="M81 12h12l4 14H81z" fill="'+ink+'"/>',
 calligraphy:'<path d="M71 12 92 16l5 5-5 5-21 4z" fill="#a5afb0"/><path d="M83 21h14" stroke="#31383b"/><circle cx="83" cy="21" r="1.7" fill="'+ink+'"/>',
 spray:'<path d="M71 16h13v10H71z" fill="#a5afb0"/><path d="M84 18h6v6h-6z" fill="#626f72"/><path d="M45 12V6h17v6" fill="#8d999a"/><circle cx="94" cy="18" r="1.4" fill="'+ink+'"/><circle cx="98" cy="21" r="1.5" fill="'+ink+'"/><circle cx="94" cy="25" r="1.2" fill="'+ink+'"/>',
 oil:'<path d="M71 11h10v20H71z" fill="#a5afb0"/><path d="M81 10h14v22H81z" fill="'+ink+'"/><path d="M83 13h11M83 17h11M83 25h11M83 29h11" stroke="#fff" stroke-opacity=".25"/>',
 watercolor:'<path d="M71 12h10v18H71z" fill="#a5afb0"/><path d="M81 12q11 0 16 9-5 9-16 9z" fill="'+ink+'" fill-opacity=".72"/>',
 eraser:'<rect x="71" y="11" width="21" height="20" rx="4" fill="#dda3a5"/>'
 }[kind];if(!tip)return '';
 return '<svg class="sv-studio-tool-art" viewBox="0 0 100 42" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#606b6d"/><stop offset=".35" stop-color="#363e40"/><stop offset=".75" stop-color="#22292b"/><stop offset="1" stop-color="#4e595b"/></linearGradient></defs>'+body+band+tip+'</svg>';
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
