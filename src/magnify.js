import {$} from './tasks.js';
import {hover,moving,choose,pick} from './targets.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function photoControls({active,ratio,align,shift,updated,tracking}){
 const stage=$('stage'),photo=$('render'),points=new Map();
 let x=0,y=0,k=1,drag=false,swiped=false,start=null,suppress=false;
 function apply(){
   const W=stage.clientWidth,H=stage.clientHeight,r=ratio();
   const width=Math.min(W,H*r)*k,height=width/r;
   const mx=Math.max(0,(width-W)/2),my=Math.max(0,(height-H)/2);
   x=clamp(x,-mx,mx);y=clamp(y,-my,my);
   photo.style.transform='translate('+x+'px,'+y+'px) scale('+k+')';
   stage.classList.toggle('enlarged',k>1);
   $('scaleHome').textContent=Math.round(k*100)+'%';
   $('less').disabled=k<=1;$('more').disabled=k>=5;
   updated(k)
 }
 function show(){align({x,y,k})}
 function scale(by,cx=0,cy=0,dx=0,dy=0,delay=false){
   const prev=k;
   k=clamp(k*by,1,5);if(k<1.002)k=1;
   x=(x-cx)*(k/prev)+cx+dx;y=(y-cy)*(k/prev)+cy+dy;
   apply();
   if(delay){moving(true);tracking?.({x,y,k})}else show()
 }
 function reset(){
   points.clear();drag=swiped=false;start=null;
   k=1;x=0;y=0;apply();show()
 }
 function refit(){apply();show()}
 function point(e){
   const b=stage.getBoundingClientRect();
   return {x:e.clientX-b.left-b.width/2,y:e.clientY-b.top-b.height/2}
 }
 function gesture(){
   const [a,b]=points.values();
   return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,d:1}
 }
 const onStage=e=>e.target===photo||e.target.closest?.('.pin,#objectName');
 stage.addEventListener('pointerdown',e=>{
   if(!active()||e.button!==0)return;
   if(!points.size)suppress=false;
   if(!onStage(e))return;
   const p=point(e);
   points.set(e.pointerId,p);
   if(points.size===1){
      drag=false;swiped=false;start={...p,original:e.target};
   }else{
      drag=suppress=true;swiped=false;moving(true)
   }
   if(e.target===photo)try{photo.setPointerCapture(e.pointerId)}catch{}
 },true);
 stage.addEventListener('pointermove',e=>{
   if(!active())return;
   if(!points.has(e.pointerId)){
     if(e.target===photo&&!e.buttons&&e.pointerType!=='touch')hover(pick(e),e);
     return
   }
   const before=gesture(),pt=point(e);
   points.set(e.pointerId,pt);
   const count=points.size,now=gesture();
   if(count>1){
      scale(now.d/before.d,before.x,before.y,now.x-before.x,now.y-before.y,true);return
   }
   const dx=pt.x-start.x,dy=pt.y-start.y;
   if(!drag&&Math.hypot(dx,dy)>(e.pointerType==='touch'?9:5)){
      drag=true;suppress=true;swiped=k===1;
      moving(true);try{photo.setPointerCapture(e.pointerId)}catch{}
   }
   if(drag&&k>1)scale(1,0,0,now.x-before.x,now.y-before.y,true)
 },true);
 function finish(e,cancel=false){
   if(!points.has(e.pointerId))return;
   const pt=point(e);points.delete(e.pointerId);
   if(points.size){start={...gesture(),original:null};drag=suppress=true;swiped=false;return}
   const dx=pt.x-start.x,dy=pt.y-start.y,el=start.original;
   if(!active()){drag=false;return}
   if(cancel||drag||Math.hypot(dx,dy)>12){
     if(!cancel&&swiped&&k===1&&Math.abs(dx)>Math.max(52,Math.abs(dy)*1.6))shift(dx<0?1:-1);
     else show();
     drag=swiped=false;suppress=true;return
   }
   if(el===photo&&e.isPrimary&&e.button===0){
     const id=pick(e,true);
     if(id===5||id===9||!id)choose(id);
     else requestAnimationFrame(()=>{if(!document.querySelector('dialog[open]'))choose(id)})
   }
 }
 stage.addEventListener('pointerup',e=>finish(e),true);
 stage.addEventListener('pointercancel',e=>finish(e,true),true);
 stage.addEventListener('lostpointercapture',e=>{if(points.has(e.pointerId))finish(e,true)},true);
 stage.addEventListener('click',e=>{
    if(suppress&&active()&&e.detail&&onStage(e)){e.stopImmediatePropagation();e.preventDefault();suppress=false}
 },true);
 window.addEventListener('blur',()=>{if(points.size){points.clear();if(active())show()}drag=false});
 photo.addEventListener('pointerleave',()=>hover(0));
 photo.addEventListener('dragstart',e=>e.preventDefault());
 stage.addEventListener('wheel',e=>{
   if(!active()||!onStage(e))return;
   e.preventDefault();
   const p=point(e),d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?180:1);
   scale(Math.exp(-clamp(d,-350,350)*.00172),p.x,p.y);
 },{passive:false});
 return {scale,reset,refit,value:()=>({x,y,k}),restore(v){
     if(Number.isFinite(v?.k)&&Number.isFinite(v.x)&&Number.isFinite(v.y)){k=clamp(v.k,1,5);x=v.x;y=v.y;refit()}
 }}
}
