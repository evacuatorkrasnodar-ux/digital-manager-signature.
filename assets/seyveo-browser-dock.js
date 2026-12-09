/* SEYVEO Browser · reuse the original dock, as Music does. */
(()=>{'use strict';
function init(){
 const dock=document.querySelector('footer.dock');
 if(!dock||window.SEYVEO_BROWSER_DOCK)return;
 const panel=document.createElement('nav');panel.id='svBrowserIndependentDock';panel.hidden=true;panel.setAttribute('aria-label','Управление браузером');
 const capsule=document.createElement('div');capsule.className='sb-independent-capsule';panel.append(capsule);
 const icons={back:'<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',forward:'<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',bookmarks:'<path d="M6 4h12v16l-6-4-6 4z"/>',tabs:'<rect x="7" y="7" width="13" height="13" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',menu:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',search:'<circle cx="10.8" cy="10.8" r="6.6"/><path d="m15.7 15.7 5 5"/>'};
 const buttons={};
 for(const [a,label] of Object.entries({back:'Назад',forward:'Вперёд',bookmarks:'Закладки',tabs:'Вкладки',menu:'Меню',search:'Поиск'})){
 const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[a]+'</svg>';buttons[a]=b;(a==='search'?panel:capsule).append(b);b.addEventListener('click',()=>window.SEYVEO_BROWSER?.[a==='menu'?'bookmarks':a]?.());}
 document.body.append(panel);
 function refresh(){const s=window.SEYVEO_BROWSER?.state?.();panel.hidden=!s?.open;buttons.back.disabled=!s?.canBack;buttons.forward.disabled=!s?.canForward;}
 for(const e of ['seyveo:browser-open','seyveo:browser-close','seyveo:browser-state'])document.addEventListener(e,refresh);
 window.SEYVEO_BROWSER_DOCK=Object.freeze({refresh,isActive:()=>!panel.hidden});refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();