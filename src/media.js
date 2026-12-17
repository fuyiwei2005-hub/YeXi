// The HTML download embeds its assets. The static edition requests shots on demand.
const manifest=JSON.parse(document.getElementById('assets')?.textContent||'null');
export const hosted=!!manifest;
export function imageURL(id,mime='webp'){
  if(manifest)return manifest.images[id];
  return 'data:image/'+mime+';base64,'+document.getElementById(id).textContent.trim()
}
export async function fetchModel(){
 const queue=manifest.chunks.slice(),buffers=new Array(queue.length);
 let bytes=0;
 const progress=document.getElementById('loadProgress');
 const total=manifest.modelBytes;
 let stalled=false;
 const abort=new AbortController();
 async function worker(){
   while(queue.length&&!stalled){
     const index=buffers.length-queue.length,{path,size}=queue.shift();
     let attempt=0;
     for(;;){
       try{
         const controller=new AbortController(),end=()=>controller.abort();
         abort.signal.addEventListener('abort',end,{once:true});
         const timer=setTimeout(end,38000);
         let data;
         try{
           const r=await fetch(path,{signal:controller.signal,cache:attempt?'reload':'default'});
           if(!r.ok)throw Error('HTTP '+r.status);
           data=await r.arrayBuffer();
         }finally{clearTimeout(timer);abort.signal.removeEventListener('abort',end)}
         if(data.byteLength!==size)throw Error('Incomplete model part');
         buffers[index]=data;bytes+=size;
         progress.textContent=bytes<total?'正在载入模型 · '+Math.floor(bytes/total*100)+'%':'正在组装房间…';
         break
       }catch(err){
         if(stalled||++attempt>=3){stalled=true;abort.abort();throw err}
         await new Promise(r=>setTimeout(r,attempt*430))
       }
     }
   }
 }
 progress.textContent='正在载入模型…';
 await Promise.all(Array.from({length:Math.min(5,queue.length)},worker));
 if(bytes!==total)throw Error('Unexpected model length');
 return new Blob(buffers)
}
