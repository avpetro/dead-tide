import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {Match,DT} from '../server/simulation.mjs';

// Use the portable client's geometry to choose targets for the separate
// server build. A missing import or mismatched package must fail the test.
const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {wallRoutes,haulTime}=await import('tide/traversal.js');
hook.deregister();

function chase(g,from,to,id=1){
  const t={id:'player',...to,hp:100,grace:0,vx:0,vz:0,y:0};
  g.players.set(t.id,t);g.age=0;g.wave=6;g.left=15;g.events.length=0;
  const e={id,...from,kind:'runner',hp:120,max:120,hurt:0,pace:4.2,cool:0,repath:0,speed:0,attack:0,focus:t.id};
  g.foes=[e];
  let hit=false,wall=false,peak=0,crossings=0;
  g.hit=()=>{hit=true};
  for(let i=0;i<2600&&!hit;i++){
    const {x,z,floor,crossing}=e;
    g.age+=DT;
    g.chase(e,[t]);
    if(!crossing&&e.crossing){
      crossings++;
      if(e.crossing.ladder?.wall)wall=true;
      assert.ok(Number.isFinite(e.crossing.high.floor+e.crossing.low.floor));
    }
    peak=Math.max(peak,e.floor);
    assert.ok(Math.hypot(x-e.x,z-e.z,floor-e.floor)<.8,'continuous step at '+x+', '+z);
  }
  assert.ok(hit,'stalled on '+g.arena.id+' at '+[e.x,e.floor,e.z].join(', '));
  return {wall,crossings,peak};
}

for(const map of ['ashfield','town','vesper','pier','blackwater','evergreen','eden','aquarium','mesa','abbey']){
  test(map+' runners reach every deck, climb outside the ladder lanes and drop back down',()=>{
    const g=new Match('TESTME',true,map),a=g.arena;
    const start={x:a.starts[0][0],z:a.starts[0][1],floor:0};
    for(const roof of a.roofs){
      const walls=wallRoutes(a,roof).filter(e=>e.wall);
      assert.ok(walls.length>=2,roof.name);
      for(const {low,high} of walls){
        assert.equal(chase(g,low,high).wall,true);
        assert.equal(chase(g,high,low).crossings,1);
      }
    }
    const spots=[...a.roofs.map(b=>b.access[0].high),
      ...a.fixed.platforms.map(b=>({x:b.x,z:b.z,floor:b.h})),...a.houses.map(b=>b.stair.high)];
    for(const [i,p] of spots.entries()){
      chase(g,start,p,i+1);
      chase(g,p,start,i+1);
    }
    let direct=0;
    for(const b of a.fixed.wings){
      const high=a.roofs[b.house].access[0].high,low={x:b.x,z:b.z,floor:b.h};
      if(chase(g,low,high).crossings===1&&chase(g,high,low).crossings===1)direct++;
    }
    assert.ok(direct>0,'annex to roof');
  });
}
test('a runner crosses a vehicle even when the survivor is on the street',()=>{
  const g=new Match('TESTME',true,'ashfield');
  for(const b of g.arena.fixed.platforms.filter(b=>['car','van','bus'].includes(b.detail))){
    const dx=b.w<b.d?b.w/2+.6:0,dz=dx?0:b.d/2+.6;
    const start={x:b.x-dx,z:b.z-dz,floor:0},end={x:b.x+dx,z:b.z+dz,floor:0};
    const result=chase(g,start,end);
    assert.ok(result.peak>=b.h,b.detail+' was bypassed');
  }
});
test('wave speed and body type control the time spent exposed on a wall',()=>{
  assert.ok(haulTime({kind:'walker',pace:1.5},8)>haulTime({kind:'walker',pace:3.2},8));
  assert.ok(haulTime({kind:'skitter',pace:4},8)<haulTime({kind:'runner',pace:4},8));
});
