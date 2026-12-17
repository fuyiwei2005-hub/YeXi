import {imageURL,hosted} from './media.js';
import {$,icon,titles,initTasks,popup,openTasks} from './tasks.js';
import {photoControls} from './magnify.js';
import {initTargets,clearFrame,clearSelection,hover,pick,choose,pinCounts,setStill,roleNo} from './targets.js';
import {loadRoom} from './surface.js';
import {initEnvironment,refreshEnvironment,state,nextMood,renderKey} from './environment.js';
import {initRecords,outside} from './items.js';
import {initConsole,showPanel} from './console.js';
import {initSound,focusSound} from './sound.js';
import {windowWeather} from './weather.js';
import {companions} from './companions.js';
import {snapshot} from './capture.js';
import {roomTaps} from './taps.js';
import {fillEdges} from './matte.js';

const stage=$('stage');
const names=[],cameraNames=[];
const photoToLive=[0,4,2,3,0,5,6,7,1,1,8,9,10,11,12,13];
const liveToPhoto=[0,9,2,3,1,5,6,7,10,11,12,13,14,15];
const isPlan=()=>photo===8||photo===9;
function syncViewNames(){
  const baggage=titles.case+'与'+titles.bag;
  const views=[titles.fridge,baggage,titles.cup];
  const play=[titles.tree,titles.treats,titles.toys,'爬架时光','点心角','地毯传球'];
  names.splice(0,names.length,'全景','会客区','窗前长桌',titles.tea,'入室视角',...views,'L 形俯视','正投影',...play);
  cameraNames.splice(0,cameraNames.length,'全景','俯视','窗前长桌',titles.tea,'会客区',...views,...play)
}
syncViewNames();
window.addEventListener('roomnames',()=>{
  syncViewNames();setNav();
  if(slot<0)$('render').alt='夜栖互动房间 · '+$('sky').innerText+' · '+names[photo]
});
const shots=JSON.parse($('shots').textContent),masks=JSON.parse($('maps').textContent);
let room,loadOnce,slot=-1,photo=0,view=0,tape=false,taskId=0;
let light=state(),quiet=false,focusing=false,alignId=0;
const remember=()=>{
 try{history.replaceState({nightHaven:3,slot,photo,view,zoom:slot<0?photos.value():null},'')}catch{}
};
const activeShot=()=>photo===0&&stage.clientHeight>=stage.clientWidth*1.08?shots[10]:shots[photo<10?photo:photo+1];
const reset=()=>slot<0?slide(0):look(0);
const capture=()=>{if(slot>=0&&!room){popup('3D 房间正在准备中');return}snapshot(slot<0?null:room,weather,pets)};
const weather=windowWeather();
const playPhoto=k=>k==='tree'?13:k==='toys'?15:14;
const nearPlay=k=>k&&(slot<0?photo===playPhoto(k):view===photoToLive[playPhoto(k)]);
let followPlay=false;
function seePlay(k,request=false){
 if(!request&&(!followPlay||quiet||tape))return;
 followPlay=false;
 const next=playPhoto(k);
 if(nearPlay(k)){
    if(request)reset();
    return
 }
 if(slot<0){
    if(isPlan()){
       if(request)open3D(1,false,photoToLive[next]);
       return
    }
    slide(next,true)
 }else look(photoToLive[next])
}
function travel(k){
 if(slot<0){
   if(!isPlan()&&!nearPlay(k)&&(photo!==0||photos.value().k>1))slide(0,true)
 }else if(!nearPlay(k)&&view!==1)look(0);
 followPlay=true
}
const pets=companions({home:reset,nearPlay,travel,watch:seePlay,closeup:()=>slot<0?photo!==0||photos.value().k>1:!([0,1].includes(view))});
stage.addEventListener('wheel',()=>{followPlay=false},{passive:true});
stage.addEventListener('pointerdown',()=>{followPlay=false},true);
function stillOverlay(f){
    fillEdges(f);pets.still(masks[activeShot().key],f,isPlan(),[0,4,8,9,13,14,15].includes(photo))
}
let motion=0;
const photos=photoControls({
 tracking({x,y,k}){
    cancelAnimationFrame(motion);
    motion=requestAnimationFrame(()=>{
       if(slot>=0)return;
       const sw=stage.clientWidth,sh=stage.clientHeight,r=activeShot().ratio;
       const w=Math.min(sw,sh*r)*k,h=w/r,f={x:x+(sw-w)/2,y:y+(sh-h)/2,w,h};
       stillOverlay(f);weather.follow(f)
    })
 },
 active:()=>slot<0,
 ratio:()=>activeShot().ratio,
 align:offset=>{const s=activeShot();setStill(masks[s.key],s.ratio,offset)},
 shift:x=>slide(photo+x),
 updated:k=>{
   stage.classList.toggle('expand',k>1);
   stage.classList.toggle('roomForAgenda',stage.clientHeight-stage.clientWidth/activeShot().ratio>217);
   help()
 }
});

initTargets({
 remember,
 frame:f=>{
   cancelAnimationFrame(motion);weather.setFrame(f);
   if(slot<0)stillOverlay(f)
 },
 hideWeather(){weather.hide();if(slot<0)pets.pause()},
 hitPet:e=>pets.hit(e),highlight:i=>pets.highlight(i),pet:k=>pets.open(k),play:k=>pets.play(k),
 breakQuiet(){if(quiet)immerse(false)}
});
initTasks(pinCounts);initRecords(pinCounts);initSound();roomTaps();
initConsole({focus:()=>immerse(true),reset,measure,capture,hide:()=>immerse(false)});
initEnvironment(config=>{
  const changed=renderKey(config)!==renderKey(light);light=config;
  weather.set(config.weather);pets.lighting(config);
  if(slot<0&&changed&&$('render').getAttribute('src'))drawShot(true);
  if(slot>=0)room?.lighting(config)
});
function bindSurface(element,spatial){
  const touches=new Map();
  const cancel=e=>{touches.delete(e.pointerId);hover(0)};
  element.addEventListener('pointerdown',e=>{
    if(slot<0||e.button!==0)return;
    const anchor=e.target.closest?.('.pin');
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY,pinned:roleNo(anchor?.dataset.part),blocked:!e.isPrimary});
    if(touches.size>1)for(const p of touches.values())p.blocked=true
  },true);
  function testMove(e){
    const p=touches.get(e.pointerId);
    if(!p)return;
    if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>(e.pointerType==='touch'?9:5))p.blocked=true
  }
  element.addEventListener('pointermove',e=>{
    if(slot<0)return;
    testMove(e);
    if(e.buttons||e.pointerType==='touch'||tape)return;
    hover(roleNo(e.target.closest?.('.pin')?.dataset.part)||pick(e),e)
  });
  element.addEventListener('pointerleave',e=>{
    hover(0);if(!element.hasPointerCapture(e.pointerId))touches.delete(e.pointerId)
  });
  element.addEventListener('pointercancel',cancel);
  element.addEventListener('pointerup',e=>{
    const p=touches.get(e.pointerId);testMove(e);touches.delete(e.pointerId);
    if(slot<0||!p||p.blocked||!e.isPrimary||e.button!==0)return;
    if(p.pinned&&e.target.closest?.('.pin'))return;
    if(tape){if(spatial)room.distance(e);return}
    if(spatial)room.ensure();
    const id=p.pinned||pick(e,true);
    if(id===5||id===9||!id)choose(id);
    else requestAnimationFrame(()=>{if(!document.querySelector('dialog[open]'))choose(id)})
  },true);
  element.addEventListener('dragstart',e=>e.preventDefault())
}

function galleryList(){
 const active=slot<0?photo:view;
 const viewList=slot<0?names:cameraNames;
 const icons=slot<0?['cam','table','left','tea','lamp','fridge','case','cup','cam','measure','tree','treats','toys','cat','treats','dog']:['cam','measure','left','tea','table','fridge','case','cup','tree','treats','toys','cat','treats','dog'];
 $('angleMode').textContent=(slot<0?'高清镜头':slot?'3D L 形':'3D 直排')+' · '+viewList.length+' 个视角';
 $('angleList').replaceChildren(...viewList.map((name,i)=>{
    const b=document.createElement('button'),t=document.createElement('span');
    b.dataset.index=i;b.title=name;t.textContent=name;b.append(icon(icons[i]),t);
    if(i===active)b.setAttribute('aria-current','true');
    b.onclick=()=>{$('anglePanel').close();slot<0?slide(i):look(i)};
    return b
 }))
}
$('angleClose').onclick=()=>$('anglePanel').close();outside($('anglePanel'));
$('openAngles').onclick=()=>{
 clearSelection();galleryList();$('anglePanel').showModal();
 const b=$('angleList').querySelector('[aria-current=true]');b?.focus({preventScroll:true});b?.scrollIntoView({block:'nearest'})
};
function setNav(){
  ['gallery','main','plan'].forEach((id,i)=>{
    const el=$(id),active=i-1===slot;
    el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active))
  });
  const still=slot<0,labels=still?names:cameraNames,idx=still?photo:view;
  $('photo').hidden=$('prev').hidden=$('next').hidden=!still;
  $('load3d').hidden=true;
  stage.classList.toggle('still',still);
  stage.classList.toggle('expand',still&&photos.value().k>1);
  if(!still){
    $('less').disabled=$('more').disabled=false;
    $('scaleHome').replaceChildren(icon('reset'));
    stage.classList.remove('enlarged')
  }
  $('views').replaceChildren(...labels.map((title,i)=>{
    const b=document.createElement('button');b.textContent=title;b.title=title;
    b.classList.toggle('active',i===idx);
    if(i<7||i===(idx>=8?idx:7))b.classList.add('quickAngle');
    if(i===idx)b.setAttribute('aria-current','true');
    b.onclick=()=>{if(still)slide(i);else look(i)};return b
  }));
  const active=$('views').querySelector('.active');
  if($('anglePanel').open)galleryList();
  if(active){const sc=$('views');sc.scrollLeft=active.offsetLeft-sc.offsetLeft-(sc.clientWidth-active.offsetWidth)/2}
  const num=n=>('0'+n).slice(-2);
  const slash=document.createElement('em');slash.textContent='/';
  $('counter').replaceChildren(num(idx+1),' ',slash,' ',num(labels.length));
  $('reset').title=still?'回到全景':'复位镜头';
  $('viewTitle').textContent=still?names[photo]:(slot?'L 形':'直排')+'　/　'+cameraNames[view];
  help()
}
function help(){
  stage.classList.toggle('tape',tape);
  $('measure').setAttribute('aria-pressed',String(tape));
  $('pinsToggle').disabled=tape;
  $('helpText').textContent=tape?'点选模型上两点量距 · 点读数退出':
    slot<0?(photos.value().k>1?'拖动查看细节 · 点中间的百分比复位':stage.clientWidth<650?'轻触物件 · 双指缩放':'悬停看名称 · 单击打开 · 滚轮缩放'):
    (stage.clientWidth<690?'轻触打开 · 拖动旋转 · 双指缩放':'单击打开 · 拖动旋转 · 滚轮缩放 · 右键平移');
  $('measureText').hidden=!tape
}
function alignStill(){
  if($('render').dataset.shot!==activeShot().key){clearFrame();drawShot();photos.reset()}
  else photos.refit()
}
function drawShot(fade=false){
  const img=$('render'),key=activeShot().key;img.dataset.shot=key;
  if(fade&&img.complete&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    $('lastScene')?.remove();
    const layer=img.cloneNode(false);layer.id='lastScene';layer.alt='';layer.setAttribute('aria-hidden','true');
    $('photo').append(layer);
    const a=layer.animate([{opacity:1},{opacity:0}],{duration:430,delay:65,fill:'both',easing:'ease'});
    a.onfinish=a.oncancel=()=>layer.remove()
  }else $('lastScene')?.remove();
  const path=imageURL('s-'+renderKey(light)+'-'+key);
  if(hosted){
    const waiting=$('waitingShot');
    waiting.hidden=true;
    img.onerror=()=>{
      if(slot>=0||img.dataset.shot!==key)return;
      waiting.hidden=false;waiting.classList.add('error');$('retryImage').hidden=false;
      $('waitingText').textContent='画面加载失败'
    };
    img.onload=()=>{waiting.hidden=true;waiting.classList.remove('error')};
    $('retryImage').onclick=()=>{img.src=path+'?reload='+Date.now();waiting.hidden=true};
    setTimeout(()=>{
       if(!img.complete&&img.dataset.shot===key&&slot<0){
          waiting.hidden=false;$('retryImage').hidden=true;$('waitingText').textContent='正在载入房间…'
       }
    },410)
  }
  img.src=path;
  img.alt='夜栖互动房间 · '+$('sky').innerText+' · '+names[photo]
}
function slide(i,fade=false){
  followPlay=false;taskId++;room?.hide();clearFrame();slot=-1;tape=false;
  photo=(i+names.length)%names.length;setNav();
  drawShot(fade);photos.reset()
}
function look(i){
  followPlay=false;
  if(slot<0)return;
  if(!room){view=i;setNav();$('load3d').hidden=false;return}
  if(tape){tape=false;room.tape(false)}
  view=i;room.look(slot,i);setNav()
}
async function open3D(n,measuring=false,initial=null){
  if(slot===n&&room&&!measuring){look(0);return}
  const id=++taskId;
  slot=n;view=initial??0;tape=false;$('waitingShot').hidden=true;
  room?.hide();clearFrame();pets.pause();setNav();
  $('viewTitle').textContent='';$('load3d').hidden=false;
  if(!loadOnce)$('loadProgress').textContent='正在打开 3D 房间';
  try{
    if(!loadOnce){
      if(!document.getElementById('data'))await new Promise(r=>window.addEventListener('DOMContentLoaded',r,{once:true}));
      if(!document.createElement('canvas').getContext('webgl2'))throw Error('WebGL2 unavailable');
      loadOnce=loadRoom((cam,n,i)=>pets.live(cam,n)).then(r=>{
        bindSurface($('world'),true);
        r.canvas.addEventListener('webglcontextlost',e=>{
          e.preventDefault();loadOnce=null;room?.canvas.remove();room=null;slide(slot===1?8:0);
          popup('显卡连接中断，已切换到可交互的高清视图。')
        });
        return r
      })
    }
    room=await loadOnce;
    if(taskId!==id||slot!==n)return;
    refreshEnvironment();room.lighting(light);look(view);
    if(measuring)measure()
  }catch(err){
    console.warn('3D fallback',String(err));
    if(taskId!==id)return;
    loadOnce=null;slide(n?8:0);popup(String(err).includes('WebGL')?'3D 需要 WebGL 2，已切换到可交互的高清镜头。':'未能载入 3D，已返回高清视图。请稍后重试。')
  }
}
function measure(){
  if(slot<0){open3D(isPlan()?1:0,true,photoToLive[photo]);return}
  if(!room)return;
  tape=!tape;room.tape(tape);help()
}

function zoom(by){if(slot<0)photos.scale(by);else room?.zoom(by)}
function zero(){if(slot<0)photos.reset();else look(view)}
function immerse(focus=false){
 if(tape)measure();
 const before=focusing;quiet=!quiet;focusing=quiet&&focus;
 if(before!==focusing)focusSound(focusing);
 document.body.classList.toggle('quiet',quiet);
 $('quiet').setAttribute('aria-pressed',String(quiet));
 clearSelection();
 if(quiet){
   if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
   popup((focusing?'专注模式':'已隐藏界面')+' · 轻触画面或按 Esc 退出')
 }else $('toast').hidden=true;
 if(slot<0)alignStill();else room?.fit();
}
$('quiet').onclick=()=>immerse(false);$('less').onclick=()=>zoom(.8);$('more').onclick=()=>zoom(1.25);
$('scaleHome').onclick=zero;
$('main').onclick=()=>open3D(0);$('plan').onclick=()=>open3D(1);
$('gallery').onclick=()=>slide(slot===1?8:slot===0?liveToPhoto[view]:photo);
$('prev').onclick=()=>slide(photo-1);$('next').onclick=()=>slide(photo+1);
$('reset').onclick=reset;
for(const id of ['overview','dueShortcut','daily'])$(id).addEventListener('click',clearSelection);
function refit(){
 cancelAnimationFrame(alignId);
 alignId=requestAnimationFrame(()=>{if(slot<0)alignStill();else room?.fit();help()})
}
window.addEventListener('resize',refit);
new ResizeObserver(refit).observe(stage);
window.addEventListener('keydown',e=>{
 if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
 const k=e.key.toLowerCase();
 if(e.key==='Escape'){
   if(tape)measure();else if(quiet)immerse(false);
   else if(!$('objectName').hidden)clearSelection();
   else if(slot<0&&photos.value().k>1)zero();else clearSelection()
 }
 if(!e.repeat){
    if(k==='l')nextMood();
    if(k==='i')immerse(false);
    if(k==='s')capture();
    if(k==='0')zero();
    if(!quiet&&(k==='/'||k==='t')){e.preventDefault();clearSelection();openTasks(null,$('overview'),'rooms',k==='/')}
    if(!quiet&&k==='m')showPanel('things')
 }
 if(['+','='].includes(e.key))zoom(1.25);
 if(e.key==='-')zoom(.8);
 if(slot===-1&&e.key==='ArrowRight')slide(photo+1);
 if(slot===-1&&e.key==='ArrowLeft')slide(photo-1)
});
window.addEventListener('pageshow',e=>{if(e.persisted)refit()});
window.addEventListener('pagehide',remember);
const back=performance.getEntriesByType('navigation')[0]?.type==='back_forward'?history.state:null;
if(back?.nightHaven===3&&[0,1].includes(back.slot))open3D(back.slot,false,cameraNames[back.view]?back.view:null);
else {slide(back?.nightHaven===3&&names[back.photo]?back.photo:0);if(back?.zoom)photos.restore(back.zoom)}
