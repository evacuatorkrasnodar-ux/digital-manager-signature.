/* SEYVEO drawing lessons: quiet, traceable original vector contours.
   These are guide artwork, never saved as strokes or included in exports. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SEYVEO_DRAWING_GUIDES=api;
})(typeof window==='object'?window:globalThis,function(){
 'use strict';
 const W=840,H=1050;
 const lessons=[
  {id:'forms',name:'Формы',level:'Начало',art:`<circle cx="250" cy="275" r="132"/><rect x="463" y="146" width="247" height="247" rx="8"/><path d="M250 494 109 747H391Z"/><rect x="467" y="515" width="242" height="195" rx="38"/><path d="M132 868Q203 790 276 868T420 868T565 868T710 868"/>`},
  {id:'flower',name:'Цветок',level:'Начало',art:`<path d="M420 389C358 301 292 211 336 145C370 96 432 121 454 184C496 104 576 121 602 181C629 242 551 305 477 384C579 341 691 360 703 425C719 501 620 534 500 476C581 555 574 637 514 655C453 674 425 598 420 501C386 601 302 639 249 596C191 550 249 477 343 455C222 470 151 422 184 354C214 294 324 333 390 381"/><circle cx="420" cy="432" r="72"/><path d="M421 504C404 655 426 792 411 930M415 725C302 699 245 631 231 593C351 620 399 661 415 725Z M418 810C521 766 590 718 623 639C520 668 443 729 418 810Z M270 630Q348 673 405 720 M449 796Q529 731 585 690"/>`},
  {id:'leaf',name:'Лист',level:'Начало',art:`<path d="M420 916C420 848 427 783 435 722C275 719 168 614 156 467C145 320 223 218 420 114C617 218 695 320 684 467C672 614 565 719 435 722"/><path d="M420 836C428 681 432 441 420 114M424 676Q351 605 227 559M429 571Q339 502 191 445M431 458Q338 388 240 307M426 352Q371 283 313 228M432 663Q524 592 613 559M431 556Q535 486 649 445M429 448Q532 366 600 307M426 350Q471 280 527 228"/>`},
  {id:'sail',name:'Парусник',level:'Легко',art:`<circle cx="649" cy="241" r="100"/><path d="M130 615L724 615Q693 725 601 761H278Q166 735 130 615Z M401 615V180L176 584H401M428 230L648 584H428M401 180L506 210L401 250 M210 662H657"/><path d="M86 804Q165 765 244 804T402 804T560 804T718 804M117 878Q196 839 275 878T433 878T591 878T749 878M183 949Q262 910 341 949T499 949T657 949"/><path d="M104 264Q131 240 160 264Q187 240 216 264M241 191Q269 167 297 191Q325 167 353 191"/>`},
  {id:'mountains',name:'Горы',level:'Средне',art:`<circle cx="615" cy="225" r="106"/><path d="M76 630 281 236 427 480 525 324 765 630 M190 409 281 236 360 369 314 353 282 400 255 364 218 384 M458 432 525 324 600 431 552 411 525 452 501 416 M76 630Q238 605 389 649T765 630 M76 701Q254 668 430 710T765 701 M116 781Q258 744 400 781T682 781 M190 866Q348 827 505 866T712 866 M105 948Q247 909 389 948"/><path d="M143 640V395 M143 405 88 495H198Z M143 469 76 571H210Z M143 536 61 636H225Z M696 698V478M696 479 644 564H748Z M696 545 625 644H767Z"/>`},
  {id:'sayvi-lake',name:'Сэйви у озера',level:'Средне',art:`<path d="M72 391 220 181 355 337 473 198 752 391 M165 259 220 181 271 239 242 234 221 264 200 237 M414 269 473 198 542 268 500 249 475 286 454 254 M95 446Q180 417 276 442 M564 441Q665 417 744 441 M92 488Q174 463 238 485M604 484Q675 463 748 493 M93 538Q149 517 212 543 M635 541Q695 520 750 540 M91 601Q152 578 193 599M645 599Q693 580 751 607"/><circle cx="625" cy="167" r="91"/><circle cx="420" cy="602" r="212"/><path d="M420 390C295 415 270 469 316 529C351 576 472 585 517 644C574 717 488 794 420 814 M420 390C344 439 358 480 425 514C504 553 575 570 593 637C613 711 523 796 420 814"/><path d="M78 851Q246 813 420 851T762 851 M143 910Q266 882 389 910T652 910 M218 961Q420 933 622 961 M98 335Q122 313 146 335Q170 313 194 335 M398 87Q422 65 446 87Q470 65 494 87"/>`}
 ];
 const byId=Object.fromEntries(lessons.map(lesson=>[lesson.id,Object.freeze(lesson)]));
 const lookup=id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(byId,id)?byId[id]:null;
 const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 function frameFor(availableTop,availableBottom){
  const top=Math.max(0,Number(availableTop)||0),bottom=Math.max(top+260,Number(availableBottom)||0);
  const height=Math.min(H,Math.max(260,bottom-top-24)),width=height*W/H;
  return {x:(W-width)/2,y:top+(bottom-top-height)/2,width,height};
 }
 function normalize(value){
  const lesson=lookup(value?.id),f=value?.frame;
  if(!lesson||!f||!finite(f.x,0,W)||!finite(f.y,0,100000)||!finite(f.width,100,W)||!finite(f.height,100,H)||f.x+f.width>W+.1||Math.abs(f.height/f.width-H/W)>.01)return null;
  return {id:lesson.id,visible:value.visible!==false,frame:{x:f.x,y:f.y,width:f.width,height:f.height}};
 }
 function markup(id){
  const lesson=lookup(id);
  return lesson?'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 1050" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="5.3" stroke-linecap="round" stroke-linejoin="round">'+lesson.art+'</g></svg>':'';
 }
 return Object.freeze({width:W,height:H,lessons:Object.freeze(lessons),frameFor,normalize,markup});
});
