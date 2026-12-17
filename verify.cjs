// No browser, user data, network or extra npm dependencies needed.
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),zlib=require('node:zlib');
process.chdir(__dirname);
const read=name=>fs.readFileSync(name),json=name=>JSON.parse(read('src/'+name+'.json'));
const html=read('dist/index.html').toString('utf8');
const {images,chunks,modelBytes}=json('assets'),shots=json('angles'),maps=json('maps');
function blob(file){
  assert(/^(?:media|model)\/[\w.-]+\.(?:webp|png|bin)$/.test(file));
  const data=read('dist/'+file);
  const sha=crypto.createHash('sha256').update(data).digest('hex');
  assert.equal(sha.slice(0,12),file.split('.').at(-2),file);
  assert(html.includes(file));return data
}
const seen=new Set();
for(const file of Object.values(images))blob(file);
for(const {key,ratio} of shots){
 for(const mode of ['night','dim','noon','dawn','evening','noonOff','dawnOff','eveningOff'])assert(images['s-'+mode+'-'+key]);
 const mask=maps[key],runs=Buffer.from(mask.rle,'base64');
 assert(Math.abs(mask.width/mask.height-ratio)<.0025);
 let area=0;for(let i=0;i<runs.length;i+=3){area+=runs.readUInt16LE(i);seen.add(runs[i+2])}
 assert.equal(area,mask.width*mask.height,key)
}
for(const id of [1,2,3,4,5,6,7,8,9,10,14,15,16,17,18,19])assert(seen.has(id),'missing object '+id);
const compressed=Buffer.concat(chunks.map(c=>{const b=blob(c.path);assert.equal(c.size,b.length);return b}));
assert.equal(compressed.length,modelBytes);
const mesh=zlib.gunzipSync(compressed);
assert(mesh.length>modelBytes);
assert(html.includes('https://cook.yunyoujun.cn/'));
assert(html.includes('https://yiwei.icu/qingzhang/?view=overview'));
console.log('Verified',Object.keys(images).length,'images,',shots.length,'camera masks,',modelBytes,'bytes of compressed geometry');
import('./src/room-test.mjs').catch(e=>{console.error(e);process.exitCode=1});
