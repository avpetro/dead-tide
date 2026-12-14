import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,encodeHorde,decodeHorde} from '../server/simulation.mjs';

function setup(map,x,z,px,pz){
  const g=new Match('TETH01',true,map);
  const p=g.add('runner','Runner');
  g.begin(p.id);g.timer=0;g.step();g.next=1000;
  Object.assign(p,{x:px,z:pz,grace:0});
  const e={x,z,floor:0,id:++g.uid,kind:'reel',hp:360,max:360,pace:4,
    speed:0,repath:0,hurt:0,cool:0,attack:0,yaw:0};
  g.foes=[e];
  return {g,p,e};
}

// All five approach from street level. Vesper requires rounding rooftop
// cover before casting. Coordinates are open lanes in the real districts.
const lanes=[
  ['ashfield',-22.29,13.45,13.71,13.45],
  ['blackwater',-32.91,-6.29,-32.91,29.71],
  ['pier',-36.09,22.29,-36.09,-8.71],
  ['town',-25.29,-35.23,5.71,-27.23],
  ['vesper',-33.94,-13.29,-21.94,17.71]
];
for(const lane of lanes)test(lane[0]+' Reel climbs, casts beyond 30 m and hoists a survivor onto the roof',()=>{
  const {g,e,p}=setup(...lane);
  let climbed=false,cast=false,lifted=false;
  for(let i=0;i<360;i++){
    const {x,z}=p,y=p.floor+p.y;
    g.step();
    if(e.crossing?.up)climbed=true;
    if(e.act==='cast'&&!cast){
      assert.ok(climbed);
      const [actor]=decodeHorde(encodeHorde(g.state().enemies));
      assert.equal(actor.prey,p.id);
      assert.ok(actor.aimRange>30&&actor.aimRange<=38);
      assert.equal(actor.floor,8.04);
      cast=true;
    }
    if(p.y>3&&p.floor===0){
      assert.ok(cast);
      assert.equal(p.held,e.id);lifted=true;
    }
    assert.ok(Math.hypot(p.x-x,p.z-z,p.y+p.floor-y)<=13.51*DT);
    if(e.act==='rest')break;
  }
  assert.ok(lifted);
  assert.equal(p.held,0);assert.equal(p.y,0);assert.equal(p.floor,8.04);
  assert.ok(Math.hypot(e.x-p.x,e.z-p.z)<1.1);
  assert.ok(p.hp<80&&p.hp>0);
  assert.equal(g.events.filter(q=>q.act==='pull').length,1);
});

test('killing a Reel mid-haul drops the survivor from their current position',()=>{
  const {g,p,e}=setup(...lanes[0]);
  for(let n=0;n<280&&p.y<3;n++)g.step();
  assert.ok(p.y>=3&&p.floor===0&&p.held===e.id);
  const y=p.y,hp=p.hp;
  g.damage(p,e,e.hp);
  assert.equal(p.held,0);assert.equal(e.haul,null);assert.equal(p.y,y);
  g.step();assert.ok(p.y<y&&p.y>y-.02);
  for(let n=0;n<60;n++)g.step();
  assert.equal(p.y,0);assert.equal(p.hp,hp);
});

test('an open street supports a long cast, but a new obstruction cuts a live tether',()=>{
  const {g,p,e}=setup('ashfield',-48,-48,-17,-48);
  for(let n=0;n<30;n++)g.step();
  assert.equal(p.held,e.id);
  assert.ok(p.x<-18);
  const x=p.x;
  g.solid=[...g.solid,{x:-30,z:-48,x0:-30.1,x1:-29.9,z0:-49,z1:-47,h:4}];
  g.step();
  assert.equal(p.held,0);assert.equal(p.x,x);
});

test('a solid overhang stops a roof cast even if the street below is clear',()=>{
  const {g,p,e}=setup(...lanes[0]);
  Object.assign(e,g.arena.ladders[0].high);
  g.solid=[...g.solid,{x:-4,z:13.45,x0:-6,x1:-2,z0:10,z1:16,bottom:3,h:4}];
  g.step();
  assert.notEqual(e.act,'cast');assert.equal(p.held,0);
});

test('a Reel leads a sprint across its lane, but a reversal during the cue can evade it',()=>{
  for(const direction of [1,-1]){
    const {g,p,e}=setup('ashfield',-48,-50,-17,-50);
    p.vz=7.45;
    for(let i=0;i<25;i++){
      p.queue.push({r:0,f:i<4?1:direction,sprint:true,yaw:Math.PI,pitch:0,seq:i+1});
      g.step();
    }
    assert.equal(e.act,direction>0?'pull':'rest');
    assert.equal(p.held,direction>0?e.id:0);
  }
});

test('roof casts also lift survivors from exposed vehicle roofs',()=>{
  const {g,p,e}=setup(...lanes[0]);
  Object.assign(e,g.arena.ladders[0].high);
  const bus=g.arena.fixed.platforms.find(q=>q.detail==='bus'&&q.x===-4);
  Object.assign(p,{x:bus.x,z:bus.z,floor:bus.h});
  for(let n=0;n<180&&e.act!=='rest';n++)g.step();
  assert.equal(p.floor,8.04);
  assert.equal(p.held,0);
});
