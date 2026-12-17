import {$,titles,icon,openTasks} from './tasks.js';
import {kinds,collection,updateList,tidy,draft,listProblem,isRecord,cap} from './records.js';
import {makeId,hasNameIssue} from './lists.js';
export const el=(kind,cls='',txt)=>{
 const n=document.createElement(kind);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n
};
export function action(id,title,cb,cls=''){
 const n=el('button',cls);n.type='button';n.title=title;n.setAttribute('aria-label',title);n.append(icon(id));n.onclick=cb;return n
}
export function outside(dialog,fn=()=>dialog.close()){
 let origin=false;
 function outer(e){
   const r=dialog.getBoundingClientRect();
   return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)
 }
 dialog.addEventListener('pointerdown',e=>origin=outer(e));
 dialog.addEventListener('click',e=>{if(origin&&outer(e))fn();origin=false})
}
const panel=$('collectionPanel'),field=$('recordName'),amount=$('recordAmount'),lookup=$('lookupItem'),page=$('shelfPage'),list=$('recordList');
let key=null,edit=null,timer,changed=()=>{},isComposing=false,localDraft={},refreshLater=false,undoLog=[];
const beverages=()=>key==='tea',kind=()=>beverages()?'品牌':'物品';
function message(text,undo=null){
 clearTimeout(timer);
 const n=$('recordNotice');
 n.firstElementChild.textContent=text;
 n.hidden=!text;$('undoItem').hidden=!undo;
 $('undoItem').onclick=()=>{message('');undo?.()};
 if(text)timer=setTimeout(()=>message(''),undo?10000:4600)
}
function info(rows){
 const drinks=beverages();
 const total=drinks?rows.reduce((n,r)=>n+r.count,0):rows.length;
 $('storeCount').textContent=drinks?'共 '+rows.length+' 个品牌 · 累计 '+total+' 次':'已收纳 '+rows.length+' 件物品';
 $('storeState').lastElementChild.textContent=(listProblem(key)||hasNameIssue())?'未能保存，请导出备份':'自动保存在此浏览器';
 $('storeState').classList.toggle('warn',(listProblem(key)||hasNameIssue()));
 $('exampleDrinks').hidden=!drinks||!!rows.length;
 lookup.hidden=drinks||(!lookup.value&&rows.length<7);
 $('recordHelp').hidden=!lookup.hidden;
 $('recordHelp').textContent=drinks?'点击数字修改次数':'点物品名称可编辑';
 changed()
}
function rename(row,record){
 if(edit?.id===record.id)return;
 if(edit){finish(true);if(!row.isConnected)return}
 const f=el('input','renameInput');f.maxLength=beverages()?56:160;f.type='text';f.autocomplete='off';f.value=record.name;
 f.setAttribute('aria-label','编辑'+kind()+'名称');
 const tools=el('div','recordTools');
 tools.append(action('check','保存名称',()=>finish(true,true),'okName'),action('close','取消编辑',()=>finish(false)));
 edit={row,id:record.id,original:record.name,f};
 row.classList.add('renaming');
 row.replaceChildren(f,tools);
 f.onkeydown=e=>{
   if(e.isComposing||e.keyCode===229)return;
   if(['Enter','Escape'].includes(e.key)){e.stopPropagation();e.preventDefault();finish(e.key==='Enter',true)}
 };
 row.addEventListener('focusout',e=>{
   if(!e.relatedTarget||row.contains(e.relatedTarget))return;
   setTimeout(()=>{if(edit?.f===f&&!row.contains(document.activeElement))finish(true)},0)
 });
 f.focus();f.select()
}
function finish(save,explicit=false){
 if(!edit)return true;
 const {id,f,original,row}=edit;
 const newName=f.value.trim();
 if(save&&!newName&&explicit){message('名称不能为空。');f.focus();return false}
 if(save&&newName&&newName!==original){
    if(beverages()&&collection(key).some(x=>x.id!==id&&tidy(x.name)===tidy(newName))){
       message('已存在这个品牌，原名称已保留。');if(explicit){f.focus();return false}
    }else updateList(key,arr=>{
       const a=arr.find(x=>x.id===id);
       if(!a||a.name!==original){message('其他页面已更新该记录，已保留最新内容。');return false}
       a.name=newName
    })
 }
 edit=null;
 if(refreshLater||lookup.value){refreshLater=false;render();return true}
 const data=sorted();const index=data.findIndex(x=>x.id===id);
 if(index<0){render();return true}
 if(row.isConnected){
    const n=buildRow(data,index);row.replaceWith(n);
    if(explicit)n.querySelector('.recName')?.focus({preventScroll:true})
 }
 info(data);plot(data);return true
}
function undoDelete(){
 const prev=undoLog.pop();if(!prev)return;
 updateList(key,arr=>{
    if(arr.some(x=>x.id===prev.value.id||beverages()&&tidy(x.name)===tidy(prev.value.name))){
       message('清单里已有这条记录。');return false
    }
    arr.splice(Math.min(prev.index,arr.length),0,prev.value)
 });
 render();if(undoLog.length)message('已恢复，还能撤销 '+undoLog.length+' 次删除',undoDelete)
}
function erase(record){
 finish(true);
 const removed=updateList(key,arr=>{
    const index=arr.findIndex(x=>x.id===record.id);if(index<0)return false;
    const [value]=arr.splice(index,1);
    undoLog.push({index,value});if(undoLog.length>40)undoLog.shift()
 });
 render();if(removed)message('已删除「'+record.name.slice(0,18)+(record.name.length>18?'…':'')+'」',undoDelete)
}
function countEditor(r){
 const wrapper=el('div','stepper'),inp=el('input','amountInput');
 inp.setAttribute('aria-label',r.name+'的次数');inp.title='直接输入次数，按回车保存';
 inp.type='number';inp.min=0;inp.max=cap;inp.step=1;inp.inputMode='numeric';inp.value=r.count;
 const less=action('minus',r.name+'减少一次',()=>write(-1),'dec');
 const more=action('add',r.name+'增加一次',()=>write(1),'inc');
 less.disabled=r.count<=0;more.disabled=r.count>=cap;
 let written=false;
 function write(delta=0){
   if(written)return;
   const value=Number(inp.value);
   if(!inp.value.trim()||value<0||!Number.isSafeInteger(value)||value>cap){
      inp.value=r.count;inp.oninput();message('请输入 0 到 999999999 之间的整数。');return
   }
   if(value===r.count&&!delta&&!refreshLater)return;
   written=true;
   updateList(key,arr=>{
      const hit=arr.find(x=>x.id===r.id);if(!hit)return false;
      if(hit.count!==r.count&&value!==r.count){message('其他页面已更新次数，请核对后再修改。');return false}
      hit.count=Math.max(0,Math.min(cap,(value===r.count?hit.count:value)+delta))
   });
   refreshLater=false;
   render();
   const target=Array.from(list.children).find(n=>n.dataset.id===r.id);
   if(target){
      if(!matchMedia('(prefers-reduced-motion:reduce)').matches)target.querySelector('.barFill')?.animate([{opacity:.46},{opacity:1}],{duration:260});
      if(!delta)target.scrollIntoView({block:'nearest'})
   }
 }
 inp.onfocus=()=>inp.select();
 inp.oninput=()=>{less.disabled=Number(inp.value)<=0;more.disabled=Number(inp.value)>=cap};
 inp.onkeydown=e=>{
   if(e.key==='Enter'||e.key==='Escape'){
      e.preventDefault();e.stopPropagation();if(e.key==='Escape'){inp.value=r.count;inp.oninput()}
      inp.blur()
   }
 };
 inp.onblur=()=>{if(!written)write()};
 for(const b of [less,more])b.onpointerdown=e=>{if(document.activeElement===inp)e.preventDefault()};
 wrapper.append(less,inp,more);
 return wrapper
}
function sorted(){
 const copy=collection(key).slice();
 if(beverages())copy.sort((a,b)=>b.count-a.count);
 else if(lookup.value) return copy.filter(r=>tidy(r.name).includes(tidy(lookup.value)));
 return copy
}

const colors=['#285745','#996137','#70805e','#65778b','#866f63'];
const getRank=(rows,i)=>rows.findIndex(a=>a.count===rows[i].count)+1;
const colorFor=rank=>colors[Math.min(rank,5)-1];
const chartPref='night-haven/room/drinks/chart';
let columns=true;
try{columns=localStorage.getItem(chartPref)!=='bars'}catch{}
function plot(rows){
 const graph=$('rankPlot'),available=beverages()&&rows.length>1,on=available&&columns;
 panel.classList.toggle('columns',on);
 $('chartMode').hidden=!available;
 $('chartMode').textContent=on?'横向对比':'柱状图';
 $('chartMode').ariaLabel=on?'切换到横向对比':'切换到柱状图';
 $('chartMode').onclick=()=>{
    finish(true);columns=!columns;
    try{localStorage.setItem(chartPref,columns?'columns':'bars')}catch{}
    render(true)
 };
 graph.hidden=!on;
 if(!on){graph.replaceChildren();return}
 const max=Math.max(1,rows[0].count);
 const bars=rows.map((r,i)=>{
    const n=el('button','column'),bar=el('span','columnBlock'),title=el('span','axisLabel',r.name);
    const rank=getRank(rows,i);
    bar.style.setProperty('--level',(r.count*100/max)+'%');
    bar.style.setProperty('--swatch',colorFor(rank));
    if(!r.count)bar.classList.add('empty');
    bar.append(el('span','reading',String(r.count)));n.append(bar,title);
    n.setAttribute('aria-label',r.name+'，'+r.count+' 次，第 '+rank+' 名，点击编辑次数');
    n.title=r.name+' · '+r.count+' 次';
    n.type='button';n.dataset.id=r.id;
    n.onclick=()=>{
       finish(true);
       const row=Array.from(list.children).find(n=>n.dataset.id===r.id);
       row?.scrollIntoView({block:'nearest'});row?.querySelector('input.amountInput')?.focus({preventScroll:true})
    };
    return n
 });
 const left=graph.scrollLeft;
 graph.replaceChildren(...bars);graph.scrollLeft=left
}
function buildRow(rows,i){
 const r=rows[i],row=el('li',beverages()?'brandRow':'objectRow');row.dataset.id=r.id;
 const name=el('button','recName',r.name);name.title='编辑'+kind()+'名称';name.onclick=()=>rename(row,r);
 const tools=el('div','recordTools');
 tools.append(action('edit','编辑'+kind()+'名称',()=>rename(row,r),'recordEdit'),action('trash','删除'+kind(),()=>erase(r),'recordDelete'));
 const rank=beverages()?getRank(rows,i):i+1;
 const num=el('span','rank',String(rank).padStart(2,'0'));
 if(beverages()){
    const label=el('div','barTop'),track=el('div','barTrack');
    label.append(num,name,tools);
    const graph=el('div','barLine'),fill=el('span','barFill');
    fill.style.width=100*r.count/Math.max(1,rows[0].count)+'%';
    fill.style.backgroundColor=colorFor(rank);
    track.setAttribute('role','img');track.setAttribute('aria-label',r.name+'，第 '+rank+' 名，'+r.count+' 次');
    track.append(fill);graph.append(track,countEditor(r));
    row.append(label,graph)
 }else row.append(num,name,tools);
 return row
}
function render(toTop=false){
 if(!panel.open)return;
 const data=collection(key),rows=sorted(),y=page.scrollTop;
 info(data);plot(rows);list.replaceChildren(...rows.map((_,i)=>buildRow(rows,i)));
 $('shelfEmpty').hidden=!!rows.length;
 $('emptyRecord').textContent=lookup.value?'没有找到这件物品':beverages()?'记录第一杯':'还没有收录物品';
 $('emptyExplain').textContent=lookup.value?'试试其他关键词。':beverages()?'添加喜欢的品牌，次数会自动排成榜单。':'输入物品名称，按回车或点「添加」。';
 page.scrollTop=toTop?0:y
}
function rememberDraft(){
 if(!key)return;
 const d={name:field.value,n:amount.value};localDraft[key]=d;
 draft(key,d.name||d.n!=='1'?JSON.stringify(d):'')
}
function add(){
 const name=field.value.trim(),count=Number(amount.value);
 if(!name){message('请填写'+kind()+'名称。');field.focus();return}
 if(beverages()&&(amount.value.trim()===''||!Number.isSafeInteger(count)||count<0||count>cap)){
   message('次数需为非负整数。');amount.focus();return
 }
 finish(true);message('');
 const id=makeId();let target=id;
 const added=updateList(key,arr=>{
   if(beverages()){
     const existing=arr.find(x=>tidy(x.name)===tidy(name));
     if(existing){
        target=existing.id;
        if(existing.count+count>cap){message('累计次数超出范围，请调低次数。');return false}
        existing.count+=count;message('已在原品牌上累计 '+count+' 次。');return
     }
     arr.push({id,name,count})
   }else arr.unshift({id,name})
 });
 if(!added){render();return}
 field.value='';amount.value='1';lookup.value='';rememberDraft();render(true);
 Array.from(list.children).find(n=>n.dataset.id===target)?.scrollIntoView({block:'nearest'});
 if(!beverages()&&matchMedia('(pointer:fine)').matches)field.focus({preventScroll:true})
}
export function openRecords(k){
 if(!kinds.includes(k))return;
 key=k;lookup.value='';message('');undoLog=[];refreshLater=false;
 const drinks=beverages();
 panel.classList.toggle('drinks',drinks);
 $('collectionTitle').textContent=titles[k];$('renameStore').dataset.rename=k;$('menuText').textContent=titles.menu;
 $('storeIcon').replaceChildren(icon(k));$('emptySign').replaceChildren(icon(k));
 $('storeKind').textContent=drinks?'饮品记录 · 次数榜':'物品清单';
 $('recipeLink').hidden=k!=='fridge';
 $('initialCount').hidden=amount.disabled=!drinks;
 $('recordLabel').textContent=drinks?'饮品次数榜':'物品名称';
 field.maxLength=drinks?56:160;field.placeholder=drinks?'输入饮品品牌…':'输入物品名称…';
 field.setAttribute('aria-label',drinks?'饮品品牌':'物品名称');
 let d=localDraft[k]||{};
 try{d=JSON.parse(draft(k)||'null')||d}catch{}
 field.value=d.name||'';amount.value=d.n??'1';
 panel.showModal();render(true);
 if(matchMedia('(pointer:fine)').matches)field.focus({preventScroll:true});
 else $('closeRecords').focus({preventScroll:true})
}
export function initRecords(onChange){
 changed=onChange;
 window.addEventListener('roomnames',()=>{
    if(!panel.open)return;
    $('collectionTitle').textContent=titles[key];$('menuText').textContent=titles.menu;
    if(!edit&&!document.activeElement?.classList.contains('amountInput'))render()
 });
 function close(){finish(true);rememberDraft();panel.close()}
 outside(panel,close);
 $('closeRecords').onclick=close;
 panel.addEventListener('cancel',e=>{e.preventDefault();if(edit)finish(false,true);else close()});
 panel.addEventListener('close',()=>{if(!panel.open){edit=null;isComposing=false;undoLog=[]}});
 $('backupDesk').onclick=()=>{close();openTasks(null,$('overview'));$('dataBtn').click()};
 $('recordComposer').onsubmit=e=>{e.preventDefault();if(!isComposing)add()};
 field.oninput=amount.oninput=rememberDraft;
 field.oncompositionstart=()=>isComposing=true;field.oncompositionend=()=>isComposing=false;
 lookup.oninput=()=>{finish(true);render(true)};
 for(const b of $('exampleDrinks').querySelectorAll('button'))b.onclick=()=>{field.value=b.textContent;rememberDraft();field.focus()};
 window.addEventListener('storage',e=>{if(!isRecord(e))return;changed();if(!panel.open)return;
    if(edit||document.activeElement?.classList.contains('amountInput'))refreshLater=true;else render()
 });
 window.addEventListener('pageshow',()=>{changed();if(panel.open&&!edit)render()});
 for(const evt of ['pagehide','beforeunload'])window.addEventListener(evt,()=>{
    if(!panel.open)return;finish(true);if(document.activeElement?.classList.contains('amountInput'))document.activeElement.blur()
 });
}
