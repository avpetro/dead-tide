import {vehicleBody} from 'tide/county-vehicles.js';
import {countyMotion} from 'tide/county-motion.js';
import {wallMask} from 'tide/county-batches.js';
import {countyBackdrop,countySky,countyShadows} from 'tide/county-cache.js';
import {horizonCrowd} from 'tide/county-crowd.js';
import * as T from 'three';
import {createActor} from 'tide/actors.js';
import {createCrowd} from 'tide/crowd-render.js';
import {createGear} from 'tide/gear.js';
import {batch,buildWorld} from 'tide/county-scenery.js';
import {ground,blocked,caches,distance,places,clamp,stairs,buildings,walls} from 'tide/county-land.js';
import {limit,flying} from 'tide/county-sim.js';
import {sound} from 'tide/audio.js';

const PI=Math.PI,slate=0x233744,black=0x191c22,glass=0x426675,gold=0xf6a42a,teal=0x145752,cream=0xffe6c3;
function vehicle(kind){
  const root=new T.Group(),coarse=new T.Group(),{box,part,finish,beam}=batch(coarse);
  root.add(coarse);
  let rotor,turret;
  const boat=kind==='boat',air=kind==='plane'||kind==='heli',truck=kind==='rig'||kind==='pickup';
  const color={pickup:gold,rig:0x45717a,atv:0xbd4027,plane:cream,heli:0xe66a28,bus:0xe7991d,tractor:0x477554,boat:teal,combine:0xcf592c}[kind];
  if(air){
    const plane=kind==='plane';
    box(0,1.27,0,1.55,1.3,3.65,color);box(0,1.98,-.64,1.52,.87,1.8,glass);
    box(0,1.21,2.96,.64,.69,4.3,color);box(0,1.77,4.86,.23,1.79,1.12,0xc63927);
    box(0,1.35,4.48,3.75,.12,1,color);
    if(plane){
      box(0,2.48,-.24,11.4,.22,1.65,color);
      for(const s of [-1,1]){
        box(s*5.54,2.48,-.24,.39,.25,1.69,0xb82a23);
        beam([s*.68,1,0],[s*4,2.4,0],.068,slate);
        part('round',s*1.04,.35,0,.72,.35,.72,black,0,0,PI/2);
        box(s*.78,1.29,-.2,.04,.18,3.51,0xcf3726);
      }
      part('round',0,1.46,-2,1.43,.48,1.43,0xaf3424,PI/2);
    }else{
      for(const s of [-1,1])box(s*.81,.21,0,.23,.28,3.82,slate);
      box(0,.52,0,1.8,.54,1.84,slate);box(0,2.55,0,.66,.76,1,black);
    }
    rotor=new T.Group();rotor.position.set(0,plane?1.46:2.96,plane?-2.3:0);
    const prop=batch(rotor);prop.box(0,0,0,plane?2.65:10.4,.1,.16,slate);prop.finish();root.add(rotor);
  }else if(boat){
    box(0,.41,0,2.82,1.1,6.5,teal);box(0,1,0,2.96,.26,6.67,cream);
    box(0,1.72,-.6,2.43,1.55,2.86,gold);
    box(0,1.98,-.6,2.46,.73,2.91,glass);box(0,2.64,-.6,2.65,.17,3.03,cream);
    for(const s of [-1,1])for(let i=-2;i<3;i++)part('round',1.49*s,.76,i,.32,1,.32,black);
  }else{
    const bus=kind==='bus',atv=kind==='atv',length=bus?8:atv?2.5:5.5,w=atv?1.32:2.32;
    box(0,.7,0,w-.14,.49,length,black);box(0,1,0,w,.52,length,color);
    box(0,.81,-length/2,w+.17,.36,.28,slate);
    box(0,1.11,-length/2-.06,w*.48,.34,.12,black);
    if(!atv){
      const cab=bus?6.94:1.93;
      box(0,1.37,-.27,w,.37,cab,kind==='pickup'?teal:color);
      box(0,1.92,-.27,w-.2,.79,cab,glass);
      box(0,2.38,-.27,w,.18,cab+.22,color);
      for(const s of [-1,1]){
        for(let i=0;i<=Math.ceil(cab);i++)box(s*(w/2-.11),1.96,-.27-cab/2+cab*i/Math.ceil(cab),.16,.94,.11,slate);
        for(let i=0;i<3;i++)box(s*(w/2+.01),1.32,-.38+i*.21,.026,.37,.087,gold,-.42);
        if(!bus)box(s*(w/2-.08),1.4,1.7,.14,.48,2.09,color);
        box(s*.8,1.35,length/2,.29,.2,.09,0xff5529,0,0,0,'light');
      }
      if(!bus)box(0,1.35,length/2-.08,w,.42,.17,color);
    }else box(0,1.42,-.25,1,.2,.85,slate);
    for(const s of [-1,1]){
      box(s*w*.37,1.18,-length/2-.08,.32,.24,.12,0xffeaa7,0,0,0,'light');
      for(const z of (kind==='rig'?[-1.8,.55,1.95]:[-length*.325,length*.325])){
        const d=atv?.78:kind==='tractor'&&z>0?1.82:1.23;
        part('round',s*w/2,d/2,z,d,.46,d,black,0,0,PI/2);
        part('round',s*(w/2+.24),d/2,z,d*.57,.065,d*.57,slate,0,0,PI/2);
        part('round',s*(w/2+.29),d/2,z,d*.24,.065,d*.24,color,0,0,PI/2);
      }
    }
    if(kind==='combine'){
      box(0,1.87,1.62,2.7,1.92,2.3,color);
      box(0,.65,-3.52,6.2,.49,1.74,color);
      part('round',0,1.21,-3.66,1.1,6.17,1.1,slate,0,0,PI/2);
      for(let i=-3;i<=3;i++)part('round',i,1.21,-3.66,1.28,.17,1.28,gold,0,0,PI/2);
    }
    if(truck){
      part('round',0,2,1.59,.83,1.65,.83,slate);
      turret=new T.Group();turret.position.set(0,2.85,1.59);root.add(turret);
      const t=batch(turret);
      t.box(0,0,0,.96,.73,1.14,slate);
      t.box(0,.1,-1.16,.29,.31,1.68,black);
      for(const s of [-1,1])t.box(s*.49,.22,-.52,.56,.92,.24,teal,0,s*.32);
      t.box(0,.36,-1.24,.11,.08,1.5,gold);t.finish();
    }
  }
  finish();
  const fine=vehicleBody(kind);root.add(fine.root);
  return {root,rotor,turret,coarse,fine};
}
function marker(parent,build){
  const root=new T.Group(),b=batch(root);build(b);b.finish();parent.add(root);return root;
}
export function countyView(canvas,g,prefs){
  let quality=prefs.quality;
  const renderer=new T.WebGLRenderer({canvas,antialias:quality>1,powerPreference:'high-performance'});
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(73,1,.08,4300);
  renderer.autoClear=false;
  renderer.shadowMap.autoUpdate=false;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
  const light=new T.HemisphereLight(0xfff5e1,0x879da4,1.87),sun=new T.DirectionalLight(0xffdeae,2.17);
  scene.add(light,sun,sun.target);
  renderer.shadowMap.enabled=quality>0;renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=quality>0;
  Object.assign(sun.shadow.camera,{left:-49,right:49,top:49,bottom:-49,near:2,far:245});sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.025;sun.shadow.bias=-.00028;
  const sky=new T.TextureLoader().load(window.art.daylight);sky.colorSpace=T.SRGBColorSpace;
  scene.fog=new T.FogExp2(0xcad9d9,.0019);
  const world=new T.Group(),moving=new T.Group();
  scene.add(world,moving);
  const woods=buildWorld(world,renderer,sky),ridge=world.getObjectByName('County ridgeline');
  const skyLight=countySky(world,sky);
  const backdrop=countyBackdrop(renderer,scene,world,moving,sky);
  const rainPos=[];
  for(let i=0;i<850;i++){
    const x=(Math.random()-.5)*46,y=Math.random()*28,z=(Math.random()-.5)*46;
    rainPos.push(x,y,z,x+.12,y-.61,z);
  }
  const rainGeo=new T.BufferGeometry();
  rainGeo.setAttribute('position',new T.Float32BufferAttribute(rainPos,3));
  const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xc9e4ec,transparent:true,opacity:.24,depthWrite:false}));
  moving.add(rain);
  const fleet=g.vehicles.map(v=>{const a=vehicle(v.kind);moving.add(a.root);return a});
  const depots=places.map(({x,z})=>{
    const group=new T.Group();group.position.set(x,ground(x,z),z);moving.add(group);
    const flag=marker(group,({box})=>{
      box(-.44,4.41,0,2.24,1.24,.09,teal);
      for(let i=-1;i<=1;i++)box(-.44+i*.32,4.41,.07,.13,.9,.065,gold,0,0,-.34);
    });
    const sentry=marker(group,({box,part})=>{
      part('round',0,1.5,-1,.35,3,.35,slate);box(0,3.1,-1,1.3,.72,1,teal);
      box(0,3.24,-.2,.25,.23,1.4,slate);box(0,3.55,-1,.3,.15,.3,gold,0,0,0,'light');
    });
    const fort=marker(group,({box})=>{
      for(const s of [-1,1])for(let j=-2;j<=2;j++)box(s*3,.67,j*1.15,.52,1.52,1.1,teal);
      box(0,4,-.3,6.7,.29,5.5,slate);
    });
    const role=marker(group,({box})=>{
      box(1.85,1.6,.3,1.1,1.12,.14,cream,0,0,0,'light');
    });
    return {flag,sentry,fort,role};
  });
  const loot=caches.map(c=>{
    const a=marker(moving,({box})=>{
      box(0,.43,0,1.38,.86,1,teal);box(0,.88,0,1.46,.13,1.06,0x68eead,0,0,0,'light');
      for(const s of [-1,1])box(.43*s,.44,0,.093,.97,1.1,slate);
    });
    a.position.set(c.x,ground(c.x,c.z),c.z);return a;
  });
  const shade=new T.Mesh(new T.CircleGeometry(.54,8),new T.MeshBasicMaterial({color:0x231906,transparent:true,opacity:.28,depthWrite:false}));
  const crowd=createCrowd(shade,['walker','runner']);crowd.select(moving,{});
  const actors=new Map(),gear=createGear();gear.setWeapon('ripper');
  const sparks=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0xffaf38,transparent:true,opacity:.55}),96);
  const effects=[],tmp=new T.Object3D();
  moving.add(sparks);sparks.frustumCulled=false;
  countyShadows(scene);
  const distant=horizonCrowd(renderer,moving,limit);
  const smooth=new T.Vector3(),goal=new T.Vector3(),origin=new T.Vector3();
  // Local movement uses predicted physics positions. Only smooth chassis
  // steering here, keeping raw mouse rotation independent of the tick rate.
  let movedAt=0,heading=0,steering=0,lastHeading=0;
  function moved(g,p){
    const angle=g.vehicles[p.seat]?.yaw||0;
    origin.copy(goal);
    goal.set(p.x,p.y,p.z);
    if(lastSeat!==p.seat||origin.distanceToSquared(goal)>36){
      origin.copy(goal);smooth.copy(goal);heading=angle;steering=0;
    }else{
      steering=angle-lastHeading;
    }
    lastHeading=angle;movedAt=performance.now();lastSeat=p.seat;
  }
  const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1.7);
  const mask=wallMask(walls),box=new T.Box3();
  function visible(x,y,z){
    bounds.center.set(x,y+1,z);
    return frustum.intersectsSphere(bounds)&&!mask.hidden(bounds.getBoundingBox(box));
  }
  const shadowAnchor=new T.Vector3(0,-1000,0);
  let lastSeat=-2,shadowDirty=false,zoom=0;
  const eye=new T.Vector3(),dim=new T.Color(0x446382),bright=new T.Color(0xd5ddd7);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const motion=countyMotion(),nearby=[],sampled={solo:true,sampled:true};
  let shadowAt=-1,last=null,hits=null,progress=-1,ratio=1;
  let forecast=0,predicted=0;
  function snapshot(g,now=performance.now()){
    if(!motion.sample(g,now))return;
    for(const a of g.events)if(effects.length<128)effects.push({a,t:0});
  }
  // Co-op feedback is cosmetic only. The server counts all shots and hits.
  function predict(p,input){
    const now=performance.now();
    if(!input.fire||p.seat>=0||p.down||p.climb||p.reload||p.ammo<=predicted||now<forecast)return;
    if(!predicted&&p.cool>.05)return;
    forecast=now+145;predicted++;
    sound('ripper',.55);gear.fire();
  }
  function resize(scale=ratio){
    backdrop.invalidate();
    quality=prefs.quality;
    // Software drivers emulate anisotropic texture taps on the CPU.
    // Retain mipmaps and all source textures, plus full filtering on High.
    if(software){
      for(const group of [world,gear.scene])group.traverse(o=>{
        const map=o.material?.map;
        if(!map)return;
        map.userData.filterLevel??=map.anisotropy;
        const level=quality>1?map.userData.filterLevel:1;
        if(level!==map.anisotropy){map.anisotropy=level;map.needsUpdate=true}
      });
    }
    ratio=scale;
    renderer.shadowMap.type=quality>1?T.PCFShadowMap:T.PCFSoftShadowMap;
    const size=Math.min(renderer.capabilities.maxTextureSize,[512,1024,2048,4096][quality]);
    if(sun.shadow.mapSize.x!==size||sun.castShadow!==(quality>0)){
      sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.setScalar(size);
      renderer.shadowMap.enabled=sun.castShadow=quality>0;
      shadowDirty=true;shadowAt=-1;
    }
    const base=Math.min(devicePixelRatio,[.85,1,1.5,2][quality],
      Math.sqrt([880000,2073600,3600000,8294400][quality]/Math.max(1,innerWidth*innerHeight)),
      renderer.capabilities.maxTextureSize/Math.max(innerWidth,innerHeight,1));
    renderer.setDrawingBufferSize(innerWidth,innerHeight,base*scale);
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
  }
  function render(g,p,dt,yaw,pitch,aim){
    const now=performance.now();
    snapshot(g,now);
    const v=g.vehicles[p.seat],alt=p.y-ground(p.x,p.z),plane=flying(v);
    if(lastSeat!==p.seat||goal.x!==p.x||goal.y!==p.y||goal.z!==p.z)moved(g,p);
    const phase=clamp((performance.now()-movedAt)/50,0,1);
    smooth.lerpVectors(origin,goal,phase);
    if(v){
      heading=v.yaw-steering*(1-phase);
      yaw+=heading-v.yaw;
    }
    const distanceLimit=prefs.visibility||[200,320,500,800][quality];
    const horizon=T.MathUtils.smoothstep(alt,5,60);
    const range=T.MathUtils.lerp(distanceLimit,Math.max(distanceLimit,plane?1320:1050),horizon);
    const day=clamp(Math.min((g.time%720+45)/45,(510-g.time%720)/60),0,1)+clamp((g.time%720-666)/54,0,1);
    ridge.material.color.setScalar(.14+day*.86);sun.intensity=.45+day*2.45;light.intensity=.92+day*.94;
    scene.backgroundIntensity=.065+day*.95;scene.fog.color.copy(dim).lerp(bright,day);

    const storm=clamp(Math.min((g.time%360-190)/30,(302-g.time%360)/30),0,1);
    sun.intensity*=1-.7*storm;scene.backgroundIntensity*=1-.61*storm;
    skyLight.value=scene.backgroundIntensity;
    const far=range/(1+storm*1.55);
    scene.fog.density=2.62/far;
    rain.visible=storm>.05&&!buildings.some(a=>a.open&&Math.abs(a.x-p.x)<a.w/2&&Math.abs(a.z-p.z)<a.d/2&&p.y<a.h);
    rain.material.opacity=storm*.3;rain.position.set(p.x,p.y+7-(g.time*17)%14,p.z);
    const seat=v?plane?15:v.kind==='bus'?13:v.kind==='atv'?8.5:11.5:0;
    const target=aim&&!v&&!p.reload&&!p.down?1:0;
    zoom=T.MathUtils.damp(zoom,target,22,dt);
    if(Math.abs(zoom-target)<.002)zoom=target;
    const pose=zoom;
    const height=v?2.15:p.down?.58:1.62;
    eye.copy(smooth);eye.y+=height;
    if(v){
      let len=seat;
      const angle=clamp(pitch-(plane?.27:.39),-1.36,-.21);
      for(let k=1;k<seat;k++){
        const x=p.x-Math.sin(yaw)*k,z=p.z+Math.cos(yaw)*k;
        if(blocked(x,eye.y-k*Math.sin(angle),z,.1)){len=k-.45;break}
      }
      cam.position.set(eye.x-Math.sin(yaw)*len*Math.cos(angle),Math.max(eye.y+1,eye.y-len*Math.sin(angle)),eye.z+Math.cos(yaw)*len*Math.cos(angle));
      cam.lookAt(eye.x+Math.sin(yaw)*25,eye.y+Math.tan(pitch)*25,eye.z-Math.cos(yaw)*25);
    }else{
      cam.position.copy(eye);
      cam.rotation.set(pitch,-yaw,0,'YXZ');
    }
    const fov=plane?prefs.cameraFov+6:prefs.cameraFov*(1-26/73*pose);
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
    cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    // The sun direction is fixed. A stationary world keeps the same depth
    // map through day/night and changes of camera angle. Leave headroom
    // around the player so crossing a metre boundary never causes a redraw.
    if(shadowAnchor.distanceToSquared(goal)>64){
      shadowAnchor.copy(goal).floor();
      sun.position.copy(shadowAnchor);sun.position.x-=45;sun.position.y+=72;sun.position.z+=42;
      sun.target.position.copy(shadowAnchor);shadowDirty=true;
    }
    const self=fleet[p.seat];
    for(const [i,a] of fleet.entries()){
      const vehicle=g.vehicles[i];
      const pos=a.root.position;
      const location=a===self?vehicle:motion.pose('v'+i,now);
      if(a===self)pos.copy(smooth);else pos.copy(location);
      a.root.visible=a===self||pos.distanceToSquared(cam.position)<(far+14)**2;
      const close=a===self||pos.distanceToSquared(cam.position)<64**2;
      a.coarse.visible=!close;a.fine.root.visible=close;
      if(close&&location.speed&&a.fine.spin)a.fine.spin(dt*location.speed);
      const bearing=a===self?heading:location.yaw;
      const turn=(bearing-(a.heading??bearing))/Math.max(.01,dt);
      const bank=flying(vehicle)&&location.y>ground(pos.x,pos.z)+1?-.29:0;
      a.root.rotation.set(0,-bearing,T.MathUtils.damp(a.root.rotation.z,bank*clamp(turn,-1,1),5,dt),'YXZ');
      a.heading=bearing;
      if((vehicle.driver||a.moving)&&pos.distanceToSquared(goal)<100**2)shadowDirty=true;
      a.moving=!!vehicle.driver;
      if(a.rotor&&vehicle.driver)a.rotor.rotation[vehicle.kind==='heli'?'y':'z']+=dt*32;
      if(a.turret)a.turret.rotation.y=bearing-(self===a?yaw:g.players.find(b=>b.id===vehicle.driver)?.yaw??vehicle.yaw);
    }
    for(const [i,a] of depots.entries()){
      const n=g.sites[i].level;
      if(a.level!==n||a.service!==g.sites[i].role){shadowDirty=true;a.level=n}
      a.flag.parent.visible=distance(p,g.sites[i])<far;
      a.flag.visible=n>0;a.sentry.visible=n>1;a.fort.visible=n>2;
      const service=g.sites[i].role;
      a.role.visible=n>0&&!!service;
      if(a.service!==service){
        a.service=service;
        const panel=a.role.children[0];panel.setColorAt(0,new T.Color([cream,0x88ffaf,0x62d4ff,gold][service]));panel.instanceColor.needsUpdate=true;
      }
    }
    loot.forEach((a,i)=>{
      const visible=!(g.taken[i]>g.time)&&distance(p,caches[i])<150;
      if(a.visible!==visible){shadowDirty=true;a.visible=visible}
    });
    let shadow=null;
    if(renderer.shadowMap.enabled&&shadowDirty&&(shadowAt<0||g.time-shadowAt>=.16)){
      sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun);
      shadow=sun.shadow.getFrustum();
      renderer.shadowMap.needsUpdate=true;shadowAt=g.time;shadowDirty=false;
    }
    mask.update(cam.position);
    woods(cam.position,far,frustum,shadow,mask,day);
    for(const a of actors.values())a.root.visible=false;
    if(g.rescue&&!actors.has(-1)){
      const a=createActor('player',4);actors.set(-1,a);moving.add(a.root);
    }
    if(g.rescue){
      const a=actors.get(-1);a.root.visible=true;
      a.root.position.set(g.rescue.x,g.rescue.y,g.rescue.z);
      a.root.rotation.y=Math.atan2(p.x-g.rescue.x,p.z-g.rescue.z);
      a.update(dt,g.time);
    }
    for(const q of g.players){
      if(q.id===p.id||q.seat>=0||distance(p,q)>Math.min(230,far))continue;
      const pose=motion.pose('p'+q.id,now);
      if(!visible(pose.x,pose.y,pose.z)||cam.position.distanceToSquared(bounds.center)<1.2)continue;
      if(!actors.has(q.id)){
        const a=createActor('player',q.id);actors.set(q.id,a);moving.add(a.root);
      }
      const a=actors.get(q.id);
      a.root.visible=true;
      const pos=a.root.position.copy(pose);
      // Use the same rig, textures and bones at both distances.
      const focus=Math.max(4,canvas.height*(quality>1?.012:.006)*cam.projectionMatrix.elements[5]);
      a.setFar(pos.distanceToSquared(cam.position)>focus*focus);
      a.root.rotation.y=q.bot?pose.yaw:PI-pose.yaw;
      a.update(dt,g.time,q.speed,0,0,q.down?1:0);
    }
    for(const [id,a] of actors)if(id!==-1&&!g.players.some(q=>q.id===id)){moving.remove(a.root);a.dispose();actors.delete(id)}
    crowd.begin();distant.begin(day);
    const detail=ratio<.78||quality===0?16:quality>1?39:27;
    const budget=detail*2,rangeSq=Math.min(320,far)**2;
    nearby.length=0;
    for(const foe of g.foes){
      const e=motion.pose(foe.id,now);
      const r=(e.x-p.x)**2+(e.z-p.z)**2+(p.y-e.y)**2;
      if(r>rangeSq||!visible(e.x,e.y,e.z))continue;
      if(r>detail*detail)distant.add(e,p);
      else{e.dist=r;nearby.push(e)}
    }
    if(nearby.length>budget)nearby.sort((a,b)=>a.dist-b.dist);
    for(let i=0;i<nearby.length;i++){
      if(i<budget)crowd.add(nearby[i],sampled,dt);
      else distant.add(nearby[i],p);
    }
    crowd.finish();distant.finish();
    sparks.count=0;
    for(let i=effects.length-1;i>=0;i--){
      const fx=effects[i], [x,y,z,r,ax,ay,az]=fx.a,t=fx.t;fx.t+=dt;
      if(t>(r>1?.65:.19)){effects.splice(i,1);continue}
      if(sparks.count>=96)continue;
      tmp.position.set(x,y,z);tmp.rotation.set(0,0,0);
      if(ax!=null){
        tmp.position.lerp(eye.set(ax,ay,az),.5);tmp.lookAt(ax,ay,az);
        tmp.scale.set(.036,.036,Math.hypot(ax-x,ay-y,az-z)/2);
      }else if(r>1)tmp.scale.set(r*t*1.6,2,r*t*1.6);
      else tmp.scale.setScalar(r*(1-t*4));
      tmp.updateMatrix();sparks.setMatrixAt(sparks.count++,tmp.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
    if(last!==null&&p.shots>last){
      if(v||p.shots-last>predicted){
        sound(plane?'explosion':v?'sentry':'ripper',.55);
        if(!v)gear.fire();
      }
      predicted=Math.max(0,predicted-(p.shots-last));
    }
    if(now>forecast+400||v||p.reload)predicted=0;
    last=p.shots;
    if(hits!==null&&p.kills>hits)sound('hit',.35);
    hits=p.kills;
    if(progress<=0&&p.reload>0)sound('load',.5);
    progress=p.reload;
    backdrop.draw(cam,vp,!!shadow);
    if(!v&&!p.down&&!p.climb){
      gear.update(dt,{time:g.time,motion:reduced.matches?0:prefs.cameraMotion*(prefs.steady?.25:1),map:'ashfield',player:p,speed:p.speed,aspect:cam.aspect,aim:pose,sprint:p.speed>6,reload:p.reload?1-p.reload/1.5:0});
      renderer.clearDepth();
      renderer.render(gear.scene,gear.camera);
    }
  }
  function labels(g,p,target,canvas,names){
    if(canvas.width!==innerWidth||canvas.height!==innerHeight){canvas.width=innerWidth;canvas.height=innerHeight}
    const pen=canvas.getContext('2d'),point=new T.Vector3(),occupied=[];
    pen.clearRect(0,0,canvas.width,canvas.height);
    pen.font='15px Cond';pen.textAlign='center';
    function tag(a,name,color,h,max){
      const d=distance(a,p);if(d<4||d>max)return;
      point.set(a.x,(a.y??ground(a.x,a.z))+h,a.z).project(cam);
      const x=(1+point.x)*.5*innerWidth,y=(1-point.y)*.5*innerHeight;
      if(point.z>1||point.z<0||x<70||x>innerWidth-70||y<101||y>innerHeight-125)return;
      if(occupied.some(([i,j])=>Math.abs(x-i)<137&&Math.abs(y-j)<29))return;
      occupied.push([x,y]);
      const text=name+' · '+Math.round(d)+' m',w=pen.measureText(text).width;
      pen.fillStyle='#061416d6';pen.fillRect(x-w/2-7,y-17,w+14,23);
      pen.fillStyle=color;pen.fillText(text,x,y);pen.fillRect(x-2,y+8,4,4);
    }
    if(g.rescue)tag(g.rescue,'Rescue','#ffb783',2.4,115);
    if(target)tag(target,target.name,'#ffcc83',3,2000);
    for(const q of g.players)if(q!==p&&q.seat<0)tag(q,q.name,'#a1edda',2.4,60);
    if(p.seat>=0)return;
    for(const s of stairs){const a=p.y>s.points[0].y+2?s.points.at(-1):s.points[0];tag(a,s.label,'#ffcf93',2.2,55)}
    for(const v of g.vehicles)tag(v,names[v.kind],'#f5e6be',3.9,110);
  }
  // Software WebGL can bottleneck even an empty county. Report this on
  // the player's own device without collecting any graphics identifiers.
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const software=!!debug&&/swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  return {cam,render,resize,labels,software,snapshot,predict,moved};
}
