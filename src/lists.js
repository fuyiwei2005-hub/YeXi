// The names a person sees never become IDs or storage keys. 11 is the weather mask.
export const keys=['','tea','left','right','table','ledger','case','fridge','bag','menu','cup','window','cat','dog','side','shelf','tree','hammock','treats','toys'];
export const groups=['side','shelf','left','right','table','cup'];
export const original=Object.freeze({tea:'茶吧柜',side:'左侧三抽柜',shelf:'藤篮书架',left:'电脑桌左侧柜',right:'电脑桌右侧柜',table:'沙发前茶几',ledger:'账本',case:'行李箱',fridge:'冰箱',bag:'背包',menu:'今日菜单',cup:'咖啡杯',cat:'咪咪',dog:'豆豆',tree:'月亮猫爬架',hammock:'猫咪吊床',treats:'猫狗零食台',toys:'宠物玩具篮'});
export const titles=Object.assign(Object.create(null),original);
const namePrefix='night-haven/room/names/v1/',transient=new Set();
export const hasNameIssue=()=>transient.size>0;
export const renameable=k=>Object.hasOwn(original,k);
export const validLabel=n=>typeof n==='string'&&n.trim().length>0&&n.length<=48&&!/[\r\n\t]/.test(n);
export function customNames(){
  return Object.fromEntries(Object.entries(titles).filter(([k,s])=>s!==original[k]))
}
function refreshNames(){
  for(const key in original){
    if(transient.has(key))continue;
    try{
      const name=localStorage.getItem(namePrefix+key);
      titles[key]=validLabel(name)?name.trim():original[key]
    }catch{}
  }
}
const didRename=()=>window.dispatchEvent(new Event('roomnames'));
export function saveName(key,value,silent=false){
  if(!renameable(key)||!validLabel(value))return false;
  const name=value.trim();
  titles[key]=name;
  try{
    if(name===original[key])localStorage.removeItem(namePrefix+key);
    else localStorage.setItem(namePrefix+key,name);
    transient.delete(key)
  }catch{transient.add(key)}
  if(!silent)didRename();
  return !transient.has(key)
}
export function checkNames(data){
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Bad labels');
  const pairs=Object.entries(data);
  if(pairs.some(([k,v])=>!renameable(k)||!validLabel(v)))throw Error('Bad label');
  return pairs
}
export function mergeLabels(pairs){
  let n=0;
  for(const [k,v] of pairs)if(titles[k]===original[k]&&v.trim()!==titles[k]){saveName(k,v,true);n++}
  if(n)didRename();
  return n
}
refreshNames();
window.addEventListener('storage',e=>{if(e.key===null||e.key.startsWith(namePrefix)){refreshNames();didRename()}});
window.addEventListener('pageshow',e=>{if(e.persisted){refreshNames();didRename()}});
// Keep the original tea tasks and unsent draft attached to the three-drawer unit.
const taskId=k=>k==='side'?'tea':k;
export const kitchenURL='https://cook.yunyoujun.cn/';
export const bookURL='https://yiwei.icu/qingzhang/?view=overview';
export const storagePrefix='night-haven/room/tasks/v1/';
const sessionPrefix='night-haven/room/drafts/v1/'+location.pathname+'/';
export const lists=Object.create(null),drafts=Object.create(null);
export const invalid=new Set(),unsaved=new Set();
export const makeId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const pad=n=>String(n).padStart(2,'0');
export function localDate(shift=0){
 const d=new Date();d.setDate(d.getDate()+shift);
 return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
}
export function formatDate(value){
 const today=localDate();
 if(value===today)return '今天';
 if(value===localDate(1))return '明天';
 const [y,m,d]=value.split('-').map(Number);
 return (today.slice(0,4)===String(y)?'':y+' 年 ')+m+' 月 '+d+' 日'
}
export function validDue(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const date=new Date(s+'T12:00:00Z');
 return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===s&&s>='0001-01-01'
}
export function putOptions(t,o){
 if(validDue(o.due))t.due=o.due;else delete t.due;
 if(o.star)t.star=true;else delete t.star;
 return t
}
const valid=t=>t&&typeof t==='object'&&typeof t.id==='string'&&t.id.length>0&&t.id.length<=100&&typeof t.text==='string'&&t.text.trim().length>0&&t.text.length<=500&&typeof t.done==='boolean'&&(t.due==null||t.due===''||validDue(t.due))&&(t.star==null||typeof t.star==='boolean');
export function validate(arr){
 if(!Array.isArray(arr)||arr.some(t=>!valid(t)))throw new Error('bad list');
 const ids=new Set();
 return arr.map(t=>{
   if(ids.has(t.id))throw new Error('duplicate id');
   ids.add(t.id);return putOptions({id:t.id,text:t.text.trim(),done:t.done},t)
 })
}
export function read(key){
 if(unsaved.has(key))return lists[key];
 try{
   const data=localStorage.getItem(storagePrefix+taskId(key));
   const list=data===null?[]:validate(JSON.parse(data));
   lists[key]=list;invalid.delete(key)
 }catch{invalid.add(key);lists[key]??=[]}
 return lists[key]
}
export function write(key){
 try{
   if(invalid.has(key))throw new Error('Unavailable');
   localStorage.setItem(storagePrefix+taskId(key),JSON.stringify(lists[key]));unsaved.delete(key);return true
 }catch{unsaved.add(key);return false}
}
export const unavailable=()=>!!(hasNameIssue()||invalid.size||unsaved.size);
export function draftFor(key){
 if(!drafts[key]){
    const value={text:'',due:'',star:false};
    try{
      const d=JSON.parse(sessionStorage.getItem(sessionPrefix+taskId(key)));
      if(typeof d?.text==='string'&&d.text.length<=500){
        value.text=d.text;
        if(validDue(d.due))value.due=d.due;
        value.star=d.star===true
      }
    }catch{}
    drafts[key]=value
 }
 return drafts[key]
}
export function keepDraft(key,clear=false){
 const d=draftFor(key);
 if(clear){d.text='';d.due='';d.star=false}
 try{
   if(d.text||d.due||d.star)sessionStorage.setItem(sessionPrefix+taskId(key),JSON.stringify(d));
   else sessionStorage.removeItem(sessionPrefix+taskId(key))
 }catch{}
}
export function allItems(key=null){
 return (key?[key]:groups).flatMap(k=>lists[k].map(t=>({key:k,t})))
}
export function order(a,b,today){
 const rank=t=>t.done?5:t.due<today?0:t.due===today?1:t.star?2:t.due?3:4;
 return rank(a)-rank(b)||Number(!!b.star)-Number(!!a.star)||(a.due||'').localeCompare(b.due||'')
}
export function summaryFor(key){
 const now=localDate();
 const all=allItems(key);
 let late=0,today=0,active=0,first=null;
 for(const {t} of all){
   if(t.done)continue;
   if(t.due&&t.due<now)late++;
   if(t.due===now)today++;
   active++;
   if(!first||order(t,first,now)<0)first=t
 }
 return {late,today,active,first:first?.text,completed:all.length-active}
}
export function remaining(key){return lists[key]?.reduce((n,t)=>n+Number(!t.done),0)||0}
groups.forEach(read)
