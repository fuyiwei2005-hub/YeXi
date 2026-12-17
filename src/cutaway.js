// Local room sides are the same for the two mirrored plans. The camera can cut
// two adjoining walls at once. A floor plan always keeps all furnishings.
export const BAR=1,SOFA=2,DESK=4;
export function wallMask(index,p){
 const x=p.x*(index===1?-1:1),ax=Math.abs(x);
 const beyondSide=ax>3.555&&ax>p.z*.74;
 if(p.y-1.25>Math.hypot(x,p.z)*1.55)return 0;
 const front=index===1&&x>3.555&&(p.z>-1||beyondSide)?8:0;
 return (beyondSide?(x<0?BAR:SOFA):0)|(p.z< -3.555?DESK:0)|front
}
export function sectionFor(name){
 if(/^(建筑 03|茶吧|餐边|日常 0[1-4]|伙伴 0[23])/.test(name))return BAR;
 if(name.startsWith('建筑 06'))return 8;
 if(/^(墙饰|沙发|落地灯|软装|伙伴 0[14])/.test(name))return SOFA;
 if(/^(建筑 0[457]|工作区|长桌台面|电脑桌|桌上账本)/.test(name))return DESK;
 return 0
}
export function cutaway(models){
 const groups=[[],[]],walls=[[],[]],stamp=[-1,-1];
 models.forEach((s,index)=>{
  s.traverse(obj=>{
   const p=obj.userData.part;
   if(!p)return;
   const section=p.startsWith('建筑 02')?16:sectionFor(p);
   if(!section)return;
   obj.traverse(o=>{
    if(!o.isMesh)return;
    if(section!==16){groups[index].push({o,section});return}
    const geom=o.geometry.clone(),pos=geom.getAttribute('position'),arr=geom.index.array,flags=[];
    o.geometry=geom;
    for(let i=0;i<arr.length;i+=3){
     const idx=[arr[i],arr[i+1],arr[i+2]];
     flags.push(idx.every(id=>pos.getX(id)<-3.50&&pos.getZ(id)>-3.537)?1:idx.every(id=>pos.getX(id)>3.50&&pos.getZ(id)>-3.537)?2:4)
    }
    walls[index].push({geom,flags,arr,buffer:geom.index})
   })
  })
 });
 return (index,mask)=>{
   if(stamp[index]===mask)return false;
   stamp[index]=mask;
   for(const {o,section} of groups[index])o.visible=!(section&mask);
   for(const {geom,flags,arr,buffer} of walls[index]){
     // Keep the same WebGL buffer so repeated rotations cannot leak index buffers.
     if(!geom.userData.orig)geom.userData.orig=arr.slice();
     const original=geom.userData.orig;
     let next=0;
     flags.forEach((flag,i)=>{
       if(flag&mask)return;
       for(let k=0;k<3;k++)arr[next++]=original[i*3+k]
     });
     geom.setDrawRange(0,next);buffer.needsUpdate=true
   }
   return true
 }
}
