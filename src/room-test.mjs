// Deterministic regression checks for both layouts. No browser storage is read.
import assert from 'node:assert/strict';
import {activities,playSpots} from './activities.js';
function harness(alt=false,auto=false){
 const pets=[{x:alt?-.289:.229,z:2.33},{x:-.775,z:1.132}];
 for(const [i,p] of pets.entries())Object.assign(p,{key:i?'dog':'cat',index:i,unit:i?1:.647,act:null,y:0,mode:'idle',t:0,angle:.28,yaw:.28,step:0,path:[],lie:0});
 const events=[],states=new Set(),metrics={min:Infinity,maxY:0,delta:0};
 function activate(p,m){p.mode=m;p.path=[];if(p.act)states.add(p.key+'-'+m)}
 const act=activities({pets,alt:()=>alt,wander:()=>auto,activate,notify:(_,tag)=>events.push(tag||'done'),watch:()=>{},reward:()=>{}});
 function tick(dt=.05){
   const before=pets.map(p=>({...p}));act.update(dt);
   for(const [i,p] of pets.entries()){
      if(!Number.isFinite(p.x+p.z+p.y+p.angle))throw Error('Invalid '+p.key+' position');
      const a=p.angle-p.yaw,d=Math.atan2(Math.sin(a),Math.cos(a));
      p.yaw+=Math.sign(d)*Math.min(Math.abs(d),dt*5.92);
      p.t+=dt;
      p.lie+=((['lie','swing','perch'].includes(p.mode)?1:0)-p.lie)*Math.min(1,dt*3.85);
      metrics.maxY=Math.max(metrics.maxY,p.y);
      metrics.delta=Math.max(metrics.delta,Math.hypot(p.x-before[i].x,p.z-before[i].z,p.y-before[i].y)/dt);
   }
   metrics.min=Math.min(metrics.min,Math.hypot(pets[0].x-pets[1].x,pets[0].z-pets[1].z,pets[0].y));
 }
 function until(fn,seconds=32,dt=.05){
    let steps=0;
    while(!fn()&&steps*dt<seconds){tick(dt);steps++}
    if(!fn())throw Error('Stalled '+JSON.stringify(pets.map(p=>[p.x,p.z,p.y,p.mode,p.act?.phase,p.act?.key,p.path.length,p.act?.blocked])));return steps*dt
 }
 return {pets,act,metrics,events,states,tick,until}
}
for(const alt of [false,true]){
 for(const dt of [.033,.14]){
    const h=harness(alt);
    for(const key of ['tree','toys','treats','hammock','tree','hammock','treats','toys']){
       h.act.start(key);
       h.until(()=>!h.act.current(),34,dt);
       assert.equal(h.act.ball.visible,false);
       assert(h.pets.every(p=>p.y===0&&!p.act));
    }
    for(const mode of ['cat-perch','cat-climb','cat-swing','cat-bat','dog-nose','dog-fetch','cat-snack','dog-snack'])assert(h.states.has(mode),mode);
    assert(h.metrics.min>.55);
    assert(h.metrics.maxY>1.71&&h.metrics.maxY<2.12);
    assert(h.metrics.delta<6);
 }
 const h=harness(alt,true);
 h.until(()=>h.act.current(),24);assert.equal(h.act.manual(),false);
 assert.equal(h.events.length,0);
 h.act.start('tree');
 h.until(()=>h.pets[0].y>1.55);
 h.act.start('toys');assert.equal(h.pets[0].act.leaving,true);
 h.until(()=>h.act.ball.visible);
 assert(h.events.includes('pass'));
 h.act.start('hammock');h.until(()=>h.pets[0].mode==='swing');
 let called=false;
 h.act.interrupt(h.pets[0],()=>{called=true});
 assert(!called);h.until(()=>called,6);assert.equal(h.pets[0].y,0);
}
let seed=2145;
const draw=()=>(seed=seed*16807%2147483647)/2147483647;
for(const alt of [false,true])for(let i=0;i<160;i++){
 const h=harness(alt);
 for(let n=0;n<7;n++){
   const key=Object.keys(playSpots)[Math.floor(draw()*4)],frames=Math.ceil(draw()*150);
   h.act.start(key);
   for(let f=0;f<frames;f++)h.tick(.079)
 }
 h.until(()=>!h.act.current(),34,.08);
 assert(h.metrics.min>.55,'Companions overlapped at trial '+i);
 assert(h.metrics.delta<6,'Unexpected jump in position');
}
console.log('Play, pathfinding, recall, independent play and 320 command sequences verified.');
