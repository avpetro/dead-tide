import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {Match as ServerMatch,restoreFrame,directFrame} from '../server/simulation.mjs';
const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return id in modules?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {damageStructure,chipStructure,tickRuins,district}=await import('tide/ruins.js');
const {stepItems,launchComet}=await import('tide/actions.js');
const {inside,storey}=await import('tide/shared.js');
hook.deregister();
const maps=['ashfield','town','pier','vesper','blackwater','evergreen','eden','aquarium','mesa','abbey'];
function start(map){
  const g=new ServerMatch('GAMES1',false,map,false,4);
  const team=Array.from({length:4},(_,i)=>g.add('s'+i,'Scout '+i));
  g.begin(team[0].id);
  return {g,team,h:g.arena.houses[0]};
}
function supports(g,h,kind='wall',upper=false){
  return g.solid.filter(b=>b.house===h.index&&b.kind===kind&&b.wing==null&&b.bottom===(upper?storey:0))
    .sort((a,b)=>Math.max(b.w,b.d)-Math.max(a.w,a.d));
}
function open(g,h,kind='wall',upper=false){
  const wall=supports(g,h,kind,upper)[0];
  assert.ok(wall,h.name+' has '+kind);
  assert.ok(damageStructure(g,wall.x,wall.bottom+1.3,wall.z,2,'s0'));
  const d=g.ruins[h.index],hole=d.holes.at(-1);
  assert.ok(Math.hypot(hole.x-wall.x,hole.z-wall.z)<.02,'correct face');
  assert.equal(hole.floor,wall.bottom);
  assert.ok(!g.solid.some(b=>b.house===h.index&&b.kind===kind&&b.bottom===wall.bottom&&inside(wall,b)),'collision is open');
}
for(const map of maps)test(map+' destruction mirrors across four seats and only crushes occupants',()=>{
  const {g,h,team}=start(map),[out,insideRoom,roof,guest]=team;
  const outside={x:out.x,z:out.z,floor:0};
  const room={x:h.x,z:h.z,floor:storey},wing=h.wings[0];
  assert.ok(wing);
  Object.assign(insideRoom,room,{armor:3,grace:8,perks:['chance']});
  Object.assign(roof,room,{floor:8.04});
  Object.assign(guest,{x:wing.x,z:wing.z,floor:0});
  let frame=0;
  const snapshot=()=>JSON.parse(JSON.stringify({...g.state(),frame:++frame,round:1}));
  const views=team.map(()=>snapshot());
  function check(){
    const next=snapshot();
    views.forEach((v,i)=>{
      const message=JSON.parse(JSON.stringify(directFrame(v,next)));
      const restored=views[i]=restoreFrame(v,message);
      const mirror=district(map,restored.ruins);
      assert.deepEqual(restored.ruins,next.ruins);
      assert.equal(mirror.houses.length,g.arena.houses.length);
      assert.deepEqual(mirror.fixed.map(b=>[b.x0,b.z0,b.x1,b.z1,b.bottom,b.h]),g.arena.fixed.map(b=>[b.x0,b.z0,b.x1,b.z1,b.bottom,b.h]));
    });
  }
  open(g,h,'partition');check();open(g,h,'wall',true);check();
  const b=wing.pieces.find(w=>w.kind==='wall');
  assert.ok(damageStructure(g,b.x,1.15,b.z,2,out.id));
  const d=g.ruins[h.index];assert.equal(d.hits,3);assert.ok(d.fall>g.age+3);
  check();g.age=d.fall-.01;tickRuins(g);assert.equal(insideRoom.hp,100);
  g.nextDrop=999;
  g.foes=[{...room,id:44,kind:'brute',hp:2200},{...outside,id:45,kind:'walker',hp:100}];
  g.age=d.fall;tickRuins(g);
  assert.equal(g.ruins[h.index].down,true);
  assert.deepEqual(team.map(p=>p.hp),[100,0,0,0]);
  assert.equal(g.foes.length,1);assert.equal(g.foes[0].id,45);
  assert.equal(out.kills,1);assert.equal(guest.floor,0);
  assert.equal(g.arena.fixed.filter(b=>b.house===h.index&&b.kind!=='rubble').length,0);
  assert.ok(!g.arena.floors.some(b=>b.house===h.index));
  g.foes=[];check();
  g.phase='over';g.begin(out.id);
  assert.ok(!g.ruins.length&&g.arena.houses.includes(h));
  assert.equal(g.wear.length,0);
});
test('local chip damage accumulates on one face only and opens from actual shot events',()=>{
  const {g,h,team:[p]}=start('ashfield');
  const [b,b2]=supports(g,h),dx=b.dx,dz=b.dz;
  Object.assign(p,{x:b.x+dx*.65,z:b.z+dz*.65,yaw:Math.atan2(dx,dz),pitch:0});
  chipStructure(g,p,b2,[b2.x,1,b2.z],200,1);
  for(let i=0;i<5;i++)g.fire(p,{spread:0,power:200},false);
  assert.ok(!g.ruins.length);
  g.fire(p,{spread:0,power:200},false);
  assert.equal(g.events.filter(e=>e.type==='shot'&&e.surface).length,6);
  assert.equal(g.ruins[h.index].hits,1);
  assert.equal(g.wear.length,1);
});
test('a flying Comet opens the contacted partition and leaves the exterior intact',()=>{
  const {g,h,team:[p]}=start('town');
  const b=supports(g,h,'partition')[0];
  Object.assign(p,{x:b.x+b.dx*.72,z:b.z+b.dz*.72,yaw:Math.atan2(b.dx,b.dz),pitch:0});
  launchComet(g,p);stepItems(g);
  assert.equal(g.flying.length,0);
  const cut=g.ruins[h.index].holes[0];
  assert.ok(Math.hypot(cut.x-b.x,cut.z-b.z)<.08);
  assert.ok(cut.r>1.5);
  assert.ok(!g.solid.some(q=>q.kind==='partition'&&inside(b,q)&&!q.bottom));
});
