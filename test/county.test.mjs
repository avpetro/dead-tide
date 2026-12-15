import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';
import * as server from '../server/simulation.mjs';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(k,ctx,next){return Object.hasOwn(modules,k)?{url:'county:'+k,shortCircuit:true}:next(k,ctx)},
  load(k,ctx,next){return k.startsWith('county:')?{source:modules[k.slice(7)],format:'module',shortCircuit:true}:next(k,ctx)}
});
const {county,join,tick,idle,movePerson,action,interact,unpackCounty,cleanInput}=await import('tide/county-sim.js');
const {places,ground,blocked,visible,stairs,water,caches,distance,bridges,river,routeTo}=await import('tide/county-land.js');
const {preferences}=await import('tide/settings.js');
const T=await import('three');
const {wallMask,sceneryBatches,tiledSurface}=await import('tide/county-batches.js');
const {countyBackdrop}=await import('tide/county-cache.js');
const {countyMotion}=await import('tide/county-motion.js');
const {vehicleBody}=await import('tide/county-vehicles.js');
const {cpuVolume,computeVolume}=await import('tide/field-light.js');
const {updateDrums,drums}=await import('tide/field-physics.js');
const {scanGeometry}=await import('tide/field-props.js');
hook.deregister();
const input=(g,p,i)=>tick(g,{[p.id]:{...idle,...i}});
const stand=(p,a)=>Object.assign(p,{x:a.x,z:a.z,y:a.y??ground(a.x,a.z)});

test('all five starts are walkable, all caches reachable and the bridges cross the river',()=>{
  assert.equal(places.length,5);
  for(const [i,s] of places.entries()){
    const g=county(),p=join(g,'Test',false,i);
    assert.ok(!blocked(p.x,p.y,p.z)&&!water(p.x,p.z));
    stand(p,s);interact(g,p);assert.equal(g.sites[i].level,1);
    for(const c of caches){
      assert.ok(!blocked(c.x,ground(c.x,c.z),c.z)&&!water(c.x,c.z),JSON.stringify(c));
    }
  }
  for(const z of bridges)assert.ok(!water(river(z),z));
  assert.ok(water(river(1600),1600));
});

test('continuous climb, roof traversal and descent on every route',()=>{
  const g=county(),p=join(g,'a');
  for(const stair of stairs){
    const start=stair.points[0],end=stair.points.at(-1);
    stand(p,start);assert.equal(action(g,p)?.type,'up',stair.label);
    interact(g,p);
    for(let i=0;i<210&&p.climb;i++)movePerson(g,p,idle);
    movePerson(g,p,idle);
    assert.equal(p.y,end.y,stair.label);
    assert.equal(action(g,p)?.type,'down',stair.label);
    interact(g,p);for(let i=0;i<210&&p.climb;i++)movePerson(g,p,idle);
    assert.equal(p.y,start.y);assert.ok(distance(p,start)<.01);
  }
  stand(p,{x:814,y:32,z:864});
  for(let i=0;i<435;i++)movePerson(g,p,{...idle,r:1});
  assert.ok(p.x>925&&p.y===32);
});

test('drive or fly every vehicle, take bots along, land before exiting, conserve supplies',()=>{
  for(let j=0;j<county().vehicles.length;j++){
    const g=county(),p=join(g,'Hunter'),bot=join(g,'B',true),v=g.vehicles[j];
    stand(p,v);interact(g,p);assert.equal(p.seat,j,v.kind);
    const start={...v};
    for(let i=0;i<70;i++)input(g,p,{f:1,jump:true});
    assert.ok(distance(start,p)>3,v.kind);assert.equal(bot.seat,j);assert.equal(bot.x,p.x);
    assert.ok(v.fuel<100);
    input(g,p,{service:true});assert.equal(g.stock,6);
    if(['plane','heli'].includes(v.kind)){
      assert.ok(v.y>10);interact(g,p);assert.equal(p.seat,j);
      for(let i=0;i<135;i++)input(g,p,{crouch:true,f:-1});
    }
    if(v.kind==='boat')Object.assign(v,start);
    interact(g,p);assert.equal(p.seat,-1,v.kind);assert.ok(!water(p.x,p.z));
  }
});

test('supply caches, upgrading, recruiting and the five-shelter goal survive a solo save',()=>{
  const g=county(),p=join(g,'a');
  stand(p,places[0]);interact(g,p);interact(g,p);
  assert.equal(g.sites[0].level,2);assert.equal(g.stock,0);
  stand(p,caches[0]);interact(g,p);interact(g,p);assert.equal(g.stock,4);
  stand(p,places[0]);input(g,p,{recruit:true});assert.equal(g.players.length,2);
  g.stock=50;
  for(const s of places){stand(p,s);interact(g,p)}
  assert.ok(g.victory);assert.equal(g.sites[0].level,3);
  const saved=JSON.parse(JSON.stringify(g));
  tick(g);tick(saved);assert.deepEqual(JSON.parse(JSON.stringify(g)),JSON.parse(JSON.stringify(saved)));
});

test('the first herd routes around the barn and can overrun the courtyard',()=>{
  const g=county({density:100,total:500}),p=join(g,'defender');
  stand(p,places[0]);interact(g,p);
  for(let i=0;i<1900&&g.sites[0].hp;i++)input(g,p,{});
  assert.equal(g.sites[0].level,0);
  assert.ok(g.foes.some(e=>distance(e,places[0])<2));
});

test('offline and Worker worlds agree at 1500 active infected and preserve counts across sectors',()=>{
  const sim=api=>{
    const g=api.county({total:50000,density:1500}),p=api.join(g,'Scout');
    for(let i=0;i<20;i++)api.tick(g);
    assert.equal(g.foes.length,1500);
    const packet=server.countyPacket(g,p),decoded=unpackCounty(packet);
    assert.equal(decoded.foes.length,1500);assert.ok(packet.byteLength<32000);
    assert.ok(distance(decoded.foes[0],g.foes[0])<.04);
    stand(p,places[2]);for(let i=0;i<8;i++)api.tick(g);
    assert.ok(g.foes.every(e=>distance(e,p)<300));
    assert.equal(g.total,g.kills+g.foes.length+g.herds.reduce((a,b)=>a+b.n,0));
    return server.countyPacket(g,p);
  };
  assert.deepEqual(sim(server),sim({county,tick,join}));
  const i=cleanInput({f:200,fire:'yes',pitch:Infinity,x:100,y:12});
  assert.equal(i.f,1);assert.equal(i.fire,false);assert.equal(i.pitch,0);assert.equal(i.x,undefined);
});

test('county and arena controls use the same preferences and tolerate legacy saves',()=>{
  const data={sens:'1.7',quality:'2','camera-fov':'77','county-resolution':'.65',fps:'1','low-data':'1'};
  const get=(k,def)=>data[k]??def;
  assert.equal(preferences(get,true).resolution,.65);
  assert.equal(preferences(get).resolution,0);
  data.resolution='.85';
  const prefs=preferences(get,true);
  assert.deepEqual(preferences(get),prefs);
  assert.equal(prefs.sensitivity,1.7);
  assert.equal(prefs.showFPS,true);assert.equal(prefs.lowData,true);
  assert.equal(prefs.cameraFov,77);assert.equal(prefs.resolution,.85);
  data.resolution='-2';data.quality='NaN';data.sens='100000';
  assert.equal(preferences(get,true).quality,1);
  assert.equal(preferences(get,true).resolution,0);
  assert.equal(preferences(get,true).sensitivity,1);
});

test('incremental routing gives the same steps regardless of query order or a moving goal',()=>{
  const a={...places[0]},b={...a};
  assert.equal(routeTo(a,places[1]),null);
  const near={x:402,z:484,id:4},far={x:405,z:410,id:6};
  for(let n=0;n<5;n++){
    const first=routeTo(a,near),second=routeTo(b,far);
    const start=first.next(near),end=second.next(far);
    assert.deepEqual(start,second.next(near));assert.deepEqual(end,first.next(far));
    assert.ok(end);
    assert.equal(routeTo(a),first);
    a.x+=2;b.x+=2;
  }
});

test('reused room data preserves each player’s local infected list',()=>{
  const g=county({density:25,total:500}),a=join(g,'A'),b=join(g,'B',false,1);
  tick(g);
  const packet=server.prepareCountyFrame(g);
  for(const p of [a,b])assert.deepEqual(server.countyPacket(g,p,packet),server.countyPacket(g,p));
  assert.equal(unpackCounty(server.countyPacket(g,a,packet)).foes.length,25);
  assert.equal(unpackCounty(server.countyPacket(g,b,packet)).foes.length,0);
});

test('county public directory, four humans, one bot, mixed bandwidth and last-player cleanup',async t=>{
  const origin='http://127.0.0.1:8787';
  const list=async()=> (await (await fetch(origin+'/games?county=1')).json()).rooms;
  function client(q){
    const ws=new WebSocket(origin.replace('http:','ws:')+'/live?mode=county&'+q,{headers:{Origin:origin}});
    const c={ws,times:[]};ws.binaryType='arraybuffer';
    ws.onmessage=e=>{
      if(typeof e.data==='string'){
        const msg=JSON.parse(e.data);
        if(msg.type==='pong')c.pong=msg.nonce;else c.id=msg.id;
      }else{c.g=unpackCounty(e.data);c.times.push(c.g.time)}
    };
    t.after(()=>ws.close());return c;
  }
  async function until(check){
    for(let i=0;i<120;i++){const val=await check();if(val)return val;await sleep(50)}
    assert.fail('county room timed out');
  }
  const host=client('name=Hilltop&bots=1');
  const room=await until(async()=>(await list()).find(s=>s.names.includes('Hilltop')));
  const guest=client('code='+room.code+'&name=Lake');
  await until(()=>host.g?.players.length===3&&guest.g?.players.length===3);
  const reduced=client('code='+room.code+'&name=Sky&lowData=1');
  const fourth=client('code='+room.code+'&name=Brook');
  await until(()=>[host,guest,reduced,fourth].every(c=>c.g?.players.length===5));
  assert.equal(new Set([host.id,guest.id,reduced.id,fourth.id]).size,4);
  assert.equal(host.g.players.filter(p=>p.bot).length,1);
  reduced.ws.send(JSON.stringify({type:'ping',nonce:27}));
  await until(()=>reduced.pong===27&&reduced.times.length>=4);
  assert.ok(Math.abs(reduced.times[3]-reduced.times[0]-.6)<.001);
  assert.ok(Math.abs(fourth.times[3]-fourth.times[0]-.3)<.001);
  reduced.ws.send(JSON.stringify({type:'bandwidth',lowData:false}));
  await until(()=>reduced.times.some((time,i)=>i&&time-reduced.times[i-1]<.11));
  reduced.ws.close();fourth.ws.close();
  await until(()=>host.g.players.length===3);
  for(let i=0;i<55;i++){host.ws.send(JSON.stringify({seq:i+1,f:1}));await sleep(50)}
  host.ws.send(JSON.stringify({seq:56,use:true}));
  await until(()=>guest.g?.sites[0].level===1);
  host.ws.close();await until(()=>guest.g?.players.length===2);
  guest.ws.close();await until(async()=>!(await list()).some(s=>s.code===room.code));
});

test('shared rides have one driver, passengers can leave and a human inherits the wheel',()=>{
  const g=county(),a=join(g,'Ash'),b=join(g,'Lee'),v=g.vehicles[0];
  stand(a,v);stand(b,v);interact(g,a);interact(g,b);
  assert.equal(v.driver,a.id);assert.equal(a.seat,b.seat);
  tick(g,{[a.id]:{...idle,f:1},[b.id]:{...idle,f:-1}});
  assert.ok(v.speed>0);assert.equal(a.x,b.x);assert.equal(a.z,b.z);
  interact(g,a);assert.equal(a.seat,-1);assert.equal(v.driver,b.id);
  interact(g,b);assert.equal(v.driver,0);assert.equal(b.seat,-1);
});

test('shelter customization changes recovery and field service without losing upgrades',()=>{
  const g=county(),p=join(g,'Rae'),site=g.sites[0],truck=g.vehicles[0];
  stand(p,site);interact(g,p);interact(g,p);
  p.hp=50;truck.fuel=12;truck.hp=45;
  input(g,p,{role:true});assert.equal(site.role,1);assert.ok(p.hp>50);
  input(g,p,{role:true});assert.equal(site.role,2);assert.ok(truck.fuel>12&&truck.hp>45);
  input(g,p,{role:true});assert.equal(site.role,3);assert.equal(site.level,2);
});

test('distress calls expire, recur, and let the squad rescue one survivor per call',()=>{
  const g=county(),p=join(g,'Ash');
  g.time=65;tick(g);assert.ok(g.rescue);
  g.time=g.rescue.until;tick(g);assert.equal(g.rescue,null);
  g.time=g.nextCall;tick(g);stand(p,g.rescue);
  const before=g.stock;
  assert.equal(action(g,p).type,'rescue');interact(g,p);
  assert.equal(g.rescue,null);assert.equal(g.stock,before+10);assert.equal(g.players.length,2);
});

test('walls hide only fully covered bounds and preserve gaps looking in either direction',()=>{
  const box=(x,y,z)=>new T.Box3(new T.Vector3(x-.1,y-.1,z-.1),new T.Vector3(x+.1,y+.1,z+.1));
  const mask=wallMask([{x:0,z:0,w:6,d:.2,h:4}]);
  for(const sign of [1,-1]){
    mask.update({x:0,y:2,z:sign*5});
    assert.ok(mask.hidden(box(0,2,-5*sign)));
    assert.ok(!mask.hidden(box(0,2,sign*3)));
    assert.ok(!mask.hidden(box(0,6,-5*sign)));
    assert.ok(!mask.hidden(box(6,2,-5*sign)));
  }
  const door=wallMask([-4,4].map(z=>({x:0,z,w:.2,d:6,h:4})));
  door.update({x:-5,y:2,z:0});
  assert.equal(door.hidden(box(5,2,0)),false);
  assert.equal(door.hidden(box(5,2,-4)),true);
});

test('county scenery batches retain offscreen casters for shadows and restore geometry when turning',()=>{
  const scene=new T.Group(),geo=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();
  const mask=wallMask([]),front={intersectsBox:b=>b.max.z<0},all={intersectsBox:()=>true};
  for(const z of [99,-99]){
    const mesh=new T.InstancedMesh(geo,mat,1);
    mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,z));
    mesh.setColorAt(0,new T.Color(0x884422));mesh.castShadow=true;scene.add(mesh);
  }
  const refresh=sceneryBatches(scene);
  assert.equal(scene.children.length,1);
  const batch=scene.children[0];
  refresh(front,null,mask);assert.equal(batch.count,1);
  refresh(front,all,mask);assert.equal(batch.count,2);
  refresh(front,null,mask);assert.equal(batch.count,1);
  const land=new T.PlaneGeometry(200,200,10,10).rotateX(-Math.PI/2);
  const original=land.index.count,select=tiledSurface(new T.Mesh(land,mat),20);
  select(front);assert.ok(land.drawRange.count>0&&land.drawRange.count<original);
  select(all);assert.equal(land.drawRange.count,original);
});

test('a stationary county view reuses depth while motion, shadows, lighting and resize invalidate it',()=>{
  const scene=new T.Scene(),world=new T.Group(),actors=new T.Group(),cam=new T.PerspectiveCamera(),matrix=new T.Matrix4();
  const sky={image:{width:16}};
  scene.background=sky;scene.fog=new T.FogExp2(0xffeeff,.01);scene.add(world,actors);
  let captures=0,fresh=0,live=0;
  const renderer={
    getContext:()=>({getContextAttributes:()=>({antialias:false})}),
    domElement:{width:1024,height:768},outputColorSpace:T.SRGBColorSpace,clear(){},
    setRenderTarget(t){this.target=t},
    render(root){
      if(root!==scene)return;
      if(this.target){
        captures++;assert.ok(this.target.depthTexture);assert.equal(actors.visible,false);
        assert.equal(this.target.texture.colorSpace,this.outputColorSpace);
        assert.equal(this.target.texture.internalFormat,'RGBA8');
      }
      else if(world.visible)fresh++;
      else{live++;assert.equal(actors.visible,true)}
    }
  };
  const cache=countyBackdrop(renderer,scene,world,actors,sky);
  for(let i=0;i<8;i++)cache.draw(cam,matrix,false);
  assert.deepEqual([captures,fresh,live],[1,3,5]);
  cache.draw(cam,matrix.makeTranslation(0,0,1),false);
  cache.draw(cam,matrix,true);
  scene.backgroundIntensity=.5;cache.draw(cam,matrix,false);
  cache.invalidate();cache.draw(cam,matrix,false);
  assert.equal(fresh,7);assert.ok(world.visible&&actors.visible&&scene.background===sky);
});

test('walk up and down every switchback with movement alone, including all 16 town roofs',()=>{
  assert.equal(stairs.filter(s=>s.label==='Roof').length,16);
  const g=county(),p=join(g,'Hiker');
  for(const s of stairs){
    stand(p,s.points[0]);
    for(const to of [...s.points.slice(1),...s.points.slice(0,-1).reverse()]){
      const dx=to.x-p.x,dz=to.z-p.z,yaw=Math.atan2(dx,-dz);
      let remain=Math.hypot(dx,dz);
      while(remain>1e-6){
        const dt=Math.min(.05,remain/5.15),before=p.y;
        movePerson(g,p,{...idle,yaw,f:1},dt);
        assert.ok(Math.abs(p.y-before)<.22,JSON.stringify([s.label,before,p.y,to]));
        remain-=dt*5.15;
      }
      assert.ok(distance(p,to)<.01&&Math.abs(p.y-to.y)<.01,JSON.stringify([s.label,p.x,p.z,p.y,to]));
    }
  }
});

test('a quick tap during recovery is used once and an empty magazine starts reloading',()=>{
  const g=county(),p=join(g,'Scout');
  input(g,p,{fire:true});
  input(g,p,cleanInput({...idle,fire:true,tap:true}));
  for(let i=0;i<6;i++)input(g,p,{});
  assert.equal(p.shots,2);
  p.ammo=1;
  input(g,p,{fire:true});
  assert.ok(p.reload>0);
  for(let i=0;i<32;i++)input(g,p,{});
  assert.equal(p.ammo,36);
  assert.equal(p.shots,3);
});

test('remote strides and steering interpolate across wraps at 20, 10 and 5 Hz without changing snapshots',()=>{
  for(const interval of [50,100,200]){
    const motion=countyMotion();
    const e={id:11,x:0,y:0,z:3,yaw:3.1,gait:.9,speed:2,kind:'walker'};
    const g={time:1,players:[],vehicles:[],foes:[e]};
    motion.sample(g,0);
    assert.equal(motion.pose(11,1).x,0);
    const newer={...g,time:1+interval*.001,foes:[{...e,x:1,y:1,yaw:-3.1,gait:.1}]};
    assert.ok(motion.sample(newer,interval));
    const mid=motion.pose(11,interval*1.5);
    assert.ok(Math.abs(mid.x-.5)<1e-6&&mid.y===mid.floor);
    assert.ok(Math.abs(mid.yaw-Math.PI)<1e-6);
    assert.ok(Math.min(mid.gait,1-mid.gait)<1e-6);
    assert.equal(newer.foes[0].x,1);
    assert.equal(motion.sample(newer,interval*1.8),false);
    assert.equal(motion.pose(11,interval*2).x,1);
    newer.time+=interval*.001;newer.foes[0].x=400;
    motion.sample(newer,interval*2);
    assert.equal(motion.pose(11,interval*2).x,400);
  }
});

test('all nine close vehicle models have finite bounds with one body and at most one wheel batch',()=>{
  const fleet=county().vehicles;
  assert.equal(fleet.length,9);
  for(const {kind} of fleet){
    const {root,spin}=vehicleBody(kind);
    assert.ok(root.children.length<=2);
    for(const mesh of root.children){
      const r=mesh.geometry.boundingSphere.radius;
      assert.ok(Number.isFinite(r)&&r>0&&r<9,kind);
    }
    if(spin){
      const m=root.children[1].instanceMatrix;
      const before=m.array.slice();
      spin(.4);
      assert.notDeepEqual(m.array,before);
      assert.ok(m.array.every(Number.isFinite));
    }
  }
});

test('a line below a ceiling is clear, a solid wall still blocks it',()=>{
  const a={x:400,z:468,y:5.3};
  assert.ok(visible(a,{x:408,z:468,y:a.y},1.62,1.62));
  assert.ok(!visible(a,{x:415,z:468,y:a.y},1.62,1.62));
  // The thin back wall crosses the line between sample points.
  assert.ok(!visible({x:400,z:455.25,y:0},{x:400,z:453.75,y:0}));
  assert.ok(visible({x:400,z:479,y:0},{x:400,z:485,y:0}));
});

test('county draw distance persists and invalid values return to Automatic',()=>{
  const load=value=>preferences((key,initial)=>key==='visibility'?value:initial,true).visibility;
  assert.equal(load('250'),250);
  assert.equal(load('1100'),1100);
  assert.equal(load('0'),0);
  assert.equal(load('n/a'),0);
});

test('the atmospheric volume thins with altitude and remains available without a GPU device',async()=>{
  const a=cpuVolume();
  assert.equal(a.length,64*32*16*4);
  const at=(x,y,z)=>4*(x+64*(y+z*32));
  assert.equal(a[at(0,31,3)],0);
  assert.ok(a[at(60,16,0)]>a[at(60,16,15)]);
  assert.ok(a[at(30,8,2)]>a[at(15,8,2)]);
  assert.ok(a[at(34,22,4)+1]>0);
  const fallback=await computeVolume(null);
  assert.equal(fallback.backend,'CPU');
  assert.deepEqual(a,fallback.data);
});
test('the scanned models have valid triangles, ground pivots and source records',()=>{
  const manifest=JSON.parse(readFileSync('assets/field/manifest.json','utf8'));
  assert.equal(manifest.license,'CC0-1.0');
  const old=globalThis.window;
  globalThis.window={fieldArt:{'models.bin':'data:application/octet-stream;base64,'+readFileSync('assets/field/models.bin').toString('base64')}};
  try{
    for(const [id,asset] of Object.entries(manifest.assets)){
      assert.ok(Object.keys(asset.authors).length);
      assert.match(asset.url,/^https:\/\/polyhaven\.com\/a\//);
      for(const source of Object.values(asset.sources)){
        assert.match(source.md5,/^[a-f0-9]{32}$/);
        assert.match(source.url,/^https:\/\/dl\.polyhaven\.org\//);
      }
      if(asset.size)for(const role of ['','-nh','-arm']){
        const buffer=readFileSync('assets/field/'+id+role+'.webp');
        assert.equal(buffer.toString('ascii',8,12),'WEBP');
      }
      for(const key of Object.keys(asset.models||{})){
        const geo=scanGeometry(key);
        assert.equal(geo.boundingBox.min.y,0,key);
        assert.ok(geo.boundingSphere.radius>0&&geo.boundingSphere.radius<6,key);
        assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
        assert.equal(geo.index.count%3,0);
      }
    }
  }finally{if(old===undefined)delete globalThis.window;else globalThis.window=old}
});
test('drums settle under gravity, collide, respond to contact and load in legacy saves',()=>{
  const g=county(),p=join(g,'Pusher'),d=g.drums[0];
  for(const a of drums())assert.ok(!blocked(a.x,a.y,a.z,.316),JSON.stringify(a));
  const z=d.z;
  Object.assign(p,{x:d.x,z:z-.6,yaw:Math.PI,speed:4});
  updateDrums(g,{[p.id]:{...idle,f:1}},.05);
  assert.ok(d.vz>0&&d.z>z);
  d.y=2;
  for(let i=0;i<70;i++)updateDrums(g,{},.05);
  assert.equal(d.y,ground(d.x,d.z));
  assert.equal(Math.abs(d.vz),0);
  Object.assign(g.drums[1],{x:d.x+.65,z:d.z,vx:-2});
  updateDrums(g,{},.05);
  assert.ok(d.vx<0);
  delete g.drums;
  input(g,p,{});
  assert.equal(g.drums.length,drums().length);
  assert.equal(unpackCounty(server.countyPacket(g,p)).drums.length,g.drums.length);
});
