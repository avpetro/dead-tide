import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,encodeHorde,decodeHorde} from '../server/simulation.mjs';

function setup(){
  const g=new Match('QUILLS',false,'fortress');
  const p=g.add('a','Scout');
  g.begin(p.id);g.wave=1;g.startWave(1);g.next=999;
  Object.assign(p,{x:-6.6,z:-26,floor:0,grace:0});
  g.addInfected({x:-6.6,z:-47,floor:0,rise:0,yaw:0,gate:null},p.id,'quill');
  return g;
}
function until(g,t){while(g.age<t-DT/2)g.step()}

test('Quills warn the targeted survivor and persist through wind-up and flight',()=>{
  let g=setup();
  g.step();
  const rows=g.state(true).enemies;
  assert.deepEqual(rows,encodeHorde(g.state().enemies));
  const [e]=decodeHorde(JSON.parse(JSON.stringify(rows)));
  assert.equal(e.kind,'quill');assert.equal(e.act,'charge');assert.equal(e.prey,'a');
  assert.equal(e.aimRange,21);
  g=Match.restore(structuredClone(g.checkpoint()));
  until(g,1.2);assert.equal(g.state().quills.length,1);
  assert.equal(g.players.get('a').hp,100);
  g=Match.restore(structuredClone(g.checkpoint()));
  until(g,2);assert.equal(g.players.get('a').hp,84);
  const state=g.state();assert.equal(state.quills.length,0);
  assert.equal(state.events.filter(m=>m.type==='hurt').length,1);
});

test('A sidestep, a wall or an interrupted charge prevents a Quill hit',()=>{
  for(const mode of ['sidestep','cover','interrupt','distant']){
    const g=setup(),p=g.players.get('a');
    if(mode==='distant')Object.assign(p,{x:32,z:-23});
    if(mode==='cover')g.solid.push({x0:-9,x1:-3,z0:-35,z1:-33,h:4,bottom:0});
    g.step();
    if(mode==='cover'||mode==='distant')assert.ok(!g.foes[0].volley);
    if(mode==='sidestep')p.x+=2;
    if(mode==='interrupt')g.damage(p,g.foes[0],10);
    until(g,2);
    assert.equal(p.hp,100,mode);
    if(mode!=='sidestep')assert.ok(!g.events.some(e=>e.act==='release'));
  }
});

test('a Quill can join the second wave in every district, including Blackpine',()=>{
  for(const map of ['ashfield','pier','town','blackwater','vesper','fortress']){
    const g=new Match('QUILLS',true,map);
    g.configure({swarm:{amount:100,density:100}});
    g.begin(g.add('a','Scout').id);
    g.wave=1;g.startWave(1);g.next=0;g.step();
    assert.equal(g.foes.filter(e=>e.kind==='quill').length,1,map);
    assert.equal(g.foes.length,100);
  }
});
