import {signalLights} from 'tide/lantern-view.js';
import {contactMaterial,scanGeometry} from 'tide/field-props.js';
import {atmosphere,environmentLight} from 'tide/field-light.js';
import {rainfall,assetRevision,fieldMap,fieldMaterial,scalableSurfaces} from 'tide/field-materials.js';
import {fieldVehicle,motorEffects} from 'tide/field-fleet.js';
import {vehicleBody} from 'tide/county-vehicles.js';
import {countyMotion} from 'tide/county-motion.js';
import {wallMask} from 'tide/county-batches.js';
import {countyBackdrop,countySky,countyShadows} from 'tide/county-cache.js';
import {missionArt} from 'tide/county-districts.js';
import {createChorus} from 'tide/chorus.js';
import * as T from 'three';
import {createActor} from 'tide/actors.js';
import {createCrowd} from 'tide/crowd-render.js';
import {createGear} from 'tide/gear.js';
import {batch,buildWorld} from 'tide/county-scenery.js';
import {ground,blocked,caches,distance,places,clamp,stairs,buildings,walls} from 'tide/county-land.js';
import {flying} from 'tide/county-sim.js';
import {sound,playInfected} from 'tide/audio.js';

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
  const fine=fieldVehicle(kind)??vehicleBody(kind);root.add(fine.root);
  if(fine.rotor){root.remove(rotor);rotor=fine.rotor}
  if(fine.paint&&turret){
    const mount=kind==='pickup'?1.24:0;
    turret.position.set(0,kind==='pickup'?2.29:2.99,mount);
    turret.scale.setScalar(.62);
    const frame=batch(turret);
    frame.part('round',0,kind==='pickup'?-1.16:-.61,0,.52,kind==='pickup'?2.19:1.36,.52,slate);
    frame.part('round',0,-.55,0,1.32,.16,1.32,0x434e56);
    frame.finish();
  }
  return {root,rotor,turret,coarse,fine};
}
function marker(parent,build){
  const root=new T.Group(),b=batch(root);build(b);b.finish();parent.add(root);return root;
}
// All collectible supplies share one scanned crate mesh and two batches
// of fittings. Only compact the buffers when a cache enters or leaves range.
function provisions(moving){
  const geo=scanGeometry('crate'),size=geo.boundingBox.getSize(new T.Vector3());
  const crate=new T.InstancedMesh(geo,fieldMaterial('crate'),caches.length);
  const metal=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.54,metalness:.36}),caches.length*12);
  const lights=new T.InstancedMesh(metal.geometry,new T.MeshBasicMaterial({color:0x82ffbf}),caches.length*10);
  const groups=[crate,metal,lights],tmp=new T.Object3D();
  for(const o of groups){
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;
    o.castShadow=o.receiveShadow=o!==lights;
    moving.add(o);
  }
  const rows=caches.map(c=>{
    const y=(c.y??ground(c.x,c.z))+.022,parts=[];
    function add(mesh,x,h,z,w,t,d,color){
      tmp.position.set(c.x+x,y+h,c.z+z);tmp.scale.set(w,t,d);tmp.updateMatrix();
      parts.push([mesh,tmp.matrix.clone(),color!=null?new T.Color(color):null]);
    }
    add(crate,0,-geo.boundingBox.min.y*.84/size.y,0,1.38/size.x,.84/size.y,1/size.z,0xacc8ad);
    add(metal,0,.86,0,1.41,.065,1.03,teal);
    add(lights,0,.816,0,1.41,.047,1.03);
    for(const s of [-1,1]){
      add(metal,.46*s,.46,0,.079,.92,1.046,slate);
      add(metal,0,.67,s*.523,.28,.12,.035,black);
      if(c.station){
        add(metal,0,1.28,s*.529,.59,.59,.05,0x0a4537);
        add(lights,0,1.28,s*.56,.42,.12,.03);
        add(lights,0,1.28,s*.56,.12,.42,.03);
        add(metal,s*.67,1.28,0,.05,.59,.59,0x0a4537);
        add(lights,s*.7,1.28,0,.03,.12,.42);
        add(lights,s*.7,1.28,0,.03,.42,.12);
      }
    }
    if(c.station){
      add(metal,0,1.25,0,1.32,.64,.98,teal);
      add(metal,0,1.61,0,1.4,.1,1.03,slate);
      add(metal,-.6,2.05,0,.065,.85,.065,slate);
      add(lights,-.6,2.56,0,.15,.23,.15);
    }
    return {y,parts};
  });
  return (g,p,contact)=>{
    let changed=false;
    for(const [i,c] of caches.entries()){
      const a=rows[i],d=distance(p,c);
      const show=!(g.taken[i]>g.time)&&d<150;
      if(a.show!==show){changed=true;a.show=show}
      if(show&&d<36)contact(c.x,a.y,c.z,2.45,1.86,0);
    }
    if(changed){
      for(const o of groups)o.count=0;
      for(const a of rows)if(a.show)for(const [o,m,color] of a.parts){
        if(color)o.setColorAt(o.count,color);
        o.setMatrixAt(o.count++,m);
      }
      for(const o of groups){
        o.instanceMatrix.needsUpdate=true;
        if(o.instanceColor)o.instanceColor.needsUpdate=true;
      }
    }
    return changed;
  };
}
export function countyView(canvas,g,prefs){
  let quality=prefs.quality,lite=false;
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
  const sky=fieldMap('clouds');sky.colorSpace=T.NoColorSpace;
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
  const fumes=motorEffects(moving);
  const lamps=signalLights(moving);
  let signalMask=-1;
  const loot=provisions(moving);
  const shade=new T.Mesh(new T.PlaneGeometry(1.68,1.26),contactMaterial());
  const crowd=createCrowd(shade,['walker','runner']);crowd.select(moving,{});
  const actors=new Map(),closeFoes=new Map(),pools={walker:[],runner:[]},gear=createGear();gear.setWeapon('ripper',0,'standard','standard',prefs.finish);
  const sparks=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0xffaf38,transparent:true,opacity:.55}),96);
  const effects=[],tmp=new T.Object3D();
  moving.add(sparks);sparks.frustumCulled=false;
  const barrels=new T.InstancedMesh(scanGeometry('barrel'),fieldMaterial('barrel'),16);
  const contacts=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),contactMaterial(),144);
  barrels.castShadow=barrels.receiveShadow=true;
  for(const o of [barrels,contacts]){
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;
    moving.add(o);
  }
  function contact(x,y,z,w,d,rotation){
    if(contacts.count>=contacts.instanceMatrix.count)return;
    tmp.position.set(x,y+.052,z);tmp.scale.set(w,1,d);
    tmp.rotation.set(0,rotation,0);tmp.updateMatrix();contacts.setMatrixAt(contacts.count++,tmp.matrix);
  }
  countyShadows(scene);
  const refresh=()=>{backdrop.invalidate();shadowDirty=true};
  const integrate=atmosphere(scene,canvas,refresh);
  // Only the glass and painted panels need filtered reflections on the
  // lightweight path. Avoid PMREM sampling for each background prop.
  const hdr={environment:null},reflectors=new Set();
  scene.traverse(({material:m})=>{
    if(!m?.userData?.reflective)return;
    m.userData.probeIntensity??=m.envMapIntensity;
    reflectors.add(m);
  });
  function reflections(){
    scene.environment=lite?null:hdr.environment;
    for(const m of reflectors){
      m.envMap=lite?hdr.environment:null;
      m.needsUpdate=true;
    }
  }
  environmentLight(hdr,()=>{reflections();refresh()});
  const finishQuality=scalableSurfaces(scene,scanGeometry);
  // SwiftShader evaluates every material tap on CPU cores. Use the same
  // meshes and mapped finishes with a single specular lobe for the foreground.
  const foreground=[];
  gear.scene.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshStandardMaterial)return;
    const fast=new T.MeshPhongMaterial({
      color:m.color,map:m.map,vertexColors:m.vertexColors,side:m.side,
      shininess:Math.max(6,70*(1-m.roughness)),specular:new T.Color().setScalar(.025+.12*m.metalness),
      transparent:m.transparent,opacity:m.opacity,emissive:m.emissive,
      emissiveIntensity:m.emissiveIntensity,emissiveMap:m.emissiveMap
    });
    foreground.push([o,m,fast]);
  });
  let surfaces=-1,solarTime=-1;
  const direction=new T.Vector3();
  const mission=missionArt(moving,g.mode,batch);
  const chorus=createChorus(playInfected),fallen=[],works=[];
  const lure=marker(moving,({box})=>box(0,.35,0,.2,.7,.2,0xff5622,0,0,0,'light'));
  function fortifications(g){
    lure.visible=!!g.lure;
    if(g.lure)lure.position.copy(g.lure);
    for(const [i,w] of g.works.entries()){
      const cache=works[i]??={};
      const a=cache[w.kind]??=marker(moving,({box,part})=>{
        if(w.kind==='sentry'){
          part('round',0,.94,0,.38,1.88,.38,slate);
          box(0,2,0,1.08,.72,1,teal);box(0,2.46,0,.56,.16,.48,gold,0,0,0,'light');
        }else{
          const boards=w.kind==='boards',width=boards?2.95:4.3;
          for(let j=0;j<5;j++)box(0,(boards?.95:.17)+j*.35,0,width,.3,.2,0x977354,0,0,j%2?.045:-.035,'timber');
          for(const s of [-1,1])box(s*width*.4,boards?1.75:.86,.15,.17,1.91,.19,slate);
        }
      });
      a.visible=true;a.position.copy(w);
    }
    for(const [i,pool] of works.entries())for(const [kind,obj] of Object.entries(pool))obj.visible=kind===g.works[i]?.kind;
  }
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
  const motion=countyMotion(),sampled={solo:true,sampled:true};
  let shadowAt=-1,last=null,hits=null,progress=-1,ratio=1;
  let forecast=0,predicted=0;
  function snapshot(g,now=performance.now()){
    if(!motion.sample(g,now))return;
    for(const a of g.events){
      if(a[3]<0){
        const [x,y,z,,id,yaw]=a;
        fallen.push({id,x,y,z,floor:y,yaw,kind:id%9?'walker':'runner',speed:0,gait:0,at:g.time});
        if(fallen.length>100)fallen.shift();
      }else if(effects.length<128){
        effects.push({a,t:0});
        if(a[3]===5.6&&cam.position.distanceToSquared(tmp.position.set(a[0],a[1],a[2]))<110**2)sound('explosion',.83);
      }
    }
  }
  // Co-op feedback is cosmetic only. The server counts all shots and hits.
  function predict(p,input){
    const now=performance.now();
    if(!input.fire||p.seat>=0||p.mount!=null||p.down||p.climb||p.reload||p.ammo<=predicted||now<forecast)return;
    if(!predicted&&p.cool>.05)return;
    forecast=now+145;predicted++;
    sound('ripper',.55);gear.fire();
  }
  function resize(scale=ratio){
    backdrop.invalidate();
    quality=prefs.quality;
    lite=!quality||quality===1&&software;
    finishQuality(lite);reflections();
    for(const [o,m,fast] of foreground)o.material=software&&lite?fast:m;
    // Software drivers emulate anisotropic texture taps on the CPU.
    // Retain mipmaps and all source textures, plus full filtering on High.
    if(software){
      for(const group of [world,gear.scene])group.traverse(o=>{
        const map=o.material?.map;
        if(!map?.isTexture)return;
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
    mission(g,p,dt);fortifications(g);
    chorus.update(dt,{phase:'wave',enemies:g.foes},{x:p.x,z:p.z,floor:p.y,yaw:-yaw,id:p.id});
    const v=g.vehicles[p.seat],alt=p.y-ground(p.x,p.z),plane=flying(v);
    if(lastSeat!==p.seat||goal.x!==p.x||goal.y!==p.y||goal.z!==p.z)moved(g,p);
    const phase=clamp((performance.now()-movedAt)/50,0,1);
    smooth.lerpVectors(origin,goal,phase);
    if(v){
      heading=v.yaw-steering*(1-phase);
      yaw+=heading-v.yaw;
    }
    const distanceLimit=prefs.visibility||(lite&&software?145:lite?200:[200,320,500,800][quality]);
    const horizon=T.MathUtils.smoothstep(alt,5,60);
    const range=T.MathUtils.lerp(distanceLimit,Math.max(distanceLimit,plane?1320:1050),horizon);
    const day=clamp(Math.min((g.time%720+45)/45,(510-g.time%720)/60),0,1)+clamp((g.time%720-666)/54,0,1);
    // Keep the existing 12-minute cycle. Update the cached light field
    // in small time steps so a stationary view still reuses static depth.
    const t=Math.floor(g.time/(lite?8:3))*(lite?8:3);
    const angle=(t%720+65)*Math.PI/560;
    const elevation=.16+.84*Math.max(0,Math.sin(angle));
    const storm=clamp(Math.min((g.time%360-190)/30,(302-g.time%360)/30),0,1);
    direction.set(-Math.cos(angle),elevation,.49).normalize();
    ridge.material.color.setRGB(.76,.81,.89).multiplyScalar(.12+day*.9);
    sun.intensity=(.27+day*(2.04+1.48*elevation))*(1-.78*storm);
    light.intensity=.32+day*(scene.environment?.34:1.06);
    sun.color.setRGB(1,.58+.34*elevation,.35+.5*elevation).lerp(dim,1-day);
    scene.environmentIntensity=(.075+.44*day)*(1-.45*storm);
    for(const m of reflectors)m.envMapIntensity=lite?scene.environmentIntensity:m.userData.probeIntensity;
    scene.backgroundIntensity=(.057+day*.95)*(1-.61*storm);
    scene.fog.color.copy(dim).lerp(bright,day*(1-storm*.37));
    ridge.userData.haze.value.copy(scene.fog.color).convertLinearToSRGB();
    skyLight(scene.backgroundIntensity,direction,storm,t);
    rainfall(storm);integrate(direction,day,quality);
    if(solarTime!==t||surfaces!==assetRevision()){
      solarTime=t;surfaces=assetRevision();shadowDirty=true;
    }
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
    // Leave headroom around the player when repositioning the shadow map.
    if(shadowAnchor.distanceToSquared(goal)>64||shadowDirty){
      shadowAnchor.copy(goal).floor();

      sun.position.copy(shadowAnchor).addScaledVector(direction,107);
      sun.target.position.copy(shadowAnchor);shadowDirty=true;
    }
    contacts.count=barrels.count=0;
    if(g.drums)for(let i=0;i<g.drums.length;i++){
      const d=motion.pose('d'+i,now);
      if(cam.position.distanceToSquared(d)>Math.min(far,115)**2)continue;
      tmp.position.set(d.x,d.y,d.z);tmp.rotation.set(0,d.yaw,0);tmp.scale.setScalar(1);
      tmp.updateMatrix();barrels.setMatrixAt(barrels.count++,tmp.matrix);
      contact(d.x,ground(d.x,d.z),d.z,1.25,1.25,0);
      const body=g.drums[i];
      if(body.vx||body.vz||body.vy)shadowDirty=true;
    }
    barrels.instanceMatrix.needsUpdate=true;
    const self=fleet[p.seat];
    for(const [i,a] of fleet.entries()){
      const vehicle=g.vehicles[i];
      const pos=a.root.position;
      const location=a===self?vehicle:motion.pose('v'+i,now);
      if(a===self)pos.copy(smooth);else pos.copy(location);
      if(vehicle.kind!=='boat'&&pos.y<ground(pos.x,pos.z)+.18)pos.y+=.07;
      a.root.visible=a===self||pos.distanceToSquared(cam.position)<(far+14)**2;
      const close=a===self||pos.distanceToSquared(cam.position)<(a.fine.paint?155:88)**2;
      if(a.fine.paint)a.fine.paint.color.setScalar(vehicle.wreck?.12:1);
      if(a.turret)a.turret.visible=!vehicle.wreck;
      if(a.rotor)a.rotor.visible=!vehicle.wreck;
      a.coarse.visible=!close;a.fine.root.visible=close;
      if(close&&location.speed&&a.fine.spin)a.fine.spin(dt*location.speed);
      const bearing=a===self?heading:location.yaw;
      const turn=(bearing-(a.heading??bearing))/Math.max(.01,dt);
      const bank=flying(vehicle)&&location.y>ground(pos.x,pos.z)+1?-.29:0;
      a.root.rotation.set(0,-bearing,T.MathUtils.damp(a.root.rotation.z,bank*clamp(turn,-1,1),5,dt),'YXZ');
      if(!flying(vehicle)&&vehicle.kind!=='boat'&&close){
        const x=Math.sin(bearing),z=-Math.cos(bearing);
        const slope=(u,w)=>Math.atan2(ground(pos.x+u,pos.z+w)-ground(pos.x-u,pos.z-w),2);
        a.root.rotation.x=slope(x,z);a.root.rotation.z=slope(-z,x);
      }
      a.heading=bearing;
      if(close&&pos.y-ground(pos.x,pos.z)<.4&&vehicle.kind!=='boat'){
        const size=vehicle.kind==='atv'?.54:vehicle.kind==='bus'?1.28:1;
        contact(pos.x,ground(pos.x,pos.z)+.082,pos.z,5.66*size,9.15*size,-bearing);
        const sin=Math.sin(bearing),cos=Math.cos(bearing);
        for(const w of a.fine.axles){
          const x=pos.x+w.x*cos-w.z*sin,z=pos.z+w.x*sin+w.z*cos;
          contact(x,ground(x,z)+.085,z,2.14*w.r,2.96*w.r,-bearing);
        }
      }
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
    if(signalMask!==g.signal.mask){signalMask=g.signal.mask;backdrop.invalidate()}
    lamps(g.signal,g.time,cam.position);
    if(loot(g,p,contact))shadowDirty=true;
    fumes(g,cam,fleet,now*.001);
    let shadow=null;
    if(renderer.shadowMap.enabled&&shadowDirty&&(shadowAt<0||g.time-shadowAt>=.16)){
      sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun);
      shadow=sun.shadow.getFrustum();
      renderer.shadowMap.needsUpdate=true;shadowAt=g.time;shadowDirty=false;
    }
    mask.update(cam.position);
    const flowing=woods(cam.position,far,frustum,shadow,mask,day,g.time,lite,g.signal.mask);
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
        const a=createActor('player',q.character??q.slot);actors.set(q.id,a);moving.add(a.root);
      }
      const a=actors.get(q.id);
      a.root.visible=true;
      const pos=a.root.position.copy(pose);
      contact(pos.x,pos.y+.05,pos.z,1.56,1.02,0);
      // Use the same rig, textures and bones at both distances.
      const focus=Math.max(4,canvas.height*(quality>1?.012:.006)*cam.projectionMatrix.elements[5]);
      a.setFar(pos.distanceToSquared(cam.position)>focus*focus);
      a.root.rotation.y=q.bot?pose.yaw:PI-pose.yaw;
      a.update(dt,g.time,q.speed,0,0,q.down?1:0);
    }
    for(const [id,a] of actors)if(id!==-1&&!g.players.some(q=>q.id===id)){moving.remove(a.root);a.dispose();actors.delete(id)}
    contacts.instanceMatrix.needsUpdate=true;
    // Keep the closest infected on full skeletons. Give a rig to the
    // same ID until it leaves the near band, then recycle it by species.
    const near=lite?10:17,limit=lite?9:quality>1?28:17;
    for(const a of closeFoes.values())a.root.visible=false;
    crowd.begin();
    const rangeSq=Math.min(300,far)**2;
    for(const foe of g.foes){
      const e=motion.pose(foe.id,now);
      const d=(e.x-p.x)**2+(e.z-p.z)**2+(p.y-e.y)**2;
      if(d>=rangeSq||!visible(e.x,e.y,e.z))continue;
      let a=closeFoes.get(e.id);
      if(d<(a?near+3:near)**2&&(a||closeFoes.size<limit)){
        if(!a){
          a=pools[e.kind].pop()??createActor(e.kind,e.id);
          a.kind=e.kind;a.root.rotation.y=e.yaw;
          if(!a.root.parent){
            moving.add(a.root);
            const skin=a.root.children[0];skin.castShadow=skin.receiveShadow=true;
            skin.frustumCulled=false;
          }
          closeFoes.set(e.id,a);
        }
        a.root.visible=true;
        const pos=a.root.position;
        pos.set(e.x,e.y+.065,e.z);
        const turn=e.yaw-a.root.rotation.y;
        a.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-13*dt));
        a.update(dt,g.time,e.speed,e.attack,0,0,0,0,e.gait);
        contact(pos.x,pos.y,pos.z,1.63,1.14,a.root.rotation.y);
        // Directional contact stretches away from the same sun as the trees.
        contact(pos.x-direction.x*.39,pos.y,pos.z-direction.z*.39,1.12,2.08,Math.atan2(direction.x,direction.z));
        if(!lite&&g.time-shadowAt>.16)shadowDirty=true;
      }else crowd.add(e,sampled,dt);
    }
    for(const [id,a] of closeFoes)if(!a.root.visible){closeFoes.delete(id);pools[a.kind].push(a)}
    contacts.instanceMatrix.needsUpdate=true;
    while(fallen.length&&g.time-fallen[0].at>3.2)fallen.shift();
    for(const e of fallen){
      if(!visible(e.x,e.y,e.z))continue;
      const age=g.time-e.at;
      e.fall=Math.min(1,age*1.9);
      e.floor=e.y+.23*e.fall-Math.max(0,age-2.5);
      crowd.add(e,sampled,dt);
    }
    crowd.finish();
    sparks.count=0;
    for(let i=effects.length-1;i>=0;i--){
      const fx=effects[i], [x,y,z,r]=fx.a,t=fx.t;fx.t+=dt;
      if(t>(r>1?.65:.08)){effects.splice(i,1);continue}
      if(sparks.count>=96)continue;
      tmp.position.set(x,y,z);tmp.rotation.set(0,0,0);
      if(r>1)tmp.scale.set(r*t*1.6,2,r*t*1.6);
      else tmp.scale.setScalar(Math.min(.115,r)*(1-t*12));
      tmp.updateMatrix();sparks.setMatrixAt(sparks.count++,tmp.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
    if(last!==null&&p.shots>last){
      if(v||p.shots-last>predicted){
        sound(plane?'explosion':v||p.mount!=null?'sentry':'ripper',.55);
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
    backdrop.draw(cam,vp,!!shadow||flowing);
    if(!v&&p.mount==null&&!p.down&&!p.climb&&!p.aboard){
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
    if(target)tag(target,target.name,'#ffcc83',target.signal?5.1:3,2000);
    for(const q of g.players)if(q!==p&&q.seat<0)tag(q,q.name,'#a1edda',2.4,60);
    if(p.seat>=0)return;
    for(const s of stairs){const a=p.y>s.points[0].y+2?s.points.at(-1):s.points[0];tag(a,s.label,'#ffcf93',2.2,55)}
    for(const v of g.vehicles)tag(v,names[v.kind],'#f5e6be',3.9,target?.signal?45:110);
  }
  // Software WebGL can bottleneck even an empty county. Report this on
  // the player's own device without collecting any graphics identifiers.
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const software=!!debug&&/swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  return {cam,render,quiet:chorus.reset,resize,labels,software,snapshot,predict,moved};
}
