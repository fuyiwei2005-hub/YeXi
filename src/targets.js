import {$,keys,titles,icon,openTasks,remaining,summaryFor,bookURL} from './tasks.js';
import {groups,original,kitchenURL} from './lists.js';
import {playSpots} from './activities.js';
import {collection} from './records.js';
import {openRecords} from './items.js';
const stage=$('stage'),glow=$('glow'),markers=$('markers'),tip=$('objectName'),ctx=glow.getContext('2d');
export const roleNo=name=>Math.max(0,keys.indexOf(name));
const buttons=[],decoded=new WeakMap();
let frame=null,hoverId=0,shown=true,activePaint=0,gesture=false,callbacks={},pointer=null;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const mobile=()=>matchMedia('(pointer:coarse)').matches||stage.clientWidth<650;
export const currentFrame=()=>frame;
const valid=id=>Number.isInteger(id)&&id>=1&&id<keys.length&&id!==11;
const markersFor=[5,9,1,10,4,2,3,14,15,6,7,8,16,19,18,17];
const labelFor=i=>i===1||i===5||i===9;
const tagText=i=>titles[keys[i]]!==original[keys[i]]?titles[keys[i]]:i===9?'菜单':i===5?'账本':'饮品榜';
const pet=id=>id===12||id===13;
export function pinCounts(){
 for(const i of markersFor){
   const b=buttons[i];if(!b)continue;
   const key=keys[i];let hint=titles[key];
   if(labelFor(i))b.querySelector('.flag span').textContent=tagText(i);
   if(groups.includes(key)){
      const s=summaryFor(key),count=s.active,badge=b.querySelector('.num');
      b.classList.toggle('urgent',!!s.late);
      b.classList.toggle('today',!!s.today);
      badge.hidden=count===0;badge.textContent=count>99?'99+':count;
      if(count)hint+='，'+count+' 项待办'
   }
   b.setAttribute('aria-label',hint)
 }
}
export function initTargets(opts){
 callbacks=opts;
 try{shown=localStorage.getItem('night-haven/room/show-pins')!=='no'}catch{}
 for(const i of markersFor){
   const link=i===5||i===9;
   const n=document.createElement(link?'a':'button');
   n.className='pin';n.dataset.part=keys[i];n.hidden=true;
   if(link){n.href=i===5?bookURL:kitchenURL;n.referrerPolicy='no-referrer'}
   if(labelFor(i)){
     n.classList.add('ledger',i===9?'menuPin':i===1?'cupPin':'bookPin');
     const flag=document.createElement('span');flag.className='flag';flag.append(icon(i===5?'book':i===1?'cup':keys[i]));
     const word=document.createElement('span');word.textContent=tagText(i);flag.append(word);
     if(link)flag.append(icon('up'));
     n.append(flag)
   }else{
     const badge=document.createElement('span');badge.className='num';badge.hidden=true;n.append(badge);
     if(i>5&&i<11){n.classList.add('stashPin');n.append(icon(keys[i]))}
   }
   if(i>=14)n.classList.add('smallPin');
   let start;
   n.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY]});
   n.addEventListener('click',e=>{
     if(e.detail&&start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>8){e.preventDefault();return}
     if(!link){e.preventDefault();choose(i)}
     else {clearSelection();callbacks.remember?.()}
   });
   n.onpointerenter=e=>{if(e.pointerType!=='touch'&&!e.buttons)hover(i,e)};
   n.onpointerleave=()=>hover(0);
   n.onfocus=()=>{if(n.matches(':focus-visible'))hover(i)};
   n.onblur=()=>hover(0);
   buttons[i]=n;markers.append(n)
 }
 $('pinsToggle').onclick=()=>{
   shown=!shown;
   try{localStorage.setItem('night-haven/room/show-pins',shown?'yes':'no')}catch{}
   syncPins();hover(0);if(frame&&shown&&!gesture)reflowPins()
 };
 syncPins();pinCounts();
 window.addEventListener('roomnames',()=>{clearSelection();pinCounts();if(frame&&!gesture)reflowPins()})
}
function reflowPins(){
 if(!frame)return;
 const {W,H,buf,w,h,x,y,areas}=frame,sw=stage.clientWidth,sh=stage.clientHeight;
 const k=Math.max(w/sw,h/sh);
 installFrame(W,H,buf,w/h,areas,{k,x:x-(sw-w)/2,y:y-(sh-h)/2})
}
function syncPins(){
 $('pinsToggle').setAttribute('aria-pressed',String(shown));
 $('pinsToggle').title=shown?'隐藏互动标记':'显示互动标记';
 markers.hidden=!shown||!frame||gesture
}
function paintTarget(){
 const id=hoverId;
 if(!frame||!id||gesture||pet(id)){activePaint=0;glow.hidden=true;return}
 if(id===activePaint&&!glow.hidden)return;
 const {W,H,buf,areas,x,y,w,h}=frame,area=areas[id];
 if(!area||!area.count){glow.hidden=true;activePaint=0;return}
 const {l,r,t,b}=area,gw=r-l+1,gh=b-t+1;
 const im=ctx.createImageData(gw,gh),data=im.data;
 const edge=Math.max(1,Math.round(W/w*1.4));
 for(let j=t;j<=b;j++)for(let i=l;i<=r;i++){
    const p=j*W+i;
    if(buf[p]!==id)continue;
    const off=4*((j-t)*gw+i-l);
    const border=buf[p-edge]!==id||buf[p+edge]!==id||buf[p-edge*W]!==id||buf[p+edge*W]!==id;
    data[off]=255;data[off+1]=border?207:162;data[off+2]=border?119:55;data[off+3]=border?208:31
 }
 glow.width=gw;glow.height=gh;
 Object.assign(glow.style,{left:x+l*w/W+'px',top:y+t*h/H+'px',width:gw*w/W+'px',height:gh*h/H+'px'});
 ctx.putImageData(im,0,0);glow.hidden=false;activePaint=id
}
function showName(id){
 const key=keys[id],kind=titles[key];let note='',preview='';
 if(groups.includes(key)){
    const s=summaryFor(key);preview=s.first||'';
    note=s.active?s.active+' 项待办 · 点击查看':s.completed?'全部完成 · 点击查看':'点击编辑待办'
 }else if(id===5)note='打开轻账总览 ↗';
 else if(id===9)note='今天吃什么 ↗';
 else if(id===1)note='记录饮品 · 查看榜单';
 else if(playSpots[key])note=playSpots[key];
 else if(pet(id))note=id===12?'橘猫 · 摸摸我':'萨摩耶 · 摸摸我';
 else{const n=collection(key).length;note=(n?n+' 件物品 · ':'')+'打开物品清单'}
 $('glimpse').textContent=preview;$('glimpse').hidden=!preview;
 $('objectIcon').replaceChildren(icon(id===5?'book':key));
 $('furnitureName').textContent=kind;$('actionHint').textContent=note;
 tip.setAttribute('aria-label',kind+'，'+note);
 tip.hidden=false;positionTip()
}
function positionTip(){
 if(!hoverId||!frame){tip.hidden=true;return}
 const a=frame.areas[hoverId];
 const sx=pointer?.x??a?.x??stage.clientWidth/2,sy=pointer?.y??a?.y??stage.clientHeight/2;
 const w=tip.offsetWidth,h=tip.offsetHeight;
 const tx=clamp(sx-w*.5,7,stage.clientWidth-w-7),above=sy>h+30;
 tip.style.left=tx+'px';tip.style.top=clamp(above?sy-h-21:sy+26,6,stage.clientHeight-h-6)+'px';
 tip.style.setProperty('--tip',clamp(sx-tx,14,w-14)+'px');
 tip.classList.toggle('below',!above)
}
export function hover(id,e){
 if(gesture||!valid(id)||document.querySelector('dialog[open]')||document.body.classList.contains('quiet'))id=0;
 if(hoverId===id)return;
 buttons[hoverId]?.classList.remove('hot');hoverId=id;
 const b=stage.getBoundingClientRect();pointer=e?{x:e.clientX-b.x,y:e.clientY-b.y}:null;
 buttons[id]?.classList.add('hot');stage.classList.toggle('over',!!id);
 callbacks.highlight?.(id);
 if(id)showName(id);else tip.hidden=true;
 paintTarget()
}
export function clearSelection(){hover(0);tip.hidden=glow.hidden=true;activePaint=0}
export function choose(id){
 clearSelection();
 if(!valid(id)||document.body.classList.contains('quiet')){callbacks.breakQuiet?.();return}
 const k=keys[id];
 if(id===5||id===9){callbacks.remember?.();location.assign(id===5?bookURL:kitchenURL);return}
 if(groups.includes(k))openTasks(k,buttons[id]?.offsetWidth?buttons[id]:$('overview'));
 else if(pet(id))callbacks.pet?.(k);
 else if(playSpots[k])callbacks.play?.(k);
 else openRecords(k)
}
export function moving(keepScene=false){
 gesture=true;hover(0);markers.hidden=true;tip.hidden=true;glow.hidden=true;activePaint=0;
 if(!keepScene)callbacks.hideWeather?.()
}
export function clearFrame(){clearSelection();frame=null;moving()}
function locate(W,H,buf,x0=0,y0=0,x1=W,y1=H){
  const areas=Array.from({length:keys.length},()=>({count:0,l:W,r:0,t:H,b:0,sx:0,sy:0}));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=buf[y*W+x];if(!i||i>=keys.length)continue;
    const a=areas[i];
    ++a.count;a.l=Math.min(a.l,x);a.r=Math.max(a.r,x);a.t=Math.min(a.t,y);a.b=Math.max(a.b,y);a.sx+=x;a.sy+=y
  }
  // Find a visible, interior point for each marker, including irregular or partially occluded silhouettes.
  for(const id of markersFor){
    const a=areas[id];if(!a.count)continue;
    const sx=a.sx/a.count,sy=a.sy/a.count;
    let score=Infinity;
    const step=Math.max(1,Math.floor(Math.sqrt(a.count)/100));
    for(let y=a.t;y<=a.b;y+=step)for(let x=a.l;x<=a.r;x+=step){
      const j=y*W+x;if(buf[j]!==id)continue;
      let s=(x-sx)**2+(y-sy)**2;
      if(s>=score)continue;
      for(const r of [1,2,4,8,15,25]){
        if(buf[j+r]!==id||buf[j-r]!==id||buf[j+r*W]!==id||buf[j-r*W]!==id){s+=(30-r)**2*2;break}
      }
      if(s<score){score=s;a.u=x;a.v=y}
    }
    if(!Number.isFinite(score))a.count=0
  }
  return areas
}
export function installFrame(W,H,buf,ratio=null,areas=null,offset=null){
  const sw=stage.clientWidth,sh=stage.clientHeight;
  let w=sw,h=sh;
  if(ratio){w=Math.min(sw,sh*ratio);h=w/ratio}
  w*=offset?.k||1;h*=offset?.k||1;
  const x=(sw-w)/2+(offset?.x||0),y=(sh-h)/2+(offset?.y||0);
  if(offset?.k>1){
    areas=locate(W,H,buf,Math.max(0,Math.ceil(-x*W/w)),Math.max(0,Math.ceil(-y*H/h)),Math.min(W,Math.floor((sw-x)*W/w)),Math.min(H,Math.floor((sh-y)*H/h)))
  }
  areas??=locate(W,H,buf);
  frame={W,H,buf,w,h,x,y,areas};
  gesture=false;activePaint=0;syncPins();
  const used=[],labels=[];
  const crowded=sw<680||sh<460;
  const viewport=stage.getBoundingClientRect();
  const obstacles=['glass','lighting','prev','next','daily','viewTitle','help'].map(id=>{
    const b=$(id).getBoundingClientRect();
    if(!b.width||!b.height)return null;
    return {l:b.left-viewport.left,t:b.top-viewport.top,r:b.right-viewport.left,b:b.bottom-viewport.top}
  }).filter(Boolean);
  // Locate the pins on the corresponding visible surfaces. At the edge of a
  // close-up, controls take precedence over an unrelated, partially visible item.
  const clear=(X,Y,gap)=>{
     const pad=crowded?10:13;
     if(X<pad||Y<pad||X>sw-pad||Y>sh-pad)return false;
     if(obstacles.some(o=>X>o.l-pad&&X<o.r+pad&&Y>o.t-pad&&Y<o.b+pad))return false;
     return !used.some(o=>Math.hypot(X-o.x,Y-o.y)<gap)
  };
  for(const i of markersFor){
    const a=areas[i],b=buttons[i];b.hidden=true;
    if(!a.count)continue;
    const bw=(a.r-a.l)*w/W,bh=(a.b-a.t)*h/H;
    const isLabel=labelFor(i);
    if(!isLabel&&(bw<7||bh<7||a.count*w/W*h/H<65))continue;
    if(isLabel&&(bw<3||bh<4||a.count*w/W*h/H<14))continue;
    a.x=x+(a.u+.5)*w/W;a.y=y+(a.v+.5)*h/H;
    const gap=crowded?25:32;
    if(!clear(a.x,a.y,gap)){
       let score=Infinity,alt=null;
       const step=Math.max(1,Math.ceil(Math.max(a.r-a.l,a.b-a.t)/80));
       for(let v=a.t;v<=a.b;v+=step)for(let u=a.l;u<=a.r;u+=step){
          const p=v*W+u;if(buf[p]!==i)continue;
          const X=x+(u+.5)*w/W,Y=y+(v+.5)*h/H;
          if(!clear(X,Y,crowded?18:23))continue;
          let fraction=(X-a.x)**2+(Y-a.y)**2;
          if(!clear(X,Y,gap))fraction+=2500;
          for(const radius of [3,6,9]){
             const ds=Math.max(1,Math.ceil(radius*W/w));
             if(buf[p-ds]!==i||buf[p+ds]!==i||buf[p-ds*W]!==i||buf[p+ds*W]!==i){fraction+=480;break}
          }
          if(fraction<score){score=fraction;alt=[X,Y]}
       }
       if(!alt)continue;
       [a.x,a.y]=alt
    }
    used.push(a);
    b.style.left=a.x+'px';b.style.top=a.y+'px';b.hidden=false;
    if(isLabel)labels.push({a,b,i})
  }
  // Test the actual space taken by each label against every anchor and the HUD.
  // Flip or move the flag first, keeping the hit area attached to the real model.
  for(const {a,b,i} of labels){
    const tag=b.querySelector('.flag');tag.hidden=false;
    const ww=tag.offsetWidth||(crowded?51:78),hh=tag.offsetHeight||(crowded?23:28);
    let choice=null,score=Infinity;
    const upper=clamp(a.y-(y+a.t*h/H)+6,crowded?17:21,Math.min(87,sh*.22));
    const lower=clamp(y+(a.b+1)*h/H-a.y+6,crowded?17:21,Math.min(87,sh*.22));
    for(const low of [false,true])for(const lift of [low?lower:upper,(low?lower:upper)+20,20,55,84])for(const dx of [0,-.27,.27,-.56,.56,-.95,.95]){
       const cx=clamp(a.x+dx*ww,ww/2+5,sw-ww/2-5),cy=a.y+(low?1:-1)*(lift+hh/2);
       const box={l:cx-ww/2,t:cy-hh/2,r:cx+ww/2,b:cy+hh/2};
       if(box.t<5||box.b>sh-5)continue;
       if(obstacles.some(o=>box.r>o.l-3&&box.l<o.r+3&&box.b>o.t-3&&box.t<o.b+3))continue;
       const pad=crowded?10:13;
       if(used.some(o=>o!==a&&o.x>box.l-pad&&o.x<box.r+pad&&o.y>box.t-pad&&o.y<box.b+pad))continue;
       const weight=(low?18:0)+Math.abs(cx-a.x)*.81+Math.abs(lift-(low?lower:upper))*.88;
       if(weight<score){
           choice={low,slide:cx-a.x,lift,box};score=weight
       }
    }
    if(!choice){tag.hidden=true;continue}
    obstacles.push(choice.box);
    const {low,slide,lift}=choice;
    b.classList.toggle('low',low);b.style.setProperty('--lift',lift+'px');
    b.style.setProperty('--slide',slide+'px');
    const tail=clamp(slide,-ww*.39,ww*.39),delta=slide-tail;
    b.style.setProperty('--tail',tail+'px');
    const wire=clamp(lift-Math.min(lift-6,(low?lower:upper)-7),6,lift);
    b.style.setProperty('--slant',Math.atan2(delta,wire)*(low?-1:1)+'rad');
    b.style.setProperty('--wire-len',Math.hypot(wire,delta)+'px')
  }
  positionTip();paintTarget();callbacks.frame?.(frame);
  return areas
}
export function setStill(mask,ratio,offset){
  let obj=decoded.get(mask);
  const {width:w,height:h}=mask;
  if(!obj){
    const raw=atob(mask.rle),buf=new Uint8Array(w*h);
    let p=0;
    for(let i=0;i<raw.length;i+=3){
      const len=raw.charCodeAt(i)+(raw.charCodeAt(i+1)<<8);
      buf.fill(raw.charCodeAt(i+2),p,p+len);p+=len
    }
    obj={buf,areas:locate(w,h,buf)};decoded.set(mask,obj)
  }
  installFrame(w,h,obj.buf,ratio,obj.areas,offset)
}
export function pick(e,pad=false){
  if(gesture||!frame)return 0;
  const pet=callbacks.hitPet?.(e);if(pet)return pet;
  const {W,H,buf,x,y,w,h}=frame,b=stage.getBoundingClientRect();
  const u=Math.floor((e.clientX-b.left-x)*W/w),v=Math.floor((e.clientY-b.top-y)*H/h);
  if(u<0||v<0||u>=W||v>=H)return 0;
  const id=buf[v*W+u];
  const touch=e.pointerType==='touch';
  // In a full-room view the entire cup can be only a few CSS pixels wide.
  // Resolve small touch targets before the surface immediately behind them.
  if(pad&&(id===4||id===7)){
     const other=id===4?10:9,area=frame.areas[other];
     const radius=(id===4?(touch?4:1.15):(touch?1.45:.74))*W/w;
     if(area?.count&&u>=area.l-radius&&u<=area.r+radius&&v>=area.t-radius&&v<=area.b+radius){
        for(let j=Math.max(-v,-Math.floor(radius));j<=radius&&j+v<H;j++)
        for(let i=Math.max(-u,-Math.floor(radius));i<=radius&&i+u<W;i++)
           if(i*i+j*j<=radius*radius&&buf[(j+v)*W+i+u]===other)return other
     }
  }
  if(id||!pad)return valid(id)?id:0;
  const tol=Math.ceil((touch?9:2.2)*W/w);
  let s=Infinity,res=0;
  for(let dy=-tol;dy<=tol;dy++){
    const cy=v+dy;if(cy<0||cy>=H)continue;
    for(let dx=-tol;dx<=tol;dx++){
      const cx=u+dx;if(cx<0||cx>=W)continue;
      const key=buf[cy*W+cx],d=dx*dx+dy*dy;
      if(valid(key)&&d<=tol**2&&d<s){s=d;res=key}
    }
  }
  return res
}
