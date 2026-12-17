// Walkable floor in room coordinates (metres). The L layout is mirrored at render time.
// axis-aligned [xmin,xmax,zmin,zmax,height] also forms an occlusion mesh for the photo cameras.
export const solids=alt=>[
 // Last flag marks which cut wall owns the obstacle. Collision stays physical while hidden.
 [-3.53,-3.102,-1.438,-.75,1.845,0,1],[-3.45,-2.821,-2.27,-1.44,.293,0,1],
 [-2.95,-2.341,-2.084,-1.531,.355,0,1],[-2.619,-2.155,-1.845,-1.33,.117,0,1],
 [2.59,3.47,-1.42,-.54,.056,0,2],[2.716,3.15,-1.271,-.812,.556,.055,2],
 [3.216,3.308,-1.206,-1.126,1.161,.055,2],[3.217,3.329,-.855,-.737,1.555,.055,2],
 [2.809,3.411,-1.175,-.625,1.668,1.568,2],
 [alt?.245:1.223,alt?.84:1.823,2.188,2.749,.26,0,2],
 [-3.52,-2.92,-.75,1.65,1.88],[-3.44,-2.69,2.122,2.89,1.91],
 [-2,-1.51,2.50,2.87,.74],[-1.30,-.895,2.65,2.986,.51],
 [-3,-2,-3.15,-2.42,.694],[2,3,-3.15,-2.42,.694],[-3.1,3.1,-3.2,-2.35,.75,.67],
 [-.298,.298,-2.11,-1.51,.476],[-.289,.289,-1.587,-1.52,.861,.462],
 [2.016,2.955,-.39,2.79,.454,.08],[2.62,2.94,-.37,2.79,.777,.16],
 [2.036,2.88,-.367,-.114,.70,.32],[2.056,2.885,2.55,2.778,.698,.32],
 [.804,1.292,alt?.204:.453,alt?1.196:1.445,.58,.057],
 ...(alt?[[1.169,2.94,1.796,2.78,.451,.075],[.68,1.08,1.381,1.763,.411]]:[])
].map((b,i)=>b.length===7?b:[...b.slice(0,5),b[5]||0,
   b[2]<=-1.49?4:b[1]<0?1:b[0]>.6&&b[0]!==.804?2:0]);
const floors=[solids(false),solids(true)];
// Keep ground collision and camera occlusion separate. A pet can reach the
// front of a bowl, perch on a shelf or walk around the full base of a tower.
const radius=k=>k==='dog'?.339:.232;
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function allowed(p,r,alt,other){
 if(p.x< -3.49+r||p.x>3.49-r||p.z< -2.33+r||p.z>3.52-r)return false;
 if(other&&distance(p,other)<(other.margin??.674))return false;
 for(const [x1,x2,z1,z2,y1,y0] of floors[+alt]){
   if(y0>.61)continue;
   const dx=Math.max(x1-p.x,0,p.x-x2),dz=Math.max(z1-p.z,0,p.z-z2);
   if(dx*dx+dz*dz<r*r)return false
 }
 return true
}
function clear(a,b,r,alt,other){
 const n=Math.ceil(distance(a,b)/.054);
 for(let i=1;i<=n;i++)if(!allowed({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},r,alt,other))return false;
 return true
}
// Free roaming uses a few safe open spaces, including the centre of the rug.
export const spots=[[-.385,2.64],[-.256,2.29],[-.78,1.78],[-1.75,1.33],[-.53,.34],[-1.42,.5],
 [-1.98,-.81],[-1.19,-1.47],[-.21,-.713],[.808,-.88],[1.203,-1.38],[.033,1.475],[-.259,.86],
 [-1.77,-.16],[.748,2.322],[1.268,2.562],[-1.783,-1.52]];
// A* on a local 10 cm grid. Recheck line of sight to smooth the resulting
// track. The final point is the exact approach coordinate, never a tile.
export function route(p,destination,alt,other=null,r=radius(p.key)){
 const target={x:destination[0],z:destination[1]};
 if(!allowed(target,r,alt,other))return [];
 if(clear(p,target,r,alt,other))return [target];
 const open=new Set([0]),nodes=new Map();
 nodes.set(0,{x:p.x,z:p.z,g:0,f:0});
 let budget=3900;
 while(open.size&&budget-->0){
   let key,min=Infinity;
   for(const i of open){const n=nodes.get(i);if(n.f<min){min=n.f;key=i}}
   const a=nodes.get(key);open.delete(key);a.done=true;
   if(distance(a,target)<.2&&clear(a,target,r,alt,other)){
      const raw=[target];let n=a;
      while(n.prev){raw.unshift(n);n=n.prev}
      const result=[];let at=p;
      for(let i=0;i<raw.length;){
         let j=raw.length-1;
         while(j>i&&!clear(at,raw[j],r,alt,other))j--;
         at={x:raw[j].x,z:raw[j].z};result.push(at);i=j+1
      }
      return result
   }
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
     if(!(i||j))continue;
     const k=key+i+192*j,g=a.g+(i&&j?.14142136:.1);
     let b=nodes.get(k);if(b&&(b.done||b.g<=g))continue;
     if(!b){
        b={x:a.x+i*.1,z:a.z+j*.1,g:Infinity};nodes.set(k,b);
        if(!allowed(b,r,alt,other)){b.done=true;continue}
     }
     if(i&&j&&a.prev&&!allowed({x:a.x+i*.05,z:a.z+j*.05},r,alt,other))continue;
     b.g=g;b.prev=a;b.f=g+distance(b,target);open.add(k)
   }
 }
 return []
}
export function safeBowl(p,alt,other){
 for(let j=0;j<16;j++){
   const yaw=p.yaw+Math.ceil(j*.5)*(j%2?-1:1)*Math.PI/8;
   const v=p.key==='dog'?.585:.385;
   if(allowed({x:p.x+v*Math.sin(yaw),z:p.z+v*Math.cos(yaw)},.169,alt,other))return yaw
 }
 return p.yaw
}
export function roam(p,alt,other){
 const k=Math.floor(Math.random()*spots.length);
 for(let j=0;j<spots.length;j++){
   const to=spots[(k+j)%spots.length];
   if(Math.hypot(to[0]-p.x,to[1]-p.z)<.81)continue;
   const path=route(p,to,alt,other);if(path.length)return path
 }
 return []
}
