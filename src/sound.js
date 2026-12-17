import {$,icon,popup} from './tasks.js';
import {el} from './items.js';
const key='night-haven/room/audio/v1', options={rain:['窗边雨声','rain'],wind:['林间风声','cloud'],city:['远处车流','moon']};
const settings={choice:'rain',ambientVolume:32,songVolume:40,petSound:true};
try{
 const p=JSON.parse(localStorage.getItem(key)||'{}');
 if(Object.hasOwn(options,p.choice))settings.choice=p.choice;
 if(typeof p.petSound==='boolean')settings.petSound=p.petSound;
 for(const id of ['ambientVolume','songVolume'])if(Number.isFinite(p[id]))settings[id]=Math.max(0,Math.min(p[id],100))
}catch{}
function store(){try{localStorage.setItem(key,JSON.stringify(settings))}catch{}}
let ac=null,bus=null,current=null,playing=false,wasPlaying=false;
const sounds={},music=new Audio();
let files=[],index=0,lastURL='',serial=0;
function context(){
 if(!ac){
    ac=new (window.AudioContext||window.webkitAudioContext)();
    bus=ac.createGain();bus.gain.value=settings.ambientVolume/100;bus.connect(ac.destination)
 }
 if(ac.state==='suspended')ac.resume().catch(()=>{$('soundNote').textContent='浏览器暂停了声音，请点击播放。'});
 return ac
}
// Seamlessly looping stereo noise. Separate low and high frequency layers are
// correlated between channels, the nearby raindrops have individual positions.
function synth(kind){
 const rate=24000,duration=18,n=rate*duration,b=ac.createBuffer(2,n,rate);
 const l=b.getChannelData(0),r=b.getChannelData(1);
 for(const channel of [l,r]){
    let low=0,mid=0,high=0;
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n,w=(Math.random()*2-1);
      low+=(w-low)*.029;mid+=(w-mid)*.165;high+=(w-high)*.56;
      const gust=.65+.18*Math.sin(a*3+.5)+.1*Math.sin(a*5+2)+.065*Math.sin(a*13);
      const pass=.5+.28*Math.cos(2*a-1.4)+.17*Math.sin(3*a)+.08*Math.sin(4*a);
      if(kind==='rain')channel[i]=(.236*(high-mid)+.21*mid+.24*low)*(.86+gust*.25);
      else if(kind==='wind')channel[i]=(.97*low+.12*mid+.044*high)*gust;
      else channel[i]=(.62+pass*.72)*low+(.078+pass*.087)*mid+.036*high+.007*Math.sin(a*1500)
    }
 }
 if(kind==='rain'){
    for(let i=0;i<370;i++){
       const start=Math.floor(Math.random()*n),len=Math.floor(rate*(.021+Math.random()*.064)),f=620+Math.random()*2650;
       const amp=.04+Math.random()*.13,pan=Math.random();
       for(let j=0;j<len;j++){
          const p=j/len,g=Math.exp(-9*p)*amp*(.6*Math.sin(2*Math.PI*f*(1+p*.35)*j/rate)+.8*(Math.random()-.5));
          l[(start+j)%n]+=g*(1-pan);r[(start+j)%n]+=g*pan
       }
    }
 }
 for(let i=0;i<n;i++){
   const v=l[i],t=r[i];l[i]=.78*v+.22*t;r[i]=.78*t+.22*v
 }
 return b
}
function update(){
 const play=$('playAmbient');
 play.replaceChildren(icon(playing?'pause':'play'),playing?'暂停':'播放');play.setAttribute('aria-pressed',String(playing));
 for(const n of $('ambientButtons').children)n.setAttribute('aria-pressed',String(n.dataset.sound===settings.choice));
 $('sound').classList.toggle('listening',playing||!music.paused)
}
function fadeOut(){
 if(current){
   const {src,fade}=current;
   fade.gain.cancelScheduledValues(ac.currentTime);fade.gain.setTargetAtTime(0,ac.currentTime,.08);
   src.stop(ac.currentTime+.55);src.onended=()=>{src.disconnect();fade.disconnect()};current=null
 }
}
function start(yes){
 try{
   if(!yes){fadeOut();playing=false;update();return}
   const c=context(),k=settings.choice;
   if(current&&current.key===k)return;
   const buffer=sounds[k]??=synth(k);
   fadeOut();
   const src=c.createBufferSource(),fade=c.createGain();
   src.buffer=buffer;src.loop=true;
   fade.gain.value=0;fade.gain.setTargetAtTime(1,c.currentTime,.2);
   src.connect(fade);fade.connect(bus);src.start();
   current={key:k,src,fade};playing=true;
   $('soundNote').textContent=''
 }catch{playing=false;$('soundNote').textContent='此浏览器未能播放环境声。';popup('当前浏览器无法播放环境声')}
 update()
}
export function focusSound(on){
 if(on){wasPlaying=playing;if(!playing)start(true)}else if(!wasPlaying)start(false)
}
export function petVoice(type){
 if(!settings.petSound)return;
 try{
  const c=context(),t=c.currentTime+.015,cat=type==='cat';
  const tone=(at,values,duration,volume,wave='sine')=>{
    const o=c.createOscillator(),e=c.createGain();
    o.type=wave;
    o.frequency.setValueAtTime(values[0],at);
    for(let i=1;i<values.length;i++)o.frequency.exponentialRampToValueAtTime(values[i],at+duration*i/(values.length-1));
    e.gain.setValueAtTime(.0001,at);e.gain.linearRampToValueAtTime(volume,at+.028);
    e.gain.setTargetAtTime(volume*.57,at+duration*.28,.1);e.gain.exponentialRampToValueAtTime(.0001,at+duration);
    o.connect(e);e.connect(c.destination);o.start(at);o.stop(at+duration+.005);
    o.onended=()=>{o.disconnect();e.disconnect()}
  };
  if(cat){
    const curve=[445,578,685,705,673,635,595,511,420,330];
    tone(t,curve,.59,.061,'triangle');tone(t+.021,curve.map(x=>2*x),.54,.029);
    tone(t,curve.map(x=>3.015*x),.41,.014)
  }else{
    for(const [offset,k] of [[0,1],[.285,.87]]){
      const at=t+offset,curve=[180,324,285,208,148,122].map(x=>x*k);
      tone(at,curve,.26,.084,'triangle');tone(at,curve.map(x=>2.04*x),.213,.028,'triangle');
      tone(at+.006,curve.map(x=>.538*x),.234,.052);
      const a=c.createBuffer(1,5300,24000),data=a.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()-.5)*Math.sin(Math.PI*i/data.length)*Math.exp(-2*i/data.length);
      const s=c.createBufferSource(),f=c.createBiquadFilter();s.buffer=a;
      f.type='bandpass';f.frequency.setValueAtTime(925,at);f.frequency.exponentialRampToValueAtTime(280,at+.19);
      s.connect(f);f.connect(c.destination);s.start(at);s.onended=()=>{s.disconnect();f.disconnect()}
    }
  }
 }catch{}
}

function musicUI(){
 const paused=music.paused;
 const button=$('musicToggle');button.setAttribute('aria-label',paused?'播放音乐':'暂停音乐');
 button.replaceChildren(icon(paused?'play':'pause'));
 for(const k of ['musicPrev','musicNext'])$(k).disabled=files.length<2;
 $('seek').disabled=!files.length;
 update()
}
function play(){
 const id=serial;
 music.play().catch(()=>{if(serial===id){$('trackInfo').textContent='无法播放，请换一首可用的本地音乐。';musicUI()}})
}
function loadTrack(newIndex){
 if(!files.length)return;
 ++serial;index=(newIndex+files.length)%files.length;
 music.pause();
 const file=files[index];
 if(lastURL)URL.revokeObjectURL(lastURL);
 music.src=lastURL=URL.createObjectURL(file);
 $('trackTitle').textContent=file.name.replace(/\.[^.]*$/,'');
 $('trackInfo').textContent='第 '+(index+1)+' / '+files.length+' 首 · 列表循环 · 仅本次在本机播放';
 $('seek').value=0;$('trackTime').textContent='0:00';
 play();musicUI()
}
function time(){const t=Math.floor(music.currentTime||0);$('trackTime').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
 if(music.duration)$('seek').value=t*100/music.duration}
export function initSound(){
 for(const [k,[label,sym]] of Object.entries(options)){
   const btn=el('button',k);btn.append(icon(sym),label);btn.dataset.sound=k;
   btn.onclick=()=>{settings.choice=k;store();start(true)};$('ambientButtons').append(btn)
 }
 for(const id of ['ambientVolume','songVolume']){
   const n=$(id),o=$(id.replace('Volume','Value'));
   n.value=settings[id];o.textContent=n.value+'%';
   n.oninput=()=>{settings[id]=+n.value;o.textContent=n.value+'%';
     if(id==='songVolume')music.volume=n.value/100;
     else if(bus)bus.gain.setTargetAtTime(n.value/100,ac.currentTime,.035);
     store()
   }
 }
 $('petSound').checked=settings.petSound;$('petSound').onchange=e=>{settings.petSound=e.target.checked;store()};
 music.volume=settings.songVolume/100;
 $('playAmbient').onclick=()=>start(!playing);
 $('pickMusic').onclick=()=>$('musicFiles').click();
 $('musicFiles').onchange=e=>{if(e.target.files.length){files=Array.from(e.target.files);e.target.value='';loadTrack(0)}};
 $('musicToggle').onclick=()=>{if(!files.length)$('musicFiles').click();else music.paused?play():music.pause()};
 $('musicPrev').onclick=()=>loadTrack(index-1);$('musicNext').onclick=()=>loadTrack(index+1);
 music.ontimeupdate=time;music.onended=()=>loadTrack(index+1);music.onplay=musicUI;music.onpause=musicUI;
 $('seek').oninput=e=>{if(Number.isFinite(music.duration))music.currentTime=music.duration*e.target.value/100};
 window.addEventListener('pagehide',()=>{music.pause();start(false)});
 musicUI()
}
