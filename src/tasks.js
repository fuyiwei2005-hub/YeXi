import {collections,listProblem,checkCollections,mergeCollections} from './records.js';
import {customNames,mergeLabels,checkNames,keys,titles,groups,bookURL,lists,storagePrefix,makeId,read,write,validate,localDate,formatDate,validDue,putOptions,draftFor,keepDraft,unavailable,remaining,allItems,order,summaryFor} from './lists.js';
export {keys,titles,bookURL,remaining,summaryFor};
export const $=id=>document.getElementById(id);
export function icon(id){
 const ns='http://www.w3.org/2000/svg',node=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
 use.setAttribute('href','#i-'+id);node.append(use);node.setAttribute('aria-hidden','true');return node
}
function node(tag,cls,text){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text!==undefined)n.textContent=text;
 return n
}
function button(cls,label,click,svg=null,show=true){
 const b=node('button',cls);b.type='button';b.title=label;
 if(svg)b.append(icon(svg));
 if(show)b.append(label);else b.setAttribute('aria-label',label);
 b.onclick=click;return b
}
const action=(svg,cls,label,click)=>button(cls,label,click,svg,false);
const dialog=$('planner'),input=$('newTask'),list=$('entries'),scrollArea=$('scrollArea'),search=$('findTask');
let current=null,editing=null,timer,noticeTimer,returnFocus=null,changed=()=>{},isComposing=false;
let filter='rooms',today=localDate(),back=null,undoStack=[],refreshAfterEdit=false;
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(!!on));
function updateSummary(){
 const s=summaryFor(),total=s.active,n=s.late+s.today,date=new Date();
 $('pending').textContent=total>99?'99+':total;
 $('overview').setAttribute('aria-label','全部待办，'+total+' 项未完成');
 $('dueShortcut').hidden=!n;
 $('dueShortcut').classList.toggle('late',!!s.late);
 $('dueAmount').textContent=(s.late?'逾期 '+s.late:'今天 '+n);
 $('miniDate').replaceChildren(node('small','',date.getMonth()+1+' 月'),node('strong','',String(date.getDate()).padStart(2,'0')));
 $('daily').hidden=false;
 $('briefTitle').textContent='星期'+'日一二三四五六'[date.getDay()]+' · '+(n?'今日待办':'今日安排');
 $('briefText').textContent=n?(s.late?s.late+' 项已逾期'+(s.today?'，今天到期 '+s.today+' 项':''):'今天还有 '+s.today+' 项待办'):total?'近期还有 '+total+' 项待办':'今天还没有待办';
 $('dailyNumber').textContent=n||'';
 $('daily').setAttribute('aria-label',n?'今天和逾期共 '+n+' 项，打开今日待办':'打开全部待办');
 $('daily').classList.toggle('late',!!s.late);
 changed()
}
function sync(){
 updateSummary();
 const bad=unavailable()||listProblem();
 $('savedState').classList.toggle('warn',bad);
 $('saveHint').textContent=bad?'暂存于本页，请导出备份':'自动保存在此浏览器';
 $('savedState').title=bad?'浏览器未允许本地存储或存储已满。关闭页面前请导出备份。':'使用同一浏览器、同一路径再次打开即可读取。可在全部待办中导出备份。';
 if(!dialog.open)return;
 const items=allItems(current),count=items.filter(x=>x.t.done).length;
 $('progressTitle').textContent=(items.length&&items.length===count)?'全部完成':(items.length-count)+' 项待办';
 $('progressNo').textContent='已完成 '+count+' / '+items.length;
 $('bar').style.width=(items.length?100*count/items.length:0)+'%';
 $('cardKind').textContent=current?'待办清单':'夜栖 · '+(new Date().getMonth()+1)+' 月 '+new Date().getDate()+' 日';
}
function notice(msg,undo=null){
 clearTimeout(noticeTimer);
 $('noticeText').textContent=msg||'';
 $('notice').hidden=!msg;
 $('undo').hidden=!undo;
 $('undo').onclick=()=>{notice('');undo?.()};
 if(msg)noticeTimer=setTimeout(()=>notice(''),undo?10500:4900);
}
export function popup(msg){
 clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;
 timer=setTimeout(()=>$('toast').hidden=true,4200)
}
function starControl(value,onChange,withLabel=false){
 const b=button('star','星标',()=>{
    value.star=!value.star;paint();onChange()
 },'star',withLabel);
 function paint(){
    pressed(b,value.star);
    b.title=value.star?'取消星标':'设为星标';
    b.setAttribute('aria-label',b.title)
 }
 paint();return b
}
function optionStrip(options,onChange){
 const strip=node('div','optionStrip');
 const a=button('quickDate','今天',()=>changeDate(localDate()));
 const b=button('quickDate','明天',()=>changeDate(localDate(1)));
 const label=node('label','otherDate'),cal=node('input'),text=node('span');
 cal.type='date';cal.min='0001-01-01';cal.max='9999-12-31';cal.title='选择到期日';cal.setAttribute('aria-label','选择到期日');
 label.append(icon('calendar'),text,cal);
 const clear=action('close','clearDate','移除到期日',()=>changeDate(''));
 cal.onchange=()=>{if(!cal.value||validDue(cal.value)){options.due=cal.value;paint();onChange()}};
 const star=starControl(options,onChange,true);
 function changeDate(s){options.due=options.due===s?'':s;paint();onChange()}
 function paint(){
    const due=options.due||'';
    pressed(a,due===localDate());pressed(b,due===localDate(1));
    const custom=due&&due!==localDate()&&due!==localDate(1);
    label.classList.toggle('custom',!!custom);clear.hidden=!custom;
    cal.value=due;
    text.textContent=custom?due.slice(0,4)===localDate().slice(0,4)?due.slice(5).replace('-','/'):due.replaceAll('-','/'):'日期';
    label.title=custom?formatDate(due):'选择其他日期'
 }
 paint();strip.append(a,b,label,clear,star);return strip
}
function displayComposer(){
 if(!current)return;
 const key=current,d=draftFor(key);
 input.value=d.text;
 $('newOptions').replaceChildren(optionStrip(d,()=>keepDraft(key)))
}
function switchTask(key,id,update){
 const arr=read(key),hit=arr.find(t=>t.id===id);
 if(!hit)return false;
 update(hit);write(key);return true
}
function moveTask(key,to,record){
 if(!groups.includes(to)||key===to)return true;
 const src=read(key),idx=src.findIndex(t=>t.id===record.id);
 if(idx<0)return false;
 const dest=read(to);
 if(dest.some(t=>t.id===record.id)){notice('目标清单中已有这条记录，已保留原待办。');return false}
 dest.unshift({...record});
 if(!write(to)){
    dest.shift();write(to);
    notice('目标清单暂时无法保存，原待办留在当前清单。');return false
 }
 src.splice(idx,1);
 if(!write(key)){
   src.splice(idx,0,record);dest.shift();write(to);write(key);
   notice('本地存储不可用，未移动原待办。');return false
 }
 return true
}

function editTask(key,t,row){
 if(editing?.row===row)return;
 if(editing){endEdit(true);if(!row.isConnected)return}
 const options={due:t.due||'',star:!!t.star};
 const fld=node('input','editInput');
 fld.type='text';fld.autocomplete='off';fld.maxLength=500;fld.value=t.text;fld.enterKeyHint='done';
 fld.setAttribute('aria-label','编辑待办事项');
 const line=node('div','editLine'),tools=node('div','moveLine'),buttons=node('div','actions');
 const select=node('select');select.title='更换存放位置';select.setAttribute('aria-label','移动到其他家具');
 for(const k of groups){
    const opt=node('option','',titles[k]);opt.value=k;select.append(opt)
 }
 select.value=key;
 const host=node('label','moveTo');host.append(icon('move'),select);
 const done=action('check','confirmEdit','保存修改',()=>endEdit(true,true));
 const cancel=action('close','cancelEdit','取消修改',()=>endEdit(false,true));
 buttons.append(done,cancel);line.append(fld,buttons);tools.append(host,node('small','','更换存放位置'));
 row.classList.add('editing');
 row.replaceChildren(line,optionStrip(options,()=>{}),tools);
 editing={key,t:{...t},row,fld,options,select};
 row.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229)return;
  if((e.key==='Enter'&&e.target===fld)||e.key==='Escape'){
    e.preventDefault();e.stopPropagation();endEdit(e.key==='Enter',true)
  }
 });
 row.addEventListener('focusout',e=>{
    if(!e.relatedTarget||row.contains(e.relatedTarget))return;
    setTimeout(()=>{if(editing?.fld===fld&&!row.contains(document.activeElement))endEdit(true)},0)
 });
 fld.focus();fld.select();
 if(row.getBoundingClientRect().bottom>scrollArea.getBoundingClientRect().bottom)row.scrollIntoView({block:'nearest'})
}
function endEdit(save,explicit=false){
 if(!editing)return true;
 const {key,t,row,fld,options,select}=editing;
 const text=fld.value.trim();
 if(save&&!text&&explicit){notice('请填写待办内容，或使用删除按钮移除。');fld.focus();return false}
 editing=null;
 const editText=text!==t.text,editDate=options.due!==(t.due||''),editStar=options.star!==!!t.star;
 const to=select.value;
 const a=read(key),hit=a.find(now=>now.id===t.id);
 let refresh=refreshAfterEdit;refreshAfterEdit=false;
 if(save&&text&&(editText||editDate||editStar||to!==key)){
    if(!hit||editText&&hit.text!==t.text&&hit.text!==text||editDate&&hit.due!==t.due&&(hit.due||'')!==options.due){
      a.unshift(putOptions({id:makeId(),text,done:t.done},options));write(key);refresh=true;
      notice('其他页面已修改这条待办，你的内容已另存为一条。')
    }else{
      if(editText)hit.text=text;
      if(editDate||editStar)putOptions(hit,{due:editDate?options.due:hit.due,star:editStar?options.star:hit.star});
      write(key);
      if(to!==key){
        if(moveTask(key,to,hit)){
          const prev={...hit};
          notice('已移动到'+titles[to],()=>{
             const latest=read(to).find(q=>q.id===prev.id);
             if(latest)moveTask(to,key,latest);
             else notice('该待办已被再次移动或移除。');
             refreshUI()
          })
        }
        refresh=true
      }
      if(editDate||editStar||!current)refresh=true
    }
 }
 if(dialog.open){
    if(refresh||!hit){refreshUI();return true}
    if(row.isConnected){
      const replacement=taskRow(key,hit);row.replaceWith(replacement);
      if(explicit)replacement.querySelector('.label').focus({preventScroll:true})
    }
    sync()
 }
 return true
}
function undoDelete(){
 const last=undoStack.pop();
 if(!last)return;
 const {key,record,index}=last;
 const a=read(key);
 if(!allItems().some(x=>x.t.id===record.id)){
   a.splice(Math.min(index,a.length),0,record);write(key)
 }
 refreshUI();
 if(undoStack.length)notice('已恢复，还可撤销 '+undoStack.length+' 次删除',undoDelete)
}
function removeTask(key,t){
 endEdit(true);
 const arr=read(key);
 const index=arr.findIndex(r=>r.id===t.id);
 if(index<0){refreshUI();return}
 const [record]=arr.splice(index,1);write(key);
 undoStack.push({key,index,record});if(undoStack.length>40)undoStack.shift();
 refreshUI();notice('已删除一条待办',undoDelete)
}
function taskRow(key,t){
 const row=node('li','entry'+(t.done?' done':''));
 const chk=node('label','checkBox'),cb=node('input');
 cb.type='checkbox';cb.checked=t.done;cb.setAttribute('aria-label',(t.done?'取消完成':'标记完成')+'，'+t.text);
 chk.append(cb,icon('check'));
 const text=node('div','rowContent'),meta=node('div','details');
 const label=button('label',t.text,()=>editTask(key,t,row));
 label.title='点击编辑内容、日期或存放位置';
 if(!current){
   const source=button('source',titles[key],()=>jump(key),key);
   source.title='前往'+titles[key];meta.append(source)
 }
 if(t.due){
    const late=!t.done&&t.due<today;
    const when=button('when'+(late?' late':!t.done&&t.due===today?' now':''),(late?'逾期 · ':'')+formatDate(t.due),()=>editTask(key,t,row),'calendar');
    when.title='更改到期日 '+t.due;meta.append(when)
 }
 text.append(label);if(meta.childElementCount)text.append(meta);
 const actions=node('div','actions');
 const star=starControl({star:t.star},()=>{
   endEdit(true);
   switchTask(key,t.id,now=>{if(now.star)delete now.star;else now.star=true});
   refreshUI()
 });
 const edit=action('edit','doEdit','编辑待办',()=>editTask(key,t,row));
 const del=action('trash','doDelete','删除待办',()=>removeTask(key,t));
 cb.onchange=()=>{
   const v=cb.checked;endEdit(true);
   switchTask(key,t.id,now=>{now.done=v});
   if(!current||filter!=='all'||t.due){refreshUI();return}
   t.done=v;row.classList.toggle('done',v);
   cb.setAttribute('aria-label',(v?'取消完成':'标记完成')+'，'+t.text);
   sync();displayFilters()
 };
 actions.append(star,edit,del);row.append(chk,text,actions);return row
}
function showRooms(){
 const items=groups.map(key=>{
    const b=node('button','roomRow'),mi=node('span','miniIcon');b.type='button';
    mi.append(icon(key));
    const s=summaryFor(key),name=node('span','listRoom');
    name.append(node('b','',titles[key]),node('small','',s.first|| (s.completed?'已全部完成':'暂无待办')));
    b.append(mi,name,node('span',s.late?'count late':'count',s.late?'逾期 '+s.late:s.active?s.active+' 项':''),icon('next'));
    b.onclick=()=>jump(key);return b
 });
 $('groupList').replaceChildren(...items)
}
function jump(key){
 back={filter,query:search.value,scroll:scrollArea.scrollTop};
 openTasks(key)
}
function clean(q){return q.trim().normalize('NFKC').toLocaleLowerCase()}
function displayFilters(){
 const row=$('switchLine'),q=!current&&clean(search.value);
 const all=allItems(current);
 row.hidden=!!current&&all.length<2&&filter==='all';
 $('clearFind').hidden=!search.value;
 const tabs=current?[['all','全部'],['open','未完成'],['done','已完成']]:[['rooms',q?'全部':'按家具'],['today','今天'],['star','星标'],['open','未完成'],['done','已完成']];
 const totalToday=all.filter(({t})=>!t.done&&t.due&&t.due<=today).length;
 row.replaceChildren(...tabs.map(([k,label])=>{
   const b=button('tab',label,()=>{
     endEdit(true);filter=k;showRows();scrollArea.scrollTop=0;
     row.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true})
   });
   if(k==='today'){
      b.title='今天到期和已逾期的未完成待办';
      if(totalToday)b.append(node('small','',totalToday>99?'99+':totalToday))
   }
   b.dataset.group=k;pressed(b,k===filter);return b
 }))
}
function showRows(){
 displayFilters();
 const q=current?'':clean(search.value);
 const rooms=!current&&!q&&filter==='rooms';
 $('groupList').hidden=!rooms;list.hidden=rooms;
 if(rooms){
   list.replaceChildren();showRooms();$('nothing').hidden=true;return
 }
 $('groupList').replaceChildren();
 const rows=allItems(current).filter(({key,t})=>{
    if(filter==='today'&&(t.done||!t.due||t.due>today))return false;
    if(filter==='star'&&!t.star)return false;
    if(filter==='open'&&t.done)return false;
    if(filter==='done'&&!t.done)return false;
    if(q&&!clean(t.text+' '+titles[key]+' '+(t.due||'')).includes(q))return false;
    return true
 });
 if(!current)rows.sort((a,b)=>order(a.t,b.t,today));
 else rows.sort((a,b)=>Number(!!b.t.star&&!b.t.done)-Number(!!a.t.star&&!a.t.done));
 list.replaceChildren(...rows.map(({key,t})=>taskRow(key,t)));
 $('nothing').hidden=!!rows.length;
 if(!rows.length){
    const empty={today:['今天的事都安排好了','今天到期和已经逾期的事项都会出现在这里。'],star:['还没有星标待办','点待办旁的星星，就能在这里找到它。'],done:['还没有已完成的待办','完成一件事后，勾选它左侧的方框。'],open:['没有未完成的待办','可以从家具清单中添加新事项。']};
    const msg=q?['没有找到匹配的待办','换个关键词，或切换上方的筛选项。']:empty[filter]||['还没有待办','在上方输入内容，按回车或点「添加」即可保存。'];
    $('emptyTitle').textContent=msg[0];$('emptyText').textContent=msg[1]
 }
}
function refreshUI(){sync();if(dialog.open&&!editing)showRows()}

export function openTasks(key=null,origin=null,preset='rooms',find=false,restore=null){
 if(key!==null&&!groups.includes(key))return;
 endEdit(true);notice('');
 if(!dialog.open){
   returnFocus=origin||document.activeElement;back=null;
   dialog.showModal()
 }
 groups.forEach(read);current=key;isComposing=false;today=localDate();
 filter=key?'all':restore?.filter||preset;
 search.value=restore?.query||'';
 $('cardTitle').textContent=key?titles[key]:'全部待办';
 $('renameTask').hidden=!key;$('renameTask').dataset.rename=key||'';
 $('cardIcon').replaceChildren(icon(key||'tasks'));
 $('composer').hidden=$('allTasks').hidden=!key;
 $('findLine').hidden=$('dataBtn').hidden=!!key;
 $('dataActions').hidden=true;$('dataBtn').textContent='备份与恢复';
 dialog.classList.toggle('overview',!key);
 if(key)displayComposer();
 refreshUI();scrollArea.scrollTop=restore?.scroll||0;
 if(find)search.focus({preventScroll:true});
 else if(key&&matchMedia('(pointer:fine)').matches)input.focus({preventScroll:true});
 else $('dismiss').focus({preventScroll:true})
}
function dismiss(){endEdit(true);dialog.close()}
function exportBackup(){
 endEdit(true);groups.forEach(read);
 const body={format:'night-haven.tasks',version:3,names:customNames(),savedAt:new Date().toISOString(),lists,collections:collections()};
 const href=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:'application/json'}));
 const a=node('a');a.href=href;a.download='夜栖全屋记录-'+localDate()+'.json';
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(href),4000)
}
async function mergeBackup(){
 const chosen=$('importFile').files[0];$('importFile').value='';
 if(!chosen)return;
 try{
   if(chosen.size>16*1024*1024)throw new Error();
   const body=JSON.parse((await chosen.text()).replace(/^\uFEFF/,''));
   if(body.format!=='night-haven.tasks'||![1,2,3].includes(body.version)||!body.lists)throw new Error();
   const legacy=body.version<3;
   const backup=groups.map(key=>validate(!legacy?body.lists[key]:key==='side'?body.lists.tea:['cup','shelf'].includes(key)?[]:body.lists[key]));
   const restored=body.version>=2?checkCollections(body.collections,legacy):null;
   const labels=legacy?[]:checkNames(body.names);
   groups.forEach(read);
   const seen=new Set(allItems().map(x=>x.t.id));
   let num=0;
   const inserts=[];
   groups.forEach((k,i)=>{
     const rows=backup[i].filter(t=>{if(seen.has(t.id))return false;seen.add(t.id);return true});
     if(rows.length)inserts.push([k,rows]);num+=rows.length
   });
   const extra=restored?mergeCollections(restored):0;
   const labelCount=mergeLabels(labels);
   if(!num&&!extra&&!labelCount){notice('备份中没有新记录，已有内容保持不变。');return}
   inserts.forEach(([k,a])=>{lists[k]=lists[k].concat(a);write(k)});
   refreshUI();notice('已合并 '+num+' 条待办和 '+extra+' 条物品或饮品记录'+(labelCount?'，更新了 '+labelCount+' 个名称。':'。'))
 }catch{notice('未能读取文件，请选择夜栖导出的 JSON 备份。')}
}
function reload(){
 today=localDate();groups.forEach(read);
 if(editing)refreshAfterEdit=true;
 refreshUI()
}
export function initTasks(onChange){
 changed=onChange;sync();
 window.addEventListener('roomnames',()=>{
    if(!dialog.open)return;
    if(current)$('cardTitle').textContent=titles[current];
    if(!current&&!list.querySelector('input[type=text]'))refreshUI();
    for(const opt of list.querySelectorAll('select option'))if(titles[opt.value])opt.textContent=titles[opt.value]
 });
 $('allTasks').onclick=()=>openTasks(null,null,'rooms',false,back);
 $('overview').onclick=()=>openTasks(null,$('overview'));
 $('dueShortcut').onclick=()=>openTasks(null,$('dueShortcut'),'today');
 $('daily').onclick=()=>{
   const s=summaryFor();
   openTasks(null,$('daily'),s.late+s.today?'today':'rooms')
 };
 $('dismiss').onclick=dismiss;
 dialog.addEventListener('cancel',e=>{
   e.preventDefault();
   if(editing)endEdit(false,true);
   else if(!current&&search.value){search.value='';showRows()}
   else dismiss()
 });
 dialog.addEventListener('close',()=>{
   if(dialog.open)return;
   notice('');current=null;editing=null;isComposing=false;back=null;undoStack=[];
   if(returnFocus?.isConnected&&!returnFocus.hidden)returnFocus.focus({preventScroll:true})
 });
 let outside=false;
 const beyond=e=>{
   const b=dialog.getBoundingClientRect();return e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom
 };
 dialog.addEventListener('pointerdown',e=>{outside=e.target===dialog&&beyond(e)});
 dialog.addEventListener('click',e=>{if(e.target===dialog&&outside&&beyond(e))dismiss()});
 $('composer').onsubmit=e=>{
    e.preventDefault();
    if(isComposing||!current)return;
    const text=input.value.trim();
    if(!text){input.focus();notice('请先输入待办内容。');return}
    endEdit(true);notice('');
    const entry=putOptions({id:makeId(),text,done:false},draftFor(current));
    read(current).unshift(entry);write(current);
    keepDraft(current,true);displayComposer();
    if(filter==='done')filter='all';
    refreshUI();scrollArea.scrollTop=0;input.focus({preventScroll:true})
 };
 input.oninput=()=>{if(current){draftFor(current).text=input.value;keepDraft(current)}};
 input.oncompositionstart=()=>isComposing=true;input.oncompositionend=()=>isComposing=false;
 search.oninput=()=>{endEdit(true);showRows();scrollArea.scrollTop=0};
 search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
 $('clearFind').onclick=()=>{search.value='';showRows();search.focus()};
 $('dataBtn').onclick=()=>{
    $('dataActions').hidden=!$('dataActions').hidden;
    $('dataBtn').textContent=$('dataActions').hidden?'备份与恢复':'收起'
 };
 $('saveFile').onclick=exportBackup;$('loadFile').onclick=()=>$('importFile').click();$('importFile').onchange=mergeBackup;
 window.addEventListener('storage',e=>{if(e.key===null||e.key.startsWith(storagePrefix))reload()});
 window.addEventListener('pageshow',reload);
 document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&editing)endEdit(true);
    if(!document.hidden)reload()
 });
 window.addEventListener('pagehide',()=>endEdit(true));
 function rollover(){
    const next=new Date();next.setHours(24,0,1,0);
    setTimeout(()=>{reload();if(current)displayComposer();rollover()},Math.max(1000,next-Date.now()))
 }
 rollover()
}
