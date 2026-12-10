import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
const root=resolve('v4');
const files=readdirSync(resolve(root,'assets')).filter(n=>n.endsWith('.svg'));
const assets=Object.fromEntries(files.map(n=>[n,'data:image/svg+xml;base64,'+readFileSync(resolve(root,'assets',n)).toString('base64')]));
const result=await build({entryPoints:[resolve(root,'app.mjs')],bundle:true,write:false,format:'iife',target:'es2022',plugins:[{name:'embed-svg',setup(b){b.onLoad({filter:/art\.mjs$/},args=>{
 let source=readFileSync(args.path,'utf8');
 const substitutions=[
 ['./assets/${d.art}.svg',"${embedded[d.art+'.svg']}"],
 ['./assets/${visual.asset}.svg',"${embedded[visual.asset+'.svg']}"],
 ['./assets/frontier-${frontierVariant(index)}.svg',"${embedded['frontier-'+frontierVariant(index)+'.svg']}"],
 ['./assets/resident-${slot%4}.svg',"${embedded['resident-'+slot%4+'.svg']}"]
 ];
 for(const [a,z] of substitutions){if(!source.includes(a))throw Error('Missing art template: '+a);source=source.replace(a,z);}
 return {contents:'const embedded='+JSON.stringify(assets)+';\n'+source,loader:'js',resolveDir:root};
 });}}]});
let html=readFileSync(resolve(root,'index.html'),'utf8');
html=html.replace(/<link rel="stylesheet" href="\.\/([^"]+)">/g,(_,name)=>'<style>'+readFileSync(resolve(root,name),'utf8')+'</style>');
const code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
html=html.replace('<script type="module" src="./app.mjs"></script>',()=>'<script>'+code+'</script>');
mkdirSync('dist',{recursive:true});writeFileSync('dist/Pocket_Foundry.html',html);
console.log('Standalone build:',Buffer.byteLength(html),'bytes');
