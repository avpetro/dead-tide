import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';

// Test the actual packaged game, including the same collision model used in
// the browser's prediction path. No renderer, network or browser required.
const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return id in modules?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {arenas,dist,move,climbPlan,solids,toBox,inside,R}=await import('tide/shared.js');
const {storeFor}=await import('tide/stores.js');
hook.deregister();

const points=list=>list.map(([x,z])=>({x,z}));
const tag=p=>[p.name||p.id||'point',p.x,p.z,p.floor||0].join(' ');

// Exhaustively flood each floor from its entrances at 25 cm intervals. This
// deliberately excludes vaults, climbing and shortcuts through broken boards.
function reach(walls,starts,bounds){
  const count=413,mid=206;
  const grid=new Uint8Array(count*count);
  const index=pos=>Math.round(pos*4)+mid;
  const key=q=>index(q.z)*count+index(q.x);
  function paint(b,pad,value){
    const l=Math.max(0,Math.ceil((b.x0-pad)*4)+mid),r=Math.min(count-1,Math.floor((b.x1+pad)*4)+mid);
    const t=Math.max(0,Math.ceil((b.z0-pad)*4)+mid),s=Math.min(count-1,Math.floor((b.z1+pad)*4)+mid);
    for(let z=t;z<=s;z++)grid.fill(value,z*count+l,z*count+r+1);
  }
  if(bounds){
    grid.fill(1);
    for(const room of bounds)paint(room,0,0);
  }
  for(const b of walls)paint(b,R,1);
  const pending=[];
  function flood(i){
    if(!grid[i]){pending.push(i);grid[i]=2}
  }
  for(const site of starts)flood(key(site));
  for(let k=0;k<pending.length;k++){
    const i=pending[k];
    if(i%count>0)flood(i-1);
    if(i%count<count-1)flood(i+1);
    if(i>=count)flood(i-count);
    if(i<grid.length-count)flood(i+count);
  }
  return q=>grid[key(q)]===2;
}
for(const a of Object.values(arenas)){
  test(a.name+' has usable approaches and distinct squad spawns',()=>{
    const solid=solids(a),starts=points(a.starts);
    assert.equal(starts.length,5);
    for(const start of starts){
      assert.ok(starts.every(q=>q===start||dist(start,q)>=1.7),tag(start));
      assert.ok(solid.ground.every(o=>toBox(start,o)>=1),tag(start));
      assert.ok(points(a.pads).every(q=>dist(start,q)>13),tag(start));
      assert.ok(points(a.breaches).every(q=>dist(start,q)>12),tag(start));
    }
    for(const p of points(a.breaches)){
      assert.ok(![...a.ramps,...a.houses].some(b=>inside(p,b)),tag(p));
      assert.ok(solid.ground.every(b=>toBox(p,b)>1.26),tag(p));
    }
    for(const p of points(a.pads)){
      assert.equal(Math.max(Math.abs(p.x),Math.abs(p.z)),51);
      for(let step=0;step<=3;step++){
        const q={x:p.x-(Math.abs(p.x)===51?Math.sign(p.x)*step:0),z:p.z-(Math.abs(p.z)===51?Math.sign(p.z)*step:0)};
        assert.ok(solid.ground.every(b=>toBox(q,b)>1.38),tag(q));
      }
    }
    for(const b of a.climbs){
      const reachable=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>{
        const p={x:b.x-dx*(b.w/2+.75),z:b.z-dz*(b.d/2+.75),floor:0,y:0,vy:0};
        if(solid.ground.some(o=>toBox(p,o)<R))return false;
        const plan=climbPlan(p,dx,dz,solid);
        return plan&&inside({x:plan.tx,z:plan.tz},b);
      });
      assert.ok(reachable,'climb '+b.detail+' at '+tag(b));
    }
    for(const roof of a.roofs)assert.equal(roof.access.length,2,roof.name);
    for(const r of [...a.ramps,...a.houses.map(h=>h.stair)]){
      for(const [start,end] of [[r.low,r.high],[r.high,r.low]]){
        const p={...start,hp:100,y:0,vy:0};
        const yaw=end.z<start.z?0:Math.PI;
        for(let i=0;i<112&&dist(p,end)>.13;i++)move(p,{f:1,r:0,yaw},solid);
        assert.ok(dist(p,end)<=.13&&p.floor===end.floor,'stair '+tag(start)+' -> '+tag(end));
      }
    }
  });
  test(a.name+' remains traversable with all boards and gates intact',()=>{
    const walls=solids(a),starts=points(a.starts);
    const ground=reach([...walls.ground,...a.houses.map(h=>h.stair),...a.ramps],[starts[0]]);
    const lower=a.ramps.length?reach([...walls.below,...a.ramps],[a.ramps[0].low],a.under.tiles):()=>false;
    const upper=reach([...walls.upper,...a.houses.map(h=>h.stair)],a.houses.map(h=>h.stair.high),[...a.houses,...a.bridges]);
    const walkable=q=>q.floor<0?lower(q):q.floor>0?upper(q):ground(q);
    for(const p of [...starts,...a.mission.nodes,a.mission.exit,...a.sites,...a.under.finds,...a.streetFinds,...walls.wings,a.surfaceFind,storeFor(a),
      ...a.stations.filter(s=>s.id!=='forge'),a.alarm.target,...points(a.pads),...points(a.breaches),
      ...a.under.vents.map(([x,z])=>({x,z,floor:-4})),...a.ladders.map(l=>l.low),
      ...[...a.houses.map(h=>h.stair),...a.ramps].flatMap(r=>[r.low,r.high])]){
      assert.ok(walkable(p),'unreachable '+tag(p));
    }
    for(const machine of [...a.stations.filter(s=>s.id==='forge'),a.alarm]){
      const choices=[[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]];
      assert.ok(choices.some(([dx,dz])=>ground({x:machine.x+dx,z:machine.z+dz})),tag(machine));
    }
  });
}
test('each encounter has its own plan, insertion, exit and horde routes',()=>{
  const maps=Object.values(arenas);
  assert.equal(maps.length,10);
  for(const prop of ['starts','mission','pads','breaches','strips']){
    assert.equal(new Set(maps.map(a=>JSON.stringify(a[prop]))).size,maps.length,prop);
  }
  assert.deepEqual(Object.fromEntries(maps.map(a=>[a.id,a.ramps.length])),
    {aquarium:0,mesa:0,abbey:0,evergreen:0,eden:0,ashfield:0,pier:0,vesper:2,town:3,blackwater:4});
  for(const a of maps){
    assert.equal(a.under.finds.length+a.streetFinds.length,3);
    assert.equal(!!a.under.rooms.length,!!a.ramps.length);
    assert.equal(!!a.under.vents.length,!!a.ramps.length);
    assert.ok(a.fixed.wings.length>=4);
    for(const h of a.houses){
      for(const [part,b] of h.pieces.entries()){
        assert.equal(b.house,h.index);
        assert.equal(b.part,part);
      }
    }
  }
  assert.deepEqual(arenas.pier.bars.filter(b=>b.gate!==undefined).map(b=>b.gate),[0,1,2]);
});
