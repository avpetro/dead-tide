import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../server/simulation.mjs';
function setup(hunt=false){
  const g=new Match('CAST01',true,'ashfield',hunt);
  const p=g.add('tester','Seen');
  g.begin(p.id);g.timer=0;g.step();p.grace=0;g.next=1000;
  function add(kind,d,strain){
    const e={kind,id:++g.uid,x:p.x,z:p.z-d,floor:0,yaw:0,pace:3.75,hp:190,max:190,cool:0,speed:0,repath:0,
      charge:0,rest:0,shock:0,hurt:0,attack:0,strain,stage:strain?1:0};
    g.foes.push(e);
    return e;
  }
  const step=n=>{for(let i=0;i<n;i++)g.step()};
  return {g,p,add,step};
}

test('Wretch roams until provoked, then rushes only after the scream',()=>{
  const {g,p,add,step}=setup();
  const e=add('wretch',10),start={...e};
  step(50);assert.equal(e.act,'roam');
  const travel=Math.hypot(e.x-start.x,e.z-start.z);
  assert.ok(travel>.48&&travel<1.32);
  const {x,z}=e;
  g.damage(p,e,25);step(10);
  assert.equal(e.act,'rage');assert.equal(e.x,x);assert.equal(e.z,z);
  step(26);
  assert.ok(e.speed>6);
  assert.equal(g.events.filter(q=>q.act==='rage').length,1);
});
test('a shot into a pair of Blisters triggers both once and awards chain kills',()=>{
  const {g,p,add}=setup();
  const a=add('blister',11.2),b=add('blister',9.8),c=add('walker',9);
  g.damage(p,a,220);
  assert.ok(a.hp<=0&&b.hp<=0&&c.hp<=0);
  assert.equal(p.kills,3);
  assert.equal(p.hp,100);
  assert.equal(g.events.filter(q=>q.act==='burst').length,2);
});
test('Blister windup gives time to leave and solid cover absorbs its burst',()=>{
  for(const approach of ['stay','retreat','cover']){
    const {g,p,add,step}=setup();
    const e=add('blister',2.7);step(24);
    assert.equal(e.act,'prime');assert.equal(p.hp,100);
    if(approach==='retreat')p.z+=6.6;
    if(approach==='cover')g.solid=[{x:p.x,z:p.z-1,w:2,d:.2,x0:p.x-1,x1:p.x+1,z0:p.z-1.1,z1:p.z-.9}];
    step(20);
    assert.equal(e.hp,0);assert.equal(p.hp<100,approach==='stay');
    assert.equal(g.state().players[0].splatter>0,approach==='stay');
  }
});
for(const type of ['reel','skitter']){
  test(type+' misses a clean sidestep and cannot target through a wall',()=>{
    const {g,p,add,step}=setup();
    const e=add(type,7);step(3);
    assert.equal(e.prey,p.id);
    p.x+=2.6;step(50);
    assert.equal(e.act,'rest');assert.equal(p.held,0);assert.equal(p.hp,100);
    const q=setup(),a=q.add(type,6);
    q.g.solid=[{x:a.x,z:a.z+3,w:1,d:.2,x0:a.x-1,x1:a.x+1,z0:a.z+2.9,z1:a.z+3.1}];
    q.g.chase(a,[q.p]);assert.equal(a.prey,undefined);
  });
  test(type+' releases on death, a completed haul or a solo struggle',()=>{
    for(const rescue of [false,true]){
      const {g,p,add,step}=setup(),e=add(type,8),origin=p.z;
      step(48);
      assert.equal(p.held,e.id);
      if(type==='reel')assert.ok(p.z<origin-1);
      if(rescue)g.damage(p,e,e.hp);
      else if(type==='reel')step(74);
      else{
        step(104);assert.ok(p.pinned&&p.hp<80);
        for(let n=0;n<6;n++){
          p.queue.push({seq:n+1,jump:true,f:0,r:0,yaw:0,pitch:0});step(6);
          if(n!==5)assert.ok(p.pinned);
        }
      }
      assert.equal(p.held,0);
      assert.ok(p.hp>0);
    }
  });
}

test('The Breaker punishes a missed jump, then takes extra damage during recovery',()=>{
  const {g,p,add,step}=setup();
  const e=add('warden',5,'breaker'),z=p.z;
  step(72);
  assert.ok(p.z>z+.85&&p.hp<60&&e.rest>0);
  g.damage(p,e,100);assert.equal(e.hp,48);
  const second=setup();
  second.add('warden',5,'breaker');second.step(56);
  second.p.queue.push({seq:1,f:0,r:0,yaw:0,pitch:0,jump:true});
  second.step(12);assert.equal(second.p.hp,100);assert.ok(second.p.y>.43);
});
test('The Maw pulls at ground level and respects cover',()=>{
  const {p,add,step}=setup();
  const boss=add('warden',9,'maw'),z=p.z;
  step(37);assert.ok(p.z<z-2.5);assert.ok(boss.charge>0);
  const q=setup(),e=q.add('warden',9,'maw');
  q.step(3);const z2=q.p.z;
  q.g.solid=[{x:e.x,z:e.z+3,w:1,d:.2,x0:e.x-1,x1:e.x+1,z0:e.z+2.9,z1:e.z+3.1}];
  q.step(15);assert.equal(q.p.z,z2);
});
test('Broodmother summons at most three clutches without using the existing spawn queue',()=>{
  const {g,p,add}=setup(),e=add('warden',10,'brood'),left=g.left;
  for(let n=0;n<5;n++){
    e.rest=0;e.charge=.999;
    g.special(e,[p],p,10);
    if(n<3)assert.ok(g.foes.some(q=>q.kind==='skitter'&&q.rise>0));
    else assert.equal(g.foes.length,1);
    g.foes=[e];
  }
  assert.equal(g.left,left);assert.equal(e.clutches,3);
});
test('Hunt rematches rotate through all three bosses',()=>{
  const {g,p}=setup(true);
  const strains=[];
  for(let n=0;n<4;n++){
    if(n){g.phase='won';g.begin(p.id);g.timer=0;g.step()}
    g.next=0;g.step();
    const boss=g.foes[0];strains.push(boss.strain);
    assert.ok(boss.max>3500);
    g.damage(p,boss,10000);g.step();assert.equal(g.phase,'won');
  }
  assert.deepEqual(strains,['breaker','brood','maw','breaker']);
});
test('special introductions, walker speed curve and endless boss schedule',()=>{
  const {g}=setup();
  g.options.endless=true;
  const bosses=[],speeds=[];
  for(let w=1;w<=17;w++){
    if(w>1){g.timer=0;g.step()}
    const found=new Set(),paces=[];
    for(let i=0;g.phase==='wave'&&i<g.total+4;i++){
      g.next=0;g.step();
      for(const e of g.foes){
        found.add(e.kind);
        if(e.kind==='walker')paces.push(e.pace);
        if(e.strain)bosses.push([w,e.strain]);
        e.hp=0;
      }
    }
    assert.equal(g.phase,'break');
    if(w===1)assert.deepEqual([...found],['walker','blister','wretch']);
    if(w===2)for(const t of ['walker','runner','skitter','reel','wretch','blister'])assert.ok(found.has(t));
    if(w<=8)speeds.push(Math.min(...paces));
  }
  assert.ok(speeds[0]<1.72&&speeds[7]>3.25);
  for(let i=1;i<8;i++)assert.ok(speeds[i]>speeds[i-1]);
  assert.deepEqual(bosses,[[3,'breaker'],[5,'brood'],[8,'maw'],[11,'breaker'],[14,'brood'],[17,'maw']]);
});
