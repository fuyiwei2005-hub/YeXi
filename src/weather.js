import {$} from './tasks.js';
// The same visible-surface mask drives picking and the pane effects. The curtain folds,
// window frame, plants and monitors in front of the glass clip the particles.
export function windowWeather(){
 const c=$('weatherFx'),ctx=c.getContext('2d'),mask=document.createElement('canvas');
 let kind='clear',frame=null,raf=0,prev=0,drops=[],mist=[],clock=0,rect=null;
 const rand=(a,b)=>a+Math.random()*(b-a);
 const mod=(x,n)=>((x%n)+n)%n;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 function hide(){
   cancelAnimationFrame(raf);raf=0;prev=0;c.hidden=true;rect=null;frame=null
 }
 function setFrame(f){
   cancelAnimationFrame(raf);prev=0;frame=f;
   const area=f?.areas[11];
   if(kind==='clear'||!area?.count||area.count<16){c.hidden=true;rect=null;return}
   const {W,H,buf,x,y,w,h}=f,{l,r,t,b}=area;
   const mw=mask.width=r-l+1,mh=mask.height=b-t+1;
   const g=mask.getContext('2d'),i=g.createImageData(mw,mh);
   for(let row=0;row<mh;row++)for(let col=0;col<mw;col++){
     if(buf[(row+t)*W+col+l]===11)i.data[4*(row*mw+col)+3]=255
   }
   g.putImageData(i,0,0);
   rect={x:x+w*l/W,y:y+h*t/H,w:w*mw/W,h:h*mh/H};
   const px=Math.min(2,Math.max(1.25,devicePixelRatio),1800/rect.w,1200/rect.h);
   c.width=Math.max(1,Math.round(rect.w*px));c.height=Math.max(1,Math.round(rect.h*px));
   Object.assign(c.style,{left:rect.x+'px',top:rect.y+'px',width:rect.w+'px',height:rect.h+'px'});
   const amount=Math.round(Math.min(690,Math.max(42,rect.w*rect.h/650)));
   drops=Array.from({length:amount},()=>({x:Math.random(),y:Math.random(),r:rand(.36,1.15),o:rand(0,6.28)}));
   mist=drops.slice(0,Math.ceil(amount*.74)).map(d=>({...d,y:Math.random(),x:Math.random(),v:rand(.3,1.4)}));
   c.hidden=false;draw(performance.now())
 }
 function draw(now){
   if(c.hidden||!rect||document.hidden)return;
   if(!reduce.matches&&kind!=='cloud')raf=requestAnimationFrame(draw);
   if(prev&&now-prev<38)return;
   const dt=prev?Math.min(.16,(now-prev)/1000):0;prev=now;clock+=dt;
   const w=c.width,h=c.height,sc=w/rect.w,sz=sc*Math.max(.58,Math.min(1.7,rect.h/290));
   ctx.clearRect(0,0,w,h);
   ctx.fillStyle=kind==='rain'?'rgba(40,68,102,.23)':kind==='snow'?'rgba(201,225,252,.13)':'rgba(127,143,162,.24)';
   ctx.fillRect(0,0,w,h);ctx.lineCap='round';
   if(kind==='snow'){
     for(const {x,y,r,o} of drops){
        const sx=mod(x*w+sz*(Math.sin(clock*.7+o)*13-clock*r*12),w),sy=mod(y*h+clock*(17+24*r)*sz,h);
        ctx.beginPath();ctx.arc(sx,sy,Math.max(.48,r*r*2.1*sz),0,Math.PI*2);
        ctx.fillStyle='rgba(255,251,244,'+(.36+.52*r)+')';ctx.fill()
     }
   }
   if(kind==='rain'){
      for(const {x,y,r} of drops){
         const fall=clock*(210+285*r)*sz;
         const sx=mod(x*w-fall*.19,w),sy=mod(y*h+fall,h),len=(7+r*13)*sz;
         ctx.strokeStyle='rgba(208,224,246,'+(.095+.205*r)+')';
         ctx.lineWidth=Math.max(.5,sz*r*.85);ctx.beginPath();ctx.moveTo(sx,sy);
         ctx.lineTo(sx-len*.19,sy+len);ctx.stroke()
      }
      for(const {x,y,r,o,v} of mist){
         const speed=r>.84?3.8*v:0;
         const by=mod(y*h+sz*(clock*speed+Math.sin(clock*v+o)*.42*speed),h);
         const bx=x*w+sz*Math.sin(by*.018+o)*.3*speed,radius=sz*r*1.64;
         ctx.fillStyle='rgba(22,32,48,.26)';ctx.strokeStyle='rgba(202,217,250,.36)';ctx.lineWidth=Math.max(.4,sz*.51);
         ctx.beginPath();ctx.ellipse(bx,by,radius,radius*(1.13+speed*.105),0,0,Math.PI*2);ctx.fill();ctx.stroke();
         ctx.beginPath();ctx.arc(bx-radius*.21,by+radius*.48,Math.max(.32,radius*.43),0,Math.PI*1.9);
         ctx.fillStyle='rgba(250,244,217,.77)';ctx.fill()
      }
   }
   ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0,w,h);
   ctx.globalCompositeOperation='source-over'
 }
 function resume(){if(!document.hidden&&!c.hidden){cancelAnimationFrame(raf);prev=0;draw(performance.now())}}
 document.addEventListener('visibilitychange',resume);reduce.addEventListener?.('change',resume);
 function follow(f){
    if(!frame||c.hidden||!rect)return;
    const a=frame.areas[11],{W,H}=frame;
    rect={x:f.x+f.w*a.l/W,y:f.y+f.h*a.t/H,w:f.w*(a.r-a.l+1)/W,h:f.h*(a.b-a.t+1)/H};
    Object.assign(c.style,{left:rect.x+'px',top:rect.y+'px',width:rect.w+'px',height:rect.h+'px'})
 }
 return {hide,setFrame,follow,set(k){if(k!==kind){kind=k;setFrame(frame)}},snapshot(g){if(!c.hidden&&rect)g.drawImage(c,rect.x,rect.y,rect.w,rect.h)}}
}
