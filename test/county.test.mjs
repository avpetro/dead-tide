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
const {tuneCounty,county,join,tick,idle,movePerson,action,interact,unpackCounty,cleanInput}=await import('tide/county-sim.js');
const {market,relays,routeMarker,streets}=await import('tide/lantern.js');
const {decodeFleet}=await import('tide/field-fleet.js');
const {homes,spans}=await import('tide/expeditions.js');
const {size,fields,places,ground,blocked,visible,stairs,water,caches,distance,bridges,river,routeTo,
  posts,guards,trees,buildings,lots,floorAt}=await import('tide/county-land.js');
const {preferences}=await import('tide/settings.js');
const T=await import('three');
const {wallMask,sceneryBatches,tiledSurface}=await import('tide/county-batches.js');
const {countyBackdrop}=await import('tide/county-cache.js');
const {countyMotion}=await import('tide/county-motion.js');
const {vehicleBody}=await import('tide/county-vehicles.js');
const {cpuVolume,computeVolume}=await import('tide/field-light.js');
const {updateDrums,drums}=await import('tide/field-physics.js');
const {scanGeometry}=await import('tide/field-props.js');
const {routes,dispatch,itinerary}=await import('tide/lifeline.js');
const {countyRiver}=await import('tide/river-view.js');
const {firCrown,firStem,ridgeLod}=await import('tide/county-vista.js');
hook.deregister();

test('water reflects nearby scenery only on demand and restores the original render pass',t=>{
  const {window,document,Image}=globalThis;
  t.after(()=>{
    for(const [k,v] of Object.entries({window,document,Image})){
      if(v===undefined)delete globalThis[k];
      else globalThis[k]=v;
    }
  });
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){}})})};
  globalThis.Image=class {};
  globalThis.window={fieldArt:{},art:{}};
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(65,16/9,.1,1500);
  scene.fog=new T.FogExp2(0xabcdef,.001);
  const mesh=countyRiver(scene,new T.Texture());
  const initial={},sun=new T.Vector3(0,1,0);
  let active=initial,draws=0;
  const renderer={
    extensions:{has:()=>true},shadowMap:{needsUpdate:true},
    getRenderTarget:()=>active,setRenderTarget:x=>{active=x},clear(){},
    render(_,c){
      draws++;
      assert.ok(!mesh.visible&&!this.shadowMap.needsUpdate);
      assert.ok(c.position.y<0&&c.projectionMatrixInverse.elements.every(Number.isFinite));
      assert.equal(active.width,draws===1?448:768);
    }
  };
  const draw=(quality,t,visible=true)=>mesh.userData.refresh(renderer,scene,eye,t,1,0,sun,quality,null,visible);
  eye.position.set(river(325),2,325);
  draw(0,0);draw(1,.1);draw(2,.2,false);
  assert.equal(draws,0);
  draw(2,1);draw(2,1.04);
  assert.equal(draws,1);
  draw(3,1.05);
  assert.equal(draws,2);
  assert.ok(mesh.visible&&renderer.shadowMap.needsUpdate&&active===initial);
  eye.position.x+=240;draw(3,2);
  assert.equal(draws,2);
  assert.equal(mesh.material.uniforms.useMirror.value,0);
  eye.position.x-=240;
  renderer.render=()=>{throw Error('interrupted')};
  assert.throws(()=>draw(3,3),/interrupted/);
  assert.ok(mesh.visible&&renderer.shadowMap.needsUpdate&&active===initial);
});

test('the surveyed skyline never breaks through the playing surface',()=>{
  const full=new T.PlaneGeometry(3660,3660,192,192),coarse=ridgeLod(full);
  assert.equal(coarse.index.count,full.index.count/4);
  assert.equal(coarse.attributes.uv,full.attributes.uv);
  assert.equal(coarse.attributes.position,full.attributes.position);
  const corners=new Set(coarse.index.array);
  for(const i of [0,192,192*193,193*193-1])assert.ok(corners.has(i));
  for(const i of corners)assert.ok(i<193*193&&i%193%2===0&&Math.floor(i/193)%2===0);
  const raw=readFileSync('assets/field/cascades.bin');
  assert.equal(raw.length,193*193*2);
  let summit=0;
  for(let j=0;j<193;j++)for(let i=0;i<193;i++){
    const h=raw.readInt16LE(2*(j*193+i))/48;
    if(Math.abs(i-96)<=17&&Math.abs(j-96)<=17)assert.ok(h<-20);
    summit=Math.max(summit,h);
  }
  assert.ok(summit>300);
  for(const key of ['silver-fir','cascades']){
    assert.equal(readFileSync('assets/field/'+key+'.webp').toString('ascii',8,12),'WEBP');
  }
});

test('fir crown and trunk use valid local triangles and atlas coordinates',()=>{
  const previous=globalThis.window;
  globalThis.window={fieldArt:{'stem.bin':'data:application/octet-stream;base64,'+readFileSync('assets/field/stem.bin').toString('base64')}};
  try{
    for(const geo of [firCrown(),firStem()]){
      assert.ok(geo.boundingBox.max.y>12);
      assert.ok(geo.index.count%3===0&&geo.index.count<1800);
      for(const i of geo.index.array)assert.ok(i<geo.attributes.position.count);
    }
    for(const n of firCrown().attributes.uv.array)assert.ok(n>=0&&n<=1);
  }finally{
    if(previous===undefined)delete globalThis.window;
    else globalThis.window=previous;
  }
});

const input=(g,p,i)=>tick(g,{[p.id]:{...idle,...i}});
const stand=(p,a)=>Object.assign(p,{x:a.x,z:a.z,y:a.y??ground(a.x,a.z)});

test('all five starts are walkable, all caches reachable and the bridges cross the river',()=>{
  assert.equal(places.length,5);assert.equal(size,640);
  for(const [i,s] of places.entries()){
    const g=county(),p=join(g,'Test',false,i);
    assert.ok(!blocked(p.x,p.y,p.z)&&!water(p.x,p.z));
    stand(p,s);interact(g,p);assert.equal(g.sites[i].level,1);
    for(const c of caches){
      assert.ok(!blocked(c.x,ground(c.x,c.z),c.z)&&!water(c.x,c.z),JSON.stringify(c));
    }
  }
  for(const z of bridges)assert.ok(!water(river(z),z));
  assert.ok(water(river(810),810));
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
  stand(p,{x:130,y:8,z:168});
  for(let i=0;i<435;i++)movePerson(g,p,{...idle,r:1});
  assert.ok(p.x>238&&p.y===8);
});

test('drive or fly every vehicle, take bots along, land before exiting, conserve supplies',()=>{
  for(let j=0;j<county().vehicles.length;j++){
    const g=county(),p=join(g,'Hunter'),bot=join(g,'B',true),v=g.vehicles[j];
    stand(p,v);stand(bot,v);interact(g,p);assert.equal(p.seat,j,v.kind);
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

test('supply caches, upgrading, recruiting and the five-shelter goal reset on a fresh match',()=>{
  const g=county(),p=join(g,'a');
  stand(p,places[0]);interact(g,p);interact(g,p);
  assert.equal(g.sites[0].level,2);assert.equal(g.stock,0);
  stand(p,caches[0]);interact(g,p);interact(g,p);assert.equal(g.stock,4);
  stand(p,places[0]);input(g,p,{recruit:true});assert.equal(g.players.length,2);
  g.stock=50;
  for(const s of places){stand(p,s);interact(g,p)}
  assert.ok(g.victory);assert.equal(g.sites[0].level,3);
  const next=county();assert.equal(next.victory,false);assert.equal(next.stock,8);assert.ok(next.sites.every(s=>!s.level));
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
  for(const p of [a,b]){
    const local=unpackCounty(server.countyPacket(g,p,packet)).foes;
    assert.equal(local.length,g.foes.filter(e=>distance(e,p)<=300).length);
    assert.ok(local.filter(e=>distance(e,p)<66).length>=12);
  }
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
  assert.equal(host.g.version,3);
  for(let i=0;i<77;i++){host.ws.send(JSON.stringify({seq:i+1,f:1,sprint:true,yaw:-.665}));await sleep(50)}
  host.ws.send(JSON.stringify({seq:78,use:true}));
  await until(()=>guest.g?.signal.mask===2);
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

test('walk up and down every switchback with movement alone, including all six Highwater roofs',()=>{
  assert.equal(stairs.filter(s=>s.label==='Skybridge').length,6);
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
    const newer={...g,time:1+interval*.001,foes:[{...e,x:1,y:1,yaw:-3.1,gait:.1,speed:0}]};
    assert.ok(motion.sample(newer,interval));
    const mid=motion.pose(11,interval*1.5);
    assert.ok(Math.abs(mid.x-.5)<1e-6&&mid.y===mid.floor);
    assert.ok(Math.abs(mid.yaw-Math.PI)<1e-6);
    assert.equal(mid.speed,1);
    assert.ok(Math.min(mid.gait,1-mid.gait)<1e-6);
    assert.equal(newer.foes[0].x,1);
    assert.equal(motion.sample(newer,interval*1.8),false);
    assert.equal(motion.pose(11,interval*2).x,1);
    newer.time+=interval*.001;newer.foes[0].x=400;
    motion.sample(newer,interval*2);
    assert.equal(motion.pose(11,interval*2).x,400);
  }
});

test('co-op preserves infected swipes without adding packet bytes or speeding up walkers',()=>{
  const g=county(),p=join(g,'Watcher');
  g.foes=[{id:1,x:p.x+1,z:p.z,y:p.y,yaw:0,gait:0,speed:0,cool:1.15},
    {id:9,x:p.x+3,z:p.z,y:p.y,yaw:0,gait:0,speed:4.5,cool:1}];
  const data=server.prepareCountyFrame(g),packet=server.countyPacket(g,p,data);
  assert.equal(packet.byteLength,data.length+4+2*13);
  const copy=unpackCounty(packet),motion=countyMotion();
  motion.sample(copy,0);
  assert.equal(motion.pose(1,0).speed,0);
  assert.ok(motion.pose(1,0).attack>.95);
  assert.equal(motion.pose(9,0).speed,4.5);
  assert.equal(motion.pose(9,0).attack,0);
});

test('all nine close vehicle models have finite bounds with one body and at most one wheel batch',()=>{
  const fleet=county().vehicles;
  assert.equal(new Set(fleet.map(v=>v.kind)).size,9);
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

test('crop plots are on level ground outside the river and the runway',()=>{
  for(const [x,z,w,d] of fields)for(const dx of [0,w*.5,w])for(const dz of [0,d*.5,d]){
    assert.equal(ground(x+dx,z+dz),0);
    assert.ok(!water(x+dx,z+dz));
    assert.ok(Math.abs(x+dx-605)>21||z+dz<231);
  }
});
test('all six drops keep full waves in several nearby approaches and clear of players and water',()=>{
  for(let site=0;site<=5;site++)for(const density of [25,500,1000,1500]){
    const g=county({density,total:5000}),p=join(g,'Scout',false,site);
    for(let i=0;i<4;i++)join(g,'Bot',true,site);
    for(const a of g.players)assert.ok(!blocked(a.x,a.y,a.z),site+' '+a.id);
    tick(g);
    assert.equal(g.foes.length,density);
    const arcs=new Set();
    for(const e of g.foes){
      assert.ok(!water(e.x,e.z)&&!blocked(e.x,e.y,e.z,.28));
      assert.ok(distance(e,p)<66);
      assert.ok(g.players.every(q=>distance(e,q)>16));
      arcs.add(Math.floor(Math.atan2(e.x-p.x,e.z-p.z)*4/Math.PI));
    }
    assert.ok(arcs.size>=3);
  }
});
test('market paths lead to the junction, all three stations and the south gate on foot',()=>{
  const g=county(),p=join(g,'Guide',false,5),route=routeTo(p);
  assert.ok(distance(p,market)<1);
  for(const a of streets)assert.ok(route.next({...a,id:1}));
  // One-metre player steps with no collision bypass or teleport links.
  const open=[p],seen=new Set(),destinations=[...relays,{x:293,z:496},places[0]];
  for(let i=0;i<open.length&&destinations.length;i++){
    const {x,z}=open[i],key=z*size+x;
    if(seen.has(key)||x<155||x>416||z<320||z>535||blocked(x,0,z)||water(x,z))continue;
    seen.add(key);
    for(let j=destinations.length-1;j>=0;j--)if(distance({x,z},destinations[j])<3)destinations.splice(j,1);
    open.push({x:x+1,z},{x:x-1,z},{x,z:z+1},{x,z:z-1});
  }
  assert.deepEqual(destinations,[]);
});
test('Last Light supports split objectives, a shared timed hold, a pause and one payout',()=>{
  for(const first of [0,1]){
    const g=county({density:25,total:25});
    const a=join(g,'Scout',false,5),b=join(g,'Guide',false,5);
    g.herds[0].n=0;g.kills=25;
    const go=(p,i)=>stand(p,{x:relays[i].x-1,z:relays[i].z+2.5});
    go(a,2);interact(g,a);assert.equal(g.signal.started,false);
    go(a,first);interact(g,a);assert.equal(g.signal.mask,1<<first);
    assert.equal(routeMarker(g,b).name,relays[1-first].name);
    go(b,1-first);interact(g,b);assert.equal(g.signal.mask,3);
    go(a,2);go(b,2);tick(g,{[a.id]:{...idle,use:true},[b.id]:{...idle,use:true}});
    assert.ok(g.signal.started);
    for(let i=0;i<199;i++)tick(g);
    const held=g.signal.held;
    assert.ok(Math.abs(held-10)<1e-5);
    stand(a,market);stand(b,market);
    for(let i=0;i<35;i++)tick(g);
    assert.equal(g.signal.held,held);
    go(b,2);
    const saved=structuredClone(g);
    for(let i=0;i<420;i++)server.tick(saved);
    assert.equal(saved.signal.mask,7);assert.equal(saved.stock,24);
    assert.equal(saved.players.length,3);
    assert.equal(routeMarker(saved,b),null);
    const copy=unpackCounty(server.countyPacket(saved,b));
    assert.deepEqual(copy.signal,saved.signal);
    for(let i=0;i<10;i++)server.tick(saved);
    assert.equal(saved.stock,24);
  }
});
test('the field client has no game storage, continue menu or autosave path',()=>{
  const field=modules['tide/county.js'];
  assert.doesNotMatch(field,/localStorage|sessionStorage|cLoad|Save and exit|autosave/i);
  assert.match(field,/pagehide',stop/);
  assert.doesNotMatch(modules['tide/client.js'],/county-world-[12]/);
});

test('Last Train holds, arrives on the line, waits for the squad and departs',()=>{
  const g=county({mode:'rail',density:25}),a=join(g,'One'),b=join(g,'Two');
  for(const q of g.players)q.shield=180;
  function use(p,x,z,expected){
    stand(p,{x,z});assert.ok(!blocked(x,p.y,z));assert.equal(action(g,p)?.type,'goal');
    assert.equal(action(g,p).id,expected);interact(g,p);
  }
  use(a,88,86,0);use(b,219,51,1);use(a,155,82,2);
  stand(a,{x:121,z:86});tick(g);assert.equal(g.mission.held,0);
  stand(a,{x:155,z:82});
  for(let i=0;i<502;i++)tick(g);
  assert.ok(g.mission.arrived);assert.equal(g.victory,false);
  use(a,155,74,3);tick(g);assert.equal(a.aboard,true);assert.ok(!g.mission.departed);
  use(b,155,74,3);
  for(let i=0;i<105;i++)tick(g);
  assert.equal(g.victory,true);assert.ok(a.x>160);
  assert.equal(unpackCounty(server.countyPacket(g,b)).mode,'rail');
});

test('Highwater only accepts rooftop rescues and the hold requires a human on the roof',()=>{
  const g=county({mode:'spans',density:25}),p=join(g,'Guide');
  p.shield=180;
  for(const [x,z] of [[130,168],[238,168],[238,228],[130,228]]){
    stand(p,{x,z,y:0});assert.notEqual(action(g,p)?.type,'goal');
    p.y=8;assert.equal(action(g,p)?.type,'goal');interact(g,p);
  }
  assert.ok(g.mission.started);p.y=0;tick(g);assert.equal(g.mission.held,0);
  p.y=8;for(let i=0;i<501;i++)tick(g);
  assert.equal(g.victory,true);assert.equal(g.vehicles.length,0);
});

test('infected climb actual Highwater stairs and public packets retain height',()=>{
  const g=county({mode:'spans',density:25}),p=join(g,'Guide');
  stand(p,{x:130,z:168,y:8});p.shield=180;
  let climbing=false;
  for(let i=0;i<650;i++){
    tick(g);
    if(g.foes.some(q=>q.climb&&q.y>1&&q.y<7))climbing=true;
  }
  assert.ok(climbing);
  const copy=unpackCounty(server.countyPacket(g,p));
  assert.ok(copy.foes.some(e=>e.y===8&&distance(e,p)<3));
  assert.ok(copy.foes.every(e=>Math.abs(e.y-g.foes.find(a=>a.id===e.id).y)<.006));
});

test('field bots build independently, use no player stock and return for a reachable rescue',()=>{
  for(const mode of ['county','rail','spans']){
    const g=county({mode,density:25}),p=join(g,'Lead',false,5);
    for(let i=0;i<4;i++)join(g,'Scout',true,5);
    for(let i=0;i<650;i++)tick(g);
    const jobs=new Set(g.works.map(w=>w.kind));
    assert.ok(jobs.has('sentry')&&jobs.has('wall'),mode);
    if(mode==='spans')assert.ok(jobs.has('boards'));
    assert.ok(g.players.some(q=>q.bot&&distance(q,p)>9&&q.kills));
    assert.equal(g.stock,8+Math.floor(g.kills/5));
  }
  const g=county({density:25}),p=join(g,'Down'),q=join(g,'Medic',true);
  stand(q,{x:p.x,z:p.z-10});p.down=8;p.hp=0;
  for(let i=0;i<62;i++)tick(g);
  assert.ok(p.hp>0&&p.hp<100);assert.match(p.msg,/Revived/);
});

test('a player directly below a downed survivor does not mask a rooftop bot rescue',()=>{
  const g=county({mode:'spans',density:25}),p=join(g,'Down'),below=join(g,'Street'),medic=join(g,'Medic',true);
  stand(p,{x:130,z:168,y:8});p.down=5;p.hp=0;
  stand(below,{x:130,z:168,y:0});
  stand(medic,{x:131,z:168,y:8});
  tick(g);
  assert.equal(p.down,0);assert.equal(p.msg,'Revived by Medic');
});

test('the host can adjust the incoming reserve without making live zombies disappear',()=>{
  const g=county({mode:'rail',total:500,density:100}),p=join(g,'Host');
  tick(g);const ids=g.foes.map(q=>q.id);
  tuneCounty(g,{difficulty:1.3,amount:50,density:25});tick(g);
  assert.deepEqual(g.foes.map(q=>q.id),ids);
  assert.equal(g.total,100);assert.equal(g.difficulty,1.3);
  tuneCounty(g,{amount:1000,density:500});tick(g);
  assert.equal(g.foes.length,500);assert.equal(g.herds.reduce((v,h)=>v+h.n,0),500);
  assert.ok(g.foes.every(e=>distance(e,p)<66));
});
test('support kit selection takes effect, respects cooldowns and shares across a packet',()=>{
  const g=county(),p=join(g,'Test',false,0,'flare');
  input(g,p,{kit:true});const until=g.lure.until;
  input(g,p,{kit:true});assert.equal(g.lure.until,until);
  const state=unpackCounty(server.countyPacket(g,p));
  assert.equal(state.players[0].kit,'flare');
  assert.ok(state.players[0].kitAt>state.time);
  stand(p,{x:400,z:508});p.kit='rescue';p.kitAt=0;
  const q=join(g,'Ally');q.down=6;q.hp=0;input(g,p,{kit:true});
  assert.equal(q.down,0);assert.ok(q.hp>0);
});

test('every suspended walkway, dock and bridge keeps sprinting players inside its rails',()=>{
  const g=county(),p=join(g,'Walker');
  for(const [x,z,w,d] of [...spans,[452,325,46,4],...bridges.map(z=>[river(z),z,27,10])]){
    const y=x===452?.25:w===27?0:8;
    for(const side of [-1,1]){
      stand(p,{x,z,y});p.vy=0;
      for(let n=0;n<30;n++)movePerson(g,p,{...idle,sprint:true,r:w>d?0:side,f:w>d?side:0,jump:n===0});
      assert.ok(Math.abs(p.x-x)<w/2&&Math.abs(p.z-z)<d/2);
      assert.equal(p.y,y);
    }
  }
  for(const q of guards)assert.ok(blocked(q.x,q.y,q.z,.08));
  for(const s of stairs){
    for(const a of s.runs)if(a.slope){
      for(const side of [-1,1]){
        const z=(a.z0+a.z1)/2;
        stand(p,{x:s.x,z,y:a.y+2});p.vy=0;
        for(let n=0;n<15;n++)movePerson(g,p,{...idle,sprint:true,f:side});
        assert.ok(Math.abs(p.z-z)<1.03);assert.equal(p.y,a.y+2,s.label);
      }
    }
  }
});

test('walk through every refuge entrance and use the first landing to enter the loft',()=>{
  const g=county(),p=join(g,'Walker');
  for(const [x,z] of homes){
    stand(p,{x,z:z+10});p.vy=0;
    for(let n=0;n<14;n++)movePerson(g,p,{...idle,f:1});
    assert.ok(p.z<z+7&&p.y===0);
    stand(p,{x:x-4,z:z+13.2,y:0});p.vy=0;
    for(let n=0;n<33;n++)movePerson(g,p,{...idle,r:1});
    assert.equal(p.y,4);
    for(let n=0;n<36;n++)movePerson(g,p,{...idle,f:1});
    assert.ok(p.z<z+6&&p.y===4,JSON.stringify([x,z,p.x,p.z,p.y]));
    assert.equal(floorAt(x,z,4),4);
    assert.equal(floorAt(x,z,0),0);
  }
  assert.ok(buildings.filter(q=>q.type==='house'&&q.open).length>=9);
  for(const a of buildings.filter(q=>q.type==='house')){
    stand(p,{x:a.x,z:a.z+a.d/2+2});p.vy=0;
    for(let n=0;n<17;n++)movePerson(g,p,{...idle,f:1});
    assert.ok(p.z<a.z+a.d/2-1&&p.y===0,JSON.stringify(a));
  }
});

test('infected can reach a player at every upstairs window via the landing door',()=>{
  for(const [x,z] of homes){
    const g=county({density:25}),p=join(g,'Watch');
    const s=stairs.find(a=>a.label==='Skybridge'&&a.x===x&&a.z===z+12);
    const w=posts.find(a=>a.x===x&&a.y===4&&Math.abs(z-a.z)<8);
    stand(p,w);p.shield=180;g.herds=[];
    const e={...s.points[0],id:1,kind:'runner',speed:0,cool:0,hp:1,home:0,gait:0,yaw:0};
    g.foes.push(e);
    for(let i=0;i<350&&distance(e,p)>1.5;i++)tick(g);
    assert.ok(e.y===4&&distance(e,p)<=1.5,JSON.stringify([x,z,e]));
  }
});

test('second interact on the Skybridge stairs stops at the upstairs refuge from either direction',()=>{
  const g=county(),p=join(g,'Scout');
  for(const s of stairs.filter(s=>s.label==='Skybridge')){
    for(const a of [s.points[0],s.points.at(-1)]){
      stand(p,a);interact(g,p);
      for(let i=0;i<4;i++)movePerson(g,p,idle);
      interact(g,p);
      for(let i=0;i<45&&p.climb;i++)movePerson(g,p,idle);
      assert.equal(p.climb,null);
      assert.equal(p.y,4);
      assert.equal(distance(p,s.points[2]),0);
      for(let i=0;i<25;i++)movePerson(g,p,{...idle,f:1,r:i<3?1:0});
      assert.ok(p.y===4&&p.z<s.z-5);
    }
  }
});

test('window posts have clear apertures, independent ammo, single occupancy and movement release',()=>{
  assert.equal(posts.length,12);
  for(const [i,w] of posts.entries()){
    const g=county(),p=join(g,'Window'),guest=join(g,'Guest');
    stand(p,{...w,z:w.z+(w.yaw?1.9:-1.9)});
    assert.notEqual(action(g,p)?.type,'mount');
    stand(p,w);stand(guest,w);
    assert.equal(action(g,p)?.type,'mount');
    input(g,p,{use:true});
    assert.equal(p.mount,i);
    assert.notEqual(action(g,guest)?.type,'mount');
    assert.ok(visible(w,{x:w.x,z:w.z+(w.yaw?9:-9),y:w.y}));
    const old=p.ammo;
    input(g,p,{fire:true,yaw:w.yaw});
    assert.equal(p.shots,1);assert.equal(p.ammo,old);
    assert.equal(unpackCounty(server.countyPacket(g,p)).players[0].mount,i);
    input(g,p,{r:1});assert.equal(p.mount,undefined);
  }
});

test('roadside depots and interior caches restore ammo without duplicate collection',()=>{
  assert.ok(caches.filter(q=>q.station).length>=30);
  for(const [i,c] of caches.entries()){
    const g=county(),p=join(g,'Test');
    stand(p,c);p.ammo=2;p.reload=.8;
    assert.equal(action(g,p)?.id,i,JSON.stringify(c));
    interact(g,p);assert.equal(p.ammo,36);assert.equal(p.reload,0);
    assert.equal(g.stock,12);assert.equal(g.taken[i],c.station?60:180);
    assert.notEqual(action(g,p)?.type==='loot'&&action(g,p).id,i);
  }
});

test('vehicle damage reaches fire, can be repaired, then explodes once and clears every seat',()=>{
  const g=county({density:25}),p=join(g,'Driver'),q=join(g,'Passenger'),v=g.vehicles[0];
  stand(p,v);stand(q,v);interact(g,p);interact(g,q);
  assert.equal(q.seat,0);
  g.herds=[];
  g.foes.push({id:1,kind:'walker',speed:0,cool:0,x:v.x+1.9,z:v.z,y:v.y,hp:1,home:0,gait:0,yaw:0});
  v.hp=27;tick(g);
  assert.ok(v.burning&&v.hp>0);
  input(g,p,{service:true});assert.equal(v.hp,100);assert.ok(!v.burning);
  v.hp=24;
  let explosions=0;
  for(let i=0;i<210;i++){
    tick(g);explosions+=g.events.filter(a=>a[3]===5.6).length;
  }
  assert.equal(explosions,1);assert.ok(v.wreck);assert.equal(v.hp,0);
  assert.equal(v.driver,0);assert.equal(p.seat,-1);assert.equal(q.seat,-1);
  assert.ok(p.hp<100&&p.hp>0);
  assert.ok(distance(p,q)>1.1);
  stand(p,v);assert.notEqual(action(g,p)?.type,'seat');
  stand(p,g.sites[0]);interact(g,p);input(g,p,{service:true});
  assert.equal(v.hp,100);assert.ok(!v.wreck);
});

test('increased woodlands and hills leave property, railway yards and crops clear',()=>{
  assert.ok(trees.filter(a=>a.x>0&&a.z>0&&a.x<640&&a.z<640).length>1200);
  assert.ok(ground(10,110)>20&&ground(528,268)>7&&ground(11,422)>12);
  for(const t of trees)assert.ok(!buildings.some(q=>Math.abs(t.x-q.x)<q.w/2&&Math.abs(t.z-q.z)<q.d/2));
  for(const lot of lots)assert.equal(ground(lot.x,lot.z),0);
  for(const [x,z,w,d] of fields)for(let a=x;a<=x+w;a+=2)for(let b=z;b<=z+d;b+=2)assert.equal(ground(a,b),0);
});

test('streamed vehicle meshes have bounded draw counts, usable pivots and valid indices',()=>{
  for(const name of ['pickup','rig','boat','plane','tractor']){
    const parts=decodeFleet(Uint8Array.from(readFileSync('assets/field/fleet-'+name+'.bin')).buffer);
    assert.ok(parts.length<=3);
    assert.ok(parts.some(p=>p.r===0));
    if(name!=='boat')assert.ok(parts.some(p=>p.r>0));
    if(name==='plane')assert.ok(parts.some(p=>p.r<0));
    for(const {geo} of parts){
      assert.ok(geo.boundingSphere.radius<9&&geo.boundingSphere.radius>.02);
      assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
    }
    assert.ok(parts.reduce((s,t)=>s+t.geo.index.count/3,0)<26000);
  }
});

test('Lifeline works across teammates, requires a staffed hold, and unlocks the ferry only once',()=>{
  const g=county({density:25}),a=join(g,'Courier'),b=join(g,'Relief');
  g.herds=[];g.vehicles[0].hp=42;
  for(const i of [2,0,3,1,4]){
    if(i!==4)assert.equal(dispatch(g,4),null);
    const job=routes[i];
    stand(a,job.pickup);
    assert.equal(itinerary(g,a,i).job,i);
    assert.equal(action(g,a)?.type,'dispatch',job.pickup.name);
    interact(g,a);
    assert.equal(dispatch(g,i)?.name,job.target.name);
    assert.deepEqual(unpackCounty(server.countyPacket(g,b)).line,g.line);
    stand(b,job.target);b.hp=66;
    assert.equal(action(g,b)?.type,'dispatch',job.target.name);
    interact(g,b);
    if(job.seconds){
      stand(a,{x:280,z:200});stand(b,a);
      for(let n=0;n<10;n++)tick(g);
      assert.equal(g.line.held[i],0);
      stand(b,job.target);
      for(let n=0;n<job.seconds*20+2;n++)tick(g);
      assert.equal(g.line.held[i],job.seconds);
    }
    if(i===1)assert.equal(b.hp,100);
    if(i===2)assert.equal(g.vehicles[0].hp,100);
    assert.equal(dispatch(g,i),null);
    assert.notEqual(action(g,b)?.type,'dispatch');
  }
  assert.equal(g.line.done,31);assert.ok(g.line.sailed>0);
  assert.equal(g.stock,8+4*6+20);
  assert.equal(g.line.running|g.line.cargo,0);
  assert.equal(itinerary(g,a),null);
  const remote=unpackCounty(server.countyPacket(g,a)).line;
  assert.ok(Math.abs(remote.sailed-g.line.sailed)<.001);
  assert.deepEqual(remote,{...g.line,sailed:remote.sailed});
  assert.equal(county().line.done,0);
  for(const mode of ['rail','spans'])assert.equal(county({mode}).line,null);
});

test('county hits stagger and replicate before the third hit downs an ordinary walker',()=>{
  const g=county({density:25}),p=join(g,'Tester');
  g.herds=[];stand(p,{x:400,z:510});
  const e={id:1,x:400,z:504,y:0,speed:0,cool:0,gait:0,yaw:0,hp:3,kind:'walker',home:0};
  g.foes.push(e);
  for(let i=1;i<=3;i++){
    while(p.cool>0)input(g,p,{});
    input(g,p,{fire:true});
    assert.equal(e.hp,3-i);
    assert.equal(g.kills,+(i===3));assert.equal(p.lethal,i===3);
    if(i===1)assert.ok(unpackCounty(server.countyPacket(g,p)).foes[0].hurt>0);
  }
  assert.equal(g.foes.length,0);
});

test('spawned infected have different endurance and never start with a single hit point',()=>{
  for(const difficulty of [.5,1,2]){
    const g=county({difficulty,density:100});join(g,'Scout');
    for(let i=0;i<40;i++)tick(g);
    assert.ok(g.foes.length>=10);
    for(const e of g.foes){
      const base=e.kind==='runner'?2:e.id%5===0?4:3;
      assert.equal(e.hp,Math.max(2,Math.round(base*Math.sqrt(difficulty))));
    }
  }
});

test('supply stations have a location, a kit and room to stand on the right floor',()=>{
  assert.equal(caches.length,80);assert.equal(caches.filter(c=>c.station).length,32);
  for(const c of caches){
    assert.ok(c.area&&['tools','field','aid'].includes(c.kit));
    assert.ok(!blocked(c.x,c.y,c.z),JSON.stringify(c));
    for(const other of caches)if(c!==other)assert.ok(distance(c,other)>1.2||Math.abs(c.y-other.y)>2);
  }
});

test('a runner crossing the stride boundary on a low bandwidth tick does not walk backwards',()=>{
  const motion=countyMotion();
  const e={id:6,kind:'runner',x:0,y:0,z:0,yaw:0,speed:5.3,gait:.83};
  const g={time:0,foes:[e],players:[],vehicles:[]};
  motion.sample(g,0);g.time=.2;e.x=1.06;e.gait=.35;motion.sample(g,200);
  assert.ok(Math.abs(motion.pose(6,300).gait-.09)<.001);
});

test('the launch clears the boarding ramp and cannot reverse through the pier',()=>{
  const g=county(),p=join(g,'Captain'),v=g.vehicles.find(v=>v.kind==='boat');
  g.herds=[];
  stand(p,{x:v.x,z:325,y:.25});interact(g,p);
  assert.equal(g.vehicles[p.seat],v);
  for(let n=0;n<50;n++)input(g,p,{f:-1});
  assert.ok(v.z>=330.7);
  for(let n=0;n<10;n++)input(g,p,{f:1});
  assert.ok(v.speed>0);
});
