// Some touch browsers suppress the compatibility click immediately after a
// two-finger gesture. Keep the ordinary click path and use a single fallback
// only for a stationary primary tap on the same still-visible room control.
export function roomTaps(){
 const path='.topbar button,.footbar button,#lighting button,#glass button,#prev,#next,#daily,#measureText,.pin';
 const item=e=>e.target.closest?.(path);
 let down=null,pending=null;
 const fingers=new Set();
 const stop=()=>{down=null;pending=null;fingers.clear()};
 window.addEventListener('blur',stop);
 window.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    fingers.add(e.pointerId);pending=null;
    const n=item(e);down=n&&e.isPrimary&&fingers.size===1?{id:e.pointerId,n,x:e.clientX,y:e.clientY}:null
 },true);
 const moved=e=>down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8;
 window.addEventListener('pointermove',e=>{if(down?.id===e.pointerId&&moved(e))down=null},true);
 window.addEventListener('pointercancel',e=>{fingers.delete(e.pointerId);down=null},true);
 window.addEventListener('pointerup',e=>{
    fingers.delete(e.pointerId);
    if(!down||down.id!==e.pointerId)return;
    const click=down,valid=!moved(e)&&!fingers.size;down=null;
    if(!valid||click.n.disabled||item(e)!==click.n)return;
    pending=click;click.t=performance.now();
    setTimeout(()=>{
       if(pending!==click||!click.n.isConnected||document.querySelector('dialog[open]'))return;
       if(!click.n.contains(document.elementFromPoint(click.x,click.y)))return;
       click.fired=true;click.n.click()
    },72)
 },true);
 window.addEventListener('click',e=>{
    if(!pending||!e.detail||performance.now()-pending.t>650)return;
    if(Math.hypot(pending.x-e.clientX,pending.y-e.clientY)>14)return;
    if(pending.fired){e.stopImmediatePropagation();e.preventDefault()}
    pending=null
 },true)
}
