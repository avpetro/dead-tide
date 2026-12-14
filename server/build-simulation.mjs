// Rebuild the server from the same module map as the released portable game.
// This game uses an acyclic graph of static named imports. Resolve those at
// build time, without a runtime loader, dynamic code or browser shims.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const input=process.argv[2] || 'public/index.html';
const output=process.argv[3] || fileURLToPath(new URL('simulation.mjs',import.meta.url));
const html=readFileSync(input,'utf8');
const modules=JSON.parse(html.match(/const modules=(.+);/)[1]);
function between(id,start,end){
  const a=modules[id].indexOf(start),b=modules[id].indexOf(end,a+start.length);
  if(a<0||b<0)throw Error('Update extraction markers for '+id);
  return modules[id].slice(a,b);
}
// Drop browser networking, RTC, and localStorage journal code. The game
// simulation, its input validation, and its wire formats stay identical.
modules.link="import {queueInput} from 'tide/controls.js';\nimport {clamp} from 'tide/shared.js';\n"+
  between('link','const num=','export function createLink(');
modules.relay="import {MAX_HORDE} from 'tide/frames.js';\n"+
  between('relay','export function encodeHorde(','function validate(');
modules['tide/trail.js']=between('tide/trail.js','import {','const book=');

// The room leader has a network connection just like every teammate.
modules.match=modules.match.replace('const remote=!this.solo&&p.id!==this.host;',
  'const remote=!this.solo&&(this.dedicated||p.id!==this.host);');

// Defer map construction until the first room on that map. The browser
// eagerly builds all five maps for its menu. A Worker has no map menu.
const maps=between('tide/shared.js','export const arenas=', 'export const arenaFor=');
const factories=maps.replace('export const arenas=', 'const factories=').replaceAll(':arena(',':()=>arena(');
modules['tide/shared.js']=modules['tide/shared.js'].replace(maps,factories+`
export const arenas={};
for(const [id,create] of Object.entries(factories)){
  let value;
  Object.defineProperty(arenas,id,{enumerable:true,get:()=>value??=create()});
}
`).replace('export const blocks=arenas.pier.blocks,stations=arenas.pier.stations,starts=arenas.pier.starts;','')
  .replace('const pierSolids=solids(arenas.pier);','let pierSolids;')
  .replaceAll('solid=pierSolids','solid=(pierSolids??=solids(arenas.pier))');

const outputs={
  match:['Match'],link:['apply'],'tide/shared.js':['DT'],'tide/controls.js':['actionEdge'],
  relay:['encodeHorde','decodeHorde'],'tide/frames.js':['directFrame','restoreFrame']
};
const graph=new Map(),order=[];
function include(id,fields){
  if(!Object.hasOwn(modules,id))throw Error('Missing game module '+id);
  const existing=graph.get(id);
  if(existing){
    if(!existing.code)throw Error('Unexpected cycle at '+id);
    for(const key of fields)existing.fields.add(key);
    return existing;
  }
  const mod={id,name:'_tide'+graph.size,fields:new Set(fields)};
  graph.set(id,mod);
  mod.code=modules[id].replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']+)';/gm,(_,names,source)=>{
    const bindings=names.split(',').map(key=>key.trim().split(/\s+as\s+/));
    const dependency=include(source,bindings.map(pair=>pair[0]));
    return 'const {'+bindings.map(pair=>pair.join(':')).join(',')+'}='+dependency.name+';';
  }).replace(/^export (?=function |const |class )/gm,'');
  if(/^(import |export )/m.test(mod.code))throw Error('Unsupported module syntax in '+id);
  order.push(mod);
  return mod;
}
for(const [id,fields] of Object.entries(outputs))include(id,fields);
const source=['// Generated from the Dead Tide client. Rebuild with build-simulation.mjs.'];
for(const mod of order){
  source.push('// '+mod.id,'const '+mod.name+'=(()=>{',mod.code.trim(),'return {'+[...mod.fields].join(',')+'};','})();');
}
for(const [id,fields] of Object.entries(outputs)){
  source.push('export const {'+fields.join(',')+'}='+graph.get(id).name+';');
}
// Precompute the sight lines in each undamaged map. Opening a second
// room must not make the first room wait for hundreds of thousands of
// visibility checks. A geometry mismatch always uses the runtime logic.
const raw=source.join('\n')+'\n';
const {Match}=await import('data:text/javascript;base64,'+Buffer.from(raw).toString('base64'));
const tables=new Map();
for(const map of ['ashfield','vesper','town','pier','blackwater','fortress']){
  const game=new Match('ABC234',false,map,false,4);
  const {ground,below,upper}=game.route.planes;
  for(const plane of new Set([ground,below,...upper.values()])){
    if(!plane||plane.nodes.length<48)continue;
    const bounds=[...plane.original].map(({x0,x1,z0,z1})=>({x0,x1,z0,z1}));
    const count=plane.nodes.length,bits=Buffer.alloc(Math.ceil(count*(count-1)/16));
    plane.links.forEach((edges,i)=>{
      for(let k=0;k<edges.length;k+=2){
        const j=edges[k];
        if(j>=i)continue;
        const bit=i*(i-1)/2+j;
        bits[bit>>3]|=1<<(bit&7);
      }
    });
    tables.set(JSON.stringify([count,bounds]),bits.toString('base64'));
  }
}
const built=raw.replace('function plane(walls,prior,added=[]){',
  'const visibility=new Map('+JSON.stringify([...tables])+');\nfunction plane(walls,prior,added=[]){')
  .replace('const links=nodes.map(()=>[]);',
    'const links=nodes.map(()=>[]);\n  const table=!prior&&visibility.get(JSON.stringify([nodes.length,boxes]));\n  const bits=table&&atob(table);')
  .replace('if(!visible(a,b,.32))continue;',
    'const bit=i*(i-1)/2+j;\n      if(bits?!(bits.charCodeAt(bit>>3)&(1<<(bit&7))):!visible(a,b,.32))continue;');
if(!built.includes('bits.charCodeAt(bit>>3)'))throw Error('Visibility map build failed');
writeFileSync(output,built);
console.log('Bundled',graph.size,'game modules in',output);
