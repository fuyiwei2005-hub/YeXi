import {hosted,fetchModel} from './media.js';
// Reverse the scalar, delta and byte-plane filters used for the offline web model.
export function decodeGlb(data){
 const top=new DataView(data),len=top.getUint32(0,true);
 const views=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,len)));
 const begin=4+((len+3)&~3);
 const out=data.slice(begin);
 const offset=28+top.getUint32(begin+12,true);
 const src=new Uint8Array(data,begin+offset);
 for(const [base,count,n,bytes,scale] of views){
   const T=scale?Float32Array:bytes===2?Uint16Array:bytes===4?Uint32Array:Uint8Array;
   const dst=new T(out,offset+base,count*n);
   for(let k=0;k<n;k++){
     const i0=base+k*bytes*count;
     let prev=0;
     for(let j=0;j<count;j++){
        const p=i0+j;
        let val=src[p];
        if(bytes>1)val|=src[p+count]<<8;
        if(bytes===4)val|=src[p+2*count]<<16|src[p+3*count]<<24;
        if(scale){prev+= (val>>>1)^-(val&1);dst[j*n+k]=prev/scale}
        else if(bytes===1)dst[j*n+k]=val;
        else {prev=(prev+val)|0;dst[j*n+k]=prev}
     }
   }
 }
 return out
}
export async function unpack(){
 if(hosted){
   const file=await fetchModel();
   return decodeGlb(await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 }
 const str=document.getElementById('data').textContent.trim();
 let compressed;
 if(typeof Uint8Array.fromBase64==='function')compressed=Uint8Array.fromBase64(str);
 else{
   const src=atob(str);compressed=new Uint8Array(src.length);
   for(let i=0;i<src.length;i++)compressed[i]=src.charCodeAt(i)
 }
 const bytes=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 return decodeGlb(bytes)
}
