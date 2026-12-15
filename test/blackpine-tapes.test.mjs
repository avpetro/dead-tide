import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {Match} from '../server/simulation.mjs';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {tapes,nextTape}=await import('tide/blackpine-tapes.js');
const {tapeHint,playTape}=await import('tide/tapes-sound.js');
const {drawTapes}=await import('tide/tapes-art.js');
const {stationGuide,stationRoom,supplyWaypoint}=await import('tide/station-guide.js');
const {arenaFor,clear}=await import('tide/shared.js');
const {drawAtlas,drawPlan}=await import('tide/atlas.js');
const {landmarks,surveyHTML}=await import('tide/survey.js');
const {Scene}=await import('three');
hook.deregister();
const a=arenaFor('fortress');
test('radio locator leads from the roof via the hatch and around each stair wall to the desk',()=>{
  const {hatch,stair}=a.hall;
  const roof=supplyWaypoint(a,{x:0,z:0,floor:8.04});
  assert.deepEqual([roof.x,roof.z,roof.floor],[hatch.x,hatch.z,8.04]);
  let p={x:hatch.x,z:hatch.z+1.24,floor:hatch.floor};
  for(const name of ['Around the railing','Top of stairs','Down the stairs']){
    p=supplyWaypoint(a,p);
    assert.equal(p.name,name);
  }
  assert.equal(p.z,stair.low.z);
  for(const sign of [-1,1]){
    const low=supplyWaypoint(a,{...stair.low,x:stair.x+.1*sign});
    assert.equal(low.name,'Around the stairs');
    assert.ok((low.x-stair.x)*sign>stair.w/2);
    const aisle=supplyWaypoint(a,low);
    assert.equal(aisle.name,'South aisle');
    assert.equal(supplyWaypoint(a,aisle).radio,true);
  }
  assert.equal(supplyWaypoint(a,{x:0,z:4.5,floor:0}).radio,true);
  const east={x:5,z:-8,floor:0};
  assert.ok(clear(east,supplyWaypoint(a,east),.34,a.fixed));
  assert.equal(supplyWaypoint(arenaFor('ashfield'),p).name,'June');
});

function start(map='fortress',options){
  const g=new Match('TRAIL',false,map,false,4);
  if(options)g.configure(options);
  const squad=['a','b','c','d'].map(id=>g.add(id,id));
  g.begin('a');return {g,squad};
}
function visit(p,i){
  const {x,z}=tapes[i],r=Math.hypot(x,z);
  Object.assign(p,{x:x-1.3*x/r,z:z-1.3*z/r,floor:0});
}

test('every archive is reachable, the order is free and duplicate interactions cannot mint cash',()=>{
  const {g,squad}=start(),initial=squad.map(p=>p.points);
  const archives=a.fixed.filter(q=>q.detail==='archive');
  assert.equal(archives.length,3);
  const events=[];
  for(const [j,i] of [2,0,1].entries()){
    const p=squad[j],q=tapes[i];
    assert.ok(archives.some(b=>b.x===q.x&&b.z===q.z));
    visit(p,i);
    assert.ok(clear(p,p,.4,g.solid));
    assert.ok(Number.isFinite(g.route.distance(squad[3],p)));
    assert.ok(tapeHint(g.state(),p,g.solid).includes(q.time));
    g.use(p);g.use(p);
    visit(squad[3],i);g.use(squad[3]);
    const s=g.state();
    assert.equal(tapeHint(s,p,g.solid),'');
    events.push(...s.events.filter(e=>e.type==='tape'));
    assert.equal(events.length,j+1);
    assert.ok(playTape(events.at(-1)).includes(q.log));
    assert.deepEqual(squad.map(k=>k.points),initial.map(n=>n+(j===2?450:0)));
    if(!j){assert.equal(nextTape(s.tapes),tapes[0]);g.startWave(4)}
  }
  assert.equal(g.state().tapes,7);assert.equal(nextTape(7),undefined);
  assert.equal(events.filter(e=>e.bonus).length,1);
  g.phase='over';g.begin('a');assert.equal(g.state().tapes,0);
});
test('no interaction from another floor, on the ground while downed, paused or in another district',()=>{
  const {g,squad:[p]}=start();
  g.use(p);visit(p,0);
  p.floor=3.8;g.use(p);p.floor=0;
  p.hp=0;g.use(p);p.hp=100;
  p.held=2;g.use(p);p.held=0;
  g.paused=true;g.use(p);g.paused=false;
  assert.equal(g.state().tapes,0);
  const district=start('town');visit(district.squad[0],0);
  district.g.use(district.squad[0]);
  assert.equal(district.g.state().tapes,undefined);
});
test('the recorder meshes are pooled, and picking up a tape extinguishes only its light',()=>{
  const {g}=start(),s=g.state(),scene=new Scene(),p=s.players[0];
  drawTapes(scene,s,p,()=>{});
  const lights=()=>scene.children.map(q=>q.children[0].material.color.getHex());
  const before=lights();
  s.tapes=2;drawTapes(scene,s,p,()=>{});
  assert.equal(scene.children.length,3);
  assert.deepEqual(lights(),[before[0],0x314342,before[2]]);
  drawTapes(scene,{},p,()=>{});
  assert.ok(scene.children.every(q=>!q.visible));
});
test('station guidance prioritizes emergencies, filters out other buyers and shows one marker for all incoming supplies',()=>{
  const {g}=start(),s=g.state(),p=s.players[0];
  const guide=()=>stationGuide(s,p,a);
  assert.match(guide().info,/1F, south of stairs/);
  s.keep.deliveries=[{id:'b',eta:0}];assert.deepEqual(guide().markers,[]);
  s.keep.deliveries.push({id:p.id,eta:2});s.keep.drop=true;
  assert.deepEqual(guide().markers.map(m=>m.q.type),['drop']);
  s.keep.units[8]={kind:'wire',hp:450,max:500,attacked:true};
  assert.ok(!guide().markers.some(m=>m.q.type==='field'));
  s.keep.units[8].hp=75;
  assert.match(guide().info,/North perimeter/);
  s.keep.units[8]=null;
  s.keep.units[2]={hp:75,max:100,attacked:true};
  assert.match(guide().info,/East/);
  s.core.underAttack=true;assert.match(guide().info,/Generator/);
  s.keep.deliveries=[{id:null,eta:0}];assert.ok(guide().markers.some(m=>m.title==='Spare order'));
  for(const r of a.hall.rooms)assert.equal(stationRoom(a,r),r.name);
});
test('survival without generator protection still guides players to supplies and damaged defenses',()=>{
  const s=start('fortress',{protectGenerator:false}).g.state(),p=s.players[0];
  const guide=()=>stationGuide(s,p,a);
  assert.match(s.pressure.hint,/Stay alive/);
  assert.equal(guide().hp,null);
  assert.equal(guide().urgent,false);
  assert.match(guide().info,/Supply radio/);
  s.keep.deliveries=[{id:p.id,eta:0}];
  s.keep.units[2]={hp:20,max:100,attacked:true};
  assert.equal(guide().active,1);
  assert.deepEqual(guide().markers.map(m=>m.q.type),['roof','drop']);
});
test('the floor selector and tactical map show station rooms, four open bridges and the roof',()=>{
  const {g}=start(),s=g.state(),p=s.players[0],labels=[];
  const ctx=new Proxy({
    measureText:str=>({width:str.length*7}),fillText:str=>labels.push(str)
  },{get:(o,k)=>o[k]??((...args)=>assert.ok(!args.some(Number.isNaN),String(k)))});
  const canvas=()=>({width:0,clientWidth:940,style:{},setAttribute(){},getContext:()=>ctx});
  globalThis.document={createElement:canvas,fonts:{ready:Promise.resolve()},body:{appendChild(){}}};
  globalThis.devicePixelRatio=1;
  try{
    assert.ok(!surveyHTML(a).includes('B1'));
    for(const [i,level] of ['1F','2F','Roof'].entries()){
      assert.ok(surveyHTML(a).includes('data-floor="'+level+'"'));
      assert.ok(landmarks(a,level).length);
      drawPlan(canvas(),a,level,landmarks(a,level)[0]);
      labels.length=0;
      p.floor=[0,3.8,8.04][i];drawAtlas(true,s,p,0);
      assert.ok(labels.includes(level));
      assert.ok(labels.includes('Generator · 1F')&&labels.includes('1000/1000'));
      for(const r of a.hall.rooms.filter(q=>q.floor===p.floor))assert.ok(labels.includes(r.name));
      for(const name of ['NORTH','EAST','SOUTH','WEST'])assert.ok(labels.includes(name+' OPEN'));
      if(level==='Roof')assert.ok(labels.includes('D')&&!labels.includes('$')&&!labels.includes('TRADER')&&labels.includes('H')&&labels.includes('DRONES  0/2'));
      assert.ok(labels.includes('THE FIFTH VOICE   0/3'));
      if(level==='Roof'){
        labels.length=0;s.tapes=7;s.bars[0]=100;
        drawAtlas(true,s,p,0);
        assert.ok(labels.includes('NORTH 100%'));
        for(const q of tapes)assert.ok(labels.includes(q.time+' / '+q.name));
      }
    }
    const survival=start('fortress',{protectGenerator:false}).g.state();
    labels.length=0;
    drawAtlas(true,survival,survival.players[0],0);
    assert.ok(labels.includes('Stay alive')&&labels.includes('4/4 STANDING'));
    assert.ok(labels.includes('Supply radio')&&labels.includes('R'));
    assert.ok(!labels.includes('Generator · 1F')&&!labels.includes('1000/1000'));
  }finally{
    delete globalThis.document;delete globalThis.devicePixelRatio;
  }
});
