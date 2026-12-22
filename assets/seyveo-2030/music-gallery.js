/* Original SEYVEO gallery. 36 scenes + 18 Sayvi scenes.
   Two ordinary covers, then one Sayvi cover; the wrap is seamless.
   Embedded artwork takes priority on every surface. */
(() => {
 'use strict';
 const prints=Object.freeze(["coast","headphones","lake","piano","poppy","aurora","sax","mountain-road","sayvi-saturn","swan","turntable","sayvi-lotus","paris","fireworks","sayvi-snow","classic-car","butterfly","sayvi-gold","arch","lighthouse","sayvi-piano","bamboo","balloons","sayvi-tokyo","alps","tiger","sayvi-mediterranean","venice","jellyfish","sayvi-velvet","lily","eclipse","sayvi-sakura","horse","glass","sayvi-north","sailboat","waterfall","sayvi-turquoise","wave","santorini","sayvi-lavender","guitar","speakers","dunes","treble","nebula","forest","bridge","microphone","city","peaks","moon","ocean"]);
 const sayvi=new Set(["aurora","city","dunes","forest","lake","ocean","sayvi-gold","sayvi-lavender","sayvi-lotus","sayvi-mediterranean","sayvi-north","sayvi-piano","sayvi-sakura","sayvi-saturn","sayvi-snow","sayvi-tokyo","sayvi-turquoise","sayvi-velvet"]);
 const at=n=>prints[((Math.trunc(Number(n)||0)%prints.length)+prints.length)%prints.length];
 const has=name=>prints.includes(name);
 const apply=(node,name)=>{
  if(!node)return;
  if(has(name))node.dataset.svGallery=name;
  else if(node.dataset.svGallery)delete node.dataset.svGallery;
 };
 window.SEYVEO_MUSIC_GALLERY=Object.freeze({prints,at,has,isSayvi:name=>sayvi.has(name),apply});
})();
