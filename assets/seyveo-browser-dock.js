/* SEYVEO Browser · reuse the original dock, as Music does. */
(()=>{'use strict';
function init(){
 const dock=document.querySelector('footer.dock');
 if(!dock||window.SEYVEO_BROWSER_DOCK)return;
 const panel=document.createElement('nav');panel.id='svBrowserIndependentDock';panel.hidden=true;panel.setAttribute('aria-label','Управление браузером');
 const capsule=document.createElement('div');capsule.className='sb-independent-capsule';const top=document.createElement('div');top.className='sb-dock-top';panel.append(top,capsule);
 const icons={back:'<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',forward:'<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',bookmarks:'<path d="M6 4h12v16l-6-4-6 4z"/>',tabs:'<rect x="7" y="7" width="13" height="13" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',menu:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',search:'<circle cx="10.8" cy="10.8" r="6.6"/><path d="m15.7 15.7 5 5"/>'};
 icons.reload='<path d="M19 8a8 8 0 1 0 1 8M19 3v5h-5"/>';icons.share='<path d="M12 15V3m-4 4 4-4 4 4M8 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-2"/>';icons.menu='<rect x="5" y="4" width="14" height="9" rx="2"/><path d="M6 17h12M6 21h8"/>';icons.bookmarks='<path d="M12 6C8 3 4 4 3 5v15c3-2 6-2 9 0 3-2 6-2 9 0V5c-3-2-6-2-9 1v14"/>';const buttons={};
 for(const [a,label] of Object.entries({menu:'Меню',search:'Поиск или адрес',reload:'Обновить',back:'Назад',forward:'Вперёд',share:'Поделиться',bookmarks:'Закладки',tabs:'Вкладки'})){
 const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[a]+'</svg>';buttons[a]=b;(['menu','search','reload'].includes(a)?top:capsule).append(b);if(a==='search'){b.textContent='Поиск или адрес';b.className='sb-dock-address'}b.addEventListener('click',()=>{const api=window.SEYVEO_BROWSER;if(a==='share'){const url=api?.state?.().url;if(url){if(navigator.share)navigator.share({url}).catch(()=>{});else navigator.clipboard?.writeText(url).catch(()=>{})}return}api?.[a==='menu'?'bookmarks':a]?.()});}
 document.body.append(panel);
 function refresh(){const s=window.SEYVEO_BROWSER?.state?.();panel.hidden=!s?.open;buttons.back.disabled=!s?.canBack;buttons.forward.disabled=!s?.canForward;buttons.reload.disabled=!s?.canReload;buttons.share.disabled=!s?.url;try{buttons.search.textContent=s?.url?new URL(s.url).hostname:'Поиск или адрес'}catch{buttons.search.textContent='Поиск или адрес'}}
 for(const e of ['seyveo:browser-open','seyveo:browser-close','seyveo:browser-state'])document.addEventListener(e,refresh);
 window.SEYVEO_BROWSER_DOCK=Object.freeze({refresh,isActive:()=>!panel.hidden});refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();