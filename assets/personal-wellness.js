/* SEYVEO Signature · one local, opt-in personal health and care extension.
   Existing space records remain the source of truth for pressure, pulse and steps.
   No medical decisions, cloud sync, automatic sensors or background reminders. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),host=$('calendarPersonalTools');
if(!host||!window.SEYVEO_SPACES)return;
const KEY='seyveo-private-health-care-v1';
const pad=n=>String(n).padStart(2,'0');
const dateKey=(d=new Date())=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const dateOk=value=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T12:00:00');return Number.isFinite(d.getTime())&&dateKey(d)===value;
};
const text=(tag,value,cls)=>{
 const el=document.createElement(tag);if(cls)el.className=cls;
 el.textContent=String(value);return el;
};
const stamp=value=>dateOk(value)?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'}).format(new Date(value+'T12:00:00')):'—';
const format=n=>new Intl.NumberFormat('ru-RU').format(n);
const def=()=>({water:{},waterGoal:0,sessions:{},medications:[],medLogs:{},medTakenAt:{},sleep:[],cycleEnabled:false,cycleLength:28,cycles:[]});
function load(){
 try{
  const value=JSON.parse(localStorage.getItem(KEY)||'null');
  if(!value||typeof value!=='object'||Array.isArray(value))return def();
  const base=def();
  for(const name of ['water','sessions','medLogs','medTakenAt'])if(value[name]&&typeof value[name]==='object'&&!Array.isArray(value[name]))base[name]=value[name];
  for(const name of ['medications','sleep','cycles'])if(Array.isArray(value[name]))base[name]=value[name].slice(-250);
  base.waterGoal=Number.isInteger(value.waterGoal)&&value.waterGoal>=0&&value.waterGoal<=6000?value.waterGoal:0;
  base.cycleEnabled=value.cycleEnabled===true;
  base.cycleLength=Number.isInteger(value.cycleLength)&&value.cycleLength>=21&&value.cycleLength<=45?value.cycleLength:28;
  return base;
 }catch{return def()}
}
let state=load(),space='',careTool='',healthTool='',session=null,timer=0,lastWater=0,lastWaterDate='';
const icon=(name)=>({
 breath:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 12c5-6 10-5 11 0s-3 7-6 4M3 22c8-6 13-4 15 0s-3 6-6 4M17 7c5-4 10-3 11 2s-3 6-6 5"/></svg>',
 water:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C12 9 8 15 8 20a8 8 0 0 0 16 0c0-5-4-11-8-17Z"/><path d="M12 21c0 2 2 4 4 4"/></svg>',
 eyes:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16Z"/><circle cx="16" cy="16" r="4"/></svg>',
 steps:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 28c-3-2-4-6-2-9l4-5c2-2 5-1 5 2v5c0 4-3 8-7 7Z"/><path d="M20 11c-2-2-2-5 0-7s5-1 6 2-2 5-6 5Z"/></svg>',
 meds:'<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="11" width="22" height="11" rx="5.5" transform="rotate(-45 16 16)"/><path d="m12 12 8 8"/></svg>',
 sleep:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M23 5a12 12 0 1 0 4 20A12 12 0 0 1 23 5Z"/></svg>'
})[name];
const cardActions=Object.freeze({
 meds:'Добавить лекарство',sleep:'Записать сон',
 breath:'Начать дыхание',water:'Записать воду',eyes:'Отдых для глаз',steps:'Записать шаги'
});
const arrow='<svg class="pw-card-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
const btn=(key,label,sub)=>'<button type="button" class="pw-card" data-pw-tool="'+key+'" aria-pressed="false" aria-label="'+(cardActions[key]||label)+'" aria-describedby="pwCard'+key+'">'+
 icon(key)+'<strong>'+label+'</strong><small id="pwCard'+key+'">'+sub+'</small>'+
 '<span class="pw-card-action" aria-hidden="true">'+(['breath','water','eyes','steps'].includes(key)?'':(cardActions[key]||'Открыть'))+arrow+'</span></button>';
host.innerHTML=`
 <section id="pwCare">
  <button type="button" class="pw-tool-back" id="pwCareBack" hidden aria-label="Вернуться к инструментам заботы">
   <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg>
   <span>Все инструменты</span>
  </button>
  <div class="pw-care-dashboard">
   <div class="pw-harmony-heading"><div><h3>Гармония дня</h3><small id="pwHarmonyDate"></small></div><button id="pwHarmonySettings" type="button" aria-label="Настроить лепестки"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg></button></div>
   <div class="pw-harmony-flower" id="pwHarmonyFlower">
    <svg class="pw-harmony-art" viewBox="0 0 320 320" aria-hidden="true">
     <defs>
      <linearGradient id="pwhPearl" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#fff"/><stop offset=".46" stop-color="#f4f6f6"/><stop offset="1" stop-color="#dce5e3"/></linearGradient>
      <linearGradient id="pwhFilled" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#fff"/><stop offset=".60" stop-color="#e1eeea"/><stop offset="1" stop-color="#b3d3ca"/></linearGradient>
      <radialGradient id="pwhSphere" cx="33%" cy="18%" r="88%"><stop stop-color="#fff"/><stop offset=".48" stop-color="#e4f2ee"/><stop offset=".85" stop-color="#a1c7bb"/><stop offset="1" stop-color="#639a8d"/></radialGradient>
      <linearGradient id="pwhYin" x1="0%" x2="100%" y1="0%" y2="100%"><stop stop-color="#a1d1c2"/><stop offset=".58" stop-color="#216d68"/><stop offset="1" stop-color="#123e3c"/></linearGradient><radialGradient id="pwhGlass" cx="30%" cy="16%" r="85%"><stop stop-color="#fff" stop-opacity=".85"/><stop offset=".36" stop-color="#fff" stop-opacity=".1"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#183f3b" stop-opacity=".16"/></radialGradient><clipPath id="pwhCoreClip"><circle cx="160" cy="160" r="27"/></clipPath>
      <filter id="pwhShadow" x="-35%" y="-35%" width="170%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#416d64" flood-opacity=".16"/></filter>

      <linearGradient id="pwhRimMetal" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#fefefe"/><stop offset=".34" stop-color="#e3eae8"/><stop offset=".57" stop-color="#f8faf9"/><stop offset=".83" stop-color="#d5e0dc"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
      <linearGradient id="pwhRimInset" x1="0%" y1="0%" x2="40%" y2="100%"><stop stop-color="#d4dfdc"/><stop offset=".46" stop-color="#e4ebe9"/><stop offset="1" stop-color="#fdfefe"/></linearGradient>
      <linearGradient id="pwhRimGreen" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#69a397"/><stop offset=".5" stop-color="#216d68"/><stop offset="1" stop-color="#18554f"/></linearGradient>
      <radialGradient id="pwhSignatureJade" cx="30%" cy="20%" r="90%"><stop stop-color="#75ada0"/><stop offset=".44" stop-color="#347d73"/><stop offset=".83" stop-color="#205d56"/><stop offset="1" stop-color="#17483f"/></radialGradient>
      <radialGradient id="pwhSignaturePlatinum" cx="29%" cy="18%" r="93%"><stop stop-color="#ffffff"/><stop offset=".48" stop-color="#edf0ee"/><stop offset=".83" stop-color="#c1cdca"/><stop offset="1" stop-color="#9caeaa"/></radialGradient>
      <linearGradient id="pwhSignatureS" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#fff"/><stop offset=".42" stop-color="#e1e9e6"/><stop offset=".8" stop-color="#b3c5bf"/><stop offset="1" stop-color="#f8fcfa"/></linearGradient>
      <radialGradient id="pwhSignatureChannels" cx="38%" cy="24%" r="85%"><stop stop-color="#e6f4ee"/><stop offset=".6" stop-color="#a8c6bc"/><stop offset="1" stop-color="#688c82"/></radialGradient>
      <radialGradient id="pwhInnerPearl" cx="30%" cy="20%" r="85%"><stop stop-color="#fff"/><stop offset=".58" stop-color="#dceae5"/><stop offset="1" stop-color="#91b8ab"/></radialGradient>
      <radialGradient id="pwhFinalAura" cx="47%" cy="42%" r="67%"><stop stop-color="#f8fcfa"/><stop offset=".36" stop-color="#e0efea"/><stop offset=".7" stop-color="#c5dfd6"/><stop offset="1" stop-color="#f1f5f2"/></radialGradient>
      <linearGradient id="pwhFinalLines" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#ffffff" stop-opacity=".85"/><stop offset=".52" stop-color="#5a9a8b" stop-opacity=".32"/><stop offset="1" stop-color="#ffffff" stop-opacity=".8"/></linearGradient>
      <clipPath id="pwhFinalClip"><circle cx="160" cy="160" r="145.5"/></clipPath>
     </defs>
     <g class="pw-harmony-rim" fill="none">
      <circle cx="160" cy="160" r="150" stroke="url(#pwhRimMetal)" stroke-width="8.4"/>
      <circle cx="160" cy="160" r="154" stroke="#fdfefe" stroke-width=".8"/>
      <circle cx="160" cy="160" r="146" stroke="url(#pwhRimInset)" stroke-width="1.2"/>
      <circle cx="160" cy="160" r="150" class="pw-harmony-rim-channel"/>
     </g>
     <circle cx="160" cy="160" r="145.5" class="pw-harmony-unified" fill="url(#pwhPearl)"/>
     <g id="pwHarmonySectors"></g>
     <g id="pwHarmonySeams"></g>
     <g id="pwHarmonyOuterArcs"></g>
     <circle cx="160" cy="160" r="150" class="pw-harmony-ring" id="pwHarmonyRing" pathLength="100" transform="rotate(-90 160 160)"/>
     <g class="pw-harmony-final-field" clip-path="url(#pwhFinalClip)">
      <circle cx="160" cy="160" r="145.5" fill="url(#pwhFinalAura)"/>
      <g fill="none" stroke="url(#pwhFinalLines)" stroke-width=".65">
       ${Array.from({length:11},(_,i)=>'<ellipse cx="160" cy="160" rx="'+(103+i*3.1)+'" ry="'+(43+i*2.7)+'" transform="rotate('+(i*12-60)+' 160 160)"/>').join('')}
       <circle cx="160" cy="160" r="137.5" stroke-width=".6"/><circle cx="160" cy="160" r="140" stroke-width=".4"/>
      </g>
     </g>
     <g class="pw-harmony-core">
      <circle class="pw-harmony-core-shadow" cx="160" cy="160" r="27" fill="url(#pwhSphere)" stroke="white" stroke-width="1.1" filter="url(#pwhShadow)"/>
      
      <g class="pw-harmony-inner">
       <circle cx="160" cy="160" r="26.4" fill="url(#pwhInnerPearl)" />
       <path d="M160 133 A13.5 13.5 0 0 0 160 160 A13.5 13.5 0 0 1 160 187" stroke="#216d68" stroke-width="2.1" stroke-linecap="round" fill="none"/>
      </g>
      <g class="pw-harmony-yin">
       <path class="pw-harmony-shell-light" d="M160 133 A27 27 0 0 0 160 187 A13.5 13.5 0 0 0 160 160 A13.5 13.5 0 0 1 160 133 Z" fill="url(#pwhSphere)" stroke="#fff" stroke-width=".3"/>
       <path class="pw-harmony-shell-green" d="M160 133 A27 27 0 0 1 160 187 A13.5 13.5 0 0 0 160 160 A13.5 13.5 0 0 1 160 133 Z" fill="url(#pwhYin)" stroke="#fff" stroke-width=".25"/>
      </g>
      <g class="pw-harmony-signature-final">
       <circle cx="160" cy="160" r="26.85" fill="url(#pwhSignatureChannels)" stroke="#fff" stroke-width=".35"/>
       <path class="pw-signature-center" d="M160.000 133.000 L155.452 133.386 L153.592 133.771 L152.180 134.157 L151.004 134.543 L149.979 134.929 L149.063 135.314 L148.231 135.700 L147.466 136.086 L146.756 136.471 L146.093 136.857 L145.470 137.243 L144.883 137.629 L144.327 138.014 L143.800 138.400 L143.298 138.786 L142.819 139.171 L142.362 139.557 L141.925 139.943 L141.506 140.329 L141.104 140.714 L140.718 141.100 L140.347 141.486 L139.991 141.871 L139.648 142.257 L139.318 142.643 L139.001 143.029 L138.695 143.414 L138.400 143.800 L138.116 144.186 L137.842 144.571 L137.579 144.957 L137.325 145.343 L137.080 145.729 L136.844 146.114 L136.617 146.500 L136.399 146.886 L136.189 147.271 L135.986 147.657 L135.792 148.043 L135.605 148.429 L135.426 148.814 L135.254 149.200 L135.089 149.586 L134.932 149.971 L134.781 150.357 L134.637 150.743 L134.499 151.129 L134.368 151.514 L134.245 151.900 L134.137 152.286 L134.044 152.671 L133.965 153.057 L133.897 153.443 L133.839 153.829 L133.792 154.214 L133.755 154.600 L133.730 154.986 L133.717 155.371 L133.717 155.757 L133.730 156.143 L133.756 156.529 L133.797 156.914 L133.853 157.300 L133.925 157.686 L134.013 158.071 L134.119 158.457 L134.242 158.843 L134.383 159.229 L134.542 159.614 L134.719 160.000 L134.913 160.386 L135.124 160.771 L135.353 161.157 L135.597 161.543 L135.859 161.929 L136.139 162.314 L136.440 162.700 L136.763 163.086 L137.109 163.471 L137.480 163.857 L137.878 164.243 L138.304 164.629 L138.760 165.014 L139.247 165.400 L139.766 165.786 L140.319 166.171 L140.908 166.557 L141.533 166.943 L142.201 167.329 L142.924 167.714 L143.712 168.100 L144.578 168.486 L145.531 168.871 L146.582 169.257 L147.738 169.643 L148.987 170.029 L150.295 170.414 L151.628 170.800 L152.956 171.186 L154.246 171.571 L155.468 171.957 L156.594 172.343 L157.616 172.729 L158.541 173.114 L159.375 173.500 L160.127 173.886 L160.802 174.271 L161.408 174.657 L161.952 175.043 L162.439 175.429 L162.874 175.814 L163.263 176.200 L163.611 176.586 L163.922 176.971 L164.202 177.357 L164.454 177.743 L164.679 178.129 L164.879 178.514 L165.053 178.900 L165.201 179.286 L165.324 179.671 L165.421 180.057 L165.493 180.443 L165.538 180.829 L165.557 181.214 L165.547 181.600 L165.508 181.986 L165.439 182.371 L165.339 182.757 L165.206 183.143 L165.038 183.529 L164.831 183.914 L164.583 184.300 L164.288 184.686 L163.942 185.071 L163.537 185.457 L163.061 185.843 L162.488 186.229 L161.748 186.614 L160.000 187.000 L160.000 187.000 L162.868 186.614 L163.986 186.229 L164.809 185.843 L165.491 185.457 L166.100 185.071 L166.665 184.686 L167.201 184.300 L167.713 183.914 L168.204 183.529 L168.670 183.143 L169.104 182.757 L169.503 182.371 L169.868 181.986 L170.202 181.600 L170.505 181.214 L170.782 180.829 L171.036 180.443 L171.267 180.057 L171.480 179.671 L171.675 179.286 L171.853 178.900 L172.014 178.514 L172.159 178.129 L172.289 177.743 L172.404 177.357 L172.504 176.971 L172.590 176.586 L172.661 176.200 L172.716 175.814 L172.756 175.429 L172.779 175.043 L172.785 174.657 L172.774 174.271 L172.747 173.886 L172.704 173.500 L172.646 173.114 L172.573 172.729 L172.487 172.343 L172.388 171.957 L172.276 171.571 L172.149 171.186 L172.005 170.800 L171.844 170.414 L171.663 170.029 L171.460 169.643 L171.234 169.257 L170.984 168.871 L170.709 168.486 L170.409 168.100 L170.084 167.714 L169.733 167.329 L169.357 166.943 L168.955 166.557 L168.524 166.171 L168.061 165.786 L167.559 165.400 L167.014 165.014 L166.421 164.629 L165.775 164.243 L165.071 163.857 L164.310 163.471 L163.500 163.086 L162.646 162.700 L161.757 162.314 L160.839 161.929 L159.900 161.543 L158.947 161.157 L157.989 160.771 L157.034 160.386 L156.092 160.000 L155.173 159.614 L154.287 159.229 L153.441 158.843 L152.645 158.457 L151.901 158.071 L151.206 157.686 L150.555 157.300 L149.944 156.914 L149.371 156.529 L148.831 156.143 L148.321 155.757 L147.839 155.371 L147.383 154.986 L146.954 154.600 L146.551 154.214 L146.173 153.829 L145.819 153.443 L145.488 153.057 L145.180 152.671 L144.895 152.286 L144.632 151.900 L144.389 151.514 L144.168 151.129 L143.967 150.743 L143.786 150.357 L143.624 149.971 L143.483 149.586 L143.361 149.200 L143.260 148.814 L143.179 148.429 L143.118 148.043 L143.078 147.657 L143.058 147.271 L143.058 146.886 L143.076 146.500 L143.113 146.114 L143.167 145.729 L143.238 145.343 L143.326 144.957 L143.432 144.571 L143.555 144.186 L143.697 143.800 L143.859 143.414 L144.041 143.029 L144.245 142.643 L144.470 142.257 L144.716 141.871 L144.982 141.486 L145.266 141.100 L145.569 140.714 L145.889 140.329 L146.225 139.943 L146.578 139.557 L146.948 139.171 L147.337 138.786 L147.747 138.400 L148.178 138.014 L148.634 137.629 L149.115 137.243 L149.626 136.857 L150.174 136.471 L150.764 136.086 L151.407 135.700 L152.108 135.314 L152.879 134.929 L153.730 134.543 L154.679 134.157 L155.760 133.771 L157.084 133.386 L160.000 133.000 Z" fill="url(#pwhSignatureS)" stroke="#f8fcfa" stroke-width=".22" stroke-linejoin="round"/>
       <path class="pw-signature-wing-pearl" d="M133.013 159.173 L133.011 159.229 L133.003 159.614 L133.000 160.000 L133.003 160.386 L133.011 160.771 L133.025 161.157 L133.044 161.543 L133.069 161.929 L133.099 162.314 L133.135 162.700 L133.177 163.086 L133.224 163.471 L133.277 163.857 L133.335 164.243 L133.400 164.629 L133.470 165.014 L133.546 165.400 L133.627 165.786 L133.715 166.171 L133.808 166.557 L133.908 166.943 L134.014 167.329 L134.125 167.714 L134.244 168.100 L134.368 168.486 L134.499 168.871 L134.637 169.257 L134.781 169.643 L134.932 170.029 L135.089 170.414 L135.254 170.800 L135.426 171.186 L135.605 171.571 L135.792 171.957 L135.986 172.343 L136.189 172.729 L136.399 173.114 L136.617 173.500 L136.844 173.886 L137.080 174.271 L137.325 174.657 L137.579 175.043 L137.842 175.429 L138.116 175.814 L138.400 176.200 L138.695 176.586 L139.001 176.971 L139.318 177.357 L139.648 177.743 L139.991 178.129 L140.347 178.514 L140.718 178.900 L141.104 179.286 L141.506 179.671 L141.925 180.057 L142.362 180.443 L142.819 180.829 L143.298 181.214 L143.800 181.600 L144.327 181.986 L144.883 182.371 L145.470 182.757 L146.093 183.143 L146.756 183.529 L147.466 183.914 L148.231 184.300 L149.063 184.686 L149.979 185.071 L151.004 185.457 L152.180 185.843 L153.592 186.229 L155.452 186.614 L160.000 187.000 L160.000 187.000 L160.650 186.614 L160.870 186.229 L161.001 185.843 L161.074 185.457 L161.100 185.071 L161.083 184.686 L161.023 184.300 L160.921 183.914 L160.777 183.529 L160.591 183.143 L160.364 182.757 L160.096 182.371 L159.789 181.986 L159.443 181.600 L159.059 181.214 L158.631 180.829 L158.152 180.443 L157.614 180.057 L157.008 179.671 L156.324 179.286 L155.552 178.900 L154.684 178.514 L153.731 178.129 L152.714 177.743 L151.656 177.357 L150.581 176.971 L149.514 176.586 L148.483 176.200 L147.512 175.814 L146.607 175.429 L145.764 175.043 L144.978 174.657 L144.246 174.271 L143.562 173.886 L142.920 173.500 L142.315 173.114 L141.743 172.729 L141.203 172.343 L140.693 171.957 L140.209 171.571 L139.750 171.186 L139.313 170.800 L138.894 170.414 L138.494 170.029 L138.112 169.643 L137.747 169.257 L137.399 168.871 L137.067 168.486 L136.751 168.100 L136.450 167.714 L136.164 167.329 L135.892 166.943 L135.635 166.557 L135.392 166.171 L135.163 165.786 L134.948 165.400 L134.745 165.014 L134.557 164.629 L134.383 164.243 L134.220 163.857 L134.067 163.471 L133.921 163.086 L133.782 162.700 L133.650 162.314 L133.524 161.929 L133.406 161.543 L133.298 161.157 L133.202 160.771 L133.121 160.386 L133.059 160.000 L133.021 159.614 L133.011 159.229 L133.013 159.173 Z" fill="url(#pwhSignaturePlatinum)" stroke="#fff" stroke-width=".3" stroke-linejoin="round"/>
       <path class="pw-signature-wing-jade" d="M160.000 133.000 L158.835 133.386 L158.097 133.771 L157.398 134.157 L156.722 134.543 L156.068 134.929 L155.436 135.314 L154.831 135.700 L154.255 136.086 L153.710 136.471 L153.199 136.857 L152.724 137.243 L152.287 137.629 L151.889 138.014 L151.533 138.400 L151.220 138.786 L150.947 139.171 L150.707 139.557 L150.494 139.943 L150.303 140.329 L150.130 140.714 L149.977 141.100 L149.843 141.486 L149.726 141.871 L149.628 142.257 L149.547 142.643 L149.483 143.029 L149.438 143.414 L149.413 143.800 L149.411 144.186 L149.434 144.571 L149.483 144.957 L149.560 145.343 L149.667 145.729 L149.804 146.114 L149.969 146.500 L150.163 146.886 L150.383 147.271 L150.630 147.657 L150.902 148.043 L151.200 148.429 L151.531 148.814 L151.899 149.200 L152.311 149.586 L152.774 149.971 L153.294 150.357 L153.878 150.743 L154.530 151.129 L155.247 151.514 L156.028 151.900 L156.870 152.286 L157.771 152.671 L158.727 153.057 L159.737 153.443 L160.791 153.829 L161.871 154.214 L162.959 154.600 L164.034 154.986 L165.076 155.371 L166.067 155.757 L166.985 156.143 L167.823 156.529 L168.585 156.914 L169.280 157.300 L169.916 157.686 L170.500 158.071 L171.042 158.457 L171.548 158.843 L172.025 159.229 L172.474 159.614 L172.897 160.000 L173.295 160.386 L173.669 160.771 L174.021 161.157 L174.352 161.543 L174.664 161.929 L174.957 162.314 L175.232 162.700 L175.490 163.086 L175.732 163.471 L175.958 163.857 L176.168 164.243 L176.365 164.629 L176.549 165.014 L176.720 165.400 L176.879 165.786 L177.028 166.171 L177.166 166.557 L177.296 166.943 L177.416 167.329 L177.526 167.714 L177.625 168.100 L177.711 168.486 L177.784 168.871 L177.842 169.257 L177.886 169.643 L177.914 170.029 L177.928 170.414 L177.930 170.800 L177.921 171.186 L177.901 171.571 L177.872 171.957 L177.835 172.343 L177.789 172.729 L177.734 173.114 L177.670 173.500 L177.594 173.886 L177.507 174.271 L177.408 174.657 L177.295 175.043 L177.169 175.429 L177.030 175.814 L176.878 176.200 L176.712 176.586 L176.534 176.971 L176.342 177.357 L176.137 177.743 L175.918 178.129 L175.688 178.514 L175.445 178.900 L175.190 179.286 L174.922 179.671 L174.643 180.057 L174.350 180.443 L174.042 180.829 L173.714 181.214 L173.362 181.600 L172.982 181.986 L172.571 182.371 L172.124 182.757 L171.638 183.143 L171.117 183.529 L170.569 183.914 L169.993 184.300 L169.379 184.686 L168.701 185.071 L167.923 185.457 L166.994 185.843 L165.825 186.229 L164.204 186.614 L160.000 187.000 L160.000 187.000 L164.548 186.614 L166.408 186.229 L167.820 185.843 L168.996 185.457 L170.021 185.071 L170.937 184.686 L171.769 184.300 L172.534 183.914 L173.244 183.529 L173.907 183.143 L174.530 182.757 L175.117 182.371 L175.673 181.986 L176.200 181.600 L176.702 181.214 L177.181 180.829 L177.638 180.443 L178.075 180.057 L178.494 179.671 L178.896 179.286 L179.282 178.900 L179.653 178.514 L180.009 178.129 L180.352 177.743 L180.682 177.357 L180.999 176.971 L181.305 176.586 L181.600 176.200 L181.884 175.814 L182.158 175.429 L182.421 175.043 L182.675 174.657 L182.920 174.271 L183.156 173.886 L183.383 173.500 L183.601 173.114 L183.811 172.729 L184.014 172.343 L184.208 171.957 L184.395 171.571 L184.574 171.186 L184.746 170.800 L184.911 170.414 L185.068 170.029 L185.219 169.643 L185.363 169.257 L185.501 168.871 L185.632 168.486 L185.756 168.100 L185.875 167.714 L185.986 167.329 L186.092 166.943 L186.192 166.557 L186.285 166.171 L186.373 165.786 L186.454 165.400 L186.530 165.014 L186.600 164.629 L186.665 164.243 L186.723 163.857 L186.776 163.471 L186.823 163.086 L186.865 162.700 L186.901 162.314 L186.931 161.929 L186.956 161.543 L186.975 161.157 L186.989 160.771 L186.997 160.386 L187.000 160.000 L186.997 159.614 L186.989 159.229 L186.975 158.843 L186.956 158.457 L186.931 158.071 L186.901 157.686 L186.865 157.300 L186.823 156.914 L186.776 156.529 L186.723 156.143 L186.665 155.757 L186.600 155.371 L186.530 154.986 L186.454 154.600 L186.373 154.214 L186.285 153.829 L186.192 153.443 L186.092 153.057 L185.986 152.671 L185.875 152.286 L185.756 151.900 L185.632 151.514 L185.501 151.129 L185.363 150.743 L185.219 150.357 L185.068 149.971 L184.911 149.586 L184.746 149.200 L184.574 148.814 L184.395 148.429 L184.208 148.043 L184.014 147.657 L183.811 147.271 L183.601 146.886 L183.383 146.500 L183.156 146.114 L182.920 145.729 L182.675 145.343 L182.421 144.957 L182.158 144.571 L181.884 144.186 L181.600 143.800 L181.305 143.414 L180.999 143.029 L180.682 142.643 L180.352 142.257 L180.009 141.871 L179.653 141.486 L179.282 141.100 L178.896 140.714 L178.494 140.329 L178.075 139.943 L177.638 139.557 L177.181 139.171 L176.702 138.786 L176.200 138.400 L175.673 138.014 L175.117 137.629 L174.530 137.243 L173.907 136.857 L173.244 136.471 L172.534 136.086 L171.769 135.700 L170.937 135.314 L170.021 134.929 L168.996 134.543 L167.820 134.157 L166.408 133.771 L164.548 133.386 L160.000 133.000 Z" fill="url(#pwhSignatureJade)" stroke="#c6dfd6" stroke-width=".22" stroke-linejoin="round"/>
      </g>
      <g class="pw-harmony-core-glass"><circle cx="160" cy="160" r="27" fill="url(#pwhGlass)"/><circle cx="160" cy="160" r="26.6" fill="none" stroke="white" stroke-opacity=".85" stroke-width="1.2"/><path d="M141 144 Q148 135 160 135" fill="none" stroke="white" stroke-width="1.1" stroke-linecap="round" opacity=".8"/></g>
     </g>
     <g class="pw-harmony-glow"><circle cx="160" cy="160" r="82" fill="none" stroke="#9ccdc0" stroke-width="1.5"/></g>
    </svg>
    <div id="pwHarmonyLeaves"></div>
   </div>
   <section id="pwHarmonyDemo" class="pw-harmony-demo" hidden aria-label="Демонстрация анимации">
    <div class="pw-demo-heading"><strong>Демонстрация</strong><output id="pwDemoValue" for="pwDemoRange">0 %</output><button type="button" id="pwDemoExit">Выйти</button></div>
    <input id="pwDemoRange" type="range" min="0" max="100" step="1" value="0" aria-label="Демонстрационный прогресс">
    <div class="pw-demo-actions"><button type="button" id="pwDemoPrev">− 1 цель</button><button type="button" id="pwDemoPlay">Воспроизвести</button><button type="button" id="pwDemoNext">+ 1 цель</button><button type="button" id="pwDemoReset">0%</button></div>
    <small>Только визуальный тест. Ваши записи не изменяются.</small>
   </section>
   <button id="pwHarmonyChoose" class="pw-harmony-choose" type="button">
    <svg class="pw-harmony-choose-icon" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="8"/><circle cx="16" cy="16" r="3"/></svg>
    <strong>Мои цели</strong><small id="pwHarmonyActiveCount"></small>
    <svg class="pw-harmony-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
   </button>
   <div class="pw-harmony-result" aria-live="polite">
    <div class="pw-harmony-summary-part"><svg class="pw-harmony-mini-ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" class="pw-harmony-mini-track"/><circle cx="20" cy="20" r="16" pathLength="100" class="pw-harmony-mini-progress" id="pwHarmonyMiniProgress" transform="rotate(-90 20 20)"/></svg><div class="pw-harmony-summary-copy"><strong id="pwHarmonyPercent">—</strong><small id="pwHarmonyProgressLabel">Общий прогресс</small></div></div>
    <div class="pw-harmony-summary-part"><svg class="pw-harmony-status-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C17.8 11 21 14.2 29 16C21 17.8 17.8 21 16 29C14.2 21 11 17.8 3 16C11 14.2 14.2 11 16 3Z"/></svg><div class="pw-harmony-summary-copy"><strong id="pwHarmonyStatus">В своём ритме</strong><small id="pwHarmonyStatusDetail">Настройте личные цели</small></div></div>
   </div>
   <details id="pwHarmonyOverview" class="pw-harmony-overview"><summary id="pwHarmonyOverviewTitle">Все направления</summary><div id="pwHarmonyOverviewList"></div></details>
   <div class="pw-tiles pw-care-list pw-cycle-list" hidden aria-hidden="true">
   <button id="pwCycleOpen" class="pw-card pw-cycle-card" type="button" aria-expanded="false"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="7" width="22" height="21" rx="4"/><path d="M5 13h22M11 4v6M21 4v6M16 24s-5-3-5-6a2.8 2.8 0 0 1 5-1.6 2.8 2.8 0 0 1 5 1.6c0 3-5 6-5 6Z"/></svg><strong>Женский цикл</strong><small>Личный календарь</small><span class="pw-card-action" aria-hidden="true">${arrow}</span></button>
   </div>
  </div>
  <section id="pwCareDetail" class="pw-detail" hidden>
   <div data-pw-panel="harmony-settings" hidden><header class="pw-panel-head"><h3>Мои цели</h3><p>Выберите от 1 до 12 направлений своей гармонии.</p></header><form id="pwHarmonyForm" class="pw-form"><div id="pwHarmonyOptions"></div><label class="pw-harmony-sound"><input type="checkbox" id="pwHarmonySound"> Мягкий звук завершения</label><p class="pw-caption">Процент — выполнение выбранных привычек, а не оценка здоровья. Цели необязательны, не нужно добиваться их через силу.</p><button type="submit" class="pw-primary">Сохранить</button></form></div>
   <div data-pw-panel="habit" hidden>
    <header class="pw-panel-head pw-habit-head"><h3 id="pwHabitTitle"></h3><p id="pwHabitDescription"></p></header>
    <div class="pw-habit-orbit" id="pwHabitOrbit"><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="72" class="pw-habit-track"/><circle cx="80" cy="80" r="72" pathLength="100" class="pw-habit-arc" id="pwHabitArc" transform="rotate(-90 80 80)"/></svg><span id="pwHabitIcon"></span><strong id="pwHabitToday"></strong><small id="pwHabitGoal"></small></div>
    <section id="pwHabitTimer" hidden class="pw-habit-timer"><output id="pwHabitClock">00:00</output><div class="pw-habit-actions"><button type="button" id="pwHabitStart">Начать</button><button type="button" id="pwHabitFinish" hidden>Учесть минуты</button><button type="button" id="pwHabitReset" hidden aria-label="Сбросить таймер">Сбросить</button></div><p class="pw-caption">Таймер — ориентир. Учитывайте только фактическое время.</p></section>
    <form id="pwHabitForm" class="pw-form pw-habit-form">
     <div id="pwHabitManual"><label id="pwHabitLabel">Всего сегодня<input id="pwHabitValue" type="number" min="0" max="1440" step="1" inputmode="numeric" required></label><div id="pwHabitQuick" class="pw-habit-quick"></div></div>
     <div id="pwHabitCheck" hidden><label class="pw-habit-check"><input id="pwHabitDone" type="checkbox"><span>Выполнено сегодня</span></label></div>
     <label id="pwHabitNoteField" hidden>Хороший момент дня<textarea id="pwHabitMoment" maxlength="1000" rows="4" placeholder="Что сегодня было хорошего?"></textarea><small>Запись хранится в этом браузере без шифрования.</small></label>
     <button type="submit" class="pw-primary">Сохранить</button>
    </form>
    <button id="pwHabitHealth" type="button" class="pw-primary" hidden>Открыть здоровье</button><p class="pw-caption" id="pwHabitNote">Только то, что вы действительно сделали.</p>
    <section id="pwHabitHistory" class="pw-habit-history" hidden><h3>Мои моменты</h3><div id="pwHabitHistoryList"></div></section>
   </div>
   <div data-pw-panel="breath" hidden>
    <header class="pw-panel-head"><h3>Минута спокойствия</h3><p>Дышите в комфортном ритме. Без задержек.</p></header>
    <div class="pw-segment-field"><span class="pw-control-label">Длительность</span><div class="pw-segments" role="group" aria-label="Длительность практики">
     <button type="button" data-pw-duration="1" aria-pressed="true">1 мин</button><button type="button" data-pw-duration="3" aria-pressed="false">3 мин</button><button type="button" data-pw-duration="5" aria-pressed="false">5 мин</button>
    </div><input id="pwBreathDuration" type="hidden" value="1"></div>
    <div class="pw-center"><div id="pwBreathRing" class="pw-breath-ring is-preview" aria-hidden="true"><span class="pw-breath-aura"></span><span class="pw-breath-orbit"></span><div class="pw-breath-disc"><span class="pw-breath-core"></span></div></div><strong id="pwBreathStage">Вдох — 4 сек. · выдох — 6 сек.</strong><output id="pwBreathClock" class="pw-clock">01:00</output><div class="pw-actions"><button type="button" id="pwBreathStart" class="pw-primary">Начать</button><button type="button" id="pwBreathStop" hidden>Завершить</button></div></div>
    <p class="pw-caption">При головокружении или дискомфорте остановитесь и дышите как обычно.</p>
   </div>
   <div data-pw-panel="water" hidden>
    <header class="pw-panel-head"><h3>Водный баланс</h3><p>Отмечайте только то, что действительно выпили.</p></header>
    <div class="pw-water-scene" aria-hidden="true"><svg class="pw-water-figure" viewBox="0 0 120 150" focusable="false"><defs><clipPath id="pwWaterClip"><path d="M60 8C51 24 23 62 23 88a37 37 0 0 0 74 0C97 62 69 24 60 8Z"/></clipPath></defs><g clip-path="url(#pwWaterClip)"><rect id="pwWaterFill" x="0" y="150" width="120" height="150" class="pw-water-liquid"/><path class="pw-water-shine" d="M40 95c-1 15 7 24 16 29"/></g><path class="pw-water-outline" d="M60 8C51 24 23 62 23 88a37 37 0 0 0 74 0C97 62 69 24 60 8Z"/></svg><small id="pwWaterFigureCaption">Задайте цель для индикатора</small></div>
    <div class="pw-number"><strong id="pwWaterValue">0 мл</strong><small id="pwWaterGoalText">Цель не задана</small></div>
    <div class="pw-progress" role="progressbar" aria-label="Выполнено от личной цели" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span id="pwWaterProgress"></span></div>
    <div class="pw-actions"><button type="button" class="pw-primary" data-pw-water="250">+ 250 мл</button><button type="button" data-pw-water="150">+ 150 мл</button><button type="button" data-pw-water="500">+ 500 мл</button><button type="button" id="pwWaterUndo" disabled>Отменить</button></div>
    <div class="pw-inline"><label>Моя цель, мл / день<input id="pwWaterGoalInput" type="number" inputmode="numeric" min="250" max="6000" step="50" placeholder="Необязательно"></label><button type="button" id="pwWaterSaveGoal">Сохранить</button></div>
    <section class="pw-water-insight" aria-labelledby="pwWaterInsightHeading">
     <div class="pw-insight-head"><span class="pw-insight-mark sv-sayvi-symbol" aria-hidden="true"></span><h4 id="pwWaterInsightHeading">SEYVEO · Умная забота</h4><small>По вашим записям</small></div>
     <p id="pwWaterAdvice" class="pw-insight-advice" aria-live="polite"></p>
     <p id="pwWaterWeek" class="pw-insight-week"></p>
     <details class="pw-insight-explain"><summary>Почему такая подсказка?</summary>
      <p>Я вижу только вручную внесённые миллилитры. Неотмеченные напитки не учитываются, пропуски не означают, что вы ничего не пили. Личная цель — ориентир, не медицинская норма. Если врач назначил ограничение жидкости, следуйте его плану.</p>
      <p>Общие рекомендации: NHS — 6–8 стаканов <em>жидкости</em> как ориентир, с поправкой на обстоятельства; Национальные академии США — данные о <em>всей</em> воде, включая пищу. Эти величины не являются автоматической целью для вашего счётчика.</p>
      <div class="pw-insight-sources"><a href="https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/" target="_blank" rel="noopener noreferrer">NHS · питьевой режим ↗</a><a href="https://www.nationalacademies.org/read/10925/chapter/2" target="_blank" rel="noopener noreferrer">Национальные академии ↗</a></div>
     </details>
    </section>
    <p class="pw-caption">Это общая справочная информация, не медицинская оценка. Не пейте через силу; если врач ограничил жидкость, следуйте назначению.</p>
   </div>
   <div data-pw-panel="eyes" hidden>
    <header class="pw-panel-head"><h3>Отдых для глаз</h3><p>Короткий перерыв по правилу 20–20–20.</p></header>
    <div class="pw-center"><div id="pwEye" class="pw-eye" aria-hidden="true">${icon('eyes')}</div><strong id="pwEyeStage">Посмотрите вдаль</strong><p id="pwEyeTip">На предмет примерно в шести метрах или дальше.</p><output id="pwEyeClock" class="pw-clock">01:00</output><div class="pw-actions"><button type="button" id="pwEyeStart" class="pw-primary">Начать</button><button type="button" id="pwEyeStop" hidden>Завершить</button></div></div>
    <p class="pw-caption">Перерывы помогают снизить зрительное напряжение, но не исправляют зрение.</p>
   </div>
   <div data-pw-panel="steps" hidden>
    <header class="pw-panel-head"><h3>Мои шаги</h3><p>Без автоматического считывания с телефона.</p></header>
    <div class="pw-number"><strong id="pwStepsValue">—</strong><small id="pwStepsSource">Сегодня нет записи</small></div>
    <form id="pwStepsForm" class="pw-inline pw-date-fields"><label>Дата<input id="pwStepsDate" type="date" required></label><label>Шагов<input id="pwStepsInput" type="number" min="0" max="200000" step="1" inputmode="numeric" required placeholder="Например, 6500"></label><button type="submit" class="pw-primary">Сохранить</button></form>
    <div id="pwStepsWeek" class="pw-week"></div>
    <p class="pw-caption">Прежние записи шагов сохранены. Одна текущая запись на выбранный день.</p>
   </div>
  </section>

  <section id="pwCycleDetail" class="pw-detail" hidden>
   <div id="pwCycleConsent"><h3>Личный календарь</h3><p>Даты цикла — чувствительные данные. Они хранятся без шифрования только в этом браузере. На общем устройстве их могут увидеть другие люди.</p><label class="pw-consent"><input id="pwCycleCheck" type="checkbox"> Я понимаю и хочу включить календарь</label><button id="pwCycleEnable" type="button" class="pw-primary" disabled>Включить</button></div>
   <div id="pwCycleBody" hidden>
    <div class="pw-number"><strong id="pwCycleNext">—</strong><small>Ориентировочное следующее начало</small></div>
    <form id="pwCycleForm"><div class="pw-inline pw-date-fields"><label>Начало<input id="pwCycleDate" type="date" required></label><label>Обычно дней<input id="pwCycleLength" type="number" min="21" max="45" step="1" inputmode="numeric" required value="28"></label><button type="submit" class="pw-primary">Записать</button></div></form>
    <div id="pwCycleList" class="pw-list"></div><p class="pw-caption">Прогноз приблизительный: не использовать для контрацепции или диагноза.</p><details class="pw-cycle-privacy"><summary>Данные календаря</summary><p>Можно отключить календарь без удаления истории или удалить все его даты с этого устройства.</p><div class="pw-actions"><button type="button" id="pwCycleDisable">Отключить</button><button type="button" id="pwCycleErase">Удалить историю</button></div></details>
   </div>
  </section>
 </section>
 <section id="pwHealth" hidden>
  <button id="pwHealthBack" type="button" class="pw-tool-back" hidden aria-label="Вернуться к показателям здоровья"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg><span>Все показатели</span></button>
  <h3 class="pw-list-title">Лекарства и сон</h3><div class="pw-tiles pw-health-tiles">${btn('meds','Лекарства','По назначению')}${btn('sleep','Сон','Личный дневник')}</div>
  <section id="pwHealthDetail" class="pw-detail" hidden>
   <div data-pw-panel="meds" hidden>
    <header class="pw-panel-head"><h3>Приём лекарств</h3><p>Только по вашему расписанию, без рекомендаций по дозировкам.</p></header>
    <form id="pwMedForm" class="pw-form"><label>Название<input id="pwMedName" type="text" maxlength="90" required placeholder="Из назначения"></label><div class="pw-inline"><label>Доза по назначению<input id="pwMedDose" maxlength="80" required placeholder="Как назначено"></label><label class="pw-time-field"><span class="pw-control-label">Время</span><input id="pwMedTime" type="time" value="09:00" required step="60" aria-label="Время приёма лекарства"></label></div>
    <button type="submit" class="pw-primary">Добавить</button></form>
    <div id="pwMedList" class="pw-list"></div>
    <p class="pw-caption">Отметки сохраняются вручную. Push-напоминаний при закрытом приложении нет. Пропуск не означает, что дозу нужно удваивать.</p>
   </div>
   <div data-pw-panel="sleep" hidden>
    <header class="pw-panel-head"><h3>Дневник сна</h3><p>Личные записи, не медицинский анализ.</p></header>
    <form id="pwSleepForm" class="pw-form"><div class="pw-inline pw-date-fields"><label>Дата пробуждения<input id="pwSleepDate" type="date" required></label><label>Часов<input id="pwSleepHours" type="number" min=".5" max="24" step=".5" inputmode="decimal" required placeholder="7.5"></label></div><div class="pw-segment-field"><span class="pw-control-label">Как спалось</span><div class="pw-segments" role="group" aria-label="Качество сна">
     <button type="button" data-pw-sleep-quality="good" aria-pressed="false">Хорошо</button><button type="button" data-pw-sleep-quality="normal" aria-pressed="true">Обычно</button><button type="button" data-pw-sleep-quality="poor" aria-pressed="false">Беспокойно</button>
    </div><input type="hidden" id="pwSleepQuality" value="normal"></div><button type="submit" class="pw-primary">Сохранить</button></form>
    <div id="pwSleepList" class="pw-list"></div>
   </div>
  </section>
 </section>
 <p id="pwStatus" class="pw-status" role="status" aria-live="polite"></p>
`;
const careDialog=$('calendarSpaceDialog');
const careInfo=document.createElement('button');
careInfo.type='button';careInfo.id='pwCareInfo';careInfo.hidden=true;
careInfo.setAttribute('aria-label','Конфиденциальность');careInfo.setAttribute('aria-expanded','false');careInfo.setAttribute('aria-controls','pwCarePrivacyPanel');
careInfo.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>';
careDialog.insertBefore(careInfo,$('calendarSpaceTitleHeading').nextSibling);
const carePrivacy=document.createElement('div');carePrivacy.id='pwCarePrivacyPanel';carePrivacy.hidden=true;
carePrivacy.setAttribute('role','region');carePrivacy.setAttribute('aria-label','Конфиденциальность');
$('svCareScroll').prepend(carePrivacy);
function closeCareInfo(){carePrivacy.hidden=true;careInfo.setAttribute('aria-expanded','false')}
careInfo.setAttribute('aria-label','Информация и демонстрация');
careInfo.addEventListener('click',()=>{
 const opening=carePrivacy.hidden;
 carePrivacy.replaceChildren(text('p',$('calendarSpacePrivacy').textContent));
 const demo=text('button',harmonyDemo.active?'Продолжить демонстрацию':'Проверить анимацию','pw-demo-launch');demo.type='button';
 demo.addEventListener('click',()=>{closeCareInfo();if(!harmonyDemo.active)startHarmonyDemo();else $('pwHarmonyDemo').scrollIntoView({block:'nearest',behavior:'auto'})});
 carePrivacy.append(demo);carePrivacy.hidden=!opening;careInfo.setAttribute('aria-expanded',String(opening));if(opening)$('svCareScroll').scrollTop=0;
});
function notice(message){$('pwStatus').textContent=message||'';}
function save(mutator){
 // The new Health dashboard shares this store. Reload before every write.
 try{
  const raw=JSON.parse(localStorage.getItem(KEY)||"{}");
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Invalid journal");
  const before=load(),next=JSON.parse(JSON.stringify(before));
  mutator(next);
  const merged={...raw};
  for(const key of Object.keys(next))if(JSON.stringify(before[key])!==JSON.stringify(next[key]))merged[key]=next[key];
  localStorage.setItem(KEY,JSON.stringify(merged));
  state=next;
  window.dispatchEvent(new Event('seyveo:wellness-changed'));
  return true;
 }catch(error){console.error('SEYVEO private journal:',error);notice('Не удалось сохранить запись. Проверьте настройки браузера.');return false;}
}
/* Local Black Velvet date picker for the three wellness dates.
   Keep original native input values, constraints and all saved records. */
const pwDateInputs=['pwStepsDate','pwCycleDate','pwSleepDate'];
const pwDateButtons={};
let pwSelectedDateInput=null,pwVisibleYear=0,pwVisibleMonth=0;
const pwDatePopup=document.createElement('div');
pwDatePopup.id='pwDatePopup';
pwDatePopup.className='pw-date-popup';
pwDatePopup.hidden=true;
pwDatePopup.setAttribute('role','dialog');
pwDatePopup.setAttribute('aria-label','Выбрать дату');
pwDatePopup.innerHTML='<div class="pw-date-popup-header"><button type="button" data-pw-month="-1" aria-label="Предыдущий месяц">‹</button><strong id="pwDateMonthName"></strong><button type="button" data-pw-month="1" aria-label="Следующий месяц">›</button></div><div class="pw-date-weekdays" aria-hidden="true"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div><div class="pw-date-days" id="pwDateDays" role="group" aria-label="Дни месяца"></div><div class="pw-date-popup-footer"><button type="button" data-pw-pick-today>Сегодня</button><button type="button" data-pw-picker-close>Готово</button></div>';
const pwDialog=$('calendarSpaceDialog');
pwDialog.append(pwDatePopup);
function pwSyncDateButtons(){
 for(const id of pwDateInputs){
  const input=$(id),button=pwDateButtons[id];if(!input||!button)continue;
  button.textContent=dateOk(input.value)?new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(input.value+'T12:00:00')):'Выбрать дату';
 }
}
function pwCloseDatePopup(restoreFocus=true){
 const target=pwSelectedDateInput;
 pwDatePopup.hidden=true;
 pwSelectedDateInput=null;
 for(const button of Object.values(pwDateButtons))button.setAttribute('aria-expanded','false');
 if(restoreFocus&&target)pwDateButtons[target.id]?.focus({preventScroll:true});
}
function pwDrawDatePopup(){
 if(!pwSelectedDateInput)return;
 const displayed=new Date(pwVisibleYear,pwVisibleMonth,1,12);
 $('pwDateMonthName').textContent=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(displayed);
 const todayParts=today().split('-').map(Number),lastMonth=new Date(todayParts[0],todayParts[1]-1,1,12);
 pwDatePopup.querySelector('[data-pw-month="1"]').disabled=displayed>=lastMonth;
 pwDatePopup.querySelector('[data-pw-month="-1"]').disabled=pwVisibleYear<=1900&&pwVisibleMonth===0;
 const days=$('pwDateDays');days.replaceChildren();
 const offset=(displayed.getDay()+6)%7;
 for(let i=0;i<offset;i++){const blank=document.createElement('span');blank.setAttribute('aria-hidden','true');days.append(blank);}
 const total=new Date(pwVisibleYear,pwVisibleMonth+1,0).getDate();
 for(let i=1;i<=total;i++){
  const value=[pwVisibleYear,pad(pwVisibleMonth+1),pad(i)].join('-');
  const b=document.createElement('button');b.type='button';b.dataset.pwPickDate=value;b.textContent=String(i);
  b.disabled=value>today();b.setAttribute('aria-label',new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'}).format(new Date(value+'T12:00:00')));
  if(value===pwSelectedDateInput.value)b.setAttribute('aria-selected','true');
  if(value===today())b.classList.add('is-today');
  days.append(b);
 }
}
for(const id of pwDateInputs){
 const input=$(id);if(!input)continue;
 input.classList.add('pw-date-native');
 input.tabIndex=-1;
 const button=document.createElement('button');button.type='button';button.className='pw-date-open';
 button.id=id+'VelvetButton';input.parentElement.htmlFor=button.id;
 button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
 button.setAttribute('aria-label','Выбрать дату: '+input.parentElement.firstChild.textContent.trim());
 input.insertAdjacentElement('afterend',button);
 pwDateButtons[id]=button;
 button.addEventListener('click',()=>{
  if(pwSelectedDateInput===input&&!pwDatePopup.hidden){pwCloseDatePopup();return;}
  pwSelectedDateInput=input;
  const value=dateOk(input.value)?input.value:today();
  const parts=value.split('-').map(Number);pwVisibleYear=parts[0];pwVisibleMonth=parts[1]-1;
  pwDatePopup.hidden=false;
  for(const b of Object.values(pwDateButtons))b.setAttribute('aria-expanded',String(b===button));
  pwDrawDatePopup();
  pwDatePopup.querySelector('[data-pw-picker-close]').focus({preventScroll:true});
 });
 input.addEventListener('change',pwSyncDateButtons);
}
pwDatePopup.addEventListener('click',event=>{
 const target=event.target.closest('button');if(!target||!pwSelectedDateInput)return;
 if(target.hasAttribute('data-pw-picker-close')){pwCloseDatePopup();return;}
 if(target.dataset.pwMonth){
  const delta=Number(target.dataset.pwMonth);const d=new Date(pwVisibleYear,pwVisibleMonth+delta,1,12);
  pwVisibleYear=d.getFullYear();pwVisibleMonth=d.getMonth();pwDrawDatePopup();return;
 }
 const value=target.hasAttribute('data-pw-pick-today')?today():target.dataset.pwPickDate;
 if(!dateOk(value)||value>today())return;
 pwSelectedDateInput.value=value;
 pwSelectedDateInput.dispatchEvent(new Event('input',{bubbles:true}));
 pwSelectedDateInput.dispatchEvent(new Event('change',{bubbles:true}));
 pwSyncDateButtons();pwCloseDatePopup();
});
pwDialog.addEventListener('click',event=>{
 if(pwDatePopup.hidden||event.target.closest('#pwDatePopup,.pw-date-open'))return;
 pwCloseDatePopup(false);
});
pwDialog.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!pwDatePopup.hidden){event.stopPropagation();event.preventDefault();pwCloseDatePopup();}
});
function today(){return dateKey()}
function setInputDefaults(){
 for(const id of ['pwStepsDate','pwCycleDate','pwSleepDate']){
  const el=$(id);el.max=today();if(!el.value||el.value>today())el.value=today();
 }
 pwSyncDateButtons();
 if(!$('pwMedTime').value)$('pwMedTime').value='09:00';
 pwSyncTime();
}
/* Medication times: same Black Velvet controls, preserve native HH:MM storage. */
const pwTimeInput=$('pwMedTime'),pwTimeButton=document.createElement('button');
pwTimeInput.classList.add('pw-time-native');pwTimeInput.tabIndex=-1;
pwTimeButton.type='button';pwTimeButton.className='pw-time-open';
pwTimeButton.id='pwMedTimeVelvetButton';pwTimeInput.parentElement.htmlFor=pwTimeButton.id;
pwTimeButton.setAttribute('aria-haspopup','dialog');pwTimeButton.setAttribute('aria-expanded','false');
pwTimeButton.setAttribute('aria-label','Выбрать время приёма');
pwTimeInput.insertAdjacentElement('afterend',pwTimeButton);
const pwTimePopup=document.createElement('div');pwTimePopup.className='pw-time-popup';pwTimePopup.hidden=true;
pwTimePopup.id='pwTimePopup';pwTimePopup.setAttribute('role','dialog');pwTimePopup.setAttribute('aria-label','Время приёма лекарства');
pwTimePopup.innerHTML='<strong>Время приёма</strong><p>Укажите часы и минуты</p><div class="pw-time-fields"><label>Часы<input id="pwTimeHours" type="number" min="0" max="23" inputmode="numeric" maxlength="2"></label><label>Минуты<input id="pwTimeMinutes" type="number" min="0" max="59" inputmode="numeric" maxlength="2"></label></div><div class="pw-time-actions"><button type="button" data-pw-time-cancel>Отмена</button><button type="button" data-pw-time-confirm>Готово</button></div>';
$('calendarSpaceDialog').append(pwTimePopup);
const pwSyncTime=()=>{pwTimeButton.textContent=pwTimeInput.value||'Выбрать время'};
const pwCloseTime=(focus=true)=>{
 pwTimePopup.hidden=true;pwTimeButton.setAttribute('aria-expanded','false');
 if(focus)pwTimeButton.focus({preventScroll:true});
};
pwTimeButton.addEventListener('click',()=>{
 if(!pwTimePopup.hidden){pwCloseTime();return;}
 if(!pwDatePopup.hidden)pwCloseDatePopup(false);
 const [h,m]=(pwTimeInput.value||'09:00').split(':');
 $('pwTimeHours').value=String(Number(h));$('pwTimeMinutes').value=String(Number(m));
 pwTimePopup.hidden=false;pwTimeButton.setAttribute('aria-expanded','true');
 $('pwTimeHours').focus({preventScroll:true});
});
pwTimePopup.addEventListener('click',event=>{
 const button=event.target.closest('button');if(!button)return;
 if(button.hasAttribute('data-pw-time-cancel')){pwCloseTime();return;}
 if(button.hasAttribute('data-pw-time-confirm')){
  const h=Number($('pwTimeHours').value),m=Number($('pwTimeMinutes').value);
  if(!$('pwTimeHours').value||!$('pwTimeMinutes').value||!Number.isInteger(h)||!Number.isInteger(m)||h<0||h>23||m<0||m>59){
   $('pwTimeHours').focus({preventScroll:true});return;
  }
  pwTimeInput.value=pad(h)+':'+pad(m);
  pwTimeInput.dispatchEvent(new Event('change',{bubbles:true}));
  pwSyncTime();pwCloseTime();
 }
});
$('calendarSpaceDialog').addEventListener('click',event=>{
 if(!pwTimePopup.hidden&&!event.target.closest('#pwTimePopup,.pw-time-open'))pwCloseTime(false);
});
$('calendarSpaceDialog').addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!pwTimePopup.hidden){event.preventDefault();event.stopPropagation();pwCloseTime();}
});
pwTimeInput.addEventListener('change',pwSyncTime);
pwSyncTime();

/* iOS / browser native time wheel; pwMedTime remains saved as HH:MM. */
const CARE_TOOLS=new Set(['water','breath','eyes','steps','habit','harmony-settings']);
function setToolFocus(section,focused){
 const care=section==='care',active=Boolean(focused&&space===section);
 const element=document.activeElement;
 // A field must release the keyboard before the sheet changes height.
 if(element&&host.contains(element)&&element.matches('input,textarea,select'))element.blur();
 $(care?'pwCare':'pwHealth').classList.toggle('is-focused',active);
 $(care?'pwCareBack':'pwHealthBack').hidden=!active;
 const dialog=$('calendarSpaceDialog');
 dialog.dataset[care?'careFocus':'healthFocus']=String(active);
 if(care&&active)closeCareInfo();
 if(active)$('svCareScroll').scrollTop=0;
}
function resetTools(){
 endHarmonyDemo(false);stopHabitTimer();stopSession(false);careTool='';healthTool='';notice('');
 $('pwCareDetail').hidden=true;$('pwHealthDetail').hidden=true;
 host.querySelectorAll('[data-pw-panel]').forEach(el=>el.hidden=true);
 host.querySelectorAll('[data-pw-tool]').forEach(el=>el.setAttribute('aria-pressed','false'));
 $('pwCycleDetail').hidden=true;$('pwCycleOpen').setAttribute('aria-expanded','false');
 setToolFocus('care',false);setToolFocus('health',false);
}
function openSpace(view){
 endHarmonyDemo(false);closeCareInfo();careInfo.hidden=view!=='care';
 if(view==='care')$('calendarSpaceTitleHeading').textContent='Забота';
 if(view!=='care'&&view!=='health'){host.hidden=true;resetTools();space='';return;}
 if(space!==view){resetTools();lastWater=0;lastWaterDate='';}
 space=view;host.hidden=false;
 $('pwCare').hidden=view!=='care';$('pwHealth').hidden=view!=='health';
 setInputDefaults();state=load();render();
}
function resetSectionTools(section){
 const care=section==='care';if(care)stopHabitTimer();
 if(care)careTool='';else healthTool='';
 $(care?'pwCareDetail':'pwHealthDetail').hidden=true;
 setToolFocus(section,false);
 host.querySelectorAll('[data-pw-panel]').forEach(p=>{
  if(CARE_TOOLS.has(p.dataset.pwPanel)===care)p.hidden=true;
 });
 host.querySelectorAll('[data-pw-tool]').forEach(p=>{
  if(CARE_TOOLS.has(p.dataset.pwTool)===care)p.setAttribute('aria-pressed','false');
 });
}
function openTool(key){
 endHarmonyDemo(false);stopHabitTimer();if(session)stopSession(false);
 const care=CARE_TOOLS.has(key),section=care?'care':'health';
 if(care){
  $('pwCycleDetail').hidden=true;
  $('pwCycleOpen').setAttribute('aria-expanded','false');
 }
 const holder=$(care?'pwCareDetail':'pwHealthDetail');
 const active=(care?careTool:healthTool)===key;
 if(care)careTool=active?'':key;else healthTool=active?'':key;
 holder.hidden=active;
 host.querySelectorAll('[data-pw-panel]').forEach(p=>{
  if(CARE_TOOLS.has(p.dataset.pwPanel)===care)p.hidden=active||p.dataset.pwPanel!==key;
 });
 host.querySelectorAll('[data-pw-tool]').forEach(p=>{
  if(CARE_TOOLS.has(p.dataset.pwTool)===care)
   p.setAttribute('aria-pressed',String(!active&&p.dataset.pwTool===key));
 });
 setToolFocus(section,!active);
 if(!active)$(care?'pwCareBack':'pwHealthBack').focus({preventScroll:true});
 if(!active&&care&&key==='steps')fillSteps();
 if(!active&&key==='harmony-settings')mountHarmonySettings();
 if(!active&&key==='habit')renderHabit();
 if(!active)notice('');
}
const eyeStages=[
 {seconds:20,name:'Посмотрите вдаль',tip:'На предмет примерно в шести метрах или дальше.'},
 {seconds:15,name:'Поморгайте спокойно',tip:'Несколько мягких морганий, без усилий.'},
 {seconds:25,name:'Близко и далеко',tip:'Неспешно переведите взгляд с близкого предмета вдаль.'}
];
const clock=n=>{const sec=Math.max(0,Math.ceil(n));return pad(Math.floor(sec/60))+':'+pad(sec%60)};
function stopSession(done=false){
 clearInterval(timer);timer=0;
 const old=session;session=null;
 if(!old)return;
 if(old.kind==='breath'){
  $('pwBreathRing').className='pw-breath-ring is-preview';
  $('pwBreathDuration').disabled=false;
  host.querySelectorAll('[data-pw-duration]').forEach(button=>button.disabled=false);
  $('pwBreathStart').textContent='Начать';$('pwBreathStop').hidden=true;
  $('pwBreathStage').textContent=done?'Пауза завершена':'Вдох — 4 сек. · выдох — 6 сек.';
  $('pwBreathClock').textContent=done?'00:00':clock(Number($('pwBreathDuration').value)*60);
 }else{
  $('pwEye').classList.remove('is-running');
  $('pwEyeStart').textContent='Начать';$('pwEyeStop').hidden=true;
  $('pwEyeClock').textContent=done?'00:00':'01:00';
  $('pwEyeStage').textContent=done?'Пауза завершена':eyeStages[0].name;
  $('pwEyeTip').textContent=done?'Можно возвращаться к делам.':eyeStages[0].tip;
 }
 if(done){
  if(save(d=>{
   const day=today(),prev=d.sessions[day]||{breath:0,eyes:0};
   d.sessions[day]={...prev,[old.kind]:(Number(prev[old.kind])||0)+1};
  })){renderHarmony();notice('Готово. Пауза отмечена на сегодня.');}
 }
}
function startSession(kind){
 if(session&&session.kind!==kind)stopSession();
 const isBreath=kind==='breath',button=$(isBreath?'pwBreathStart':'pwEyeStart');
 if(session){
  session.paused=!session.paused;session.last=performance.now();
  button.textContent=session.paused?'Продолжить':'Пауза';
  clearInterval(timer);timer=0;
  if(session.paused){
   // Keep the current breathing animation frame instead of shrinking the pearl.
   if(isBreath)$('pwBreathRing').classList.add('is-paused');
   else $('pwEye').classList.remove('is-running');
  }else{
   if(isBreath)$('pwBreathRing').classList.remove('is-paused');
   else $('pwEye').classList.add('is-running');
   tick();timer=setInterval(tick,250);
  }
  return;
 }
 session={kind,elapsed:0,total:isBreath?Number($('pwBreathDuration').value)*60:60,paused:false,last:performance.now()};
 button.textContent='Пауза';$(isBreath?'pwBreathStop':'pwEyeStop').hidden=false;
 if(isBreath){
  $('pwBreathDuration').disabled=true;
  host.querySelectorAll('[data-pw-duration]').forEach(button=>button.disabled=true);
 }
 else $('pwEye').classList.add('is-running');
 tick();
 timer=setInterval(tick,250);
}
function tick(){
 if(!session||session.paused)return;
 const now=performance.now();
 session.elapsed+=Math.max(0,Math.min(1,(now-session.last)/1000));session.last=now;
 if(session.elapsed>=session.total){stopSession(true);return;}
 const remain=clock(session.total-session.elapsed);
 if(session.kind==='breath'){
  const inhale=session.elapsed%10<4,ring=$('pwBreathRing');
  // CSS owns the whole 4s/6s cycle; the timer only labels the current phase.
  if(!ring.classList.contains('is-active'))ring.className='pw-breath-ring is-active';
  const stage=inhale?'Плавный вдох':'Спокойный выдох';
  if($('pwBreathStage').textContent!==stage)$('pwBreathStage').textContent=stage;
  if($('pwBreathClock').textContent!==remain)$('pwBreathClock').textContent=remain;
 }else{
  let elapsed=session.elapsed,index=0;
  while(index<eyeStages.length-1&&elapsed>=eyeStages[index].seconds){elapsed-=eyeStages[index].seconds;index++;}
  if($('pwEyeStage').textContent!==eyeStages[index].name)
   $('pwEyeStage').textContent=eyeStages[index].name;
  if($('pwEyeTip').textContent!==eyeStages[index].tip)
   $('pwEyeTip').textContent=eyeStages[index].tip;
  if($('pwEyeClock').textContent!==remain)$('pwEyeClock').textContent=remain;
 }
}
function renderWater(){
 const ml=Math.max(0,Number(state.water[today()])||0);
 $('pwWaterValue').textContent=format(ml)+' мл';
 $('pwWaterGoalText').textContent=state.waterGoal?'Цель: '+format(state.waterGoal)+' мл':'Цель не задана';
 const pct=state.waterGoal?Math.min(100,Math.round(ml/state.waterGoal*100)):0;
 // Animate the fill only on a real water/goal change; no continuous repaint.
 $('pwWaterFill').setAttribute('y',String(Math.round(150-150*pct/100)));
 $('pwWaterFigureCaption').textContent=state.waterGoal?pct+'% от личной цели':'Задайте цель для индикатора';
 $('pwWaterProgress').style.width=pct+'%';
 $('pwWaterProgress').parentElement.setAttribute('aria-valuenow',String(pct));
 if(document.activeElement!==$('pwWaterGoalInput'))$('pwWaterGoalInput').value=state.waterGoal||'';
 $('pwWaterUndo').disabled=lastWater<=0||lastWaterDate!==today();
 renderWaterInsights(ml);renderHarmony();
}
/* Explain only the user's own entries. No assumed drinking amount, diagnosis
   or invented 2L target; absent days are missing observations, not zero intake. */
function renderWaterInsights(ml){
 const goal=state.waterGoal;
 let advice;
 if(!goal){
  advice=ml>0
   ?'Вы отметили '+format(ml)+' мл. Это только внесённые напитки, а не вся выпитая за день жидкость. Личную цель можно задать по желанию.'
   :'Начните с записи напитков, когда вам удобно. Личная цель необязательна — универсальной нормы «2 литра для всех» нет.';
 }else if(!ml){
  advice='У вас задан личный ориентир '+format(goal)+' мл. Сегодня записей пока нет — это не означает, что вы ничего не пили.';
 }else if(ml>=goal){
  advice='По вашим записям личная цель достигнута. Не нужно пить сверх желания ради цифры в приложении.';
 }else{
  advice='По записям пока не достигнут ваш личный ориентир. Проверьте, все ли напитки внесены: неполный дневник не показывает обезвоживание.';
 }
 $('pwWaterAdvice').textContent=advice;
 const recorded=[];
 for(let offset=0;offset<7;offset++){
  const day=new Date();day.setHours(12,0,0,0);day.setDate(day.getDate()-offset);
  const amount=Number(state.water[dateKey(day)]);
  if(Number.isFinite(amount)&&amount>0)recorded.push(Math.min(20000,amount));
 }
 $('pwWaterWeek').textContent=recorded.length>=3
  ?'За последние 7 дней есть записи за '+recorded.length+' дн. Среднее по дням с записями — '+format(Math.round(recorded.reduce((sum,n)=>sum+n,0)/recorded.length))+' мл. Пропуски в среднее не включены.'
  :recorded.length
   ?'За последние 7 дней записи есть за '+recorded.length+' дн. Для обзора привычек пока мало данных; пропуски не считаю нулём.'
   :'За последнюю неделю записей нет. Это не означает отсутствие питья.';
}
function updateWater(amount){
 if(!Number.isInteger(amount))return;
 const day=today(),previous=Math.max(0,Math.min(20000,Number(state.water[day])||0));
 // Undo only the amount actually recorded, even near the daily storage limit.
 const next=Math.max(0,Math.min(20000,previous+amount));
 if(next===previous){notice('Значение воды не изменилось.');return;}
 if(save(d=>{d.water[day]=next;})){
  lastWater=amount>0?next-previous:0;
  lastWaterDate=amount>0?day:'';
  renderWater();notice(amount>0?'Вода добавлена.':'Последнее добавление отменено.');
 }
}
function saveGoal(){
 const raw=$('pwWaterGoalInput').value.trim(),goal=raw?Number(raw):0;
 if(!Number.isInteger(goal)||goal<0||(goal>0&&goal<250)||goal>6000){notice('Цель: от 250 до 6000 мл или пустое поле.');return;}
 if(save(d=>d.waterGoal=goal)){renderWater();notice('Личная цель сохранена.');}
}
function getStep(date){return window.SEYVEO_SPACES?.stepsFor?.(date)||null;}
function stepCount(item){if(!item)return null;const digits=String(item.title||'').replace(/\s+/g,'');return /^\d{1,6}$/.test(digits)?Number(digits):null;}
function renderSteps(){
 const entry=getStep(today()),count=stepCount(entry);
 $('pwStepsValue').textContent=count===null?(entry?.title||'—'):format(count);
 $('pwStepsSource').textContent=entry?'Ручная запись':'Сегодня нет записи';
 const days=$('pwStepsWeek');days.replaceChildren();
 for(let age=6;age>=0;age--){
  const date=new Date();date.setHours(12,0,0,0);date.setDate(date.getDate()-age);
  const ymd=dateKey(date),value=stepCount(getStep(ymd));
  const cell=text('span',value===null?'—':value>=1000?(value/1000).toFixed(1).replace('.',',')+'к':String(value),'pw-week-item');
  cell.title=stamp(ymd)+': '+(value===null?'нет числовой записи':format(value)+' шагов');
  cell.append(text('small',new Intl.DateTimeFormat('ru-RU',{weekday:'short'}).format(date)));
  days.append(cell);
 }
 renderHarmony();
}
function fillSteps(){const entry=getStep($('pwStepsDate').value),n=stepCount(entry);$('pwStepsInput').value=n===null?'':String(n);}
function renderMeds(){
 const rows=$('pwMedList');rows.replaceChildren();
 const meds=state.medications.filter(row=>row&&typeof row.name==='string').slice().sort((a,b)=>String(a.time||'').localeCompare(String(b.time||'')));
 const completed=meds.filter(row=>state.medLogs[row.id+'|'+today()]==='taken').length;
 $('pwCardmeds').textContent=meds.length?completed+' из '+meds.length+' отмечено':'Пока нет записей';
 if(!meds.length)rows.append(text('p','Пока нет записанных назначений.','pw-empty'));
 for(const row of meds){
  const wrap=document.createElement('article');wrap.className='pw-list-row';
  const info=document.createElement('div');
  info.append(text('strong',(row.time||'—')+' · '+row.name),text('small',row.dose||''));
  const done=state.medLogs[row.id+'|'+today()]==='taken';
  const buttons=document.createElement('div');buttons.className='pw-row-actions';
  const take=text('button',done?'✓ Принято':'Отметить приём');
  take.type='button';take.dataset.pwTaken=row.id;
  take.classList.add('pw-taken');
  take.setAttribute('aria-pressed',String(done));
  take.setAttribute('aria-label',done?'Снять отметку о приёме: '+row.name:'Отметить приём: '+row.name);
  take.title=done?'Нажмите, чтобы исправить ошибочную отметку':'';
  const del=text('button','Удалить');del.type='button';del.dataset.pwDelMed=row.id;
  buttons.append(take,del);wrap.append(info,buttons);rows.append(wrap);
 }
}
function renderSleep(){
 const rows=$('pwSleepList');rows.replaceChildren();
 const data=state.sleep.filter(r=>r&&dateOk(r.date)).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50);
 // A quick glance at the last entered night, never a guessed measurement.
 $('pwCardsleep').textContent=data.length?String(data[0].hours).replace('.',',')+' ч · '+stamp(data[0].date):'Пока нет записей';
 if(!data.length){rows.append(text('p','Добавьте первую запись сна.','pw-empty'));return;}
 const names={good:'Хорошо',normal:'Обычно',poor:'Беспокойно'};
 for(const row of data){
  const wrap=document.createElement('article');wrap.className='pw-list-row';
  const info=document.createElement('div');
  info.append(text('strong',stamp(row.date)+' · '+row.hours+' ч'),text('small',names[row.quality]||'Обычно'));
  const remove=text('button','Удалить');remove.type='button';remove.dataset.pwDelSleep=row.id;
  wrap.append(info,remove);rows.append(wrap);
 }
}
function renderCycle(){
 $('pwCycleConsent').hidden=state.cycleEnabled;
 $('pwCycleBody').hidden=!state.cycleEnabled;
 if(!state.cycleEnabled)return;
 $('pwCycleLength').value=state.cycleLength;
 const dates=state.cycles.filter(r=>r&&dateOk(r.date)).slice().sort((a,b)=>b.date.localeCompare(a.date));
 let next='—';
 if(dates.length){
  const d=new Date(dates[0].date+'T12:00:00');d.setDate(d.getDate()+state.cycleLength);
  next=stamp(dateKey(d));
 }
 $('pwCycleNext').textContent=next;
 const list=$('pwCycleList');list.replaceChildren();
 if(!dates.length)list.append(text('p','Начните с даты последнего цикла.','pw-empty'));
 for(const row of dates.slice(0,40)){
  const item=document.createElement('article');item.className='pw-list-row';
  item.append(text('strong',stamp(row.date)));
  const del=text('button','Удалить');del.type='button';del.dataset.pwDelCycle=row.id;
  item.append(del);list.append(item);
 }
}

/* SEYVEO Harmony: selected daily habits, independent of health assessments. */
const HARMONY_KEY='seyveo-harmony-v1';
const HABITS=Object.freeze({
 water:{label:'Вода',unit:'мл',max:6000,goal:0,icon:'water'},
 steps:{label:'Шаги',unit:'',max:200000,goal:0,icon:'steps'},
 breath:{label:'Дыхание',unit:'практик',max:20,goal:1,icon:'breath'},
 eyes:{label:'Отдых для глаз',unit:'пауз',max:30,goal:1,icon:'eyes'},
 sleep:{label:'Сон',unit:'ч',max:24,goal:0,icon:'sleep',note:'По записи сна в разделе «Здоровье».'},
 stretch:{label:'Разминка',unit:'мин',max:1440,goal:0,icon:'stretch'},
 outdoors:{label:'Свежий воздух',unit:'мин',max:1440,goal:0,icon:'outdoors'},
 meditation:{label:'Медитация',unit:'мин',max:1440,goal:0,icon:'meditation'},
 digital:{label:'Цифровой отдых',unit:'мин',max:1440,goal:0,icon:'digital'},
 morning:{label:'Утренний ритуал',unit:'',max:1,goal:1,icon:'morning'},
 reading:{label:'Чтение',unit:'мин',max:1440,goal:0,icon:'reading'},
 gratitude:{label:'Благодарность',unit:'',max:1,goal:1,icon:'gratitude'}
});
const NATIVE_HABITS=new Set(['water','steps','breath','eyes']);
const HABIT_COPY=Object.freeze({water:'Личная цель по воде',steps:'Ежедневная активность',breath:'Минуты спокойствия',eyes:'Перерывы от экрана',sleep:'Режим отдыха',stretch:'Лёгкие упражнения в комфортном темпе',outdoors:'Прогулка на улице',meditation:'Время наедине с собой',digital:'Время без телефона',morning:'Спокойное начало дня',reading:'Время для любимой книги',gratitude:'Запишите хороший момент дня'});
const TIMED_HABITS=new Set(['stretch','outdoors','meditation','digital','reading']);
const HABIT_PRESETS={stretch:[2,5,10],outdoors:[5,15,30],meditation:[1,5,10],digital:[5,15,30],reading:[5,15,30]};
let harmonyHabit='',harmonyReturnSlot=0,harmonyShownDay='',harmonyWasComplete=false;
const harmonyDemo={active:false,percent:0,timer:0,complete:false};
function harmonyIcon(key){
 const native=icon(key);if(native)return native;
 const paths={stretch:'M16 5a2 2 0 1 0 0 .1M7 11l9 3 9-3M16 14v7m0 0-5 7m5-7 5 7',outdoors:'M16 3 6 16h6L5 24h22l-7-8h6ZM16 24v5',meditation:'M16 6a3 3 0 1 0 0 .1M16 12l-5 7-6 4m11-11 5 7 6 4M10 26h12',digital:'M9 4h14v24H9zM13 24h6M5 5l22 22',morning:'M4 24h24M9 20a7 7 0 0 1 14 0M16 4v5M5 11l4 4m18-4-4 4',reading:'M16 8C12 4 7 4 3 6v20c5-2 9-2 13 1 4-3 8-3 13-1V6c-4-2-9-2-13 2v19',gratitude:'M16 27S4 20 4 12a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 8-12 15-12 15Z'};
 return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="'+(paths[key]||paths.gratitude)+'"/></svg>';
}
function readHarmony(){
 let raw={};try{raw=JSON.parse(localStorage.getItem(HARMONY_KEY)||'{}')||{}}catch{}
 const saved=Array.isArray(raw.slots)?[...new Set(raw.slots.filter(k=>Object.prototype.hasOwnProperty.call(HABITS,k)))].slice(0,12):[];
 const slots=saved.length?saved:['water','steps','breath','eyes'];
 const goals={};for(const [k,h] of Object.entries(HABITS)){const v=raw.goals?.[k];goals[k]=typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=h.max?v:h.goal}
 return {slots,goals,logs:raw.logs&&typeof raw.logs==='object'&&!Array.isArray(raw.logs)?raw.logs:{},sound:raw.sound===true,moments:raw.moments&&typeof raw.moments==='object'&&!Array.isArray(raw.moments)?raw.moments:{}};
}
function writeHarmony(change){try{const h=readHarmony();change(h);localStorage.setItem(HARMONY_KEY,JSON.stringify(h));return true}catch{notice('Не удалось сохранить личные цели.');return false}}
function habitReading(key,h){
 const meta=HABITS[key],date=today();let value=null,goal=key==='water'?state.waterGoal:h.goals[key];
 if(key==='water')value=Number(state.water[date])||0;
 else if(key==='steps')value=stepCount(getStep(date));
 else if(key==='breath'||key==='eyes')value=Number(state.sessions[date]?.[key])||0;
 else if(key==='sleep'){const row=state.sleep.find(x=>x?.date===date);value=row&&Number.isFinite(Number(row.hours))?Number(row.hours):null}
 else {const v=h.logs[date]?.[key];value=typeof v==='number'&&Number.isFinite(v)?v:null}
 const ratio=goal>0?Math.max(0,Math.min(1,(value||0)/goal)):0;
 return {value,goal,ratio,meta};
}
function harmonyTone(){
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;const ctx=new Audio();ctx.resume().then(()=>{[523.25,659.25,783.99].forEach((hz,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.12;o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.035,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.48);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.5)});setTimeout(()=>ctx.close().catch(()=>{}),1000)}).catch(()=>ctx.close().catch(()=>{}))}catch{}
}

/* Equal-angle annular sectors, no fixed four-slot geometry. */
const PWH_SVG='http://www.w3.org/2000/svg';
function harmonyPoint(radius,angle){const a=angle*Math.PI/180;return [160+radius*Math.cos(a),160+radius*Math.sin(a)].map(v=>Math.round(v*1000)/1000)}
function harmonyArc(radius,from,to){const a=harmonyPoint(radius,from),b=harmonyPoint(radius,to);return 'M'+a.join(' ')+' A'+radius+' '+radius+' 0 '+(to-from>180?1:0)+' 1 '+b.join(' ')}
function harmonySector(n,i){
 const step=360/n,center=-90-step/2+i*step,gap=n===1?.01:0,from=center-step/2+gap,to=center+step/2-gap;
 const inner=27,outer=145.5,innerEnd=harmonyPoint(inner,to),innerStart=harmonyPoint(inner,from);
 const path=harmonyArc(outer,from,to)+' L'+innerEnd.join(' ')+' A'+inner+' '+inner+' 0 '+(to-from>180?1:0)+' 0 '+innerStart.join(' ')+' Z';
 const arc=harmonyArc(150,from+Math.min(1.2,step*.04),to-Math.min(1.2,step*.04));
 const sweep=harmonyArc((inner+outer)/2,from,to);
 const seam='M'+harmonyPoint(inner,to).join(' ')+' L'+harmonyPoint(outer,to).join(' ');
 const labelAngle=n===1?-90:center,[cx,cy]=harmonyPoint(n>=5?103:94,labelAngle),rad=center*Math.PI/180;
 return {path,arc,sweep,seam,sweepWidth:outer-inner,cx,cy,dx:Math.cos(rad),dy:Math.sin(rad)};
}
function mountHarmonyLayout(slots){
 const flower=$('pwHarmonyFlower'),svg=$('pwHarmonySectors'),seams=$('pwHarmonySeams'),arcs=$('pwHarmonyOuterArcs'),leaves=$('pwHarmonyLeaves'),list=$('pwHarmonyOverviewList'),key=slots.join('|'),n=slots.length;
 if(flower.dataset.layout===key)return;
 flower.dataset.layout=key;flower.dataset.count=String(n);flower.classList.toggle('is-dense',n>=5);
 svg.replaceChildren();seams.replaceChildren();arcs.replaceChildren();leaves.replaceChildren();list.replaceChildren();flower.style.setProperty('--pwh-turn','0deg');flower.style.setProperty('--pwh-release','0');$('pwHarmonyOverview').hidden=false;
 slots.forEach((habit,i)=>{
  const geometry=harmonySector(n,i),g=document.createElementNS(PWH_SVG,'g');g.setAttribute('class','pw-harmony-petal');g.dataset.pwhArt=String(i);
  g.style.setProperty('--pwh-dx',String(geometry.dx));g.style.setProperty('--pwh-dy',String(geometry.dy));
  function path(d,cls,attrs){const p=document.createElementNS(PWH_SVG,'path');p.setAttribute('d',d);if(cls)p.setAttribute('class',cls);for(const [k,v] of Object.entries(attrs||{}))p.setAttribute(k,v);g.append(p);return p}
  path(geometry.path,'pw-harmony-shape',{fill:'url(#pwhPearl)','stroke-linejoin':'round'});
  if(n>1){const edge=document.createElementNS(PWH_SVG,'path');edge.setAttribute('d',geometry.seam);edge.setAttribute('class','pw-harmony-seam');edge.dataset.pwhSeam=String(i);seams.append(edge)}
  path(geometry.sweep,'pw-harmony-sweep',{fill:'none',stroke:'#216d68','stroke-width':String(geometry.sweepWidth),pathLength:'100','stroke-linecap':'butt'});
  const rim=document.createElementNS(PWH_SVG,'path');rim.setAttribute('d',geometry.arc);rim.setAttribute('class','pw-harmony-rim-progress');rim.setAttribute('pathLength','100');rim.dataset.pwhRim=String(i);arcs.append(rim);
  svg.append(g);
  const b=document.createElement('button');b.type='button';b.className='pw-harmony-leaf';b.dataset.pwhSlot=String(i);
  b.style.setProperty('--pwh-x',(geometry.cx/3.2)+'%');b.style.setProperty('--pwh-y',(geometry.cy/3.2)+'%');b.style.setProperty('--pwh-dx',String(geometry.dx));b.style.setProperty('--pwh-dy',String(geometry.dy));
  b.innerHTML='<span class="pw-harmony-leaf-icon"></span><strong></strong><span class="pw-harmony-value"></span><small></small>';leaves.append(b);
  {const row=document.createElement('button');row.type='button';row.className='pw-harmony-overview-row';row.dataset.pwhSlot=String(i);row.dataset.pwhOverview=String(i);row.innerHTML='<span class="pw-overview-icon"></span><span class="pw-overview-copy"><strong></strong><small></small></span><span class="pw-overview-percent"></span>';list.append(row)}
 });
}

/* Preview is a read-only view over the same renderer. No storage writes. */
function demoRatio(percent,n,i){return Math.max(0,Math.min(1,percent*n/100-i))}
function pauseHarmonyDemo(){clearInterval(harmonyDemo.timer);harmonyDemo.timer=0;$('pwDemoPlay').textContent='Воспроизвести'}
function setHarmonyDemo(percent){if(!harmonyDemo.active)return;harmonyDemo.percent=Math.max(0,Math.min(100,Number(percent)||0));$('pwDemoRange').value=String(Math.round(harmonyDemo.percent));$('pwDemoValue').textContent=Math.round(harmonyDemo.percent)+' %';renderHarmony();}
function startHarmonyDemo(){
 if(space!=='care'||$('pwCare').classList.contains('is-focused'))return;
 pauseHarmonyDemo();harmonyDemo.active=true;harmonyDemo.complete=false;
 $('pwHarmonyDemo').hidden=false;$('pwCare').classList.add('is-demo');
 setHarmonyDemo(0);
}
function endHarmonyDemo(restore=true){
 if(!harmonyDemo.active)return;
 pauseHarmonyDemo();harmonyDemo.active=false;harmonyDemo.complete=false;harmonyDemo.percent=0;
 $('pwHarmonyDemo').hidden=true;$('pwCare').classList.remove('is-demo');$('pwHarmonyChoose').disabled=false;$('pwHarmonyOverviewList').querySelectorAll('button').forEach(b=>b.disabled=false);
 $('pwHarmonyFlower').classList.remove('is-celebrating');
 if(restore)renderHarmony();
}
$('pwDemoRange').addEventListener('input',e=>{pauseHarmonyDemo();setHarmonyDemo(e.target.value)});
$('pwDemoReset').addEventListener('click',()=>{pauseHarmonyDemo();setHarmonyDemo(0)});
$('pwDemoExit').addEventListener('click',()=>{endHarmonyDemo();careInfo.focus({preventScroll:true})});
$('pwDemoPrev').addEventListener('click',()=>{pauseHarmonyDemo();const n=readHarmony().slots.length,k=Math.ceil(harmonyDemo.percent*n/100-1e-8)-1;setHarmonyDemo(Math.max(0,k)*100/n)});
$('pwDemoNext').addEventListener('click',()=>{pauseHarmonyDemo();const n=readHarmony().slots.length,k=Math.floor(harmonyDemo.percent*n/100+1e-8)+1;setHarmonyDemo(Math.min(n,k)*100/n)});
$('pwDemoPlay').addEventListener('click',()=>{
 if(!harmonyDemo.active)return;
 if(harmonyDemo.timer){pauseHarmonyDemo();return}
 if(harmonyDemo.percent>=100)setHarmonyDemo(0);
 $('pwDemoPlay').textContent='Пауза';
 harmonyDemo.timer=setInterval(()=>{if(!harmonyDemo.active||space!=='care'||document.hidden){pauseHarmonyDemo();return}setHarmonyDemo(harmonyDemo.percent+2);if(harmonyDemo.percent>=100)pauseHarmonyDemo()},300);
});
function renderHarmony(celebrate=false){
 if(space!=='care')return;
 const h=readHarmony(),date=today(),flower=$('pwHarmonyFlower');if(!flower||$('pwCare').classList.contains('is-focused'))return;
 mountHarmonyLayout(h.slots);
 if(celebrate)void flower.offsetWidth;
 $('pwHarmonyDate').textContent=new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
 let sum=0,configured=0,finished=0;
 h.slots.forEach((key,i)=>{
  const reading=habitReading(key,h),{value,meta}=reading,goal=harmonyDemo.active?1:reading.goal,ratio=harmonyDemo.active?demoRatio(harmonyDemo.percent,h.slots.length,i):reading.ratio;sum+=ratio;if(goal>0)configured++;if(goal>0&&ratio>=1)finished++;
  const b=flower.querySelector('[data-pwh-slot="'+i+'"]'),art=flower.querySelector('[data-pwh-art="'+i+'"]');
  b.querySelector('.pw-harmony-leaf-icon').innerHTML=harmonyIcon(meta.icon);
  b.querySelector('strong').textContent=meta.label;
  b.querySelector('.pw-harmony-value').textContent=value===null?'—':meta.max===1?(value>=1?'Готово':'—'):format(value)+(meta.unit?' '+meta.unit:'');
  const goalUnit=key==='breath'?(goal===1?'практики':goal<5?'практик':'практик'):key==='eyes'?(goal===1?'паузы':'пауз'):meta.unit;
  const valueUnit=key==='breath'?(value===1?'практика':value>=2&&value<=4?'практики':'практик'):key==='eyes'?(value===1?'пауза':value>=2&&value<=4?'паузы':'пауз'):meta.unit;
  if(value!==null&&meta.max!==1)b.querySelector('.pw-harmony-value').textContent=format(value)+(valueUnit?' '+valueUnit:'');
  b.querySelector('small').textContent=goal<=0?'Задать цель':ratio>=1?'Выполнено':'из '+format(goal)+(goalUnit?' '+goalUnit:'');
  if(harmonyDemo.active){b.querySelector('.pw-harmony-value').textContent=Math.round(ratio*100)+' %';b.querySelector('small').textContent=ratio>=1?'Демо · готово':'Демо'}
  b.setAttribute('aria-label',meta.label+': '+b.querySelector('.pw-harmony-value').textContent+', '+b.querySelector('small').textContent);
  const done=goal>0&&ratio>=1;
  b.classList.toggle('is-done',done);b.tabIndex=0;b.removeAttribute('aria-hidden');b.disabled=false;
  art.style.setProperty('--pwh-open',String(1-ratio));art.style.setProperty('--pwh-fill',String(ratio));art.querySelector('.pw-harmony-sweep').style.strokeDasharray=(ratio*100)+' 100';const rim=flower.querySelector('[data-pwh-rim="'+i+'"]');rim.style.strokeDasharray=(ratio*100)+' 100';rim.style.opacity=ratio>0?'1':'0';b.style.setProperty('--pwh-open',String(1-ratio));
  art.classList.toggle('is-merged',done);
  const seam=flower.querySelector('[data-pwh-seam="'+i+'"]');if(seam){seam.style.setProperty('--pwh-gap',String(1-ratio));seam.style.opacity=String(1-ratio);}
  const row=$('pwHarmonyOverviewList').querySelector('[data-pwh-overview="'+i+'"]');if(row){row.querySelector('.pw-overview-icon').innerHTML=harmonyIcon(meta.icon);row.querySelector('strong').textContent=meta.label;row.querySelector('small').textContent=b.querySelector('.pw-harmony-value').textContent+' · '+b.querySelector('small').textContent;row.querySelector('.pw-overview-percent').textContent=goal<=0?'—':ratio>=1?'✓':Math.round(ratio*100)+'%';row.classList.toggle('is-done',goal>0&&ratio>=1)}
 });
 const n=h.slots.length,complete=finished===n,percent=Math.round(sum/n*100);
 // Completed sectors retain their material; seams close instead of removing petals.
 flower.style.setProperty('--pwh-turn','0deg');
 flower.style.setProperty('--pwh-release',String(finished/n));
 flower.style.setProperty('--pwh-unify',String(sum/n));
 $('pwHarmonyOverviewTitle').textContent='Все направления · '+finished+' / '+n;
 $('pwHarmonyActiveCount').textContent=n+(n===1?' цель активна':n>=2&&n<=4?' цели активны':' целей активны');
 $('pwHarmonyPercent').textContent=configured===n?percent+' %':finished+' / '+n;
 $('pwHarmonyProgressLabel').textContent=configured===n?'Общий прогресс':'Выполнено целей';
 const miniRatio=configured===n?sum/n:finished/n;
 $('pwHarmonyMiniProgress').style.strokeDasharray=(miniRatio*100)+' 100';
 $('pwHarmonyMiniProgress').style.opacity=miniRatio>0?'1':'0';
 $('pwHarmonyStatus').textContent=complete?'Гармония дня':configured<n?'Личные цели':percent>0?'В своём ритме':'Новый день';
 $('pwHarmonyStatusDetail').textContent=complete?'Все цели выполнены':configured<n?'Настройте цели':percent>0?'Забота о себе':'Начните с малого';
 $('pwHarmonyRing').style.strokeDasharray='100 100';
 const visible=!$('pwCare').classList.contains('is-focused');
 flower.classList.toggle('is-complete',complete&&visible);

 flower.querySelectorAll('.pw-harmony-leaf').forEach(b=>{b.disabled=complete||harmonyDemo.active;b.tabIndex=b.disabled?-1:0;if(complete)b.setAttribute('aria-hidden','true');else b.removeAttribute('aria-hidden')});
 $('pwHarmonyOverviewList').querySelectorAll('button').forEach(b=>b.disabled=harmonyDemo.active);
 $('pwHarmonyChoose').disabled=harmonyDemo.active;
 if(harmonyDemo.active){
  $('pwHarmonyProgressLabel').textContent='Демо · общий прогресс';$('pwHarmonyStatus').textContent=complete?'Пробуждение':'Демонстрация';$('pwHarmonyStatusDetail').textContent=complete?'Все лепестки слиты':'Только визуальный тест';
  if(complete&&!harmonyDemo.complete){flower.classList.remove('is-celebrating');void flower.offsetWidth;flower.classList.add('is-celebrating')}
  if(!complete)flower.classList.remove('is-celebrating');harmonyDemo.complete=complete;return;
 }
 if(visible){if(harmonyShownDay!==date){harmonyShownDay=date;harmonyWasComplete=false}
  if(complete&&!harmonyWasComplete){flower.classList.remove('is-celebrating');void flower.offsetWidth;flower.classList.add('is-celebrating');if(celebrate&&h.sound)harmonyTone()}
  if(!complete)flower.classList.remove('is-celebrating');harmonyWasComplete=complete;
 }
}

let harmonyDraft=null,habitStarted=0,habitElapsed=0,habitTimerId=0,habitTimerDay='';
function mountHarmonySettings(){
 const h=readHarmony(),list=$('pwHarmonyOptions');list.replaceChildren();$('pwHarmonySound').checked=h.sound;
 harmonyDraft={slots:h.slots.slice(),goals:{...h.goals,water:state.waterGoal}};
 const grid=text('div','','pw-habit-library');grid.setAttribute('role','group');grid.setAttribute('aria-label','Выбор направлений');list.append(grid);
 const count=text('p','','pw-library-count');count.setAttribute('aria-live','polite');list.append(count);
 const heading=text('h3','Личные цели','pw-library-subtitle');list.append(heading);
 const fields=text('div','','pw-library-fields');list.append(fields);
 const tiles=new Map();
 for(const [key,meta] of Object.entries(HABITS)){
  const card=text('button','','pw-library-tile');card.type='button';
  card.innerHTML='<span class="pw-library-check" aria-hidden="true"></span><span class="pw-library-icon">'+harmonyIcon(meta.icon)+'</span>';
  card.append(text('strong',meta.label),text('small',HABIT_COPY[key]));
  card.addEventListener('click',()=>{
   const slots=harmonyDraft.slots;
   if(slots.includes(key))harmonyDraft.slots=slots.filter(k=>k!==key);
   else if(slots.length<12)slots.push(key);
   notice('');paint();
  });
  tiles.set(key,card);grid.append(card);
 }
 function paint(){
  const {slots,goals}=harmonyDraft;
  for(const [key,button] of tiles){const active=slots.includes(key);button.setAttribute('aria-pressed',String(active));button.querySelector('.pw-library-check').textContent=active?'✓':''}
  count.textContent='Выбрано '+slots.length+' из 12';fields.replaceChildren();
  $('pwHarmonyForm').querySelector('[type=submit]').disabled=slots.length<1||slots.length>12;
  for(const key of slots){
   const meta=HABITS[key],row=text('div','','pw-library-goal'),copy=text('div','','pw-library-goal-copy');
   const pict=text('span','','pw-library-goal-icon');pict.innerHTML=harmonyIcon(meta.icon);copy.append(pict,text('strong',meta.label));row.append(copy);
   const label=text('label',meta.max===1?'Отметка за день':meta.unit||'шагов','pw-library-target');
   const input=document.createElement('input');input.type='number';input.inputMode=key==='sleep'?'decimal':'numeric';input.min='0';input.max=String(meta.max);input.step=key==='sleep'?'.5':'1';input.value=goals[key]||'';input.placeholder='Не задана';
   input.setAttribute('aria-label','Личная цель: '+meta.label);input.addEventListener('input',()=>{goals[key]=input.value});
   label.append(input);row.append(label);fields.append(row);
  }
 }
 paint();
}
function stopHabitTimer(){
 clearInterval(habitTimerId);habitTimerId=0;habitStarted=0;habitElapsed=0;habitTimerDay='';
 if($('pwHabitClock')){$('pwHabitClock').textContent='00:00';$('pwHabitStart').textContent='Начать';$('pwHabitFinish').hidden=true;$('pwHabitReset').hidden=true}
}
function habitSeconds(){return Math.floor((habitElapsed+(habitStarted?Math.max(0,Date.now()-habitStarted):0))/1000)}
function paintHabitTimer(){if(habitTimerDay&&habitTimerDay!==today()){stopHabitTimer();return}$('pwHabitClock').textContent=clock(habitSeconds());$('pwHabitStart').textContent=habitStarted?'Пауза':habitElapsed?'Продолжить':'Начать';$('pwHabitFinish').hidden=habitSeconds()<60;$('pwHabitReset').hidden=!habitStarted&&!habitElapsed}
function renderHabit(){
 const h=readHarmony(),r=habitReading(harmonyHabit,h),sleep=harmonyHabit==='sleep',timed=TIMED_HABITS.has(harmonyHabit),binary=r.meta.max===1,gratitude=harmonyHabit==='gratitude';
 $('pwHabitTitle').textContent=r.meta.label;$('pwHabitDescription').textContent=r.meta.note||HABIT_COPY[harmonyHabit];
 $('pwHabitIcon').innerHTML=harmonyIcon(r.meta.icon);$('pwHabitArc').style.strokeDasharray=(r.ratio*100)+' 100';
 $('pwHabitOrbit').dataset.kind=harmonyHabit;
 $('pwHabitOrbit').classList.toggle('is-done',r.goal>0&&r.ratio>=1);
 $('pwHabitToday').textContent=r.value===null?'—':binary?(r.value>=1?'Готово':'Сегодня'):format(r.value)+(r.meta.unit?' '+r.meta.unit:'');
 $('pwHabitGoal').textContent=r.goal?'Цель: '+format(r.goal)+(r.meta.unit?' '+r.meta.unit:''):'Цель не задана';
 $('pwHabitTimer').hidden=!timed;$('pwHabitForm').hidden=sleep;$('pwHabitHealth').hidden=!sleep;$('pwHabitNote').hidden=sleep;
 $('pwHabitManual').hidden=binary||sleep;$('pwHabitValue').disabled=binary||sleep;
 $('pwHabitCheck').hidden=!binary;$('pwHabitDone').checked=!!r.value;
 $('pwHabitNoteField').hidden=!gratitude;$('pwHabitMoment').value=gratitude&&typeof h.moments[today()]==='string'?h.moments[today()]:'';
 $('pwHabitLabel').firstChild.textContent='Всего сегодня'+(r.meta.unit?', '+r.meta.unit:'');
 $('pwHabitValue').max=String(r.meta.max);$('pwHabitValue').value=r.value===null?'':String(r.value);
 const quick=$('pwHabitQuick');quick.replaceChildren();
 for(const amount of HABIT_PRESETS[harmonyHabit]||[]){const b=text('button','+ '+amount+' мин');b.type='button';b.addEventListener('click',()=>{$('pwHabitValue').value=String(Math.min(r.meta.max,(Number($('pwHabitValue').value)||0)+amount));$('pwHabitValue').focus({preventScroll:true})});quick.append(b)}
 const history=$('pwHabitHistoryList');history.replaceChildren();$('pwHabitHistory').hidden=!gratitude;
 if(gratitude){const keys=Object.keys(h.moments).filter(k=>dateOk(k)&&typeof h.moments[k]==='string'&&h.moments[k].trim()).sort().reverse().slice(0,30);
  if(!keys.length)history.append(text('p','Здесь появятся ваши записи.','pw-caption'));
  for(const date of keys){const row=text('article','','pw-moment-row');row.append(text('small',stamp(date)),text('p',h.moments[date]));const del=text('button','Удалить');del.type='button';del.addEventListener('click',()=>{if(confirm('Удалить этот момент?')&&writeHarmony(d=>{delete d.moments[date]}))renderHabit()});row.append(del);history.append(row)}
 }
}
$('pwHabitStart').addEventListener('click',()=>{
 if(!TIMED_HABITS.has(harmonyHabit)||careTool!=='habit')return;
 if(habitStarted){habitElapsed+=Math.max(0,Date.now()-habitStarted);habitStarted=0;clearInterval(habitTimerId);habitTimerId=0}
 else{habitStarted=Date.now();habitTimerDay=today();habitTimerId=setInterval(()=>{if(!document.hidden)paintHabitTimer()},1000)}
 paintHabitTimer();
});
$('pwHabitReset').addEventListener('click',stopHabitTimer);
$('pwHabitFinish').addEventListener('click',()=>{
 if(!TIMED_HABITS.has(harmonyHabit)||habitTimerDay!==today())return;
 const minutes=Math.floor(habitSeconds()/60);if(minutes<1)return;
 $('pwHabitValue').value=String(Math.min(HABITS[harmonyHabit].max,(Number($('pwHabitValue').value)||0)+minutes));stopHabitTimer();notice('Проверьте минуты и нажмите «Сохранить».');
});
$('pwHarmonyForm').addEventListener('submit',e=>{
 e.preventDefault();if(!harmonyDraft)return;const slots=harmonyDraft.slots.slice();
 if(slots.length<1||slots.length>12||new Set(slots).size!==slots.length||slots.some(k=>!Object.prototype.hasOwnProperty.call(HABITS,k))){notice('Выберите от 1 до 12 разных направлений.');return}
 const goals={};for(const k of slots){const v=Number(harmonyDraft.goals[k]||0);if(!Number.isFinite(v)||v<0||v>HABITS[k].max||(k==='sleep'?v*2%1:v%1)||(k==='water'&&v>0&&v<250)){notice('Проверьте личную цель для '+HABITS[k].label+'.');return}goals[k]=v}
 if(Object.prototype.hasOwnProperty.call(goals,'water')&&goals.water!==state.waterGoal&&!save(d=>d.waterGoal=goals.water))return;
 if(writeHarmony(h=>{h.slots=slots;Object.assign(h.goals,goals);h.sound=$('pwHarmonySound').checked})){
  renderWater();$('pwCareBack').click();
 }
});
$('pwHabitForm').addEventListener('submit',e=>{
 e.preventDefault();const m=HABITS[harmonyHabit],v=m?.max===1?Number($('pwHabitDone').checked):Number($('pwHabitValue').value);
 if(!m||harmonyHabit==='sleep'||NATIVE_HABITS.has(harmonyHabit)||!Number.isInteger(v)||v<0||v>m.max){notice('Проверьте значение.');return}
 if(writeHarmony(h=>{const d=today();h.logs[d]={...(h.logs[d]||{}),[harmonyHabit]:v};if(harmonyHabit==='gratitude'){const note=$('pwHabitMoment').value.trim().slice(0,1000);if(note){h.moments[d]=note;h.logs[d].gratitude=1}else delete h.moments[d]}for(const k of Object.keys(h.logs).sort().slice(0,-366))delete h.logs[k];for(const k of Object.keys(h.moments).sort().slice(0,-366))delete h.moments[k]})){stopHabitTimer();renderHabit();renderHarmony();notice('Запись сохранена.')}
});
function render(){
 if(!host.hidden){renderWater();renderSteps();renderMeds();renderSleep();renderCycle();renderHarmony();}
}
function recordMed(e){
 e.preventDefault();
 const name=$('pwMedName').value.trim().slice(0,90),dose=$('pwMedDose').value.trim().slice(0,80),time=$('pwMedTime').value;
 if(!name||!dose||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){notice('Проверьте название, дозировку и время.');return;}
 if(state.medications.length>=60){notice('Лимит назначений — 60 записей.');return;}
 if(save(d=>d.medications.push({id:'med-'+Date.now()+'-'+Math.random().toString(36).slice(2),name,dose,time}))){
  $('pwMedForm').reset();setInputDefaults();renderMeds();notice('Запись сохранена на устройстве.');
 }
}
function recordSleep(e){
 e.preventDefault();
 const date=$('pwSleepDate').value,hours=Number($('pwSleepHours').value),quality=$('pwSleepQuality').value;
 if(!dateOk(date)||date>today()||!Number.isFinite(hours)||hours<.5||hours>24||hours*2%1!==0){notice('Проверьте дату и часы сна.');return;}
 if(save(d=>{
  const existing=d.sleep.find(x=>x.date===date);
  if(existing){existing.hours=hours;existing.quality=quality;}
  else d.sleep.push({id:'sleep-'+Date.now(),date,hours,quality});
  d.sleep=d.sleep.slice(-250);
 })){renderSleep();$('pwSleepHours').value='';notice('Сон записан.');}
}
function recordCycle(e){
 e.preventDefault();
 const date=$('pwCycleDate').value,length=Number($('pwCycleLength').value);
 if(!dateOk(date)||date>today()||!Number.isInteger(length)||length<21||length>45){notice('Проверьте дату и обычную длительность цикла (21–45 дней).');return;}
 if(save(d=>{
  d.cycleLength=length;
  if(!d.cycles.some(r=>r.date===date))d.cycles.push({id:'cycle-'+Date.now(),date});
  d.cycles=d.cycles.slice(-180);
 })){renderCycle();notice('Дата сохранена. Прогноз приблизительный.');}
}
host.addEventListener('click',event=>{
 const btn=event.target.closest('button');if(!btn)return;
 if(btn.id==='pwCareBack'){
  if(session)stopSession(false);
  const previous=careTool;
  const wasCycle=!$('pwCycleDetail').hidden;
  resetSectionTools('care');
  $('pwCycleDetail').hidden=true;
  $('pwCycleOpen').setAttribute('aria-expanded','false');
  $('svCareScroll').scrollTop=0;
  renderHarmony(true);
  const leaf=host.querySelector('#pwHarmonyLeaves [data-pwh-slot="'+harmonyReturnSlot+'"]');
  const target=previous==='harmony-settings'?$('pwHarmonyChoose'):leaf&&!leaf.disabled?leaf:$('pwHarmonyOverviewTitle');
  if(target)target.focus({preventScroll:true});
  notice('');
  return;
 }
 if(btn.id==='pwHealthBack'){
  const previous=healthTool;
  resetSectionTools('health');
  $('svCareScroll').scrollTop=0;
  const target=host.querySelector('[data-pw-tool="'+previous+'"]');
  if(target)target.focus({preventScroll:true});
  notice('');
  return;
 }
 if(btn.id==='pwHarmonySettings'||btn.id==='pwHarmonyChoose'){openTool('harmony-settings');return;}
 if(btn.dataset.pwhSlot!==undefined){if(harmonyDemo.active)return;const i=Number(btn.dataset.pwhSlot),key=readHarmony().slots[i];if(!HABITS[key])return;harmonyReturnSlot=i;harmonyHabit=key;openTool(NATIVE_HABITS.has(key)?key:'habit');return;}
 if(btn.id==='pwHabitHealth'){$('calendarSpaceDialog').close();window.SEYVEO_HEALTH?.open();return;}
 if(btn.dataset.pwDuration){
  if(session)return;
  const duration=Number(btn.dataset.pwDuration);
  if(![1,3,5].includes(duration))return;
  $('pwBreathDuration').value=String(duration);
  host.querySelectorAll('[data-pw-duration]').forEach(button=>
   button.setAttribute('aria-pressed',String(button===btn)));
  $('pwBreathDuration').dispatchEvent(new Event('change',{bubbles:true}));
  return;
 }
 if(btn.dataset.pwSleepQuality){
  const quality=btn.dataset.pwSleepQuality;
  if(!['good','normal','poor'].includes(quality))return;
  $('pwSleepQuality').value=quality;
  host.querySelectorAll('[data-pw-sleep-quality]').forEach(button=>
   button.setAttribute('aria-pressed',String(button===btn)));
  return;
 }
 if(btn.dataset.pwTool){openTool(btn.dataset.pwTool);return;}
 if(btn.dataset.pwWater){updateWater(Number(btn.dataset.pwWater));return;}
 if(btn.id==='pwWaterUndo'){if(lastWater&&lastWaterDate===today())updateWater(-lastWater);return;}
 if(btn.id==='pwWaterSaveGoal'){saveGoal();return;}
 if(btn.id==='pwBreathStart'||btn.id==='pwEyeStart'){startSession(btn.id==='pwBreathStart'?'breath':'eyes');return;}
 if(btn.id==='pwBreathStop'||btn.id==='pwEyeStop'){stopSession(false);return;}
 if(btn.id==='pwCycleOpen'){
  const panel=$('pwCycleDetail'),opening=panel.hidden;
  panel.hidden=!opening;btn.setAttribute('aria-expanded',String(opening));
  if(opening){
   resetSectionTools('care');stopSession(false);setToolFocus('care',true);
   $('pwCareBack').focus({preventScroll:true});
  }else setToolFocus('care',false);
  return;
 }
 if(btn.id==='pwCycleEnable'){
  if(!$('pwCycleCheck').checked)return;
  if(save(d=>d.cycleEnabled=true)){renderCycle();notice('Календарь включён только на этом устройстве.');}return;
 }
 if(btn.id==='pwCycleDisable'){
  if(save(d=>d.cycleEnabled=false)){renderCycle();$('pwCycleCheck').checked=false;$('pwCycleEnable').disabled=true;notice('Календарь отключён. История сохранена на устройстве.');}return;
 }
 if(btn.id==='pwCycleErase'){
  if(!confirm('Удалить все даты женского цикла на этом устройстве? Без резервной копии восстановить не получится.'))return;
  if(save(d=>{d.cycles=[];d.cycleEnabled=false;})){
   renderCycle();$('pwCycleCheck').checked=false;$('pwCycleEnable').disabled=true;notice('Даты цикла удалены.');
  }return;
 }
 if(btn.dataset.pwTaken){
  const key=btn.dataset.pwTaken+'|'+today();
  const wasTaken=state.medLogs[key]==='taken';
  if(save(d=>{
   if(wasTaken){delete d.medLogs[key];delete d.medTakenAt[key];}
   else {d.medLogs[key]='taken';d.medTakenAt[key]=Date.now();}
  })){
   renderMeds();
   // Keep focus in the same row after replacing the button, without scrolling.
   const row=host.querySelector('[data-pw-taken="'+CSS.escape(btn.dataset.pwTaken)+'"]');
   if(row)row.focus({preventScroll:true});
   notice(wasTaken?'Отметка о приёме отменена.':'Приём отмечен.');
  }
  return;
 }
 if(btn.dataset.pwDelMed){
  if(!confirm('Удалить назначение из личного журнала?'))return;
  if(save(d=>{d.medications=d.medications.filter(r=>r.id!==btn.dataset.pwDelMed);
    for(const k of Object.keys(d.medLogs))if(k.startsWith(btn.dataset.pwDelMed+'|')){delete d.medLogs[k];delete d.medTakenAt[k];}
  })){renderMeds();notice('Назначение удалено.');}return;
 }
 if(btn.dataset.pwDelSleep){
  if(!confirm('Удалить запись сна?'))return;
  if(save(d=>d.sleep=d.sleep.filter(r=>r.id!==btn.dataset.pwDelSleep))){renderSleep();notice('Запись удалена.');}return;
 }
 if(btn.dataset.pwDelCycle){
  if(!confirm('Удалить дату цикла?'))return;
  if(save(d=>d.cycles=d.cycles.filter(r=>r.id!==btn.dataset.pwDelCycle))){renderCycle();notice('Дата удалена.');}
 }
});
$('pwStepsForm').addEventListener('submit',event=>{
 event.preventDefault();
 const value=Number($('pwStepsInput').value),date=$('pwStepsDate').value;
 if(!dateOk(date)||date>today()||!Number.isInteger(value)||value<0||value>200000){notice('Укажите правильную дату и число шагов (0–200 000).');return;}
 const result=window.SEYVEO_SPACES.saveSteps(date,value);
 if(result){renderSteps();notice('Шаги сохранены в прежнем журнале.');}
 else notice('Не удалось сохранить шаги. Проверьте память браузера.');
});
$('pwStepsDate').addEventListener('change',fillSteps);
$('pwBreathDuration').addEventListener('change',()=>{if(!session)$('pwBreathClock').textContent=clock(Number($('pwBreathDuration').value)*60)});
// The form already performs explicit checks and shows a SEYVEO notice; avoid OS validation bubbles.
$('pwMedForm').noValidate=true;
$('pwMedForm').addEventListener('submit',recordMed);
$('pwSleepForm').addEventListener('submit',recordSleep);
$('pwCycleForm').addEventListener('submit',recordCycle);
$('pwCycleCheck').addEventListener('change',()=>$('pwCycleEnable').disabled=!$('pwCycleCheck').checked);
window.addEventListener('seyveo:space-opened',event=>openSpace(event.detail?.space));
window.addEventListener('seyveo:care-steps-open',event=>{
 if(space!=='care')openSpace('care');
 const date=event.detail?.date;
 if(dateOk(date))$('pwStepsDate').value=date;
 pwSyncDateButtons();
 openTool('steps');
});
window.addEventListener('seyveo:spaces-changed',()=>{if(space==='care')renderSteps()});
window.addEventListener('storage',event=>{if(event.key===KEY||event.key===HARMONY_KEY){state=load();if(!host.hidden)render()}});
window.addEventListener('seyveo:wellness-changed',()=>{if(space==='care'){state=load();renderHarmony()}});
$('calendarSpaceDialog').addEventListener('close',()=>{pwCloseDatePopup(false);pwCloseTime(false);stopSession(false);resetTools();closeCareInfo();careInfo.hidden=true;space='';host.hidden=true});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&harmonyDemo.active)pauseHarmonyDemo();
 if(document.hidden&&session&&!session.paused){
  session.paused=true;session.last=performance.now();
  clearInterval(timer);timer=0;
  $(session.kind==='breath'?'pwBreathStart':'pwEyeStart').textContent='Продолжить';
  if(session.kind==='breath')$('pwBreathRing').classList.add('is-paused');
  else $('pwEye').classList.remove('is-running');
 }
 if(!document.hidden&&space){state=load();setInputDefaults();render();if(careTool==='habit')paintHabitTimer();}
});
// Reset the visual day even if Care is left open across midnight.
setInterval(()=>{if(space==='care'&&harmonyShownDay!==today()&&!$('pwCare').classList.contains('is-focused')){state=load();render()}},30000);
})();
