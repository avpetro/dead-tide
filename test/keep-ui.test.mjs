import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {keepKey,keepClick,keepOpen,keepHint,closeKeep}=await import('tide/keep-ui.js');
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
  const messages=[],send=m=>messages.push(m.choice);
  const key=code=>keepKey(code,s,p,solid,send),click=id=>keepClick(id,s,p,solid,send);
  function walk(index){
    const q=sites[index];
    Object.assign(p,{x:q.x-q.dx,z:q.z-q.dz,floor:q.floor});
  }
  return {p,s,keep,key,click,walk,messages,hint:(blocked=false)=>keepHint(s,p,solid,blocked)};
}

test('Keep menus respect available cash, close on movement and reject stale teammate purchases',()=>{
  const {p,keep,key,walk,messages,hint}=setup();
  walk(0);p.points=1100;key('KeyE');
  assert.equal(keepOpen(),true);assert.equal(hint(),'');
  key('Digit1');assert.deepEqual(messages,[]);assert.equal(keepOpen(),true);
  walk(1);assert.match(hint(),/Build/);assert.equal(keepOpen(),false);
  assert.equal(key('Digit1'),false);
  key('KeyE');keep.units[1]={kind:'minigun',hp:100,max:100};
  key('Digit1');assert.deepEqual(messages,[]);
  assert.match(hint(),/Mount/);
  keep.units[1].hp=60;key('KeyE');key('Numpad1');
  walk(8);key('KeyE');key('Digit2');
  assert.deepEqual(messages,['keep:1:repair','keep:8:fence']);
});

test('Clicks and numbers both validate station, price and current rescue state',()=>{
  const {s,p,key,click,walk,messages,keep,hint}=setup();
  walk(0);p.points=1100;assert.equal(click('minigun'),false);
  key('KeyE');click('sentry');assert.equal(keepOpen(),true);
  p.points=1450;click('sentry');assert.equal(keepOpen(),false);
  click('sentry');assert.deepEqual(messages,['keep:0:sentry']);
  walk(8);key('KeyE');click('wire');
  walk(9);key('KeyE');keep.units[9]={kind:'fence',hp:70,max:100,attacked:true};
  click('remove');assert.match(hint(),/Under attack/);
  key('KeyE');click('repair');
  key('KeyE');s.players.push({...p,id:'ally',hp:0});click('remove');
  assert.deepEqual(messages,['keep:0:sentry','keep:8:wire','keep:9:repair']);
});

test('A sentry always shows unlimited ammo, while a drained manual post needs the next wave',()=>{
  const {s,walk,keep,hint}=setup();
  walk(0);s.banks[0]=[0,0];
  keep.units[0]={kind:'sentry',hp:110,max:220,attacked:true};
  assert.match(hint(),/Under attack.*50% intact.*Unlimited ammo/);
  assert.doesNotMatch(hint(),/rounds|Recharges|Mount/);
  keep.units[0].kind='minigun';
  assert.match(hint(),/Recharges next wave/);
});

test('An open build menu captures combat keys and closes on interruptions or fresh movement',()=>{
  const {walk,key,messages,hint}=setup();
  walk(0);
  for(const code of ['Escape','KeyE','KeyW']){
    key('KeyE');assert.equal(key('KeyF'),true);assert.ok(keepOpen());
    assert.equal(key(code),code!=='KeyW');assert.ok(!keepOpen());
  }
  key('KeyE');hint(true);assert.ok(!keepOpen());
  key('KeyE');walk(1);key('Digit2');assert.ok(!keepOpen());
  assert.deepEqual(messages,[]);
});

test('teammates can repair and upgrade but only the builder sees dismantle until leaving',()=>{
  const {p,keep,key,walk,messages,hint}=setup();
  walk(0);p.slot=1;
  const u=keep.units[0]={kind:'minigun',level:0,hp:120,max:280,builder:0};
  key('KeyE');key('Digit3');assert.ok(keepOpen());
  key('Digit1');assert.deepEqual(messages,['keep:0:repair']);
  u.hp=u.max;key('KeyE');key('Digit1');
  assert.equal(messages.at(-1),'keep:0:upgrade1-minigun');
  u.level=2;assert.match(hint(),/Max tier/);
  key('KeyE');assert.ok(!keepOpen());
  delete u.builder;
  key('KeyE');key('Digit3');assert.equal(messages.at(-1),'keep:0:remove');
});

test('Private and abandoned deliveries share a roof pad and use E directly',()=>{
  const {p,keep,key,walk,hint,messages}=setup();
  walk(25);keep.deliveries=[{id:'other',eta:0,names:['Ammo']}];
  assert.equal(hint(),null);
  keep.deliveries.push({id:p.id,eta:2.4,names:['Timber','Ammo']});
  assert.match(hint(),/3s/);key('KeyE');assert.deepEqual(messages,[]);
  keep.deliveries[1].eta=0;
  assert.match(hint(),/Timber/);key('KeyE');
  keep.deliveries=[{id:null,eta:0,names:['Ammo']}];
  assert.match(hint(),/shared order/);key('KeyE');
  assert.deepEqual(messages,['keep:25:collect','keep:25:collect']);
});

test('The radio lets E open the shop and roof pickup uses E directly after revives',()=>{
  const {s,p,keep,key,walk,messages,hint}=setup();
  walk(24);
  s.players.push({...p,id:'ally',hp:0});
  assert.equal(key('KeyE'),false);
  s.players.pop();assert.equal(key('KeyE'),false);assert.equal(hint(),null);
  keep.ordered=true;keep.eta=8.6;assert.equal(key('KeyE'),false);
  walk(25);assert.match(hint(),/9s/);key('KeyE');assert.deepEqual(messages,[]);
  keep.eta=0;keep.drop=true;assert.match(hint(),/Timber/);
  key('KeyE');assert.deepEqual(messages,['keep:25:collect']);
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

test('Helipad launch and upgrades work by click or key and reject a changed tier or squad slot',()=>{
  const {p,walk,keep,key,click,hint,messages}=setup();
  walk(26);assert.match(hint(),/\$4,500/);
  key('KeyE');click('patrol1');assert.ok(keepOpen());
  p.points=9000;key('Digit1');
  key('KeyE');keep.drones=[{slot:0,launched:0}];click('patrol1');
  assert.ok(!keepOpen());assert.match(hint(),/second drone/);
  key('KeyE');click('frost2');keep.drones.push({slot:1,launched:3,frost:true});
  assert.match(hint(),/Both drones/);
  key('KeyE');assert.ok(!keepOpen());
  walk(0);const u=keep.units[0]={kind:'sentry',level:0,hp:220,max:220};
  assert.match(hint(),/Upgrade/);
  key('KeyE');click('upgrade1-sentry');
  key('KeyE');u.level=1;key('Digit1');
  u.hp=10;key('KeyE');key('Digit2');
  u.level=2;u.hp=u.max;key('KeyE');key('Digit1');
  assert.ok(keepOpen(),'no accidental dismantle on key 1');key('Digit3');
  assert.deepEqual(messages,['keep:26:patrol1','keep:26:frost2','keep:0:upgrade1-sentry','keep:0:upgrade2-sentry','keep:0:remove']);
});

test('The two patrol models and their animated rotors are reused as snapshots change',()=>{
  const {s,p,keep,walk}=setup();
  const scene=new Scene(),cam=new PerspectiveCamera(62,1,.01,130),posts=makePosts(scene,arena);
  walk(26);keep.drones=[{slot:0,launched:0},{slot:1,launched:2}];
  const rigs=[];
  scene.traverse(o=>{if(o.name==='Forest patrol')rigs.push(o)});
  const draw=age=>{
    posts(age,{...s,age},p,{},()=>{},arena,solid,cam);
    return rigs.filter(o=>o.visible).length;
  };
  cam.position.set(0,9.64,0);assert.equal(draw(.35),0,'first-person camera stays clear of the launch');
  cam.position.z=3;assert.equal(draw(1),1);
  const first=rigs[0],pos=first.position.clone(),angle=first.children[2].rotation.y;
  assert.equal(draw(5),2);assert.ok(first.position.distanceTo(pos)>25);
  assert.notEqual(first.children[2].rotation.y,angle);
  posts.cue({type:'assist',post:26,drone:0});draw(5.05);
  assert.ok(first.children.at(-1).visible);
  keep.drones=[];assert.equal(draw(6),0);
});
