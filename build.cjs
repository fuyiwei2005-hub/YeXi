// Rebuild the static site or make an all-in-one offline copy from the supplied assets.
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const output=path.resolve(__dirname,'dist');
const src=path.resolve(__dirname,'src');
const txt=n=>fs.readFileSync(path.join(src,n),'utf8');
const offline=process.argv.includes('--offline');
const media=JSON.parse(txt('assets.json'));
function bytes(name){
 const p=path.resolve(output,name);
 if(!p.startsWith(output+path.sep))throw Error('Invalid asset path');
 return fs.readFileSync(p)
}
function embedded(id,b){
 return '<script type="application/octet-stream" id="'+id+'">'+b.toString('base64')+'</script>'
}
async function build(){
 const map=JSON.parse(txt('maps.json')),shots=JSON.parse(txt('angles.json'));
 const css=['scene','tasks','enhance','live'].map(n=>txt(n+'.css')).join('\n');
 if(shots.length!==17||shots.some(s=>!map[s.key]))throw Error('Missing camera');
 for(const mode of ['night','dim','noon','dawn','evening','noonOff','dawnOff','eveningOff']){
   for(const {key} of shots)if(!media.images['s-'+mode+'-'+key])throw Error('Incomplete light set '+mode+' '+key)
 }
 for(const file of Object.values(media.images)){
   if(bytes(file).length<100)throw Error('Missing image '+file)
 }
 let modelLength=0;
 for(const {path,size} of media.chunks){
   if(bytes(path).length!==size)throw Error('Broken geometry asset '+path);
   modelLength+=size
 }
 if(modelLength!==media.modelBytes)throw Error('Incomplete model');
 const local={name:'asset-root',setup(build){
   build.onResolve({filter:/.*/},a=>{
     let file=a.kind==='entry-point'?path.join(src,'app.js'):a.path.startsWith('.')?path.resolve(path.dirname(a.importer),a.path):a.path==='three'?path.join(path.dirname(require.resolve('three')),'three.module.js'):require.resolve(a.path);
     return {path:file,namespace:'room'}
   });
   build.onLoad({filter:/.*/,namespace:'room'},a=>({contents:fs.readFileSync(a.path,'utf8'),loader:'js'}))
 }};
 const bundle=(await esbuild.build({entryPoints:['app.js'],plugins:[local],format:'iife',bundle:true,write:false,minify:true,legalComments:'inline'})).outputFiles[0].text;
 const lic=fs.readFileSync(path.resolve(path.dirname(require.resolve('three')),'../LICENSE'),'utf8');
 const images=offline?Object.entries(media.images).map(([id,file])=>embedded(id,bytes(file))).join('\n'):'<script type="application/json" id="assets">'+JSON.stringify(media)+'</script>';
 const mesh=offline?Buffer.concat(media.chunks.map(x=>bytes(x.path))).toString('base64'):'';
 const html=txt('home.html').replace('__STYLE__',()=>css).replace('__MEDIA__',()=>images).replace('__GALLERY__',()=>JSON.stringify(shots)).replace('__MAPS__',()=>JSON.stringify(map)).replace('__MODEL__',()=>mesh).replace('__BUNDLE__',()=>('/*'+lic+'*/\n'+bundle).replace(/<\/script>/ig,'<\\/script>'));
 const final=offline?path.join(__dirname,'Night_Haven_3D.html'):path.join(output,'index.html');
 fs.writeFileSync(final,html);
 console.log(offline?'Offline':'Static',Buffer.byteLength(html),'bytes,',Object.keys(media.images).length,'images,',media.modelBytes,'model bytes')
}
build().catch(err=>{console.error(err);process.exitCode=1})
