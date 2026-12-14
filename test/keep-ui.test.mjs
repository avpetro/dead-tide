import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {keepKey,keepHint,closeKeep}=await import('tide/keep-ui.js');
const {keepSites}=await import('tide/keep-sites.js');
const {arenaFor}=await import('tide/shared.js');
const {makePosts}=await import('tide/post-fx.js');
const {Scene,PerspectiveCamera}=await import('three');
hook.deregister();

const arena=arenaFor('fortress'),sites=keepSites(),solid=arena.fixed;
function setup(){
  closeKeep();
  const p={id:'local',hp:100,points:1500,post:null,y:0};
  const keep={units:Array(24).fill(null),drop:false,ordered:false,eta:0,weapon:'Timber'};
  const s={map:'fortress',players:[p],enemies:[],storms:[],keep,banks:Array.from({length:8},()=>[4,0])};
  const messages=[],key=code=>keepKey(code,s,p,solid,m=>messages.push(m.choice));
  function walk(index){
    const q=sites[index];
    Object.assign(p,{x:q.x-q.dx,z:q.z-q.dz,floor:q.floor});
  }
  return {p,s,keep,key,walk,messages,hint:()=>keepHint(s,p,solid,false)};
}

test('Keep menus respect available cash, close on movement and reject stale teammate purchases',()=>{
  const {p,keep,key,walk,messages,hint}=setup();
  walk(0);p.points=600;key('KeyE');
  assert.match(hint(),/Sentry/);
  key('Digit1');assert.match(hint(),/Need \$250/);
  walk(1);assert.doesNotMatch(hint(),/keep-menu/);
  assert.equal(key('Digit1'),false);
  key('KeyE');keep.units[1]={kind:'minigun',hp:100,max:100};
  key('Digit1');assert.deepEqual(messages,[]);
  assert.match(hint(),/Mount/);
  keep.units[1].hp=60;key('KeyE');key('Numpad1');
  walk(8);key('KeyE');key('Digit2');
  assert.deepEqual(messages,['keep:1:repair','keep:8:fence']);
});

test('Radio and cargo use E directly while revives take precedence',()=>{
  const {s,p,keep,key,walk,messages,hint}=setup();
  walk(24);
  s.players.push({...p,id:'ally',hp:0});
  assert.equal(key('KeyE'),false);
  s.players.pop();key('KeyE');
  keep.ordered=true;keep.eta=8.6;assert.match(hint(),/9s/);
  key('KeyE');walk(25);assert.equal(hint(),null);
  keep.eta=0;keep.drop=true;assert.match(hint(),/Timber/);
  key('KeyE');assert.deepEqual(messages,['keep:24:order','keep:25:collect']);
});

test('Empty pads hide mounts and rebuilds swap only the active models',()=>{
  const {s,p,keep,walk}=setup();
  const scene=new Scene(),cam=new PerspectiveCamera(62,1,.01,130),posts=makePosts(scene,arena);
  walk(0);
  function visible(){
    posts(1,s,p,{},()=>{},arena,solid,cam);
    const names=[];
    scene.traverseVisible(o=>{
      if(!o.isMesh)return;
      assert.ok(o.geometry.attributes.position.count>0);
      if(o.geometry.userData.sculpt)names.push(o.geometry.userData.sculpt);
    });
    return names.sort();
  }
  assert.deepEqual(visible(),[]);
  for(const [i,kind] of [[0,'minigun'],[1,'comet'],[2,'sentry'],[8,'fence'],[9,'wire']]){
    keep.units[i]={kind,hp:50,max:100};
  }
  keep.eta=4;
  assert.deepEqual(visible(),['post-arc','post-storm']);
  posts.cue({type:'assist',post:2,point:[1,2,4]});
  keep.drop=true;keep.eta=0;keep.units[0]=null;
  assert.deepEqual(visible(),['post-storm']);
  keep.units.fill(null);
  assert.deepEqual(visible(),[]);
});
