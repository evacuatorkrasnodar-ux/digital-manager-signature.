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
 const g=n=>'url(#'+id+n+')';
 const rect=(x,y,w,h,rx,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'"/>';
 const path=(d,fill)=>'<path d="'+d+'" fill="'+fill+'"/>';
 const line=(d,stroke,opacity=1,width=1)=>'<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-opacity="'+opacity+'" stroke-width="'+width+'" stroke-linecap="round"/>';
 const defs='<defs><linearGradient id="'+id+'body" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#24282a"/><stop offset=".18" stop-color="#454b4d"/><stop offset=".36" stop-color="#606669"/><stop offset=".53" stop-color="#383e40"/><stop offset=".83" stop-color="#232729"/><stop offset="1" stop-color="#181c1e"/></linearGradient><linearGradient id="'+id+'metal" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#676e72"/><stop offset=".22" stop-color="#e0e5e7"/><stop offset=".43" stop-color="#9ba3a6"/><stop offset=".7" stop-color="#5a6265"/><stop offset=".9" stop-color="#c1c8ca"/><stop offset="1" stop-color="#697174"/></linearGradient><linearGradient id="'+id+'ink" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="'+ink+'"/><stop offset=".2" stop-color="#fff" stop-opacity=".28"/><stop offset=".48" stop-color="'+ink+'"/><stop offset="1" stop-color="'+ink+'"/></linearGradient><linearGradient id="'+id+'fade"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".28" stop-color="#fff"/></linearGradient><mask id="'+id+'mask"><rect width="180" height="52" fill="'+g('fade')+'"/></mask></defs>';
 const barrel=(y,h,length=113)=>rect(0,y,length,h,Math.min(5,h/2),g('body'))+line('M16 '+(y+3)+'H'+(length-5),'#fff',.13,.7);
 const band=(x,y,h,w=5)=>rect(x,y,w,h,1,ink)+rect(x,y,w,h,1,g('ink'));
 let art='';
 switch(kind){
 case 'pen':art=barrel(18,16,112)+band(109,18,16)+path('M114 18L144 23L157 24V28L144 29L114 34Z',g('body'))+line('M116 20L144 24','#fff',.17)+path('M154 24L168 26L154 29Z',ink);break;
 case 'pencil':art=barrel(20,12,116)+line('M25 29H112','#000',.24)+path('M116 20L153 24L164 25V27L153 28L116 32Z','#bba88f')+line('M120 21L152 25','#f4e4cb',.8)+path('M153 24L169 26L153 28Z',ink)+band(110,20,12,4);break;
 case 'marker':art=barrel(14,24,112)+band(108,14,24,7)+path('M115 14H132L145 20V32L132 38H115Z',g('body'))+path('M144 18L158 13L168 32H144Z',ink)+line('M148 19L158 16','#fff',.24);break;
 case 'brush':art=barrel(19,14,108)+path('M108 19L129 16H137V36H129L108 33Z',g('metal'))+path('M137 16Q155 17 169 26Q157 35 137 36Z',ink)+line('M139 19Q153 20 165 26','#fff',.25)+line('M139 31Q155 30 165 26','#000',.21);break;
 case 'oil':art=barrel(18,16,109)+path('M109 18L130 12H139V40H130L109 34Z',g('metal'))+path('M139 12L166 13V39L139 40Z',ink)+line('M141 16H164M141 21H164M141 26H164M141 31H164M141 36H164','#181c1e',.28,.8);break;
 case 'watercolor':art=barrel(20,12,110)+path('M110 20L128 16H137V36H128L110 32Z',g('metal'))+path('M137 16Q154 16 168 26Q151 36 137 36Z',ink)+line('M139 19Q153 21 164 26','#fff',.25)+line('M139 33Q153 31 164 26','#000',.22);break;
 case 'calligraphy':art=barrel(17,18,111)+band(108,17,18)+path('M113 17L139 20L167 26L139 32L113 35Z',g('metal'))+line('M140 26H167','#30373a',1,.8)+rect(137,24,4,4,2,ink);break;
 case 'spray':art=barrel(19,14,125)+rect(79,6,26,13,4,g('metal'))+rect(85,3,14,5,2,g('metal'))+rect(105,13,7,6,2,g('metal'))+rect(125,21,24,10,3,g('metal'))+rect(146,23,9,6,1,g('body'))+rect(158,24,3,3,1.5,ink)+rect(165,20,2,2,1,ink)+rect(170,28,2,2,1,ink);break;
 case 'eraser':art=barrel(14,24,123)+rect(120,14,12,24,1,g('metal'))+rect(132,14,35,24,6,'#dea7a9')+line('M135 17H162','#fff',.45);break;
 default:return '';
 }
 return '<svg class="sv-studio-tool-art" viewBox="0 0 180 52" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">'+defs+'<g mask="url(#'+id+'mask)">'+art+'</g></svg>';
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
