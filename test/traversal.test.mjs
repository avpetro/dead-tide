import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return id in modules?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {arenas,move,solids,climbPlan,vaultPlan,inside,toBox,storey,R}=await import('tide/shared.js');
const {roofHeight,platformHeight,roofMount,mountEdge}=await import('tide/roofs.js');
hook.deregister();

const player=q=>({x:0,z:0,floor:0,y:0,vy:0,hp:100,...q});
const idle={yaw:0,r:0,f:0};
const run={...idle,f:1,sprint:true};
function finish(p,solid){
  for(let i=0;i<100&&(p.vault||p.y);i++)move(p,idle,solid);
  assert.ok(!p.vault&&!p.y);
}

test('crouch blends in, limits speed and releases under prediction',()=>{
  const p=player();
  const low={...run,crouch:true};
  move(p,low,[]);
  assert.ok(p.crouch>0&&p.crouch<1);
  for(let i=0;i<10;i++)move(p,low,[]);
  assert.equal(p.crouch,1);assert.ok(p.speed>2&&p.speed<3);
  const replay=structuredClone(p);
  for(let i=0;i<10;i++){move(p,run,[]);move(replay,run,[])}
  assert.deepEqual(p,replay);assert.equal(p.crouch,0);assert.ok(p.speed>7);
  move(p,idle,[]);
  assert.ok(p.speed>0&&p.speed<6);
  for(let i=0;i<4;i++)move(p,idle,[]);
  assert.equal(p.speed,0);
});

test('releasing movement in flight retains momentum and a landing tap is consumed once',()=>{
  const p=player({vz:-7.45});
  move(p,{...run,jump:true},[]);
  const start=p.z;
  for(let i=0;i<11;i++)move(p,idle,[]);
  assert.ok(p.vy>0&&start-p.z>1.8);
  const vy=p.vy;
  move(p,{...idle,jump:true},[]);
  assert.ok(p.vy<vy);
  while(p.vy>0||p.y>.18)move(p,idle,[]);
  move(p,{...idle,jump:true},[]);
  if(p.y)move(p,idle,[]);
  assert.equal(p.y,0);
  move(p,idle,[]);assert.ok(p.vy>5);assert.equal(p.queuedJump,0);
  finish(p,[]);
});

test('a sprint jump reaches a second roof, and stepping off still permits a late takeoff',()=>{
  const a=arenas.ashfield,solid=solids(a);
  const launch=()=>player({x:-25,z:-22.89,floor:roofHeight,vz:-7.45});
  for(const delay of [0,4]){
    const p=launch();
    for(let i=0;i<delay;i++)move(p,run,solid);
    if(delay)assert.ok(p.ledge>0&&p.y>0);
    move(p,{...run,jump:true},solid);
    assert.ok(p.vy>5);
    for(let t=0;t<50&&p.y;t++)move(p,run,solid);
    assert.equal(p.floor,roofHeight);
    assert.ok(a.roofs.some(r=>r.name==='Hawthorn'&&toBox(p,r)<R));
  }
});

test('falling from a high roof catches the correct prop on every map',()=>{
  for(const [id,x,z,yaw,sprint,detail] of [
    ['town',-24.11,9.11,-Math.PI/4,true,'market'],
    ['pier',-13.11,6,-Math.PI/2,false,'crate'],
    ['blackwater',-35,-23.89,0,true,'shack'],
    ['ashfield',-17.11,-13,-Math.PI/2,false,'car'],
    ['vesper',-24.11,12,-Math.PI/2,false,'sofa']
  ]){
    const s=solids(arenas[id]),speed=sprint?7.45:5.15;
    const p=player({x,z,vx:-speed*Math.sin(yaw),vz:-speed*Math.cos(yaw),floor:roofHeight});
    for(let t=0;t<80;t++){
      move(p,{...run,yaw,sprint,jump:t===0},s);
      if(!p.y&&!p.vault)break;
    }
    assert.ok(s.platforms.some(b=>b.detail===detail&&toBox(p,b)<R&&p.floor===b.h),id+' '+detail);
  }
});

for(const a of Object.values(arenas))test(a.name+' has accessible upper roof surfaces and short routes through window sills',()=>{
  const solid=solids(a);
  for(const roof of a.roofs){
    let climbed=false;
    for(const b of roof.cover)if(b.climb){
      const edge=mountEdge(roof,b,roof.access[0].high,b);
      assert.ok(edge,roof.name+' pursuit to '+b.kind);
      if(b.kind==='parapet')continue;
      const p=player(edge.low),dx=edge.high.x-p.x,dz=edge.high.z-p.z;
      if(!climbPlan(p,dx,dz,solid))continue;
      move(p,{...run,jump:true,yaw:Math.atan2(-dx,-dz)},solid);finish(p,solid);
      assert.equal(roofMount(roof,p),b,roof.name);
      assert.ok(Math.abs(platformHeight(b,p)-p.floor)<.01);
      climbed=true;
    }
    assert.ok(climbed,roof.name+' top');
  }
  let windows=0;
  for(const wing of solid.wings){
    const {dx,dz}=wing;
    const under=player({x:wing.x,z:wing.z});
    move(under,{...idle,jump:true},solid);
    let peak=0;
    for(let i=0;i<45;i++){
      peak=Math.max(peak,under.y);
      assert.ok(under.y+1.8<wing.h-.16,wing.name+' headroom');
      move(under,idle,solid);
    }
    assert.ok(peak>.5&&under.y===0&&under.floor===0&&!under.vault);

    const outside=player({x:wing.x+dx*(wing.w/2+.6),z:wing.z+dz*(wing.d/2+.6)});
    const hop=climbPlan(outside,-dx,-dz,solid);
    assert.equal(hop?.climb,'wing',wing.name+' climb');
    move(outside,{...run,jump:true,yaw:Math.atan2(dx,dz)},solid);finish(outside,solid);
    assert.equal(outside.floor,wing.h,wing.name+' landing');
    const home=a.houses[wing.house];
    for(const w of home.windows){
      const p=player({x:w.x+dx*.93,z:w.z+dz*.93,floor:wing.h});
      if(!inside(p,wing)||vaultPlan(p,-dx,-dz,solid)?.climb!=='window')continue;
      move(p,{...run,jump:true,yaw:Math.atan2(dx,dz)},solid);finish(p,solid);
      assert.equal(p.floor,storey);assert.ok(inside(p,home));
      windows++;break;
    }
  }
  assert.ok(windows>0,'upper window routes');
});
