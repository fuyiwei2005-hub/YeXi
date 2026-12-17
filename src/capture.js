import {$,popup} from './tasks.js';
import {currentFrame} from './targets.js';
let saving=false;
// Repaint the three scene layers at the viewport aspect. This keeps private
// records, hover labels, toolbars and the pointer out of exported PNGs.
export async function snapshot(room,weather,pets){
 if(saving)return;
 saving=true;
 try{
   const stage=$('stage'),im=$('render'),target=room?room.canvas:im;
   if(room){room.ensure()}else if(!im.complete||!im.naturalWidth)await im.decode();
   const f=currentFrame(),w=stage.clientWidth,h=stage.clientHeight;
   if(!room&&!f)throw Error();
   const c=document.createElement('canvas'),k=Math.min(3200/Math.max(w,h),Math.max(devicePixelRatio,Math.min(2.2,2048/Math.max(w,h))));
   c.width=Math.round(w*k);c.height=Math.round(h*k);
   const g=c.getContext('2d',{alpha:false});
   g.scale(c.width/w,c.height/h);
   g.save();g.scale(w/h,1);
   const shade=g.createRadialGradient(h*.5,h*.59,1,h*.5,h*.59,h*.775);
   shade.addColorStop(0,'#473022');shade.addColorStop(.64,'#24170f');shade.addColorStop(1,'#0e0805');
   g.fillStyle=shade;g.fillRect(0,0,h,h);g.restore();
   g.imageSmoothingQuality='high';
   const filtered=(el,paint)=>{
     g.save();
     const filter=el.style.filter||'none';
     if('filter' in g)g.filter=filter.replace(/url\(.+?\)/g,'').trim();
     paint();g.restore()
   };
   if(!room){
     g.fillStyle=document.documentElement.classList.contains('sunny')?'#141519':'#0d0705';g.fillRect(0,0,w,h);
     const matte=$('matte');
     if(!matte.hidden)filtered(matte,()=>g.drawImage(matte,0,0,w,h))
   }
   filtered(target,()=>{if(room)room.snapshot(g);else g.drawImage(im,f.x,f.y,f.w,f.h)});
   weather.snapshot(g);
   filtered($('petLayer'),()=>pets.snapshot(g));
   const [red,green,blue]=['tintR','tintG','tintB'].map(id=>Number($(id).getAttribute('slope')));
   if(Math.abs(1-red)+Math.abs(1-green)+Math.abs(1-blue)>.004){
      const a=g.getImageData(0,0,c.width,c.height),d=a.data;
      for(let i=0;i<d.length;i+=4){d[i]*=red;d[i+1]*=green;d[i+2]*=blue}
      g.putImageData(a,0,0)
   }
   const file=await new Promise(ok=>c.toBlob(ok,'image/png'));
   if(!file)throw Error();
   const a=document.createElement('a'),now=new Date();
   const stamp=[now.getFullYear(),now.getMonth()+1,now.getDate(),now.getHours(),now.getMinutes(),now.getSeconds()].map(n=>String(n).padStart(2,'0')).join('');
   a.download='夜栖_'+stamp+'.png';a.href=URL.createObjectURL(file);a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),45000);popup('房间截图已生成')
 }catch{popup('画面尚未准备好，请稍后重试')}
 finally{saving=false}
}
