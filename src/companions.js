import {imageURL} from './media.js';
import * as T from 'three';
import {$,titles,icon,popup} from './tasks.js';
import {el,outside} from './items.js';
import {solids,route,roam,distance,safeBowl} from './walking.js';
import {petVoice} from './sound.js';
import {petModel,yarnBall} from './petModel.js';
import {activities,activityTitles} from './activities.js';
const layer=$('petLayer'),stage=$('stage'),card=$('petCard'),dataKey='night-haven/room/friends/v1';
const preferences={showPets:true,wander:true};
try{
 const opts=JSON.parse(localStorage.getItem(dataKey)||'{}');
 for(const k of Object.keys(preferences))if(typeof opts[k]==='boolean')preferences[k]=opts[k]
}catch{}
const save=()=>{try{localStorage.setItem(dataKey,JSON.stringify(preferences))}catch{}};
const rnd=(a,b)=>a+Math.random()*(b-a);
const lerp=(a,b,k)=>a+(b-a)*Math.min(1,k);
const b2t=new T.Matrix4().set(1,0,0,0, 0,0,1,0, 0,-1,0,0, 0,0,0,1);
const titleOf={...activityTitles,idle:'在看你',walk:'慢慢散步',lie:'趴着休息',sleep:'睡得正香',pet:'很喜欢被摸摸',eat:'在吃点心',call:'向你跑来'};
const typeOf={cat:'橘猫',dog:'萨摩耶'};
function photoCamera(mask,f){
 const cam=mask.ortho?new T.OrthographicCamera():new T.PerspectiveCamera();
 cam.matrixAutoUpdate=false;
 cam.matrix.copy(b2t).multiply(new T.Matrix4().set(...mask.view.flat()));
 cam.updateMatrixWorld(true);
 const sw=stage.clientWidth,sh=stage.clientHeight;
 const shift=new T.Matrix4().set(f.w/sw,0,0,(2*f.x+f.w)/sw-1, 0,f.h/sh,0,1-(2*f.y+f.h)/sh, 0,0,1,0, 0,0,0,1);
 cam.projectionMatrix.copy(shift).multiply(new T.Matrix4().set(...mask.projection.flat()));
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 return cam
}
function occlusion(alt){
 const group=new T.Group(),m=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true});
 for(const [x0,x1,z0,z1,y1,y0=0,zone=0] of solids(alt)){
   const mesh=new T.Mesh(new T.BoxGeometry(x1-x0,y1-y0,z1-z0),m);
   mesh.position.set((x1+x0)/2*(alt?-1:1),(y1+y0)/2,(z1+z0)/2);
   mesh.userData.zone=zone;mesh.renderOrder=-2;group.add(mesh)
 }
 group.renderOrder=-3;group.updateMatrixWorld(true);return group
}
function initPet(key,index){
 const img=new Image();img.alt=titles[key];img.src=imageURL('portrait-'+key,'png');
 const btn=el('button','petButton'),words=el('span'),status=el('small');
 words.append(el('b','',titles[key]),status);btn.append(img,words,icon('next'));btn.dataset.friend=key;
 $('petList').append(btn);
 const p={key,index,img,btn,status,x:index?-.775:.229,z:index?1.132:2.33,yaw:index?.437:-.199,
   y:0,act:null,angle:0,step:0,mode:'idle',wait:index?18:12,t:index?1.11:.28,lie:0,asleep:0,eat:0,pet:0,walk:0,
   path:[],lastMode:'',unit:index?1:.647,look:0};
 p.angle=p.yaw;return p
}
export function companions(opts){
 const scene=new T.Scene(),cast=new T.Raycaster(),objects=[occlusion(false),occlusion(true)];
 const ambient=new T.HemisphereLight(0xffedd6,0xd48a5c,1.38);
 const key=new T.DirectionalLight(0xffd4a1,1.72),rim=new T.DirectionalLight(0xffdeaf,1.34);
 key.position.set(3.5,4,3);rim.position.set(-4,4,-3);
 scene.add(ambient,key,rim,...objects);
 const pets=[initPet('cat',0),initPet('dog',1)];
 let cam=null,allowed=false,alt=false,selected=null,hot=-1,prev=0,lastFrame=0,hidden=false,raf=0,delay=0,
    renderer,canvas,ctx,sw=0,sh=0,mode=null,frame=null,visible=false,heartTimer;
  let yarn=null;
 const outings=activities({pets,alt:()=>alt,wander:()=>preferences.wander,activate,notify:report,watch:k=>opts.watch?.(k),reward:heart});
 function report(k,state){
    const n=$('outing');n.hidden=!k;
    if(!k){n.removeAttribute('data-play');return}
    n.dataset.play=k;
    const name=titles.cat,duo=name+'和'+titles.dog;
    $('outingText').textContent=({
      together:duo+'跑过来啦',coming:name+'跑过来啦',climbing:name+'在往上爬',hopping:name+'跳上吊床',
      onTop:name+'在窝里看风景',inBed:name+'在打盹',down:name+'跳下来啦',pass:duo+'在传球',snack:duo+'在吃点心'
    })[state];
    watchLabel(k)
 }
 function watchLabel(k=outings.current()){
    if(k&&!$('outing').hidden)$('watchPet').textContent=opts.nearPlay(k)?'回全景':'看近些'
 }
 $('watchPet').onclick=()=>{if(outings.current())opts.watch(outings.current(),true)};
 function play(k){
    preferences.showPets=true;$('showPets').checked=true;save();
    opts.travel(k);
    if(!outings.start(k,true))return;
    petVoice(k==='toys'?'dog':'cat');update()
 }
 const cuts=()=>mode==='live'?cam?.userData.cut||0:0;
 const onScreen=p=>{
    if(!p.act||p.act.phase==='approach')return true;
    return !(cuts()&(['tree','toys'].includes(p.act.key)?2:1))
 };
 const ballVisible=()=>outings.ball.visible&&!(cuts()&2);
 const side=()=>alt?-1:1;
 const projector=(p,h=0)=>new T.Vector3(side()*p.x,h+(p.y||0),p.z).project(cam);
 function updateStatus(p){
   p.btn.dataset.mode=p.mode;
   if(p.act)p.btn.dataset.spot=p.act.key;else delete p.btn.dataset.spot;
   const text=typeOf[p.key]+' · '+titleOf[p.mode];
   if(text!==p.status.textContent)p.status.textContent=text;
   if(selected===p&&card.open&&$('petState').textContent!==titleOf[p.mode])$('petState').textContent=titleOf[p.mode]
 }
 function init(){
    if(canvas)return;
    canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
    const wgl=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power'});
    if(wgl){
       renderer=new T.WebGLRenderer({canvas,context:wgl,antialias:true,alpha:true});
       renderer.setClearColor(0,0);yarn=yarnBall();scene.add(yarn.root);
       for(const p of pets){
         p.model=petModel(p.key);scene.add(p.model.root)
       }
       canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();hidden=true});
       canvas.addEventListener('webglcontextrestored',()=>{hidden=false;draw()})
    }else{
       ctx=canvas.getContext('2d');
       for(const p of pets){
          p.sheet=new Image();p.sheet.onload=()=>draw();p.sheet.src=imageURL('atlas-'+p.key)
       }
    }
    layer.append(canvas)
 }
 function resize(){
    if(sw===stage.clientWidth&&sh===stage.clientHeight)return;
    sw=stage.clientWidth;sh=stage.clientHeight;
    const k=Math.min(1.6,Math.max(devicePixelRatio,1.18),2100/Math.max(sw,sh));
    if(renderer){renderer.setPixelRatio(k);renderer.setSize(sw,sh,false)}
    else{canvas.width=Math.round(sw*k);canvas.height=Math.round(sh*k);ctx.setTransform(k,0,0,k,0,0)}
 }
 function activate(p,mode,wait){
   p.mode=mode;p.wait=wait;
   if(mode!=='walk'&&mode!=='call')p.path=[];
   updateStatus(p)
 }
 function decide(p,other){
    const v=Math.random();
    if(v<.53||p.mode==='lie'||p.mode==='sleep'){
      p.path=roam(p,alt,other);
      if(p.path.length){activate(p,'walk',22);return}
    }
    if(v<.81)activate(p,'lie',rnd(9,19));
    else activate(p,'sleep',rnd(19,42))
 }
 function move(p,dt){
   const other=pets[1-p.index],auto=preferences.wander;
   const isHot=hot===p.index;
   const freeze=!!p.act||isHot||selected===p&&card.open;
   p.t+=dt;if(!freeze)p.wait-=dt;
   if(!freeze&&p.wait<0){
      if(auto&&!['call','pet','eat'].includes(p.mode))decide(p,other);
      else activate(p,'idle',rnd(8,17))
   }
   let speed=p.act&&!card.open?p.run:0;
   if(p.path.length&&!freeze){
      const n=p.path[0],d=distance(n,p);
      if(d<.03){
         p.path.shift();
         if(!p.path.length){
           p.angle=rnd(-.51,.68);activate(p,'idle',rnd(6,18))
         }
      }else{
        p.angle=Math.atan2(n.x-p.x,n.z-p.z);
        const fast=p.mode==='call',v=(fast?1.029:(p.index?.494:.442));
        const tracking=Math.cos(p.angle-p.yaw);
        speed=tracking>.68&&p.lie<.11?v:0;
        const ds=Math.min(d,speed*dt);
        const next={x:p.x+Math.sin(p.angle)*ds,z:p.z+Math.cos(p.angle)*ds};
        if(distance(next,other)<.765&&distance(p,other)>distance(next,other)){
           if(fast){
             const goal=p.path[p.path.length-1];
             p.path=route(p,[goal.x,goal.z],alt,other);
             if(!p.path.length){p.angle=.18;activate(p,'idle',9)}
           }else activate(p,'lie',rnd(3,7));
           speed=0
        }else{p.x=next.x;p.z=next.z;p.step+=ds*13.45/p.unit}
      }
   }
   const delta=Math.atan2(Math.sin(p.angle-p.yaw),Math.cos(p.angle-p.yaw));
   p.yaw+=Math.sign(delta)*Math.min(Math.abs(delta),dt*(p.act?5.92:3.72));
   p.walk=lerp(p.walk,speed?Math.min(1,speed*1.88):0,dt*10);
   const curled=p.mode==='swing'||p.mode==='perch'&&p.act?.elapsed>2.31;
   p.lie=lerp(p.lie,p.mode==='sleep'||p.mode==='lie'||curled?1:0,dt*3.85);
   p.asleep=lerp(p.asleep,p.mode==='sleep'||p.mode==='swing'&&p.act?.elapsed>1.51?1:0,dt*3.04);
   p.eat=lerp(p.eat,p.mode==='snack'?(p.index?.856:.697)+.074*Math.sin(p.t*6.4)-.32*Math.pow(Math.max(0,Math.sin(p.t*2.3)),10):p.mode==='eat'&&Math.abs(delta)<.26?.90+.099*Math.cos(p.t*6):0,dt*5);
   p.pet=lerp(p.pet,p.mode==='pet'?.83+.11*Math.sin(p.t*8):0,dt*5);
   p.look=lerp(p.look,isHot?.125:0,dt*5)
 }

 function drawBall(){
    const b=outings.ball;
    if(!ballVisible())return;
    const pt=projector(b);
    if(pt.z<-1||pt.z>1)return;
    const v=new T.Vector3(side()*b.x,b.y,b.z).applyMatrix4(cam.matrixWorldInverse);
    const r=b.radius*b.scale*.5*sh*cam.projectionMatrix.elements[5]/(cam.isOrthographicCamera?1:-v.z);
    if(r<.5)return;
    ctx.save();ctx.translate((pt.x+1)*sw/2,(1-pt.y)*sh/2);ctx.rotate(b.rz*side()+b.rx);
    ctx.fillStyle='#d47940';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.clip();
    for(let i=-2;i<=2;i++){
       ctx.lineWidth=.29*r;ctx.strokeStyle=(i%2)?'#446e67':'#ffdf9c';ctx.beginPath();
       ctx.ellipse(i*r*.45,0,r*.39,r*1.3,.27,0,Math.PI*2);ctx.stroke()
    }
    ctx.restore()
 }
 function hitBall(x,y){
    const b=outings.ball;
    if(!ballVisible())return false;
    const s=projector(b);if(s.z<-1||s.z>1)return false;
    const pt=new T.Vector3(side()*b.x,b.y,b.z).applyMatrix4(cam.matrixWorldInverse);
    const r=b.radius*b.scale*.5*sh*cam.projectionMatrix.elements[5]/(cam.isOrthographicCamera?1:-pt.z);
    return Math.hypot(x-(s.x+1)*sw*.5,y-(1-s.y)*sh*.5)<r+4
 }
 function drawFallback(){
    ctx.clearRect(0,0,sw,sh);
    const list=pets.slice().sort((a,b)=>projector(b).z-projector(a).z);
    for(const p of list){
       p.box=null;if(!p.sheet?.naturalWidth||!onScreen(p))continue;
       const center=projector(p,.34*p.unit),dist=cam.isOrthographicCamera?1:new T.Vector3(p.x*side(),p.y+.32*p.unit,p.z).applyMatrix4(cam.matrixWorldInverse).z*-1;
       const az=cam.isOrthographicCamera?new T.Vector3(0,0,1).transformDirection(cam.matrixWorld):new T.Vector3().setFromMatrixPosition(cam.matrixWorld).sub(new T.Vector3(p.x*side(),0,p.z));
       const k=((Math.round((side()*p.yaw-Math.atan2(az.x,az.z))*6/Math.PI)%12)+12)%12;
       const row=p.walk>.3?1+(Math.round(p.step*2/Math.PI)%4):p.eat>.32||p.bow>.52?8:p.asleep>.46?6:p.lie>.41?5:p.pet>.3?7:0;
       const size=1.49*p.unit*sh*cam.projectionMatrix.elements[5]*.5/dist;
       const x=(center.x+1)*.5*sw-size/2,y=(1-center.y)*.5*sh-size/2;
       if(size<1||center.z>1)continue;
       p.box={x,y,size};
       if(p.index===hot){ctx.shadowBlur=9;ctx.shadowColor='#ffd287'}
       ctx.drawImage(p.sheet,k*152,row*152,152,152,x,y,size,size);ctx.shadowBlur=0
    }
    drawBall()
 }
 function draw(){
    if(!visible||hidden||!cam||!canvas)return;
    if(renderer){
       for(const p of pets){
          const m=p.model;
          m.root.visible=onScreen(p);
          const floor=p.y>.001?p.y:(p.x>(alt?-.71:.09)&&p.z>-.615?.017:.006);
          m.root.position.set(p.x*side(),floor,p.z);
          m.root.rotation.y=p.yaw*side();m.pose({...p,look:p.look*side()})
       }
       yarn.show(outings.ball,side(),!ballVisible());
       renderer.render(scene,cam)
    }else drawFallback()
 }
 function animate(t){
    if(!visible||document.hidden){raf=0;return}
    raf=requestAnimationFrame(animate);
    const active=pets.some(p=>p.act||p.path.length||p.walk>.01||p.mode==='pet'||p.mode==='eat'||(p.lie>.004&&p.lie<.996));
    if(t-lastFrame<(active?31:96))return;
    lastFrame=t;
    const dt=Math.max(0,Math.min(.14,(t-prev)*.001));prev=t;
    outings.update(dt,card.open);
    for(const p of pets)move(p,dt);
    draw()
 }
 function update(){
    visible=preferences.showPets&&!!cam&&allowed;
    watchLabel();
    layer.hidden=!visible;
    if(!visible){cancelAnimationFrame(raf);raf=0;return}
    init();resize();
    objects[0].visible=!alt;objects[1].visible=alt;
    const mask=mode==='live'?cam.userData.cut||0:0;
    for(const m of objects[+alt].children)m.visible=!(m.userData.zone&mask);
    draw();
    if(!raf&&!document.hidden){prev=performance.now();raf=requestAnimationFrame(animate)}
 }
 function layout(which){
   if(alt===which)return;
   outings.reset();alt=which;
   for(const p of pets){
      if(alt&&(p.x>-.196&&p.z>.156)){p.x=p.index?-.809:-.289;p.z=p.index?1.11:2.35}
      activate(p,'idle',p.index?12:8);p.angle=p.yaw=.286;
   }
   if(distance(pets[0],pets[1])<.76){pets[0].x=-.233;pets[0].z=2.34;pets[1].x=-.79;pets[1].z=1.114}
 }
 function still(mask,f,which,isWide){
    layout(!!which);mode='photo';frame=f;allowed=isWide;
    cam=photoCamera(mask,f);
    const cx=Math.max(0,f.x),cy=Math.max(0,f.y);
    layer.style.clipPath='inset('+[cy,Math.max(0,stage.clientWidth-f.w-f.x),Math.max(0,stage.clientHeight-f.h-f.y),cx].join('px ')+'px)';
    update()
 }
 function live(camera,which){
    cam=camera;frame=null;layout(!!which);allowed=true;mode='live';
    layer.style.clipPath='';update()
 }
 function hit(e){
    if(!visible||hidden||!cam||!canvas)return 0;
    const box=stage.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    if(frame&&(x<frame.x||x>frame.x+frame.w||y<frame.y||y>frame.y+frame.h))return 0;
    if(hitBall(x,y))return 19;
    if(!renderer){
       const pet=pets.find(p=>onScreen(p)&&p.box&&Math.hypot((x-p.box.x)/p.box.size-.5,(y-p.box.y)/p.box.size-.47)<.27);
       return pet?pet.index+12:0
    }
    cast.setFromCamera({x:x/sw*2-1,y:1-y/sh*2},cam);
    const candidates=[];
    for(const p of pets){
       if(!onScreen(p))continue;
       const pt=projector(p,.362*p.unit);
       if(pt.z>1||pt.z< -1)continue;
       const h=new T.Vector3(p.x*side(),p.y+.39*p.unit,p.z).applyMatrix4(cam.matrixWorldInverse);
       const span=sh*p.unit*.43*cam.projectionMatrix.elements[5]/(cam.isOrthographicCamera?1:Math.max(.01,-h.z));
       if(Math.hypot(x-(pt.x+1)*.5*sw,y-(1-pt.y)*.5*sh)>span+6)continue;
       p.model.root.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent){o.userData.hit=p.index+12;candidates.push(o)}})
    }
    if(!candidates.length)return 0;
    const hits=cast.intersectObjects([...candidates,...objects[+alt].children.filter(m=>m.visible)],false);
    return hits[0]?.object.userData.hit||0
 }
 function highlight(i){
    if(hot===i-12)return;
    hot=i-12;
    for(const p of pets)p.model?.shine(p.index===hot);
    draw()
 }
 function open(k){
   const p=pets.find(p=>p.key===k);if(!p)return;
   if($('roomPanel').open)$('roomPanel').close();
   selected=p;$('renamePet').dataset.rename=k;$('petImage').src=p.img.src;$('petImage').alt=titles[k];
   $('species').textContent=typeOf[k];$('petName').textContent=titles[k];$('petState').textContent=titleOf[p.mode];
   card.showModal()
 }
 function heart(p){
   if(!cam||!visible||!onScreen(p))return;
   const n=$('heartFx'),pos=projector(p,.87*p.unit);
   if(pos.z>1||pos.z< -1)return;
   n.hidden=false;n.style.left=(pos.x+1)*sw*.5+'px';n.style.top=(1-pos.y)*sh*.5+'px';
   n.getAnimations?.().forEach(f=>f.cancel());
   n.animate([{opacity:0,transform:'translate(-50%,0) scale(.42)'},{opacity:1,transform:'translate(-50%,-90%) scale(1.12)',offset:.27},{opacity:0,transform:'translate(-50%,-192%) scale(.91)'}],{duration:1650,fill:'both'});
   clearTimeout(heartTimer);heartTimer=setTimeout(()=>n.hidden=true,1680)
 }
 function action(what){
    const p=selected;if(!p)return;
    const other=pets[1-p.index];
    card.close();
    preferences.showPets=true;$('showPets').checked=true;save();
    const offscreen=()=>!cam||(()=>{const a=projector(p,.38*p.unit);return Math.abs(a.x)>.85||Math.abs(a.y)>.82||a.z>1||a.z< -1})();
    if(!allowed||offscreen()||what==='call'&&opts.closeup?.())opts.home();
    update();petVoice(p.key);
    outings.interrupt(p,()=>{
    if(what==='call'){
       const callTo=p.index?[[-.33,2.685],[-.788,1.759],[.058,2.117],[-1.08,.718]]:[[.315,2.868],[-.188,2.412],[-.682,1.688],[.219,1.942]];
       for(const target of callTo){
          p.path=route(p,target,alt,other);
          if(p.path.length)break
       }
       if(p.path.length)activate(p,'call',20);
       else{p.angle=.08;activate(p,'pet',3.2)}
       popup(titles[p.key]+'来啦')
    }else if(what==='touch'){
       activate(p,'pet',3.8);p.angle=.23;
       popup(titles[p.key]+(p.index?'开心地摇起尾巴':'舒服地眯起眼睛'));heart(p)
    }else{
       activate(p,'eat',6.4);p.angle=safeBowl(p,alt,other);
       popup('给'+titles[p.key]+'添了一碗点心')
    }
    draw()
    })
 }
 for(const p of pets){p.btn.onclick=()=>open(p.key);updateStatus(p)}
 $('closePet').onclick=()=>card.close();outside(card);
 card.addEventListener('close',()=>{if(!card.open)selected=null});
 window.addEventListener('roomnames',()=>{
   for(const p of pets){
     p.img.alt=titles[p.key];p.btn.querySelector('b').textContent=titles[p.key]
   }
   if(selected&&card.open){$('petName').textContent=titles[selected.key];$('petImage').alt=titles[selected.key]}
 });
 for(const b of card.querySelectorAll('[data-pet-action]'))b.onclick=()=>action(b.dataset.petAction);
 for(const k of Object.keys(preferences)){
    const n=$(k);n.checked=preferences[k];n.onchange=()=>{
       preferences[k]=n.checked;save();
       if(k==='wander'&&!n.checked){
          outings.stopWandering();
          for(const p of pets)if(!p.act&&['walk','lie','sleep'].includes(p.mode))activate(p,'idle',10)
       }
       if(k==='showPets'&&!n.checked)outings.reset();
       update()
    }
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
 return {still,live,hit,open,play,highlight,
  pause(){allowed=false;update()},
  snapshot(g){if(!visible||!canvas||hidden)return;draw();g.save();
    if(frame){g.beginPath();g.rect(frame.x,frame.y,frame.w,frame.h);g.clip()}
    g.drawImage(canvas,0,0,sw,sh);g.restore()},
  lighting(config){
    const night=config.mood==='night',day=config.mood==='noon';
    key.color.setHex(day?0xfff5ef:night?0xffd29a:0xffd09f);
    ambient.color.setHex(day?0xe6f4ff:night&&!config.lamp?0xaec9fb:0xffeed9);
    rim.intensity=night&&!config.lamp?.37:day?1.89:1.13;
    key.intensity=config.lamp?(night?1.34:1.93):night?.16:1.26;
    ambient.intensity=night&&!config.lamp?.61:day?1.82:1.24;draw()
  }
 }
}
