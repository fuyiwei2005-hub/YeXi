import {$,icon,titles,keys,openTasks,popup,summaryFor} from './tasks.js';
import {original,validLabel,renameable,saveName,groups} from './lists.js';
import {playSpots} from './activities.js';
import {el,outside,action} from './items.js';
import {collection} from './records.js';
import {choose,roleNo,clearSelection} from './targets.js';

const panel=$('roomPanel');
const tabs={things:['物件清单','shelf'],sky:['光景与天气','sunset'],sound:['声音与音乐','volume'],friends:['猫狗伙伴','paw'],tools:['房间工具','more']};
function refresh(){
 for(const [id,labels] of [['dailyObjects',['tea','fridge','case','bag']],['taskObjects',groups],['petObjects',Object.keys(playSpots)],['webObjects',['menu','ledger']]]){
    $(id).replaceChildren(...labels.map(k=>{
      const n=el('button','access');
      n.dataset.object=k;const i=roleNo(k);
      const status=groups.includes(k)?summaryFor(k).active+' 项待办':k==='tea'?'饮品榜 · '+collection(k).reduce((s,o)=>s+o.count,0)+' 次':i===5?'轻账总览 ↗':i===9?'今天吃什么 ↗':playSpots[k]||collection(k).length+' 件物品';
      const t=el('span');t.append(el('b','',titles[k]),el('small','',status));
      n.append(icon(k==='ledger'?'book':k),t);
      n.onclick=()=>{panel.close();choose(i)};
      n.title=titles[k]+' · '+status;
      const cell=el('div','objectCell');
      const edit=action('edit','修改「'+titles[k]+'」的名称',()=>{},'nameEdit');
      edit.dataset.rename=k;cell.append(n,edit);return cell
    }))
 }
}
function nameEditor(){
 const form=$('labelForm'),field=$('newLabel'),d=$('namePanel'),tip=$('nameTip');
 let id='',origInput='',customBefore='';
 const validate=()=>{
   const ok=validLabel(field.value);
   $('labelLength').textContent=field.value.length+' / 48';
   $('saveName').disabled=!ok;
   tip.textContent=!ok?'请填写名称。':field.value===original[id]&&origInput!==original[id]?'保存后将恢复原名。':playSpots[id]?'改名后，伙伴仍然会过来玩。':'改名会同步到房间和清单，保留已有记录。'
 };
 function request(k){
   if(!renameable(k))return;
   id=k;origInput=customBefore=titles[k];
   $('nameTitle').textContent=(k==='cat'||k==='dog')?'修改伙伴名称':'修改物件名称';
   $('defaultLabel').textContent='原名 · '+original[k];
   $('labelIcon').replaceChildren(icon(k==='ledger'?'book':k));
   field.value=origInput;
   validate();d.showModal();field.select()
 }
 outside(d);
 document.addEventListener('click',e=>{
    const button=e.target.closest('button[data-rename]');
    if(button&&!d.open){e.stopPropagation();request(button.dataset.rename)}
 });
 $('cancelName').onclick=$('leaveName').onclick=()=>d.close();
 $('resetName').onclick=()=>{field.value=original[id];validate();field.focus();field.select()};
 field.oninput=validate;
 field.addEventListener('keydown',e=>{if(e.isComposing&&e.key==='Enter')e.stopPropagation()});
 form.onsubmit=e=>{
   e.preventDefault();if(!validLabel(field.value))return;
   if(customBefore!==titles[id]&&titles[id]!==field.value.trim()){
      customBefore=titles[id];tip.textContent='另一个窗口已改名为「'+customBefore+'」。再次保存可使用本次名称。';return
   }
   const success=saveName(id,field.value);
   d.close();
   if(!success)popup('名称仅在本次打开时生效，请导出全屋备份。')
 };
 window.addEventListener('roomnames',()=>{
   if(panel.open&&!$('dailyObjects').parentElement.hidden){
      const scroll=panel.querySelector('.consoleBody'),y=scroll.scrollTop;
      refresh();scroll.scrollTop=y
   }
 });
 d.addEventListener('close',()=>{
   if(panel.open&&!$('dailyObjects').parentElement.hidden)panel.querySelector('[data-rename="'+id+'"]')?.focus({preventScroll:true})
 })
}
function tab(key){
 if(!Object.hasOwn(tabs,key))return;
 const [title,sym]=tabs[key];
 $('panelIcon').replaceChildren(icon(sym));$('panelTitle').textContent=title;
 for(const btn of $('panelTabs').children)btn.setAttribute('aria-pressed',String(btn.dataset.tab===key));
 for(const section of panel.querySelectorAll('[data-page]'))section.hidden=section.dataset.page!==key;
 if(key==='things')refresh();
 panel.querySelector('.consoleBody').scrollTop=0
}
export function showPanel(k){
 clearSelection();tab(k);
 if(!panel.open)panel.showModal()
}
export function initConsole({focus,reset,measure,capture,hide}){
 nameEditor();
 const actionsForPets=()=>{
    $('playWith').replaceChildren(...Object.entries(playSpots).map(([key,hint])=>{
        const n=el('button','access'),t=el('span');
        n.dataset.play=key;t.append(el('b','',titles[key]),el('small','',hint));
        n.append(icon(key),t);n.onclick=()=>{panel.close();choose(roleNo(key))};return n
    }))
 };
 actionsForPets();window.addEventListener('roomnames',actionsForPets);
 for(const [id,key] of [['sky','sky'],['tools','tools'],['things','things'],['pets','friends'],['sound','sound']])$(id).onclick=()=>showPanel(key);
 for(const n of $('panelTabs').children)n.onclick=()=>tab(n.dataset.tab);
 $('panelClose').onclick=()=>panel.close();outside(panel);
 $('close').onclick=()=>$('sheet').close();outside($('sheet'));
 const full=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{popup('当前窗口不支持全屏，可以开启隐藏界面。')}
 };
 if(!document.fullscreenEnabled)$('full').hidden=true;
 const actions={measure,returnHome:reset,full,hideUI:hide,panelSnap:capture,beginFocus:focus,
    goBackup:()=>{openTasks(null,$('tools'));$('dataBtn').click()},
    info:()=>{$('sheet').showModal()}};
 for(const [id,fn] of Object.entries(actions))$(id).onclick=()=>{panel.close();fn()}
 $('measureText').onclick=measure;$('focus').onclick=focus;$('capture').onclick=capture;
 document.addEventListener('fullscreenchange',()=>{
   $('full').replaceChildren(icon('full'),document.fullscreenElement?'退出全屏':'切换全屏')
 })
}
