import {$} from './tasks.js';
// Continue the edges of the studio backdrop through the letterbox area.
const stage=$('stage'),img=$('render'),matte=$('matte'),g=matte.getContext('2d');
let rect=null;
export function fillEdges(f=rect){
  rect=f;
  const wide=['main','tilt','plan','phone'].includes(img.dataset.shot);
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!wide||!f||!img.complete||!img.naturalWidth||f.x<=.5&&f.y<=.5){
    matte.hidden=true;return
  }
  matte.hidden=false;
  if(matte.width!==w)matte.width=w;if(matte.height!==h)matte.height=h;
  const {x,y,w:width,h:height}=f,iw=img.naturalWidth,ih=img.naturalHeight;
  g.clearRect(0,0,w,h);
  function fade(x0,y0,x1,y1,l,t,r,b){
    const grad=g.createLinearGradient(x0,y0,x1,y1);
    grad.addColorStop(0,'rgba(13,7,5,0)');grad.addColorStop(1,'rgba(13,7,5,.68)');
    g.fillStyle=grad;g.fillRect(l,t,r,b)
  }
  if(x>.5){
    g.drawImage(img,0,0,1,ih,0,y,x+2,height);
    g.drawImage(img,iw-1,0,1,ih,x+width-2,y,w-x-width+2,height);
    fade(x,0,0,0,0,0,x+1,h);fade(x+width,0,w,0,x+width-1,0,w-x-width+1,h)
  }
  if(y>.5){
    g.drawImage(img,0,0,iw,1,x,0,width,y+2);
    g.drawImage(img,0,ih-1,iw,1,x,y+height-2,width,h-y-height+2);
    fade(0,y,0,0,0,0,w,y+1);fade(0,y+height,0,h,0,y+height-1,w,h-y-height+1)
  }
}
img.addEventListener('load',()=>fillEdges());
