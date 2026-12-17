// Handmade miniature companions. Dimensions relative to a medium Samoyed,
// forward is +Z. Geometry is merged per articulated piece to keep draw cost low.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const PI=Math.PI,{sin,cos}=Math;
const v=(x,y,z)=>new T.Vector3(x,y,z);
function child(parent,x=0,y=0,z=0){
 const p=new T.Group();p.position.set(x,y,z);parent.add(p);return p
}
const blank=new T.MeshStandardMaterial({roughness:.92,vertexColors:true,side:T.DoubleSide});
const V=(a)=>Array.isArray(a)?v(...a):a;
function shape(parent,geo,tint,xyz=[0,0,0],s=[1,1,1],r=null){
 const m=new T.Mesh(geo,blank);m.userData.tint=tint;
 parent.add(m);m.position.set(...xyz);m.scale.set(...s);
 if(r)m.rotation.set(...r);
 return m
}
const E=(g,color,p,s,r=null,seg=16)=>shape(g,new T.SphereGeometry(1,seg,Math.max(7,seg*.63|0)),color,p,s,r);
function stroke(g,color,pts,r=.004,n=12){
 return shape(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V)),n,r,7,false),color)
}
function cone(g,c,p,q,r,t=.0002,n=12,squash=1){
 p=V(p);q=V(q);
 const d=q.clone().sub(p),m=p.clone().lerp(q,.5);
 const o=shape(g,new T.CylinderGeometry(t,r,d.length(),n,1),c,m.toArray(),[1,1,squash]);
 o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o
}
function bake(p,mat){
 for(const c of p.children.slice())if(c.isGroup)bake(c,mat);
 const parts=p.children.filter(o=>o.isMesh&&o.material===blank);
 if(!parts.length)return;
 const batch=parts.map(m=>{
    const g=m.geometry;
    m.updateMatrix();
    const color=new T.Color(m.userData.tint),pos=g.attributes.position,colors=[];
    for(let i=0;i<pos.count;i++){
       const d=.969+.031*Math.cos(1133.7*i+.41);
       colors.push(color.r*d,color.g*d,color.b*d)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.applyMatrix4(m.matrix);
    g.deleteAttribute('uv');p.remove(m);return g
 });
 const merged=mergeGeometries(batch,false);
 const mesh=new T.Mesh(merged,mat);p.add(mesh);
 batch.forEach(g=>g.dispose())
}
// Tapered, swept guard hairs grouped into tufts along the outline.
function fur(g,c,center,radii,count,len,seed,omitFace=false){
 const points=[],idx=[];
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const [rx,ry,rz]=radii;
 for(let i=0;i<count;i++){
    const y=rng()*2-1,a=rng()*PI*2,t=Math.sqrt(1-y*y),x=cos(a)*t,z=sin(a)*t;
    if(omitFace&&z>.28&&y>-.55&&Math.abs(x)<.8)continue;
    const axis=v(x,y,z).normalize(),ct=v(x*rx,y*ry,z*rz).multiplyScalar(.94).add(V(center));
    const forward=axis.clone().add(v((rng()-.5)*.45,-.32-rng()*.35,-.24)).normalize();
    const across=v(-z,0,x).normalize(),side=forward.clone().cross(across).normalize();
    const h=len*(.6+rng()*.55),diam=.46*h;
    const offset=points.length/3;
    for(let k=0;k<5;k++){
       const angle=k*2*PI/5,p=ct.clone().addScaledVector(across,cos(angle)*diam).addScaledVector(side,sin(angle)*diam);
       points.push(p.x,p.y,p.z);
       idx.push(offset+k,offset+(k+1)%5,offset+5)
    }
    const tip=ct.clone().addScaledVector(forward,h);points.push(tip.x,tip.y,tip.z)
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setIndex(idx);geo.computeVertexNormals();
 const smoothed=geo.getAttribute('normal'),p=geo.getAttribute('position');
 for(let i=0;i<smoothed.count;i++){
    const radial=v((p.getX(i)-center[0])/rx,(p.getY(i)-center[1])/ry,(p.getZ(i)-center[2])/rz).normalize();
    const n=v(smoothed.getX(i),smoothed.getY(i),smoothed.getZ(i)).lerp(radial,.57).normalize();
    smoothed.setXYZ(i,n.x,n.y,n.z)
 }
 return shape(g,geo,c)
}
function ear(g,s,dog,c){
 const root=child(g,s*.099,.082,.013);root.rotation.set(-.13,.19*s,-s*(dog?.34:.39));
 const a=dog?.078:.080;
 E(root,c,[0,.022,0],[a,.071,.053]);
 cone(root,c,[0,.018,0],[0,.151,-.012],a*.96,.012,18,.69);
 E(root,c,[0,.148,-.012],[.012,.015,.009],null,12);
 cone(root,dog?0xebc4aa:0xe58f78,[0,.04,.051],[0,.133,.002],a*.689,.005,18,.26);
 E(root,dog?0xf2d8bb:0xf9b086,[0,.031,.054],[a*.702,.025,.014]);
 for(const k of [-1,1])stroke(root,dog?0xffedce:0xffba6c,[[k*a*.81,.031,.023],[k*a*.41,.091,.015],[0,.145,-.006]],.008,9);
 return root
}
function shadowPlane(parent,x,z,w,d,opacity){
 const c=document.createElement('canvas');c.width=c.height=128;
 const g=c.getContext('2d'),grad=g.createRadialGradient(64,64,1,64,64,64);
 for(const [p,a] of [[0,1],[.42,.74],[.73,.27],[1,0]])grad.addColorStop(p,'rgba(29,12,5,'+a+')');
 g.fillStyle=grad;g.fillRect(0,0,128,128);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tex,transparent:true,opacity,depthWrite:false}));
 m.rotation.x=-PI/2;m.position.set(x,.001,z);m.renderOrder=1;parent.add(m);return m
}
// Twisted cotton cord wound around a soft felt ball. The rotation
// follows distance travelled rather than playing a fixed spin animation.
export function yarnBall(){
 const root=new T.Group(),mesh=child(root),r=.083;
 E(mesh,0x994422,[0,0,0],[r*.947,r*.947,r*.947],null,24);
 for(let i=0;i<9;i++){
    const ring=new T.TorusGeometry(r*.935,.0067,6,38);
    shape(mesh,ring,[0xcb562a,0xffda95,0x427975][i%3],[0,0,0],[1,1,1],[i*PI/9,.47*sin(i*1.37),PI*.22*i])
 }
 bake(mesh,blank.clone());
 const shadow=shadowPlane(root,0,0,.296,.286,.58);
 root.visible=false;
 return {root,mesh,show(b,side,hide){
   root.visible=b.visible&&!hide;
   if(!root.visible)return;
   root.position.set(b.x*side,.018,b.z);mesh.position.y=b.y;
   mesh.rotation.set(b.rx,.12*b.rx,b.rz*side);
   mesh.scale.setScalar(b.scale);
   shadow.material.opacity=.61*b.scale/(1+5*(b.y-r));shadow.scale.setScalar(1+.72*(b.y-r))
 }}
}
export function petModel(key){
 const dog=key==='dog',root=new T.Group(),unit=dog?1:.647;
 root.scale.setScalar(unit);
 const coat=dog?0xfff2df:0xe29040,back=dog?0xf5e1cc:0xd97a2b;
 const tawny=dog?0xfff4df:0xf3a34f,bronze=0xad5427,ivory=0xfff4de,chin=dog?0xfff3df:0xffdfaf;
 const mat=blank.clone(),highlight={value:0};
 mat.onBeforeCompile=shader=>{
    shader.uniforms.nhHover=highlight;
    shader.fragmentShader='uniform float nhHover;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
     'float h=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),2.7);outgoingLight+=nhHover*vec3(1.,.569,.24)*(.083+h*1.68);\n#include <opaque_fragment>')
 };
 const body=child(root),head=child(root),eyes=child(head),lids=child(head),ears=[],tail=child(body,0,.034,-.251);
 E(body,back,[0,0,-.031],[.151,.16,.295],[.096,0,0],30);
 E(body,coat,[0,.012,.109],[.159,.178,.221],[.18,0,0],26);
 E(body,coat,[0,.01,-.19],[.153,.154,.158]);
 E(body,chin,[0,-.05,.019],[.14,.128,.245]);
 E(body,ivory,[0,.041,.196],[.14,.167,.166],[-.12,0,0],22);
 const ruff=child(body,0,.103,.184);
 if(dog){
    E(ruff,coat,[0,0,0],[.189,.19,.187],null,24);
    fur(ruff,0xfff1da,[0,0,0],[.192,.178,.189],1200,.039,101);
    fur(body,0xfbeddb,[0,0,-.038],[.16,.157,.312],1380,.029,482);
    fur(body,0xfff5e4,[0,-.029,.202],[.165,.12,.153],370,.049,90)
 }else{
    for(let i=0;i<7;i++){
       const z=-.252+.057*i,r=Math.sqrt(Math.max(.05,1-((z+.03)/.31)**2));
       for(const s of [-1,1]){
          stroke(body,bronze,[[0,.16*r+.001,z-.02],[s*.098*r,.123*r,z],[s*.147*r,.064*r,z-.009],[s*.148*r,.003,z-.025]],.009+(i%2)*.002,16)
       }
    }
    E(ruff,coat,[0,0,0],[.148,.168,.149]);
    fur(ruff,chin,[0,-.049,.087],[.122,.12,.085],220,.038,7)
 }
 // Natural plume and ringed tail.
 if(dog){
    const path=new T.CatmullRomCurve3([[0,0,0],[-.04,.032,-.117],[-.079,.136,-.17],[-.09,.215,-.07],[-.067,.20,.039],[.002,.147,.122]].map(V));
    for(let i=0;i<13;i++){
      const p=path.getPoint(i/12).toArray(),r=.052+.026*Math.sin(i/13*PI);
      E(tail,ivory,p,[r,r,r],null,12);
      fur(tail,coat,p,[r,r,r],71,.034,i*19+6)
    }
 }else{
    for(let i=0;i<17;i++){
     const a=i/16,pt=k=>[sin(k*3.4)*.097,.46*k-.12*k*k,-.392*k+.195*k*k];
     const radius=.042-.012*a;
     cone(tail,i>=15?chin:i%3===1?bronze:coat,pt(a),pt((i+1)/16),radius,radius*.98,12);
     E(tail,i>=15?chin:i%3===1?bronze:coat,pt(a),[radius,radius,radius],null,9)
    }
 }
 // The face is slightly enlarged like a handmade collectible.
 E(head,tawny,[0,.008,0],[.184,.172,.163],null,34);
 E(head,coat,[0,-.032,.013],[.194,.132,.162],null,28);
 E(head,ivory,[0,-.092,.033],[.154,.092,.124],null,24);
 if(dog)fur(head,0xffefdb,[0,.001,-.005],[.194,.171,.173],1550,.026,20,true);
 else fur(head,0xf7ad5a,[0,-.042,.002],[.194,.105,.164],350,.024,21,true);
 for(const s of [-1,1]){
    ears.push(ear(head,s,dog,coat));
    const x=s*.075;
    E(head,dog?0xf3dcbc:0xffc679,[x,.027,.111],[.066,.051,.042],[-.2,s*.28,0]);
    E(eyes,0x49291b,[x,.021,.148],[.035,.036,.022],[0,s*.32,-s*.106]);
    E(eyes,dog?0x583526:0xb18741,[x,.022,.155],[.029,.031,.018],[0,s*.32,0]);
    E(eyes,0x150f10,[x,.024,.161],[dog?.024:.020,.026,.018],[0,s*.22,0]);
    E(eyes,0xffffff,[x-.009,.038,.177],[.008,.008,.004],null,12);
    E(eyes,0xffe0bb,[x+.009,.015,.18],[.003,.003,.002],null,8);
    stroke(lids,0x3e251c,[[x-s*.027,.023,.155],[x,.011,.162],[x+s*.03,.02,.139]],.0045,10);
    stroke(head,dog?ivory:chin,[[x-s*.021,.071,.143],[x,.076,.137],[x+s*.022,.074,.121]],.009,10);
    E(head,chin,[s*.103,-.050,.094],[.073,.062,.053],[0,s*.38,0],18);
    if(!dog){
       for(let i=0;i<3;i++)stroke(head,bronze,[[s*.182,-.016-.023*i,.024],[s*.171,-.018-i*.023,.073],[s*.124,-.022-i*.021,.118]],.007-.0008*i,10);
       for(let i=0;i<2;i++)stroke(head,bronze,[[s*(.022+i*.045),.175-i*.009,.002],[s*(.021+i*.042),.141-i*.01,.095],[s*(.026+i*.049),.087+i*.024,.14-i*.028]],.008-i*.001,11);
       for(let i=0;i<3;i++){
         stroke(head,0xffe4bb,[[s*.057,-.049-i*.012,.183],[s*.165,-.03-i*.022,.193],[s*.273,-.019-i*.041,.162]],.00145,7)
       }
    }
 }

 const snout=child(head,0,-.045,dog?.173:.151);
 E(snout,ivory,[0,-.027,.006],[.106,.067,.063],null,24);
 const smile=child(snout);if(dog)E(smile,0x431c16,[0,-.055,.042],[.083,.035,.049]);
 for(const s of [-1,1]){
    E(snout,ivory,[s*.041,-.004,.027],[.057,.044,.054],null,20);
    stroke(snout,0x53291e,[[0,-.033,.076],[s*.032,-.042,.074],[s*.07,-.036,.065],[s*.09,-.021,.038]],dog?.006:.003,11);
    for(let i=-1;i<2;i++)E(snout,0xab7657,[s*(.046+i*.012),-.009+Math.abs(i)*.006,.081],[.0023,.0023,.002],null,7)
 }
 const nose=dog?0x331e18:0xa64b38;
 E(snout,nose,[0,.018,.079],dog?[.045,.032,.025]:[.028,.020,.015],null,20);
 for(const s of [-1,1])E(snout,dog?0x170e0b:0x703729,[s*(dog?.021:.013),.017,dog?.099:.092],[.008,.006,.005],null,10);
 E(snout,dog?0x8d6657:0xef9875,[-.009,.036,dog?.095:.085],[.011,.005,.004],null,8);
 stroke(snout,nose,[[0,.009,.087],[0,-.02,.079],[0,-.032,.077]],.003,7);
 const tongue=child(snout,0,-.055,.075);
 E(tongue,0xef8682,[0,-.028,.005],[.039,.055,.019],[-.34,0,0]);
 stroke(tongue,0xc16566,[[0,-.022,.023],[0,-.039,.028],[0,-.059,.031]],.002,7);
 const strap=child(body,0,.112,.233);strap.rotation.x=.47;
 const r=dog?.184:.157;
 shape(strap,new T.TorusGeometry(r,.019,9,42),0x7f3820,[0,0,0],[1,1,.93],[PI/2,0,0]);
 shape(strap,new T.TorusGeometry(.028,.005,7,15),0xe9ad56,[0,-.019,r+.016]);
 E(strap,0xe0a14b,[0,-.066,r+.017],[.042,.045,.012]);
 E(strap,0x57311e,[0,-.073,r+.031],[.014,.012,.004],null,12);
 for(const x of [-.019,-.006,.006,.019])E(strap,0x57311e,[x,-.058+(.017-Math.abs(x))*.65,r+.03],[.005,.006,.004],null,8);
 const legs=[];
 for(const side of [-1,1])for(const front of [true,false]){
   const sign=front?1:-1,u=child(root),l=child(root),p=child(root);
   E(u,coat,[0,-.085,0],front?[.061,.127,.07]:[.081,.143,.094]);
   if(!dog){
     E(u,bronze,[0,-.118,0],[.058,.016,.066]);
     E(u,bronze,[0,-.155,0],[.055,.013,.064])
   }else fur(u,coat,[0,-.068,0],[.063,.097,.065],115,.031,48);
   E(l,dog?ivory:coat,[0,-.078,0],[.047,.115,.048]);
   E(l,ivory,[0,-.127,0],[.046,.065,.047]);
   E(p,ivory,[0,.005,.014],[.054,.043,.071]);
   for(const k of [-1,0,1])E(p,ivory,[k*.026,-.003,.052-.007*Math.abs(k)],[.024,.032,.034],null,12);
   legs.push({u,l,p,front,sign,side,shadow:shadowPlane(root,side*.098,sign*.188,.236,.27,.52)})
 }
 const shadow=shadowPlane(root,.012,.003,.68,1.13,.52);
 const glow=shadowPlane(root,-.062,.021,1.01,1.47,.20);
 const bowl=child(root,0,0,.585);
 shape(bowl,new T.CylinderGeometry(.128,.162,.072,32),0x78876b,[0,.041,0]);
 shape(bowl,new T.TorusGeometry(.128,.009,8,32),0xf5dbb3,[0,.076,0],[1,1,1],[PI/2,0,0]);
 E(bowl,0x643b26,[0,.076,0],[.114,.014,.114]);
 for(let i=0;i<26;i++)E(bowl,i%2?0xaa6028:0xc89155,[sin(2.41*i)*.019*Math.sqrt(i),.097-.00055*i,cos(2.41*i)*.019*Math.sqrt(i)],[.018,.015,.019],null,8);
 shadowPlane(bowl,0,0,.45,.45,.63);
 bake(root,mat);
 const orient=(o,a,b,length)=>{
    const d=b.clone().sub(a);o.position.copy(a);o.scale.y=d.length()/length;
    o.quaternion.setFromUnitVectors(v(0,-1,0),d.normalize())
 };
 // Each leg uses two segments meeting at a knee, with its paw planted
 // throughout the stance half-cycle. Lying down folds the back legs outwards.
 function pose(s){
   const {t,step=0,walk=0,lie=0,asleep=0,pet=0,eat=0,look=0,
     air=0,crouch=0,reach=0,lean=0,tilt=0,bow=0,gaze=0,pitch=0}=s;
   const playing=s.act?.phase==='play',elevated=(s.y||0)>.2;
   const contact=Math.max(0,1-air*5);
   const breath=sin(t*(asleep?1.5:2.32))*.005;
   const low=lie*.203+eat*.064+.119*crouch+.07*bow,bob=.012*Math.cos(step*2)*walk;
   body.position.set(.012*sin(step)*walk,.367-low+bob+breath,-.019*lie);
   body.rotation.set(.086*eat+.017*sin(step*2)*walk+.44*bow+pitch,0,lean);
   head.position.set(.016*sin(step)*walk,.573-low-asleep*.087-eat*.23+pet*.025+breath+bob-.195*bow-.182*pitch,.268+.052*lie+.07*eat+.076*bow+.038*reach);
   head.rotation.set(-.066+.029*cos(t*1.61)+.023*sin(step)*walk+.85*eat+.17*asleep-.17*pet+.425*bow+gaze+pitch,
    .135*sin(t*.83)*(1-eat)+.058*sin(step)*walk+look,.036*cos(t*.82)+pet*.194+.22*asleep+tilt+lean);
   for(const [i,o] of ears.entries())o.rotation.z=(i===0?1:-1)*(.36+pet*.21+asleep*.34+Math.pow(Math.abs(sin(t*1.39+i*.7)),68)*.217);
   const blink=Math.max(0,1-Math.abs((t%4.71)-4.29)*7.7),shut=Math.max(blink,asleep,pet*.71);
   eyes.visible=shut<.84;eyes.scale.y=Math.max(.041,1-shut);lids.visible=!eyes.visible;
   smile.visible=asleep<.36&&eat<.2;tongue.visible=dog&&asleep<.36&&eat<.15;tongue.rotation.x=sin(t*6)*.07;
   tail.rotation.x=(dog?.07:-.15)+.15*sin(t*1.63)+lie*(dog?-.3:-1.175);
   tail.rotation.z=sin(t*(dog?playing?8:4.1:playing?4.2:1.87))*(.20+walk*.34+pet*.64+(playing?.41:0))*(1-lie)+lie*(dog?-.49:1.31);
   tail.rotation.y=sin(t*2.61)*.15+lie*.36;
   for(const {u,l,p,front,side,sign,shadow} of legs){
     const phase=step+(side===1?PI:0)+(front?0:PI*.81);
     const dx=side*(.097+(!front?.028*lie:0)),dz=sign*(front?.185:.191);
     const hip=v(dx+body.position.x,body.position.y+(front?-.018*eat:.022*eat)-dz*(.40*bow+pitch),dz);
     const foot=v(dx,.038+.073*walk*Math.max(0,sin(phase)),dz+.127*cos(phase)*walk+lie*(front?.178:.066)+.029*eat*sign);
     const tap=front&&side===1?reach:0;
     foot.y+=.101*air+.045*tap;
     foot.x-=tap*.087;
     foot.z+=front?.11*bow+.229*tap+.093*air:-.077*bow+.098*air;
     const knee=hip.clone().lerp(foot,.51);
     knee.z-=sign*(.066+.067*lie-.035*walk*Math.cos(phase));knee.x+=lie*side*.021;
     knee.y=Math.max(.056,knee.y-.08*lie);
     orient(u,hip,knee,.18);orient(l,knee,foot,.165);
     p.position.copy(foot);p.rotation.x=-.24*walk*Math.max(0,sin(phase));
     shadow.position.z=foot.z+.015;shadow.material.opacity=Math.max(0,.49-(foot.y-.038)*4)*contact
   }
   bowl.visible=eat>.01&&s.mode==='eat';
   shadow.material.opacity=(.48+lie*.19)*contact;shadow.scale.x=1+lie*.17;
   shadow.scale.y=elevated?.71:1;
   glow.material.opacity=elevated?0:(.16+lie*.059)*contact
 }
 pose({t:0});
 return {key,root,head,body,unit,pose,mat,
    shine(yes){highlight.value=yes?1:0}}
}
