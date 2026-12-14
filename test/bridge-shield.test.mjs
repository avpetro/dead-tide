import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply} from '../server/simulation.mjs';

function start(map){
  const g=new Match('SLAM23',true,map);
  const p=g.add('a','Jane');
  g.begin(p.id);
  p.points=2000;
  return {g,p};
}
function slam(g,p,strain,x,z){
  const e={kind:'warden',id:++g.uid,x,z,floor:0,yaw:0,hp:190,max:190,
    charge:.999,rest:0,shock:0,strain,stage:1};
  g.foes=[e];
  g.special(e,[p],p,Math.hypot(x-p.x,z-p.z));
  assert.equal(e.charge,0);
  return e;
}

for(const strain of ['breaker','maw','brood']){
  test(strain+' hits each raised drawbridge before it can hurt the survivor behind it',()=>{
    for(let j=0;j<4;j++){
      const {g,p}=start('fortress');
      const b=g.arena.bars[j];
      Object.assign(p,{x:b.x-b.dx-b.dz*2.34,z:b.z-b.dz+b.dx*2.34,floor:0});
      for(let n=0;n<100;n++){
        apply(g,p,{type:'input',seq:p.ack+1,use:true});
        g.step();
      }
      assert.equal(g.bars[j],100);
      g.drawbridges[j].tier=3;
      Object.assign(p,{x:b.x-b.dx*2,z:b.z-b.dz*2,grace:0});
      const strike=()=>slam(g,p,strain,b.x+b.dx*2,b.z+b.dz*2);
      strike();
      assert.equal(g.bars[j],96);
      assert.equal(p.hp,100);
      assert.ok(!p.shove);
      g.damageBar(j,1000);
      // The falling deck still occupies the opening until it lands.
      strike();
      assert.equal(p.hp,100);
      g.foes=[];
      for(let i=0;i<17;i++)g.step();
      assert.equal(g.bars[j],0);
      strike();
      assert.ok(p.hp<100);
      assert.equal(!!p.shove,strain==='breaker');
    }
  });
}

test('Broodmother checks ramp bounds while spawning on maps with tunnels',()=>{
  for(const map of ['vesper','town','blackwater']){
    const {g,p}=start(map);
    g.timer=0;g.step();
    const e=slam(g,p,'brood',p.x,p.z-4);
    assert.equal(e.clutches,1,map);
    for(const child of g.foes.slice(1)){
      for(const r of g.arena.ramps){
        assert.ok(child.x<r.x0||child.x>r.x1||child.z<r.z0||child.z>r.z1);
      }
    }
  }
});
