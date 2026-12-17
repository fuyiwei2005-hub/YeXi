// Room-space interaction anchors, shared by the mirrored layouts. Heights
// match the actual surfaces of the wooden tower, cushion and hammock.
import {distance,route,roam} from './walking.js';
export const playSpots=Object.freeze({tree:"叫猫咪去爬架",hammock:"叫猫咪去躺躺",treats:"一起吃点心",toys:"一起追球"});
const {PI,sin,cos,atan2}=Math;
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,k)=>a+(b-a)*k;
const triangle=(x,w)=>Math.max(0,1-Math.abs(x)/w);
const wrap=a=>atan2(sin(a),cos(a));
const face=(p,q)=>atan2(q.x-p.x,q.z-p.z);
const point=(x,z,y=0)=>({x,z,y});
const levels={
 tree:[point(2.092,-1.093),point(2.847,-1.048,.559),point(3.068,-1.245,1.19),point(3.095,-.908,1.716)],
 hammock:[point(-2.531,-.89),point(-3.141,-1.848,.329)]
};
const bowls=[point(-2.482,-1.447),point(-2.284,-1.726)];
const dishes=[point(-2.315,-1.062),point(-1.731,-1.548)];
const ballRadius=.083;
export function playField(alt){
 return alt?{
   basket:point(.566,2.452,.377),start:[point(.444,3.096),point(-.806,1.468)],
   contact:[point(.163,2.888),point(-.268,2.136)]
 }:{
   basket:point(1.547,2.45,.377),start:[point(.964,3.075),point(-.118,1.626)],
   contact:[point(.736,2.795),point(.353,2.333)]
 }
}
export const approach=(k,i,alt)=>levels[k]?.[0]||(k==='treats'?dishes[i]:playField(alt).start[i]);
export const activityTitles={
 approach:'跑过去啦',ready:'在等小伙伴',spring:'准备起跳',climb:'正在爬架',perch:'在猫窝看风景',swing:'在吊床打盹',down:'跳下来啦',
 snack:'在吃小饼干',bat:'在用爪子拨球',fetch:'在追球',nose:'把球推回来',watch:'盯着绒球'
};
const resetPose=p=>Object.assign(p,{air:0,pitch:0,reach:0,bow:0,lean:0,crouch:0,tilt:0,gaze:0,run:0});
const partners=k=>k==='toys'||k==='treats';
const height=p=>p.y||0;
const regular=(p)=>!p.act&&!['eat','call','pet'].includes(p.mode);
const wanderDelay=()=>12+Math.random()*17;

export function activities({pets,alt,wander,activate,notify,watch,reward}){
 let group=null,countdown=15+Math.random()*6,previous='',lastMessage='';
 const ball={visible:false,radius:ballRadius,x:0,z:0,y:0,rx:0,rz:0,scale:1};
 const announce=(g,s)=>{
    if(!g.manual||g!==group||s===lastMessage)return;
    lastMessage=s;notify(g.key,s)
 };
 function set(p,mode){
    if(p.mode!==mode)activate(p,mode,30)
 }
 function settle(p){
    p.act=null;p.y=0;resetPose(p);
    activate(p,'idle',6+Math.random()*6)
 }
 function finish(g){
    if(g!==group)return;
    group=null;ball.visible=false;lastMessage='';
    if(g.manual)notify(null);
    countdown=wanderDelay()
 }
 function landed(p){
    const next=p.act?.after;
    settle(p);next?.()
 }
 function stop(p,after){
   const a=p.act;
   if(!a){after?.();return}
   // Interrupt only on firm ground. Finish the current leap, then retrace
   // the actual steps before accepting another destination or a recall.
   if(a.phase==='jump'||a.level>0){
      a.after=after;a.leaving=true;
      if(a.phase!=='jump'&&a.phase!=='spring')phase(p,'spring','down');
      return
   }
   settle(p);after?.()
 }
 function cancel(){
   const g=group;
   if(g)finish(g);
   for(const p of pets)if(p.act)stop(p)
 }
 function interrupt(p,after){
   if(p.act?.group===group&&group)cancel();
   stop(p,after)
 }
 function reset(){
   if(group)finish(group);
   for(const p of pets){
      const a=p.act;
      if(a&&(a.level||a.phase==='jump')&&levels[a.key])Object.assign(p,levels[a.key][0]);
      settle(p)
   }
 }
 function phase(p,tag,mode){
    p.act.phase=tag;p.act.elapsed=0;
    set(p,mode)
 }
 function track(p,g){
    if(group!==g)return;
    const dest=approach(g.key,p.index,alt());
    p.act={group:g,key:g.key,level:0,dest,elapsed:0,phase:'approach',blocked:0,delay:p.index?.12:0};
    resetPose(p);activate(p,'approach',30);
    replan(p,true);
    if(!p.path.length&&distance(p,dest)>.03)replan(p,false)
 }
 function replan(p,avoid){
    const a=p.act,other=pets[1-p.index],r=p.index?.321:.224;
    const obstacle=avoid&&height(other)<.3&&distance(other,a.dest)>.63?{x:other.x,z:other.z,margin:Math.min(.651,Math.max(.566,distance(p,other)-.013))}:null;
    p.path=route(p,[a.dest.x,a.dest.z],alt(),obstacle,r)
 }
 function start(key,manual=true){
   if(!Object.hasOwn(playSpots,key))return;
   if(group)cancel();
   const g={key,manual,paired:partners(key),ready:false,t:0,attention:false,field:playField(alt())};
   previous=key;group=g;countdown=wanderDelay();
   announce(g,g.paired?'together':'coming');
   for(const p of pets)if(!p.index||g.paired)stop(p,()=>track(p,g));
   return true
 }
 function arrive(p){
   const a=p.act,g=a.group;
   p.path=[];p.x=a.dest.x;p.z=a.dest.z;
   p.angle=face(p,levels[a.key]?.[1]||(a.key==='treats'?bowls[p.index]:g.field.contact[p.index]));
   phase(p,'ready',a.key==='toys'?'watch':'ready')
 }
 function advance(p,dt){
   const a=p.act,other=pets[1-p.index];
   if(a.elapsed<a.delay)return;
   if(distance(p,a.dest)<.017){arrive(p);return}
   const q=p.path[0];
   if(!q){replan(p,false);return}
   p.angle=face(p,q);
   const turn=cos(p.angle-p.yaw);
   if(turn<.64||p.lie>.16)return;
   const speed=(p.index?1.31:1.21)*(a.group.manual?1:.73)*Math.min(1,.6+distance(p,a.dest));
   const ds=Math.min(distance(q,p),speed*dt),n=point(p.x+sin(p.angle)*ds,p.z+cos(p.angle)*ds);
   if(height(other)<.28&&distance(n,other)<.607&&distance(p,other)>distance(n,other)+.00001){
      a.blocked+=dt;
      if(a.blocked>.23+(p.index?.12:0)){
         replan(p,true);
         if(!other.act&&regular(other)&&(!other.path.length||a.blocked>.86)){
            other.path=roam(other,alt(),p);if(other.path.length)activate(other,'walk',10)
         }
         if(!p.path.length)replan(p,false)
      }
      if(a.blocked<1.12||distance(n,other)<.566)return
   }else a.blocked=0;
   p.x=n.x;p.z=n.z;p.run=speed;p.step+=ds*13.45/p.unit;
   if(distance(p,q)<.012)p.path.shift()
 }
 function leap(p,dt){
   const a=p.act,g=a.group,perches=levels[a.key],t=a.elapsed;
   if(a.phase==='spring'){
     const next=a.level+(a.leaving?-1:1);
     if(next<0){landed(p);return}
     const b=perches[next],first=a.level===0;
     p.angle=face(p,b);
     const pause=first?.49:a.leaving?.34:.44;
     p.crouch=smooth(t/pause);
     p.pitch=-.125*p.crouch*Math.sign(b.y-p.y);
     if(t<pause||cos(p.yaw-p.angle)<.86||p.lie>.12)return;
     const start=point(p.x,p.z,p.y),h=Math.max(start.y,b.y)+(a.key==='hammock'?.502:first?.194:.167);
     // Solve rise and fall times for a ballistic arc at 9.81 m/s².
     const rise=Math.sqrt(2*(h-start.y)/9.81),fall=Math.sqrt(2*(h-b.y)/9.81);
     a.flight={start,b,next,rise,duration:rise+fall};
     phase(p,'jump',a.leaving?'down':'climb');
     if(!a.leaving)announce(g,a.key==='tree'?'climbing':'hopping');
     return
   }
   if(a.phase==='jump'){
     const {start,b,next,rise,duration}=a.flight;
     const u=clamp(t/duration),v=Math.min(t,duration),outer=a.key==='hammock'?.026:a.level+next>=3?-.358:0;
     p.x=mix(start.x,b.x,u)+sin(PI*u)*outer;p.z=mix(start.z,b.z,u)-.045*sin(PI*u);
     p.y=start.y+9.81*(rise*v-.5*v*v);
     p.air=sin(PI*u);p.pitch=-.46*Math.sin((rise-v)*3.61)*Math.sqrt(p.air);
     p.crouch=clamp(1-u*6);p.reach=.72*p.air;
     if(u>=1){
       p.x=b.x;p.z=b.z;p.y=b.y;p.air=0;p.pitch=0;p.reach=0;p.crouch=1;
       a.level=next;
       phase(p,'land',a.leaving?'down':'climb')
     }
     return
   }
   if(a.phase==='land'){
     p.crouch=1-smooth(t/.24);
     if(t<.24)return;
     if(!a.level){
        if(g===group)finish(g);
        landed(p);return
     }
     if(a.leaving||a.level<perches.length-1){phase(p,'spring',a.leaving?'down':'spring');return}
     const nest=a.key==='tree';
     phase(p,'rest',nest?'perch':'swing');p.angle=nest?-1.18:-.19;
     announce(g,nest?'onTop':'inBed');if(g.manual)reward(p);
     return
   }
   if(a.phase==='rest'){
      const nest=a.key==='tree',end=nest?9:11.7;
      p.lean=nest?.045*sin(3*t):.087*sin(2.9*t)*Math.exp(-t*.19);
      p.gaze=.21*sin(t*1.12);
      if(nest){
         p.angle=-1.18+.48*sin(.8*t);
         p.tilt=.20*sin(t*1.71);
         p.reach=triangle(t-1.25,.53)*.82;
      }
      if(t>end){
        p.lean=p.tilt=p.gaze=p.reach=0;
        a.leaving=true;phase(p,'spring','down');announce(g,'down')
      }
   }
 }
 function ready(g){
    g.ready=true;g.t=0;
    if(g.key==='tree'||g.key==='hammock')phase(pets[0],'spring','spring');
    else if(g.key==='treats')for(const p of pets)phase(p,'meal','snack');
    else for(const p of pets)phase(p,'play','watch');
    if(g.key==='treats')announce(g,'snack');
    if(g.key==='toys')announce(g,'pass');
    if(!g.attention&&g.manual){g.attention=true;watch(g.key)}
 }
 function rolling(g,dt){
    const t=g.t,f=g.field,[a,b]=f.contact,[cat,dog]=pets;
    const lead=.975,leg=1.52,count=6;
    const elapsed=Math.max(0,t-lead),index=Math.min(count,Math.floor(elapsed/leg)),part=elapsed/leg-index;
    const next=index%2===0?b:a,last=index%2===0?a:b;
    const ending=index===count,launch=t<lead,catHits=index%2===0;
    const prevX=ball.x,prevZ=ball.z;let pos;
    if(launch){
       const u=clamp(t/lead);
       pos=point(mix(f.basket.x,a.x,u),mix(f.basket.z,a.z,u),ballRadius+(f.basket.y-ballRadius)*(1-u)+.345*4*u*(1-u));
       ball.scale=.3+.7*smooth(u*3)
    }else if(!ending){
       const u=clamp((part-.205)/.78),k=1-(1-u)**1.52;
       const h=(index%2?.18:.127)*(1-u)**1.48*Math.abs(sin(PI*2.75*u));
       pos=point(mix(last.x,next.x,k)-.075*sin(k*PI),mix(last.z,next.z,k)+.038*sin(k*PI),ballRadius+h);
       ball.scale=1
    }else{
       const u=clamp((part-.28)/.73);
       pos=point(mix(a.x,f.basket.x,u),mix(a.z,f.basket.z,u),ballRadius+(f.basket.y-ballRadius)*u+.325*4*u*(1-u));
       ball.scale=1-smooth((u-.8)/.2)
    }
    if(ball.visible){
       ball.rx+=(pos.z-prevZ)/ballRadius;
       ball.rz-=(pos.x-prevX)/ballRadius
    }
    Object.assign(ball,pos,{visible:true});
    const batting=!launch&&catHits,puppy=!launch&&!catHits;
    const paw=batting?triangle(part-.21,.21):0,pounce=puppy?triangle(part-.195,.205):0;
    cat.bow=.33+.46*paw;cat.reach=paw;cat.tilt=.105*sin(t*3.6);
    set(cat,batting&&part<.46?'bat':'watch');
    const chase=launch?0:catHits&&!ending?smooth((part-.41)/.58):puppy?1-smooth((part-.28)/.67):0;
    // The dog shortens its stride and bows as the ball comes within reach.
    const home=f.start[1],toBall=distance(home,b),forward=clamp((toBall-.486)/toBall)*chase;
    const x=mix(home.x,b.x,forward),z=mix(home.z,b.z,forward);
    const d=Math.hypot(dog.x-x,dog.z-z);
    dog.x=x;dog.z=z;dog.run=Math.min(1.26,d/Math.max(.001,dt));dog.step+=d*13.45;
    dog.bow=.19+.265*chase+.50*pounce;dog.tilt=.147*sin(4*t);
    set(dog,pounce>.01?'nose':chase>.02?'fetch':'watch');
    for(const p of pets){
      p.angle=face(p,pos);p.gaze=.27*clamp(1.35-distance(p,pos))-.69*(pos.y-ballRadius);
      p.lean=.049*sin(4.6*t+p.index*PI)
    }
    if(ending&&part>=1.04)complete(g)
 }
 function complete(g){
    if(g.manual)reward(pets[1]);
    for(const p of pets)if(p.act?.group===g){
      settle(p);p.angle=p.index?.11:-.48;
      if(g.key==='treats'||g.key==='toys')activate(p,'lie',4+Math.random()*4)
    }
    finish(g)
 }
 function update(dt,paused=false){
   if(paused)return;
   if(!group&&wander()&&pets.every(regular)){
     countdown-=dt;
     if(countdown<=0){
        const candidates=['tree','toys','toys','hammock','treats'].filter(k=>k!==previous);
        start(candidates[Math.floor(Math.random()*candidates.length)],false)
     }
   }
   for(const p of pets){
      const a=p.act;if(!a)continue;
      p.run=0;a.elapsed+=dt;
      if(a.phase==='approach')advance(p,dt);
      else if(a.phase!=='ready'&&levels[a.key])leap(p,dt)
   }
   const g=group;if(!g)return;
   const all=pets.filter(p=>p.act?.group===g);
   if(!g.ready){
      if(all.length===(g.paired?2:1)&&all.every(p=>p.act.phase==='ready'&&cos(p.yaw-p.angle)>.86))ready(g);
      return
   }
   g.t+=dt;
   if(g.key==='toys')rolling(g,dt);
   else if(g.key==='treats'){
      for(const p of pets)p.tilt=.036*sin(g.t*6.3+p.index*1.628);
      if(g.t>7.45)complete(g)
   }
 }
 return {ball,start,update,reset,interrupt,cancel,stopWandering(){if(group&&!group.manual)cancel()},
      current:()=>group?.key||null,manual:()=>!!group?.manual}
}
