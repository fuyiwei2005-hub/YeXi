import * as T from 'three';
import {unpack} from './unpack.js';
import {lightStudio} from './light.js';
import {cutaway,wallMask,SOFA,DESK,BAR} from './cutaway.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {$} from './tasks.js';
import {installFrame,moving,clearFrame,clearSelection,roleNo} from './targets.js';
const stage=$('stage');
const positions=[[8.1,5.98,16.55],[0,15,.0001],[.028,1.615,3.24],[-.52,1.51,2.84],[-1.29,1.61,3.22],[-.304,1.437,3.471],[-.64,1.186,4.598],[.215,1.144,2.152],[.318,1.216,.062],[-1.396,.913,-.54],[.844,.616,3.534],[-.593,1.562,.164],[-.867,1.524,.461],[-1.555,1.654,3.505]];
const targets=[[.05,1.29,0],[0,0,0],[0,1.115,-2.69],[-3.07,1.31,.18],[2.12,.601,1.22],[-2.976,1.069,2.36],[-1.45,.498,2.696],[1.017,.634,.927],[3.005,.886,-.999],[-2.837,.422,-1.742],[1.391,.248,2.479],[2.795,1.062,-.96],[-2.396,.347,-1.526],[.685,.348,2.229]];
// A separate flat-color render uses the same depth buffer rules as the visible mesh.
function pickMaterial(id){
  return new T.ShaderMaterial({
    uniforms:{role:{value:id},overhead:{value:0}},side:T.DoubleSide,depthWrite:true,toneMapped:false,
    vertexShader:'varying float x;void main(){vec4 p=modelMatrix*vec4(position,1.0); x=p.x; gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:'uniform float role; uniform float overhead; varying float x; void main(){float r=role;if(role>23.5){r=0.0;if(overhead>0.5){if(x< -1.975)r=2.0;else if(x>1.975)r=3.0;}}gl_FragColor=vec4(r/255.0,0.0,0.0,1.0);}'
  })
}
export async function loadRoom(onCamera=()=>{}){
  const [result,studio]=await Promise.all([unpack().then(glb=>new GLTFLoader().parseAsync(glb,'')),lightStudio()]);
  const scene=new T.Scene();
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(1.75,window.devicePixelRatio||1));
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.02;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const canvas=renderer.domElement;
  canvas.id='viewport';canvas.hidden=true;canvas.setAttribute('aria-label','实时 3D 房间');
  $('world').prepend(canvas);
  const shadow=new T.Mesh(new T.PlaneGeometry(13,13),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,uniforms:{},
    vertexShader:'varying vec2 local;void main(){ local=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`varying vec2 local;
      void main(){
        vec2 q=max(abs(local+vec2(.035,.045))-vec2(3.61),vec2(0.));
        float dist=max(0.,length(q)-.114);
        float fade=.58*exp(-12.*dist)+.3*exp(-dist*dist*2.8);
        gl_FragColor=vec4(0.,0.,0.,fade);
      }`
  }));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-.277;scene.add(shadow);
  const models=result.scenes;
  const meshInfo=[[],[]],cut=cutaway(models);
  const flat=Array.from({length:25},(_,i)=>pickMaterial(i));
  models.forEach((s,i)=>{
    s.visible=false;scene.add(s);
    s.traverse(o=>{

      if(!o.isMesh)return;
      const m=o.material;
      o.castShadow=!m.transparent&&!/窗景|灯泡|灯罩 |纱帘/.test(m.name);
      o.receiveShadow=!m.transparent;
      if(m.map)m.map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      if(m.name.includes('长虹玻璃')){m.depthWrite=false;m.opacity=.61;m.roughness=.29;m.color.set(0xb57c47)}
      if(m.name.includes('橄榄绿灯芯绒')&&m.map){m.bumpMap=m.map;m.bumpScale=.0045}
      let owner=o;
      while(owner&&!owner.userData.roomKey)owner=owner.parent;
      const key=owner?.userData?.roomKey;
      studio.patch(o,key==='surface'?'desk':'');
      meshInfo[i].push({mesh:o,real:o.material,pick:flat[key==='surface'?24:roleNo(key)]})
    })
  });
  const returnWall=new T.Group();
  const wallFill=new T.Mesh(new T.BoxGeometry(.138,3.30,4.666),new T.MeshStandardMaterial({color:0xe4ceb5,roughness:.89}));
  wallFill.position.set(3.6045,1.65,1.2025);
  const wallTrim=new T.Mesh(new T.BoxGeometry(.018,.086,4.666),new T.MeshStandardMaterial({color:0x69402b}));
  wallTrim.position.set(3.5265,.043,1.2025);
  studio.patch(wallFill,'wall');
  returnWall.add(wallFill,wallTrim);scene.add(returnWall);returnWall.visible=false;
  for(const o of returnWall.children)meshInfo[0].push({mesh:o,real:o.material,pick:flat[0]});
  const sky=new T.HemisphereLight(0xffebd2,0xb88a6a,1.52);scene.add(sky);
  const sun=new T.DirectionalLight(0xffdbac,1.48);
  sun.position.set(-1.5,7.8,4.1);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{near:.5,far:22,left:-5.45,right:5.45,top:5.45,bottom:-5.45});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00018;sun.shadow.normalBias=.009;scene.add(sun);
  const lights=new T.Group();scene.add(lights);
  function bulb(x,y,z,intensity,range,color=0xffb15b){
    const l=new T.PointLight(color,intensity,range,1.65);l.position.set(x,z,-y);lights.add(l);return l
  }
  bulb(-2.21,2.74,1.16,.875,1.74);
  bulb(1.25,2.69,1.06,.679,1.56);
  bulb(-2.612,-.38,1.288,1.21,1.965);
  bulb(-3.13,1.07,2.94,1.475,1.77);
  bulb(-3.20,-2.801,3.17,.815,1.545);
  bulb(-1.93,-1.69,1.68,1.18,2.88,0xffdaac);
  const lamp=bulb(2.513,-1.627,1.16,1.175,1.756);
  bulb(1.08,-.82,2.08,1.32,3.3,0xffddba);
  bulb(2.86,2.3,2.81,1.09,2.12);
  bulb(-3.07,.25,.46,.48,1.16,0xffad47);
  bulb(-3.09,-.254,.72,.45,1.22,0xffb34a);
  const overlay=new T.Group();scene.add(overlay);
  const zones=[DESK,DESK,BAR,BAR,BAR,BAR,SOFA,0,SOFA,BAR,BAR];
  const watts=lights.children.map(l=>l.intensity);
  let light={mood:'night',lamp:true,weather:'clear'};
  function lighting(value,force=false){
    const hasChanged=light.mood!==value.mood||light.lamp!==value.lamp||light.weather!==value.weather;
    light=value;
    if(mode<0||!force&&!hasChanged)return;
    studio.set(light,mode);
    const {mood,lamp:lit,weather}=value,day=mood!=='night',cloudy=weather==='rain'||weather==='cloud';
    const [up,low,skyPower,hue,power,x,y,z,bulbs,exposure]={
       night:lit?[0xffdcbb,0xb68864,1.69,0xffd3a3,1.825,-1.6,7.8,4.06,1.35,1.065]:
         [0xa6b7e6,0x816f68,.56,0xa0bfff,.7,-1,5,-6,0,.93],
       dawn:[0xfff8f1,0xebbda4,2.64,0xffddac,2.42,4.5,5,-7.9,.37,1.01],
       noon:[0xeaf4ff,0xf6d8b3,3.39,0xfff5e3,3.49,-2.15,6.75,-6.8,.19,1.07],
       evening:[0xffc59c,0xce865b,2.21,0xff9c53,3.32,-4,3.7,-7.9,.91,1.07]
    }[mood];
    renderer.toneMappingExposure=exposure;
    sky.intensity=skyPower;sky.color.set(up);sky.groundColor.set(low);
    sun.position.set(x*(mode?-1:1),y,z);
    sun.color.set(hue);sun.intensity=power*(cloudy&&day?.7:1);
    lights.children.forEach((l,i)=>l.userData.lit=lit?watts[i]*bulbs:0);
    renderer.shadowMap.needsUpdate=true;
    mark()
  }
  let cam,ctl,mode=-1,view=-1,portrait=false,dirty=true,needsMap=true,measure=false,points=[],captureTimer=0,raf=0;
  const rt=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
  let pixels;
  function capture(){
    if(!cam||mode<0||measure||canvas.hidden||!needsMap)return;
    const w=stage.clientWidth,h=stage.clientHeight;
    const factor=Math.min(w<600?2.45:1.5,1640/Math.max(w,h)),W=Math.max(1,Math.round(w*factor)),H=Math.max(1,Math.round(h*factor));
    if(!pixels||W!==rt.width||H!==rt.height){
      rt.setSize(W,H);
      pixels=new Uint8Array(W*H*4)
    }
    flat[24].uniforms.overhead.value=cam.getWorldDirection(new T.Vector3()).y<-.81?1:0;
    const meshes=meshInfo[mode];
    for(const r of meshes)r.mesh.material=r.pick;
    overlay.visible=shadow.visible=false;
    try{
      renderer.setRenderTarget(rt);renderer.render(scene,cam);
      renderer.readRenderTargetPixels(rt,0,0,W,H,pixels)
    }finally{
      renderer.setRenderTarget(null);overlay.visible=shadow.visible=true;
      for(const r of meshes)r.mesh.material=r.real
    }
    const codes=new Uint8Array(W*H);
    for(let y=0;y<H;y++){
      const start=(H-1-y)*W*4;
      for(let x=0;x<W;x++)codes[y*W+x]=pixels[start+x*4]
    }
    needsMap=false;installFrame(W,H,codes)
  }
  function draw(){
    if(!cam||mode===-1||!dirty||canvas.hidden)return;
    const mask=wallMask(mode,cam.position);
    returnWall.visible=mode===0&&[2,4,8,9,10,11,12,13].includes(view)&&!(mask&SOFA)&&cam.position.x<3.5;
    if(cut(mode,mask))renderer.shadowMap.needsUpdate=true;
    cam.userData.cut=mask;
    canvas.dataset.hiddenWalls=[mask&BAR?'bar':'',mask&SOFA?'sofa':'',mask&DESK?'desk':''].filter(Boolean).join(' ');
    lights.children.forEach((l,i)=>l.intensity=(mask&zones[i])?0:l.userData.lit);
    studio.occlusion(mask);
    renderer.render(scene,cam);dirty=false;onCamera(cam,mode,view)
  }
  function ensure(){
    clearTimeout(captureTimer);
    draw();capture()
  }
  function mark(){
    if(mode<0)return;
    dirty=true;
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})
  }
  function changed(){
    if(mode<0)return;
    needsMap=true;moving();mark();
    clearTimeout(captureTimer);
    if(!measure)captureTimer=setTimeout(ensure,115)
  }
  function fit(){
    if(!cam||mode<0)return;
    const W=stage.clientWidth,H=stage.clientHeight,A=W/H;
    renderer.setSize(W,H,false);
    if(cam.isOrthographicCamera){
      const h=8.35/Math.min(1,A);
      cam.left=-h*A/2;cam.right=h*A/2;cam.top=h/2;cam.bottom=-h/2
    }else{
      const angle=[.198,.28,.33,.373,.326,.523,.363,.242,.373,.425,.344,.439,.43,.473][view];
      cam.aspect=A;cam.fov=T.MathUtils.radToDeg(2*Math.atan(view===2?Math.max(.285,.575/A):angle*Math.max(1,(view>4?[1.08,1.28,1.37,1.25,1.28,1.35,1.099,1.22,1.307][view-5]:1.465)/A)))
      if(portrait){
        // Use the same high, off-axis view as the portrait render. The framing 
        // keeps the front of the base and the far window in view on narrow screens.
        const scale=Math.min(1,.917/A);
        cam.fov=T.MathUtils.radToDeg(2*Math.atan(1/(3.07581282*A*scale)));
        cam.setViewOffset(W,H,-.1243206*(mode?-1:1)*W*scale/2,.1166813*A/.957055*H*scale/2,W,H)
      }
    }
    cam.updateProjectionMatrix();changed()
  }
  function look(n,i){
    canvas.hidden=false;clearFrame();clearMarks();
    if(ctl)ctl.dispose();
    mode=n;view=i;models.forEach((s,j)=>s.visible=n===j);
    const sign=n?-1:1;
    lights.scale.x=sign;lamp.position.z=n?.016:1.627;
    renderer.shadowMap.needsUpdate=true;
    portrait=i===0&&stage.clientHeight>stage.clientWidth*1.075;
    const p=portrait?[2.7200012,12.1694956,10.9093294]:positions[i],t=portrait?[0,1.5,0]:targets[i];
    cam=i===1?new T.OrthographicCamera(-4,4,4,-4,.015,95):new T.PerspectiveCamera(35,1,.025,100);
    const shift=(n&&i===7)?-.25:0;
    const dx=n?(i===10?-.978:i===13?-.872:0):0;
    cam.position.set(sign*(p[0]+dx),p[1],p[2]+shift);ctl=new OrbitControls(cam,$('world'));
    ctl.target.set(sign*(t[0]+dx),t[1],t[2]+shift);ctl.minPolarAngle=.00001;
    ctl.maxPolarAngle=Math.PI*.507;ctl.maxDistance=38;ctl.minDistance=.24;
    ctl.minZoom=.65;ctl.maxZoom=48;ctl.zoomToCursor=true;ctl.enableDamping=false;ctl.rotateSpeed=.68;
    ctl.addEventListener('change',changed);ctl.update();lighting(light,true);fit();ensure()
  }
  function hide(){
    mode=-1;ctl?.dispose();ctl=null;
    clearTimeout(captureTimer);canvas.hidden=true;
    measure=false;clearMarks()
  }
  function clearMarks(){
    for(const v of [...overlay.children]){v.geometry.dispose();v.material.dispose();overlay.remove(v)}
    points=[];mark();$('measureText').hidden=!measure;
    $('measureText').textContent='单击模型表面选取起点'
  }
  function tape(val){
    measure=val;clearMarks();clearSelection();needsMap=true;
    if(val)clearFrame();else ensure()
  }
  function distance(e){
    if(mode<0||!measure)return;
    const b=canvas.getBoundingClientRect(),ray=new T.Raycaster();
    ray.setFromCamera({x:2*(e.clientX-b.x)/b.width-1,y:1-2*(e.clientY-b.y)/b.height},cam);
    const hit=ray.intersectObjects(returnWall.visible?[models[mode],returnWall]:[models[mode]],true).find(a=>a.object.isMesh&&a.object.visible);
    if(!hit)return;
    if(points.length===2)clearMarks();
    const p=hit.point;points.push(p);
    const rad=cam.isOrthographicCamera?.028/cam.zoom:.00184*cam.position.distanceTo(p);
    const dot=new T.Mesh(new T.SphereGeometry(rad,16,10),new T.MeshBasicMaterial({color:0xffe798,depthTest:false,toneMapped:false,transparent:true}));
    dot.position.copy(p);dot.renderOrder=52;overlay.add(dot);
    $('measureText').textContent='请选择终点';
    if(points.length===2){
      const len=points[0].distanceTo(points[1]);
      const bar=new T.Mesh(new T.CylinderGeometry(rad*.26,rad*.26,len,8),new T.MeshBasicMaterial({color:0xffcc6a,depthTest:false,toneMapped:false,transparent:true}));
      bar.position.lerpVectors(...points,.5);bar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),points[1].clone().sub(points[0]).normalize());bar.renderOrder=50;overlay.add(bar);
      $('measureText').textContent=len.toFixed(3)+' m　·　'+Math.round(1000*len)+' mm'
    }
    mark()
  }
  function zoom(by){
    if(!ctl||mode<0)return;
    if(cam.isOrthographicCamera){
      cam.zoom=T.MathUtils.clamp(cam.zoom*by,ctl.minZoom,ctl.maxZoom);cam.updateProjectionMatrix();
    }else{
      const len=cam.position.distanceTo(ctl.target);
      const d=T.MathUtils.clamp(len/by,ctl.minDistance,ctl.maxDistance);
      cam.position.sub(ctl.target).setLength(d).add(ctl.target)
    }
    ctl.update();changed()
  }
  return {canvas,ensure,look,fit,hide,tape,distance,lighting,zoom,
    snapshot(g){dirty=true;draw();g.drawImage(canvas,0,0,stage.clientWidth,stage.clientHeight)}}
}
