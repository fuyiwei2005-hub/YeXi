const prefix='night-haven/room/collections/v1/';
export const kinds=['case','fridge','bag','tea'];
// Pre-upgrade data lives under cup. Moving its entry point must not duplicate the collection.
const storageId=k=>k==='tea'?'cup':k;
const store=Object.create(null),broken=new Set(),volatile=new Set();
export const cap=999999999;
export const tidy=s=>String(s).normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();
export function checkCollections(input,legacy=false){
 if(!input||typeof input!=='object')throw Error('Bad content');
 return Object.fromEntries(kinds.map(k=>[k,validate(k,legacy&&k==='tea'?input.cup:input[k])]))
}
function validate(key,arr){
 const ids=new Set(),names=new Set();
 if(!Array.isArray(arr))throw Error('Bad list');
 return arr.map(r=>{
   if(!r||typeof r.name!=='string'||!r.name.trim()||r.name.length>(key==='tea'?56:160)||typeof r.id!=='string'||!r.id.length||r.id.length>120||ids.has(r.id))throw Error('Bad item');
   ids.add(r.id);
   const item={id:r.id,name:r.name.trim()};
   if(key==='tea'){
     const name=tidy(item.name);
     if(!Number.isSafeInteger(r.count)||r.count<0||r.count>cap||names.has(name))throw Error('Bad brand');
     names.add(name);item.count=r.count
   }
   return item
 })
}
export function collection(k){
 if(!kinds.includes(k))throw Error('Bad key');
 if(volatile.has(k))return store[k];
 try{
   const s=localStorage.getItem(prefix+storageId(k));
   store[k]=s===null?[]:validate(k,JSON.parse(s));broken.delete(k)
 }catch{broken.add(k);store[k]??=[]}
 return store[k]
}
export function updateList(key,fn){
 const arr=collection(key).map(o=>({...o}));
 if(fn(arr)===false)return false;
 store[key]=validate(key,arr);
 try{
   if(broken.has(key))throw Error();
   localStorage.setItem(prefix+storageId(key),JSON.stringify(store[key]));volatile.delete(key)
 }catch{volatile.add(key)}
 return true
}
export function listProblem(key){return key?volatile.has(key)||broken.has(key):!!(volatile.size||broken.size)}
export function collections(){kinds.forEach(collection);return store}
export function mergeCollections(data){
 let n=0;
 for(const k of kinds){
   updateList(k,items=>{
     const ids=new Set(items.map(x=>x.id));
     const names=new Set(items.map(x=>tidy(x.name)));
     const add=data[k].filter(r=>!ids.has(r.id)&&(k!=='tea'||!names.has(tidy(r.name))));
     if(!add.length)return false;
     n+=add.length;items.push(...add)
   })
 }
 return n
}
export const isRecord=e=>!e.key||e.key.startsWith(prefix);
export function draft(key,str){
 const id='night-haven/drafts/'+location.pathname+'/'+storageId(key);
 try{
    if(str===undefined)return sessionStorage.getItem(id)||'';
    if(!str)sessionStorage.removeItem(id);else sessionStorage.setItem(id,str)
 }catch{return ''}
}
