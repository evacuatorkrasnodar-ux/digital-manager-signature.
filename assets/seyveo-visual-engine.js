/* SEYVEO Visual Engine — FFT drawing styles only.
   No DOM mounting, no audio nodes, no independent animation loop. */
(()=>{'use strict';
const names=['Жидкий изумруд','Голографическая волна','Кристаллический спектр'];
const palette=['#216d68','#2b8a7b','#4dbb9c','#d9a441','#d75b45'];
function crystals(g,bars,bottom,bw,height){
 if(!(height>0&&bw>0))return;
 const step=Math.max(4,Math.min(7,height/24)),gap=Math.min(1.5,step*.24),width=Math.max(1,bw-1.6);
 g.save();let current=-1,hasPath=false;
 for(let p=0;p<height;p+=step){
  const maxH=Math.min(step-gap,height-p);if(maxH<.5)continue;
  const level=(p+maxH)/height,idx=level>.97?4:level>.88?3:level>.62?2:level>.3?1:0;
  if(idx!==current){if(hasPath){g.fillStyle=palette[current];g.fill()}g.beginPath();current=idx;hasPath=false}
  for(const [x,bh] of bars){const sh=Math.min(maxH,bh-p);if(sh<.5)continue;g.rect(x-width/2,bottom-p-sh,width,sh);hasPath=true}
 }
 if(hasPath){g.fillStyle=palette[current];g.fill()}g.restore();
}
function contour(g,bars,bottom,bw,factor,filled){
 const n=bars.length;if(n<2)return;
 const left=bars[0][0]-bw/2,right=bars[n-1][0]+bw/2;
 const y=i=>bottom-bars[i][1]*factor;
 g.beginPath();
 if(filled){g.moveTo(left,bottom);g.lineTo(left,y(0))}else g.moveTo(left,y(0));
 g.lineTo(bars[0][0],y(0));
 for(let i=1;i<n;i++){const a=bars[i-1][0],b=bars[i][0],mid=(a+b)/2;g.bezierCurveTo(mid,y(i-1),mid,y(i),b,y(i))}
 g.lineTo(right,y(n-1));if(filled){g.lineTo(right,bottom);g.closePath()}
}
function paint(g,bars,bottom,bw,height,mode){
 if(!bars.length||!bars.some(b=>b[1]>.5))return;
 if(mode===2){crystals(g,bars,bottom,bw,height);return}
 g.save();g.lineJoin='round';g.lineCap='round';
 if(mode===0){
  const grad=g.createLinearGradient(0,bottom-height,0,bottom);
  grad.addColorStop(0,'#4dbb9c');grad.addColorStop(.4,'#216d68c0');grad.addColorStop(1,'#216d6808');
  contour(g,bars,bottom,bw,1,true);g.fillStyle=grad;g.fill();
  contour(g,bars,bottom,bw,1,false);g.strokeStyle='#4dbb9c';g.lineWidth=1.5;g.stroke();
 }else{
  for(let j=0;j<6;j++){
   contour(g,bars,bottom,bw,.48+j*.104,false);
   g.strokeStyle=j===5?'#4dbb9c':'#216d68';g.globalAlpha=.38+j*.115;g.lineWidth=j===5?1.5:1;g.stroke()
  }
 }
 g.restore();
}
window.SEYVEO_VISUAL_ENGINE=Object.freeze({crystals,paint,names:Object.freeze(names)});
})();
