import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

// Verify that the browser bundle resolves both renderer features offline.
const page=readFileSync('public/index.html','utf8');
const modules=JSON.parse(page.match(/const modules=(.+);/)[1]);
const hooks=registerHooks({
  resolve(id,context,next){
    return Object.hasOwn(modules,id)?{url:'tidefx:'+id,shortCircuit:true}:next(id,context);
  },
  load(url,context,next){
    return url.startsWith('tidefx:')?{shortCircuit:true,format:'module',source:modules[url.slice(7)]}:next(url,context);
  }
});
const {ShaderLib}=await import('three');
const {finishes}=await import('tide/finishes.js');
const {createActor}=await import('tide/actors.js');
const {pickReaction}=await import('tide/emotes.js');
const {reactions,shownEmote,filterEmotes,activeEmote,sticker}=await import('tide/emote-cards.js');
const {createImpacts,impactFace}=await import('tide/impact-marks.js');
const {arenas}=await import('tide/shared.js');
const {district}=await import('tide/ruins.js');
hooks.deregister();

test('wheel dead zone, directional slots, filtered poses and timing stay in sync',()=>{
  assert.equal(pickReaction(3,-4,8),-1);
  for(const n of [6,8])for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n;
    assert.equal(pickReaction(Math.sin(a)*40,-Math.cos(a)*40,n),i);
  }
  for(const id of reactions)assert.match(sticker(id),/^<svg/);
  const p={hp:100,emote:'moon',emoteAt:1};
  assert.equal(activeEmote(p,.99),'');
  assert.equal(activeEmote(p,1),'moon');
  assert.equal(activeEmote(p,3.8),'');
  assert.equal(activeEmote({...p,hp:0},2),'');
  assert.equal(activeEmote({...p,vault:{}},2),'');
  assert.equal(shownEmote('constructor'),'');
  assert.equal(shownEmote(['moon']),'');
  filterEmotes(()=>true);
  try{
    assert.equal(activeEmote(p,2),'dance');
    assert.equal(shownEmote('flip'),'wave');
    assert.equal(reactions.filter(id=>shownEmote(id)===id).length,6);
  }finally{filterEmotes()}
});

test('all gesture rigs remain finite, recover to neutral and crouch without moving the network root',t=>{
  const actor=createActor('player',1);
  t.after(()=>actor.dispose());
  const mesh=actor.root.children[0],bone=name=>mesh.skeleton.getBoneByName(name);
  actor.root.position.set(4,2,-9);actor.root.rotation.y=.52;
  function step(emote,crouch=0,time=1.2){
    actor.update(.016,time,0,0,0,0,0,0,undefined,0,{hp:100,emoteAt:0,crouch,emote},time);
    actor.root.updateMatrixWorld();
    for(const b of mesh.skeleton.bones)assert.ok(b.matrixWorld.elements.every(Number.isFinite));
    assert.deepEqual(actor.root.position.toArray(),[4,2,-9]);assert.equal(actor.root.rotation.y,.52);
  }
  for(const id of reactions)for(const u of [0,.19,.47,1.13,2.69,2.81])step(id,.3,u);
  step('moon');assert.equal(mesh.rotation.y,Math.PI);assert.equal(bone('boxers').scale.y,1);
  step('flip');assert.equal(bone('bird-1').scale.y,1);assert.ok(bone('boxers').scale.y<.01);
  step('flip',0,3);assert.equal(mesh.rotation.y,0);assert.ok(bone('bird-1').scale.y<.01);
  step('');const y=bone('hip').position.y;
  step('',1);assert.ok(y-bone('hip').position.y>.49);assert.ok(bone('shin1').rotation.x>1);
});

test('host contacts orient decals to all six surface normals and keep transient and persistent pools bounded',()=>{
  const box={x0:-1,x1:1,z0:-1,z1:1,h:2,bottom:-1,kind:'wall'};
  const arena={fixed:[box],bars:[],floors:[]},state={bars:[]},p={x:0,z:4};
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const point=[0,0,0];point[j]=side;
    assert.deepEqual(impactFace(point,arena,[]).normal.toArray(),point);
  }
  assert.equal(impactFace([4,1,7],arena,[]),null);
  const heard=[];
  const fx=createImpacts((kind,at)=>heard.push([kind,at.z])),[marks,pieces]=fx.root.children;
  const event={point:[0,0,1],surface:true};
  fx.confirm({...event,preview:true},p);fx.confirm({point:event.point,hit:true},p);
  fx.update(.025,arena,state);assert.equal(marks.count,0);assert.equal(pieces.count,0);
  assert.equal(heard.length,0);
  for(let j=0;j<20;j++){
    for(let i=0;i<24;i++)fx.confirm(event,p);
    fx.update(.02,arena,state);
  }
  assert.equal(heard.length,20*24);assert.equal(heard[0][0],'stone');assert.ok(heard[0][1]>1);
  assert.equal(marks.count,marks.instanceMatrix.count);assert.equal(pieces.count,pieces.instanceMatrix.count);
  assert.ok(marks.instanceMatrix.array.every(Number.isFinite));
  fx.update(2,arena,state);
  assert.ok(marks.count>0);assert.equal(pieces.count,0);
  fx.reset();assert.equal(marks.count,0);
});

test('marks survive unrelated changes and clear on a breach, a collapsed house or an opened gate',()=>{
  const a=arenas.vesper,h=a.houses[0];
  const wall=a.fixed.find(b=>b.kind==='wall'&&!b.bottom&&Math.abs(b.x-h.x0)<.3);
  const gate=a.bars[0],state={bars:a.bars.map(()=>100)};
  const fx=createImpacts(),marks=fx.root.children[0];
  const mark=point=>fx.confirm({point,surface:true},wall);
  mark([wall.x0,1.24,wall.z]);mark([wall.x0,3.69,wall.z]);
  mark(gate.w>gate.d?[gate.x,.5,gate.z0]:[gate.x0,.5,gate.z]);
  fx.update(.02,a,state);assert.equal(marks.count,3);
  state.bars[0]=0;fx.update(.02,a,state);assert.equal(marks.count,2);
  const breach={hits:1,holes:[{house:h.index,dx:-1,dz:0,floor:0,r:.74,x:h.x0,z:wall.z}],fall:0,down:false};
  fx.update(.02,district(a.id,[breach]),state);assert.equal(marks.count,1);
  fx.update(.02,district(a.id,[{...breach,down:true,holes:[]}]),state);assert.equal(marks.count,0);
});


test('crew finishes follow each player and held item while preserving slot lamps and original materials',t=>{
  const actors=[createActor('player',1),createActor('player',1)];
  t.after(()=>actors.forEach(a=>a.dispose()));
  const [a,b]=actors;
  const left=a.root.children[0],right=b.root.children[0],field=left.material;
  const player={hp:100,gun:'spark',loadout:[{id:'spark',finish:'signal'}],finish:'tide'};
  const pose=(actor,p)=>actor.update(.016,3,0,0,0,0,0,0,undefined,0,p,3);
  pose(a,player);pose(b,{...player,finish:'ember',loadout:[]});
  assert.equal(left.geometry,right.geometry);
  assert.notEqual(left.material,right.material);
  assert.notEqual(left.material,field);
  assert.equal(left.material.customProgramCacheKey(),right.material.customProgramCacheKey());
  function read(mesh){
    const shader={...ShaderLib.standard,uniforms:{}};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/texture2D\(kitStencil,p\)/);
    assert.match(shader.fragmentShader,/diffuseColor.rgb=mix\(diffuseColor.rgb,dye/);
    assert.doesNotMatch(shader.fragmentShader,/crewGlow|crewPhase/);
    return shader.uniforms;
  }
  const x=read(left),y=read(right);
  const {panel,lamp,position}=left.geometry.attributes;
  assert.equal(panel.count,position.count);
  let lamps=0,gear=0;
  for(let i=0;i<panel.count;i++){
    if(lamp.getX(i)+lamp.getY(i)+lamp.getZ(i)>0){
      assert.equal(panel.getX(i),0);lamps++;
    }
    if(panel.getX(i)===8)gear++;
  }
  assert.ok(lamps>0&&gear>0);
  for(const f of finishes){
    pose(a,{...player,finish:f.id,emote:'wave',emoteAt:2});
    assert.equal(x.suitThread.value.getHex(),f.accent);
    assert.equal(x.kitThread.value.getHex(),finishes.find(g=>g.id==='signal').accent);
    assert.equal(y.kitGround.value.getHex(),finishes.find(g=>g.id==='ember').base);
    assert.equal(y.kitGround.value.getHex(),y.suitGround.value.getHex());
  }
  player.loadout[0].finish='field';pose(a,player);
  assert.equal(x.crewKinds.value.y,0);
  pose(a,{...player,finish:'unknown',loadout:[]});
  assert.deepEqual(x.crewKinds.value.toArray(),[0,0]);
});
