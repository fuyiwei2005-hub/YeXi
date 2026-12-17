import {$,icon} from './tasks.js';
import {el} from './items.js';
const store='night-haven/room/atmosphere/v2',clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const times={night:['深夜','moon'],dawn:['清晨','sunset'],noon:['白天','sun'],evening:['黄昏','sunset']};
const weatherNames={clear:['晴朗','sun'],cloud:['多云','cloud'],rain:['下雨','rain'],snow:['飘雪','snow']};
const setting={mood:'night',weather:'clear',lamp:true,brightness:100,temp:3400,timeSync:false,weatherSync:false,city:null};
const tempDefault={night:3400,dawn:4600,noon:5800,evening:3200};
const validCity=p=>p&&typeof p.name==='string'&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180;
function restore(){
 try{
    const d=JSON.parse(localStorage.getItem(store)||'{}');
    for(const k of Object.keys(setting)){
       if(k==='city'&&validCity(d.city))setting.city=d.city;
       if(k==='weather'&&Object.hasOwn(weatherNames,d.weather))setting.weather=d.weather;
       if(k==='mood'&&Object.hasOwn(times,d.mood))setting.mood=d.mood;
       if(typeof setting[k]==='boolean'&&typeof d[k]==='boolean')setting[k]=d[k]
    }
    if(Number.isFinite(d.brightness))setting.brightness=clamp(d.brightness,15,150);
    if(Number.isFinite(d.temp))setting.temp=clamp(d.temp,2200,7200)
 }catch{}
}
restore();
let effect=()=>{},timer,controller,reqId=0;
const timeMood=()=>{const hour=new Date().getHours();return hour<5||hour>=19?'night':hour<9?'dawn':hour<17?'noon':'evening'};
function apply(save=true){
 if(setting.timeSync)setting.mood=timeMood();
 if(save)try{localStorage.setItem(store,JSON.stringify(setting))}catch{}
 const {mood,weather,lamp,temp,brightness}=setting;
 document.documentElement.classList.toggle('sunny',mood==='noon'||mood==='dawn');
 $('sky').replaceChildren(icon(weather==='clear'?times[mood][1]:weatherNames[weather][1]),el('span','',times[mood][0]+(weather==='clear'?'':' · '+weatherNames[weather][0])));
 $('sky').setAttribute('aria-label','氛围，'+times[mood][0]+'，'+weatherNames[weather][0]);
 for(const [k,id] of [['mood','moods'],['weather','weatherButtons']])for(const n of $(id).children)n.setAttribute('aria-pressed',String(n.dataset.value===setting[k]));
 for(const id of ['timeSync','weatherSync','lamp'])$(id).checked=setting[id];
 $('weatherPane').hidden=!setting.weatherSync;
 $('lampTitle').textContent=lamp?'灯光已开':'灯光已关';
 $('temperature').value=temp;$('brightness').value=brightness;
 $('lightValue').textContent=brightness+'%';$('heatValue').textContent=temp+' K';
 const warmth=clamp((tempDefault[mood]-temp)/3500,-1,1);
 const adj=brightness*.01*({clear:1,rain:.813,snow:1.016,cloud:.915}[weather]);
 const layers=['render','lastScene','viewport','petLayer','matte'];
 for(const id of layers){
    const o=$(id);if(!o)continue;
    const dimming=!lamp&&mood!=='night'&&id==='petLayer'?.79:1;
    const power=adj*dimming;
    const base='brightness('+power.toFixed(3)+')';
    const sep=Math.max(.0,warmth*.37);
    const saturation=1+.14*warmth+(id==='viewport'?.045:0)-(weather==='clear'?0:.115);
    o.style.filter=base+' sepia('+sep+') saturate('+saturation+') hue-rotate('+(-warmth*7)+'deg)'+(id==='viewport'?' contrast(1.075)':'')
 }
 const boost=clamp((temp-tempDefault[mood])/4500,-1,1);
 const red=boost>0?1-.29*boost:1,green=boost>0?1-.052*boost:1+.125*boost,blue=boost>0?1+.12*boost:1+.37*boost;
 $('tintR').setAttribute('slope',red);$('tintG').setAttribute('slope',green);$('tintB').setAttribute('slope',blue);
 if(Math.abs(boost)>.01)for(const id of layers){if($(id))$(id).style.filter+=' url(#roomTint)'}
 effect({...setting})
}
function abort(){
 clearTimeout(timer);reqId++;controller?.abort();controller=null
}
function setMood(s){
 setting.mood=s;setting.temp=tempDefault[s];setting.timeSync=false;
 apply()
}
function manualWeather(w){
 setting.weather=w;setting.weatherSync=false;abort();apply()
}
export const state=()=>({...setting});
export const nextMood=()=>{const keys=Object.keys(times);setMood(keys[(keys.indexOf(setting.mood)+1)%4])};
export const refreshEnvironment=()=>apply(false);
export const renderKey=s=>s.lamp?s.mood:(s.mood==='night'?'dim':s.mood+'Off');
function message(text){$('weatherReport').textContent=text}
async function request(url,handle,failed){
 abort();const key=reqId;
 controller=new AbortController();const c=controller;
 const stop=setTimeout(()=>c.abort(),10000);
 try{
   const res=await fetch(url,{signal:c.signal,referrerPolicy:'no-referrer',credentials:'omit'});
   if(!res.ok)throw Error();
   const data=await res.json();
   if(key===reqId&&setting.weatherSync)handle(data)
 }catch{
   if(key===reqId&&setting.weatherSync)failed()
 }finally{clearTimeout(stop)}
}
export function weatherOf(code){
 if([71,73,75,77,85,86].includes(code))return 'snow';
 if([51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99].includes(code))return 'rain';
 return code>=2?'cloud':'clear'
}
function syncWeather(){
 const city=setting.city;if(!validCity(city)||!setting.weatherSync)return;
 message('正在读取'+city.name+'的天气…');
 const q=new URLSearchParams({latitude:city.lat.toFixed(3),longitude:city.lon.toFixed(3),current:'weather_code,temperature_2m',timezone:'auto',forecast_days:1});
 const later=()=>{timer=setTimeout(syncWeather,30*60*1000)};
 request('https://api.open-meteo.com/v1/forecast?'+q,d=>{
   const code=d?.current?.weather_code;if(!Number.isFinite(code))throw Error();
   setting.weather=weatherOf(code);apply();
   const temp=d.current.temperature_2m;
   message(city.name+' · '+weatherNames[setting.weather][0]+(Number.isFinite(temp)?' · '+temp+' °C':'')+' · '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})+' 更新');
   later()
 },()=>{message(city.name+'暂时无法更新天气，保留当前场景。请检查网络或手动选择。');later()})
}
function cityList(rows){
 $('cities').replaceChildren(...rows.map(c=>{
    const btn=el('button','place',c.title||c.name);btn.type='button';
    btn.onclick=()=>{setting.city=c;$('city').value=c.name;$('cities').replaceChildren();apply();syncWeather()};
    return btn
 }))
}
function search(e){
 e.preventDefault();const value=$('city').value.trim();
 if(value.length<2){message('请输入至少两个字的城市名。');return}
 $('cities').replaceChildren();message('正在查找城市…');
 const q=new URLSearchParams({name:value,count:'6',language:'zh',format:'json'});
 request('https://geocoding-api.open-meteo.com/v1/search?'+q,data=>{
   const rows=(data.results||[]).map(p=>({name:p.name,title:[p.name,p.admin1,p.country].filter(Boolean).join(' · '),lat:p.latitude,lon:p.longitude})).filter(validCity);
   cityList(rows);message(rows.length?'请选择要同步的城市。':'没有找到，可以试试拼音或附近的大城市。')
 },()=>{message('暂时无法查询城市，请检查网络或使用手动天气。')})
}
function timeChange(){
 if(setting.timeSync&&timeMood()!==setting.mood){setting.temp=tempDefault[timeMood()];apply()}
}
export function initEnvironment(cb){
 effect=cb;
 for(const [id,options,choose] of [['moods',times,setMood],['weatherButtons',weatherNames,manualWeather]]){
   for(const [key,[txt,sym]] of Object.entries(options)){
      const b=el('button',key);b.dataset.value=key;b.append(icon(sym),txt);
      b.onclick=()=>choose(key);$(id).append(b)
   }
 }
 $('brightness').oninput=e=>{setting.brightness=+e.target.value;apply()};
 $('temperature').oninput=e=>{setting.temp=+e.target.value;apply()};
 $('timeSync').onchange=e=>{setting.timeSync=e.target.checked;if(setting.timeSync)setting.temp=tempDefault[timeMood()];apply()};
 $('lamp').onchange=e=>{setting.lamp=e.target.checked;apply()};
 $('weatherSync').onchange=e=>{
   setting.weatherSync=e.target.checked;apply();
   if(setting.weatherSync){
     if(setting.city)syncWeather();else {message('查找并选择城市后开始同步。');$('city').focus()}
   }else{abort();message('');$('cities').replaceChildren()}
 };
 $('cityForm').onsubmit=search;
 $('lightReset').onclick=()=>{
    abort();
    Object.assign(setting,{mood:'night',weather:'clear',lamp:true,brightness:100,temp:3400,timeSync:false,weatherSync:false});apply()
 };
 if(setting.city)$('city').value=setting.city.name;
 apply(false);
 if(setting.weatherSync&&setting.city)syncWeather();
 setInterval(timeChange,30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)timeChange()})
}
