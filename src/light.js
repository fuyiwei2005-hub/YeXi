import {imageURL} from './media.js';
import * as T from 'three';
import {$} from './tasks.js';

// Linear lighting captured using neutral diffuse receivers in the original Cycles scene.
// Shadow patterns remain locked to world coordinates as the user orbits or measures.
export async function lightStudio(){
 const loader=new T.TextureLoader();
 const textures={};
 const names=['dawn','noon','evening'];
 for(const mood of ['night','day'])for(const mode of [0,1])for(const field of ['floors','left','right','desk','clear'])names.push(mood+mode+'_'+field);
 await Promise.all(names.map(async name=>{
   const map=await loader.loadAsync(imageURL('lm-'+name));
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
   textures[name]=map
 }));
 const U={nhClear:{value:null},nhHide:{value:new T.Vector3()},nhFloor:{value:null},nhLeft:{value:null},nhRight:{value:null},nhDesk:{value:null},nhDawn:{value:0},nhTone:{value:new T.Vector3(1,1,1)},nhLamp:{value:1},nhSide:{value:1}};
 const windows=[],emissives=new Map();
 function set(s,mode){
   const {mood,lamp}=s,day=mood!=='night';
   const tone={
      night:lamp?[1,1,1]:[.095,.176,.384],dawn:[1,1,1],noon:[1.12,1.28,1.51],evening:[1.24,.724,.42]
   }[mood];
   U.nhTone.value.set(...tone);U.nhLamp.value=lamp?1:0;
   const prefix=(day?'day':'night')+mode+'_';
   U.nhClear.value=textures[prefix+'clear'];
   U.nhFloor.value=textures[prefix+'floors'];U.nhDesk.value=textures[prefix+'desk'];
   U.nhLeft.value=textures[prefix+'left'];U.nhRight.value=textures[prefix+'right'];
   U.nhSide.value=mode===1?-1:1;U.nhDawn.value=day?1:0;
   for(const [m,night] of windows){
     m.map=day?textures[mood]:night;
     m.map.flipY=false;m.map.needsUpdate=true;
     m.color.set(day?0xffffff:0xe3e6ff)
   }
   for(const [m,factor] of emissives)m.emissiveIntensity=lamp?(day?.32*factor:factor):0
 }
 function patch(mesh,special=''){
   const m=mesh.material,n=m.name;
   if(n.startsWith('窗景')){
      const sky=new T.MeshBasicMaterial({map:m.map,toneMapped:false,side:T.DoubleSide});
      windows.push([sky,m.map]);mesh.material=sky;return
   }
   if(n.startsWith('深秋')){m.toneMapped=false;return}
   if(m.emissive&&m.emissive.getHex()!==0&&!emissives.has(m)){
     emissives.set(m,n.includes('灯罩')||n.includes('灯泡')?1.8:1)
   }
   const kind=special||(
      n.includes('宽板地面')?'floor':
      n.startsWith('地毯 | 棕榈纹')?'rug':
      n.startsWith('灰泥 · 奶油白')?'wall':'');
   if(!kind)return;
   const copy=m.clone();
   const specularity=kind==='rug'?.28:kind==='floor'?.62:.8;
   if(kind==='floor')copy.roughness=.338;
   const shade=kind==='wall'?sourceWall:kind==='desk'?sourceDesk:kind==='rug'?sourceCarpet:sourceFloor;
   copy.onBeforeCompile=s=>{
      Object.assign(s.uniforms,U);
      s.vertexShader='varying vec3 nhP;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n nhP = (modelMatrix * vec4(transformed,1.0)).xyz;');
      s.fragmentShader=header+s.fragmentShader.replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', `
         vec3 nhIrr = vec3(0.);
         vec3 nhGlint = vec3(0.);
         float nhWeight = 0.;
         ${shade}
         vec3 outgoingLight = mix(totalDiffuse + totalSpecular, diffuseColor.rgb * nhIrr * nhTone + nhGlint + totalSpecular * ${specularity.toFixed(3)}, nhWeight) + totalEmissiveRadiance;
      `)
   };
   copy.customProgramCacheKey=()=>'nh-irradiance-'+kind;
   mesh.material=copy
 }
 return {set,patch,occlusion(mask){U.nhHide.value.set(mask&1?1:0,mask&2?1:0,mask&4?1:0)}}
}
const header=`
 varying vec3 nhP;
 uniform sampler2D nhFloor;
 uniform sampler2D nhClear;
 uniform vec3 nhHide;
 uniform sampler2D nhDesk;
 uniform sampler2D nhLeft;
 uniform sampler2D nhRight;
 uniform float nhDawn;
 uniform vec3 nhTone;
 uniform float nhLamp;
 uniform float nhSide;
 vec3 nhSurface(vec3 p){
   vec2 uv=.5+vec2(p.x,-p.z)/7.372;
   float side=p.x*nhSide;
   float nearBar=(1.-smoothstep(-2.22,-1.51,side))*(1.-smoothstep(2.15,2.6,-p.z));
   float bags=smoothstep(1.92,2.5,p.z)*(1.-smoothstep(-.84,-.55,side));
   float bySofa=smoothstep(.91,1.82,side)*(1.-smoothstep(1.61,2.19,-p.z));
   float basket=smoothstep(1.58,2.15,p.z)*smoothstep(.02,.35,side);
   float byDesk=max(smoothstep(1.81,2.42,-p.z),smoothstep(1.22,1.55,-p.z)*(1.-smoothstep(.33,.89,abs(side))));
   float mixValue=max(nhHide.z*byDesk,max(nhHide.x*max(nearBar,bags),nhHide.y*max(bySofa,basket)));
   return mix(texture2D(nhFloor,uv).rgb,texture2D(nhClear,uv).rgb,mixValue);
 }
 float nhFlash(vec3 p,vec3 rv,vec3 lamp,float radius){
    vec3 dir=lamp-p;
    float c=dot(rv,dir);
    if(c<0.)return 0.;
    vec3 v=dir-rv*c;
    float f=dot(v,v)/(radius*radius+.009*c*c);
    return 1./((1.+f)*(1.+f));
 }
`;
const sourceWall=`
 if(abs(abs(nhP.x)-3.5355)<.0045){
    vec2 nhUV=vec2(.5+sign(nhP.x)*nhP.z/7.071,nhP.y/3.3);
    nhIrr=(nhP.x<0.?texture2D(nhLeft,nhUV):texture2D(nhRight,nhUV)).rgb * 4.42;
    nhWeight=.972;
 }
`;
const sourceDesk=`
 if(nhP.y>.745){
   vec2 nhUV=vec2(.5+nhP.x/6.2,.5-(nhP.z+2.775)/.85);
   nhIrr=texture2D(nhDesk,nhUV).rgb*3.94;
   nhWeight=.914;
 }
`;
const sourceCarpet=`
 nhIrr=nhSurface(nhP)*4.16;
 nhWeight=.974;
`;
const sourceFloor=`
 nhIrr=nhSurface(nhP)*3.64;
 nhWeight=.99;
 if(nhP.y>-.001){
   vec3 nhV=normalize(cameraPosition-nhP);
   vec3 nhR=vec3(-nhV.x,nhV.y,-nhV.z);
   float fall=smoothstep(.06,.97,nhIrr.r);
   float fres=pow(max(0.,1.-abs(nhV.y)),2.);
   if(nhR.z<-.01&&nhHide.z<.5){
     vec3 w=nhP-nhR*((nhP.z+3.5)/nhR.z);
     float pane=(1.-smoothstep(1.76,3.52,abs(w.x)))*(1.-smoothstep(.71,1.75,abs(w.y-1.83)));
     nhGlint+=mix(vec3(.02,.029,.046),vec3(.235,.26,.29),nhDawn)*pane*(.10+fres)*fall;
   }
   float glow=(1.-nhHide.x)*(nhFlash(nhP,nhR,vec3(-2.94*nhSide,1.19,.48),.415)*.41+
       nhFlash(nhP,nhR,vec3(-2.92*nhSide,.81,-.165),.385)*.47)+(1.-nhHide.z)*(
       nhFlash(nhP,nhR,vec3(-2.21*nhSide,1.195,-2.72),.27)*.63+
       nhFlash(nhP,nhR,vec3(1.247*nhSide,1.11,-2.7),.21)*.56)+(1.-nhHide.y)*
       nhFlash(nhP,nhR,vec3(2.513*nhSide,1.19,nhSide>.0?1.627:.016),.325)*.82;
   nhGlint+=vec3(1.,.405,.097)*(1.-nhDawn*.74)*nhLamp*glow*(.17+fres)*fall*(.53+diffuseColor.r*2.6);
 }`
