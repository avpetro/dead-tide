import {environmentLight} from 'tide/field-light.js';
import {swimDepth,aimHeight} from 'tide/moat.js';
import {makeSwimFX} from 'tide/swim-fx.js';
import {drawTapes} from 'tide/tapes-art.js';
import {drawDefense} from 'tide/defense-ui.js';
import {makePosts} from 'tide/post-fx.js';
import {ChestRig,cameraFov} from 'tide/chest-rig.js';
import {activeEmote} from 'tide/emote-cards.js';
import {drawEmotes} from 'tide/emotes.js';
import {availableObjectives} from 'tide/operations.js';
import {buildCrossroads} from 'tide/crossroads.js';
import {activeFinish,createFinishFX,projectFlash} from 'tide/finish-fx.js';
import {playSurface} from 'tide/audio.js';
import {createInfectedFX,ruptureColor} from 'tide/infected-fx.js';
import {createImpacts} from 'tide/impact-marks.js';
import {buildEffects} from 'tide/effects.js';
import {remotePose} from 'tide/remote-motion.js';
import {district} from 'tide/ruins.js';
import {buildDemolition} from 'tide/demolition.js';
import {buildWire} from 'tide/razor.js';
import {buildVendor} from 'tide/vendor.js';
import {storeFor} from 'tide/stores.js';
import {supplyWaypoint} from 'tide/station-guide.js';
import {buildEntrances} from 'tide/entrances.js';
import {createField} from 'tide/field.js';
import {createCameraPass,projectLens,lensFov,pinView} from 'tide/camera.js';
import {createSquadMarkers} from 'tide/squad-markers.js';
import {placeCases} from 'tide/evidence.js';
import {buildBelow} from 'tide/subway.js';
import {baseFov,sightView,createLens,effectiveZoom} from 'tide/optics.js';
import * as T from 'three';
import {createActor,prepareActors} from 'tide/actors.js';
import {createCrowd} from 'tide/crowd-render.js';
import {createGear} from 'tide/gear.js';
import {contact,gift} from 'tide/yard.js';
import {createWarden} from 'tide/warden.js';
import {buildStations} from 'tide/stations.js';
import {guns,prices,arenaFor,dist,clear,sameLevel,houseAt,stats,slamRadius,forgeCosts} from 'tide/shared.js';
const $=id=>document.getElementById(id);
const lerp=T.MathUtils.lerp;
// One draw for all visible status effects. The actors share skin materials,
// so tinting them directly would change the whole crowd on a single hit.
function createStatusEffects(){
  const pool=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({toneMapped:false}),420);
  pool.frustumCulled=pool.visible=false;
  pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const fleck=new T.Object3D(),fire=new T.Color(0xff4408),spark=new T.Color(0xffb633);
  const frost=new T.Color(0x42cbff),ice=new T.Color(0xd9fbff);
  function add(e,pos,t,far){
    const scale=e.kind==='warden'?2.4:e.kind==='brute'||e.kind==='canker'||e.kind==='blister'||e.kind==='wretch'?1.25:1;
    const count=far?4:9;
    for(let i=0;i<count&&pool.count<pool.instanceMatrix.count;i++){
      const hot=e.burning&&(!e.chilled||i%2===0);
      const phase=i*.618+(Number(e.id)||0)*.137;
      const u=(t*(hot?1.55:.78)+phase)%1;
      const angle=phase*5+t*(hot?1.4:-1.1),radius=scale*(.34+.1*u);
      const size=scale*(.46+.54*Math.sin(Math.PI*u))*(far?.055:.038);
      fleck.position.set(pos.x+radius*Math.cos(angle),pos.y+scale*(.38+1.6*(hot?u:1-u))*(1-.67*(e.swim||0)),pos.z+radius*Math.sin(angle));
      fleck.rotation.set(0,angle,hot?.24*Math.sin(angle):angle*1.8);
      fleck.scale.set(size,size*(hot?3.4:1.65),size);
      fleck.updateMatrix();
      pool.setMatrixAt(pool.count,fleck.matrix);
      pool.setColorAt(pool.count++,hot?(u<.56?fire:spark):(i%2?frost:ice));
    }
  }
  function finish(){
    pool.visible=pool.count>0;
    if(pool.visible)pool.instanceMatrix.needsUpdate=pool.instanceColor.needsUpdate=true;
  }
  return {pool,add,finish};
}
// Retain the prepared architecture across visits, but only the active map
// needs GPU shadow targets. At Ultra each sun alone covers 16M texels.
export function releaseShadows(scene){
  scene?.traverse(o=>{
    const shadow=o.shadow;
    if(!shadow?.map)return;
    shadow.map.dispose();shadow.map=null;
    shadow.mapPass?.dispose();shadow.mapPass=null;
    shadow.needsUpdate=true;
  });
}
// Three restores its own context first. Suspend the entire draw pass
// (including the offscreen targets) until that restoration is complete.
export function watchGraphics(canvas,restore,changed){
  let lost=false;
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    if(lost)return;
    lost=true;
    changed?.(true);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!lost)return;
    lost=false;
    restore();
    changed?.(false);
  });
  return ()=>lost;
}
export async function graphics(onGraphicsChange){
  await document.fonts.load('44px Anton');
  await prepareActors();
  const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:false,powerPreference:'high-performance',alpha:false});
  renderer.autoClear=false;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const lens=createLens(),pass=createCameraPass(T,renderer);
  const lost=watchGraphics(renderer.domElement,()=>{
    // Recover at the smallest memory budget for this session.
    renderer.setRenderTarget(null);
    setQuality(0);
  },suspended=>{
    if(suspended){
      // Retire these targets on the old context, before Three rebuilds it.
      pass.reset(true);yard?.releaseMirror?.();
      releaseShadows(scene);
    }
    onGraphicsChange?.(suspended);
  });
  const rig=new ChestRig();
  let curve=0,hall,pin=0;
  const cam=new T.PerspectiveCamera(baseFov,innerWidth/innerHeight,.052,290);
  const status=createStatusEffects(),infected=createInfectedFX();
  let crowd;
  const gear=createGear(),levels=new Map;
  let swims,scene,yard,arena,updateStations,updateCases,visibility,updateGates,updateField,updateVendor,updateDamage,updateWire,effects,postArt,gesture=0,castKind;
  const ring=new T.Group(),rings=[];
  for(const [inner,outer,opacity] of [[0,1,.09],[.977,1,.82],[.935,.948,.54],[.94,1,.92]]){
    const mesh=new T.Mesh(new T.RingGeometry(inner,outer,96),new T.MeshBasicMaterial({color:0xff4308,transparent:true,depthWrite:false,opacity,side:T.DoubleSide,toneMapped:false,blending:T.AdditiveBlending}));
    mesh.rotation.x=-Math.PI/2;mesh.renderOrder=8;rings.push(mesh);ring.add(mesh)
  }
  // Three objective sites may be offered together in Ashfield. Keep the
  // ground rings in the depth buffer's coordinate system so upper floors
  // and roofs correctly occlude objectives on lower ones.
  const zone=new T.Group(),areas=[];
  for(let i=0;i<3;i++){
    const target=new T.Group();
    for(const [r1,r2,opacity] of [[0,.97,.084],[.977,1,.88],[.921,.932,.61],[.871,.908,.98]]){
      const disc=new T.Mesh(new T.RingGeometry(r1,r2,96,1,Math.PI/2),new T.MeshBasicMaterial({color:0xffc551,transparent:true,opacity,depthWrite:false,toneMapped:false}));
      disc.rotation.x=-Math.PI/2;disc.renderOrder=5;target.add(disc);
    }
    areas.push(target);zone.add(target);
  }
  let listener=null;
  const impacts=createImpacts((material,point)=>playSurface(material,point,listener));
  const trails=createFinishFX();
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let fxMotion=1;
  const pulse=new T.PointLight(0xff5c0d,0,10,1.7);
  let shockLife=0,atImpact=false;
  function shockColor(strain){
    const color=ruptureColor(strain);
    for(const arc of rings)arc.material.color.setHex(color);
    pulse.color.setHex(color);
  }
  function select(map){
    if(arena&&arena.id===map)return;
    if(scene){reset();yard.releaseMirror?.();releaseShadows(scene)}
    arena=arenaFor(map);
    if(!levels.has(arena.id)){
      const area=new T.Scene();
      area.environmentIntensity=arena.id==='vesper'?.045:.14;
      environmentLight(area);
      const env=buildCrossroads(area,arena);
      const landmark=env.hall;
      const keep=arena.id==='fortress',noop=()=>{};
      const damage=keep?noop:buildDemolition(area,arena);
      const hideSurface=keep?noop:buildBelow(area,arena);
      const showGates=keep?noop:buildEntrances(area,arena);
      levels.set(arena.id,[area,env,buildStations(area,arena.blocks,arena.stations,arena.alarm,env.dressProp),keep?noop:placeCases(area,arena),hideSurface,landmark,showGates,createField(area,arena),buildVendor(area,arena),damage,buildWire(area,arena,env.dressProp),buildEffects(area),makePosts(area,arena)])
    }
    [scene,yard,updateStations,updateCases,visibility,hall,updateGates,updateField,updateVendor,updateDamage,updateWire,effects,postArt]=levels.get(arena.id);
    scene.add(flash,ring,pulse,zone,status.pool,impacts.root,trails.root,infected.root);ring.visible=false;
    crowd?.select(scene,yard);
    bakeShadows()
  }
  const actors=new Map,items=new Map,labels=new Map;
  const squad=createSquadMarkers($('tags'));
  const mask=new T.Vector3();
  let mode=1,scale=1,windowTime=0,frames=0,fast=0;
  function bakeShadows(){
    if(!scene||!mode)return;
    // Only static architecture casts into this texture. Actors use contact shadows.
    const target=Math.min(renderer.capabilities.maxTextureSize,[0,1536,2048,4096][mode]);
    scene.traverse(o=>{
      if(!o.isDirectionalLight||!o.castShadow||o.shadow.mapSize.x===target)return;
      o.shadow.map?.dispose();o.shadow.map=null;
      o.shadow.mapSize.setScalar(target);
      // Keep a soft penumbra in metres as the shadow resolution increases.
      o.shadow.radius=Math.max(1.15,target*.00071);
      o.shadow.needsUpdate=true;
    });
    renderer.shadowMap.needsUpdate=true;
  }
  function resize(){
    if(lost())return;
    // Cap the real pixel count as well as pixel ratio. A laptop on a
    // high-DPI monitor must not allocate a 6K HDR target by accident.
    const base=Math.min([.9,1.16,1.45,1.88][mode],Math.max(devicePixelRatio,[1,1,1.18,1.35][mode]),
      Math.sqrt([880000,2073600,3600000,8294400][mode]/Math.max(1,innerWidth*innerHeight)),
      renderer.capabilities.maxTextureSize/Math.max(innerWidth,innerHeight,1));
    renderer.setDrawingBufferSize(innerWidth,innerHeight,base*scale);
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
  }
  // Hysteresis avoids oscillating resolution when the GPU is at its budget.
  let prioritize=false,fixed=0;
  function pace(dt){
    if(fixed||(mode>=2&&!prioritize)||dt<=0)return;
    windowTime+=dt;frames++;
    if(windowTime<.72)return;
    const ms=1000*windowTime/frames,old=scale;windowTime=frames=0;
    fast=ms<17.8?fast+1:0;
    if(ms>22)scale=Math.max(.64,scale-(ms>32?.18:.09));
    else if(fast>=5){scale=Math.min(1,scale+.06);fast=0}
    if(old!==scale)resize();
  }
  addEventListener('resize',resize);resize();
  function setQuality(q,adaptive=false,resolution=0){
    const previous=mode;mode=[0,1,2,3].includes(q)?q:1;
    prioritize=adaptive;
    fixed=resolution;scale=fixed||1;fast=frames=windowTime=0;renderer.shadowMap.enabled=mode>0;
    if(previous!==mode){
      pass.reset(mode===0);yard?.releaseMirror?.();
      releaseShadows(scene);
      bakeShadows();
    }
    resize()
  }
  const flash=new T.PointLight(0xff8a30,0,7,1.8);
  let recoil=0,shake=0,ads=0,elapsed=0,activeGun,progress=0;
  let activeReload=null;
  const start=new T.Vector3(),tip=new T.Vector3(),to=[0,0,0];
  let localShot=null;
  function event(ev,p,players){
    listener=p;
    if(ev.type==='melee'&&ev.id===p.id&&!ev.alreadyPlayed){
      gear.slash(ev.hit);gesture=0;
      if(ev.hit)shake=Math.max(shake,.017);
    }
    if(ev.type==='postPulse'||ev.type==='storm'||ev.type==='assist'&&ev.post!=null)postArt?.cue(ev,trails,!fxMotion);
    if(ev.type==='postPulse'&&!ev.bell&&!ev.hit)impacts.confirm({point:[ev.x,ev.y,ev.z]},p);
    infected.event(ev,p);
    if(ev.type==='horror'){
      const d=dist(ev,p);
      if(ev.act==='burst'){
        // The ruptured body is replaced by airborne debris.
        const a=actors.get(ev.id);
        if(a){removeActor(a);actors.delete(ev.id)}
        if(d<12)shake=Math.max(shake,.042*(1-d/12));
      }else if(ev.prey===p.id&&(ev.act==='pin'||ev.act==='pull')){
        shake=Math.max(shake,.047);
      }
    }
    if(ev.id===p.id&&ev.type==='kill'&&!ev.assisted)shake=Math.max(shake,.007);
    if(ev.type==='cast'&&p.id===ev.id){gesture=.48;castKind=ev.kind}
    if(ev.type==='detonate'){
      effects?.explode(ev);
      const d=dist(p,ev);
      if(d<19)shake=Math.max(shake,.058*(1-d/19));
      if(d<29){atImpact=true;flash.position.set(ev.x,ev.floor+.36,ev.z);flash.color.setHex(0xff8635);flash.intensity=105}
    }
    if(ev.type==='assist'&&ev.post==null)updateField?.burst(ev.device,ev.point,trails);
    if(ev.type==='shock'||ev.type==='blast'){
      shockColor(ev.strain);shockLife=.43;ring.position.set(ev.x,(ev.floor||0)+.07,ev.z);
      pulse.position.copy(ring.position);pulse.position.y+=1.25;
      if(dist(p,ev)<12)shake=.055
    }
    if(ev.type==='shot'){
      const self=ev.id===p.id;
      const owner=self?p:players.find(q=>q.id===ev.id);
      if(self&&!ev.alreadyPlayed){
        gear.fire();atImpact=false;
        const comet=ev.gun==='rocket';
        recoil=comet?.052:ev.gun==='breaker'?.035:.016;
        flash.intensity=(comet?42:23)*(.25+.75*fxMotion);
        flash.color.setHex(comet?0xff773d:0xffae67);
      }
      // A local preview has no impact. Keep the confirmed impact, even if
      // the first-person animation has already played.
      if(ev.preview||!Array.isArray(ev.point))return;
      const end=ev.point;
      if(owner&&!self){
        const model=actors.get(owner.id)?.root;
        if(model?.visible)model.localToWorld(start.set(.112,1.37,.817));
        else start.set(owner.x,(owner.y||0)+(owner.floor||0)+1.37-.58*(owner.crouch||0),owner.z);
        trails.round(start,end);
      }else if(self)localShot=ev;
      impacts.confirm(ev,p);
      if(ev.hit&&!ev.surface)for(let i=0;i<(fxMotion?5:2);i++){
        for(let j=0;j<3;j++)to[j]=end[j]+(Math.random()-.5)*.6+(j===1?.13:0);
        trails.trace(end,to,0xa84c32,.095,.011);
      }
    }else if(ev.type==='hurt'&&ev.id===p.id)shake=.045;
    else if(ev.type==='land'&&ev.id===p.id)rig.land(Math.max(.5,-rig.vy/11));
  }
  function removeActor(a){
    scene.remove(a.root,a.shade);a.shade.geometry.dispose();a.shade.material.dispose();a.dispose?.()
  }
  function removeItem(g){scene.remove(g);g.children[0].material.map.dispose();for(const s of g.children)s.material.dispose()}
  function reset(){
    crowd?.reset();
    swims?.dispose();swims=null;
    gear.cancelSlash();impacts.reset();effects?.reset();infected.reset();gesture=0;updateField?.(0,{});
    status.pool.visible=false;
    squad.reset();
    activeReload=null;
    pass.reset();curve=pin=0;rig.reset();
    for(const a of actors.values())removeActor(a);actors.clear();
    localShot=null;postArt?.reset();trails.reset();listener=null;shockLife=0;flash.intensity=pulse.intensity=0;ring.visible=false;
    for(const g of items.values())removeItem(g);items.clear();
    for(const l of labels.values())l.remove();labels.clear();recoil=shake=ads=0;activeGun=null;progress=0;lens(0,0);
  }
  function label(key,x,y,z,txt,color){
    projectLens(mask.set(x,y,z).project(cam),curve);if(Math.abs(mask.x)>.98||Math.abs(mask.y)>.93||mask.z>1||mask.z<0)return;
    let d=labels.get(key);
    if(!d){d=document.createElement('div');labels.set(key,d);$('tags').append(d)}
    d.hidden=false;d.style.left=(50+mask.x*50)+'%';d.style.top=(50-mask.y*50)+'%';d.style.color=color;
    if(d.textContent!==txt)d.textContent=txt;
  }
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Sphere();
  function draw(dt,state,p,ctrl,solid){
    if(lost())return;
    select(state.map||'pier');
    if(rig.actor!==undefined&&rig.actor!==p.id){
      pin=ads=recoil=gesture=progress=shake=0;activeReload=null;activeGun=null;
      pass.reset();
    }
    visibility(p,ctrl,elapsed);
    pace(dt);const t=elapsed+=dt;
    const arena=district(state.map||'pier',state.ruins);
    const {stations}=arena;
    updateVendor(t,p);updateWire(t,state);
    shake=Math.max(shake,updateDamage(t,state,p,renderer)||0);
    const boss=state.enemies.find(e=>e.kind==='warden');
    const load=p.loadout.find(g=>g.id===p.gun),gun=stats(load);
    ring.visible=!!boss?.charge||shockLife>0;
    if(boss?.charge){
      shockColor(boss.strain);shockLife=0;
      ring.position.set(boss.x,(boss.floor||0)+.064,boss.z);ring.scale.setScalar(slamRadius);
      rings[3].scale.setScalar(boss.charge);rings[0].material.opacity=.06+.15*boss.charge;
      for(let i=1;i<4;i++)rings[i].material.opacity=ctrl.steady?.85:.76+.17*Math.sin(t*13);
      pulse.position.set(boss.x,(boss.floor||0)+1.25,boss.z);pulse.intensity=10+48*boss.charge;
    }else if(shockLife>0){
      shockLife=Math.max(0,shockLife-dt);
      const f=shockLife/.43;
      rings[3].scale.setScalar(1);ring.scale.setScalar(slamRadius*(1.04-f*.28));rings[0].material.opacity=.4*f;
      for(let i=1;i<4;i++)rings[i].material.opacity=f;
      pulse.intensity=f*95
    }else pulse.intensity=0;
    const guest=!!ctrl.observer||!state.solo&&!state.paused&&(state.dedicated||state.host!=null&&state.host!==p.id);
    const sprint=p.speed>6.8&&!p.vault;
    if(activeGun!==p.gun){if(activeGun)ads=Math.min(ads,.23);progress=recoil=0;activeGun=p.gun;activeReload=null}
    if(p.reload>0){
      const elapsed=Math.max(0,gun.reload-p.reload);
      if(guest){
        // Render between prediction ticks. Absorb small corrections without
        // replaying the start of the animation or changing the ammo timer.
        const seq=p.reloadSeq??0;
        if(seq!==activeReload){activeReload=seq;progress=elapsed}
        else{
          const rate=T.MathUtils.clamp(1+(elapsed-progress)*4,.65,1.25);
          progress=Math.min(gun.reload,Math.max(progress,elapsed,Math.min(progress+dt*rate,elapsed+.12)));
        }
      }else progress=progress===0?elapsed:Math.max(elapsed,Math.min(progress+dt,elapsed+.049));
    }else{progress=0;activeReload=null}
    const flip=activeEmote(p,state.age)==='flip';
    const captor=p.pinned&&state.enemies.find(e=>e.id===p.held&&e.act==='pin');
    if(captor)ads=0;
    const aiming=!gear.slashing()&&!captor&&p.post==null&&ctrl.aim&&p.hp>0&&!p.reload&&(!p.vault||p.vault.lift)&&!gesture&&!flip;
    // A finite transition aligns hands, field of view and input on the same frame.
    const zoom=effectiveZoom(gun.zoom,load.sight);
    const raise=zoom===4?.22:zoom===2?.19:p.gun==='tempest'?.21:.155;
    ads=T.MathUtils.clamp(ads+(aiming?dt/raise:-dt/.14),0,1);
    const pose=ads*ads*(3-2*ads);
    const view=sightView(gun,ads,load.sight);
    ctrl.lookScale=view.sensitivity*lerp(1,ctrl.adsSpeed||1,pose);
    const hideGear=lens(gun.zoom,ads,load.sight)||p.post!=null||!!captor;
    const body=rig.update(p,ctrl,dt,pose,view.zoom,shake,recoil);
    if(captor){
      const motion=reduced?.matches?0:body.motion;
      pin=motion?Math.min(1,pin+dt/.21):1;
      pinView(body,p,captor,pin*pin*(3-2*pin),motion,t,shake);
    }else pin=0;
    const hdr=mode!==0&&pass.available;
    const effect=hdr&&ctrl.bodyLens!==false?1:0;
    const field=cameraFov(ctrl.cameraFov||baseFov,view.zoom);
    curve=effect*(.082+.0007*(field-baseFov))*(1-pose);
    cam.userData.curve=curve;
    const fov=lensFov(field+3.25*body.rush*body.freedom,curve);
    if(Math.abs(cam.fov-fov)>.0001){cam.fov=fov;cam.updateProjectionMatrix()}
    cam.rotation.set(body.pitch,body.yaw,body.roll,'YXZ');
    cam.position.set(body.x,body.y,body.z);
    cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    if(!atImpact){flash.position.copy(cam.position);flash.position.addScaledVector(cam.getWorldDirection(mask),.62)}
    flash.intensity*=Math.exp(-19*dt);recoil*=Math.exp(-15*dt);shake*=Math.exp(-11*dt);
    for(const l of labels.values())l.hidden=true;
    effects.update(t,state,dt,label);
    status.pool.count=0;
    const busy=state.enemies.length>=24,crowded=state.enemies.length>=44;
    const group=state.options?.swarm&&crowded;
    if(state.options?.swarm&&!crowd){
      crowd=createCrowd(contact(1.6));
      crowd.select(scene,yard);
    }
    crowd?.begin(!!state.keep);
    const active=new Set;
    function actor(e,player){
      active.add(e.id);
      let a=actors.get(e.id);
      const y=(e.floor||0)+(e.y||0);
      const giant=e.kind==='warden';
      if(!player&&state.keep)e.swim=swimDepth(e);
      bounds.center.set(e.x,y+aimHeight(e,giant?2.2:1),e.z);
      bounds.radius=giant?4.5:e.kind==='wretch'?2.78:e.kind==='blister'?2.24:1.85;
      const visible=frustum.intersectsSphere(bounds);
      if(!a&&!visible)return;
      // Keep full rigs for nearby actors, special attacks, climbing and
      // shallow water. Batch distant walking and open-water strokes.
      if(group&&!player&&!e.climb&&(!e.swim||crowd.swimmer(e))&&!e.attack&&
        (e.kind==='walker'||e.kind==='runner'||e.kind==='sprinter'||e.kind==='brute')&&
        bounds.center.distanceToSquared(cam.position)>(a?144:100)*view.zoom*view.zoom){
        if(a){removeActor(a);actors.delete(e.id)}
        if(visible){
          const pos=crowd.add(e,state,dt,arena);
          if(e.burning||e.chilled)status.add(e,pos,t,true);
        }
        return;
      }
      if(!a){
        a=giant?createWarden(e.strain):createActor(player?'player':e.kind,player?(e.character??e.slot):e.id,e.bloom===true);
        a.dead=0;a.shade=contact(giant?4.6:e.kind==='blister'?2.4:e.kind==='brute'||e.kind==='canker'?2.1:1.6);
        a.root.position.set(e.x,y,e.z);a.root.rotation.y=e.yaw+(player?Math.PI:0);
        if(e.kind!=='warden')yard.dress?.(a.root);
        scene.add(a.root,a.shade);actors.set(e.id,a)
      }
      const pos=a.root.position,wasVisible=a.root.visible;
      a.root.visible=a.shade.visible=visible;
      if(!visible){a.remote=null;return}
      // Keep detailed faces and a full-rate gait when they fill the scope.
      const distance2=bounds.center.distanceToSquared(cam.position)/(view.zoom*view.zoom);
      const far=!player&&distance2>(crowded?(mode>=2?144:mode?81:49):mode>=2?(busy?400:1024):mode?(busy?142:185):88);
      a.setFar?.(far);
      const online=!state.solo&&!state.paused;
      const poseTime=online?remotePose(a,e,state,dt,arena):state.age;
      if(!online){
        const k=wasVisible?1-Math.exp(-24*dt):1;
        a.remote=null;
        pos.x=lerp(pos.x,e.x,k);pos.z=lerp(pos.z,e.z,k);pos.y=lerp(pos.y,y,k);
      }
      // The guest may already have crossed the bank between snapshots.
      // Attach the visual pose, splashes and status effects to the displayed
      // body. Hit tests independently use the host simulation's position.
      if(!player&&state.keep)e.swim=swimDepth(e,pos.x,pos.z);
      if(!player&&(e.burning||e.chilled))status.add(e,pos,t,far);
      // Show the survivor on their back, feet toward the Skitter. The
      // attacker's yaw is the same authoritative axis as the camera.
      const facing=player&&e.pinned?state.enemies.find(q=>q.id===e.held)?.yaw:undefined;
      const da=(facing??e.yaw)+(player?Math.PI:0)-a.root.rotation.y;
      const turn=a.remote?.snap?1:1-Math.exp(-(online?21:13)*dt);
      a.root.rotation.y+=Math.atan2(Math.sin(da),Math.cos(da))*turn;
      const climb=e.vault?.climb?e.vault.t/e.vault.len:e.climb||0;
      if(climb||e.act==='leap'||e.swim>.035)a.shade.visible=false;
      a.shade.position.set(pos.x,(e.floor||0)+.019,pos.z);
      a.dead=T.MathUtils.damp(a.dead,player&&e.hp<=0?1:0,5,dt);
      a.delta=(a.delta||0)+dt;
      const interval=crowded&&e.kind==='walker'?.075:busy||distance2>=576?.05:.033;
      if(!far||!wasVisible||a.lastPoseAge==null||a.delta>=interval||Math.abs((a.swim||0)-(e.swim||0))>.09){
        a.swim=e.swim;a.kind=e.kind;
        // Keep the local walk cycle advancing between guest snapshots. Pulling
        // it back toward the same old foot position every frame causes stutter.
        const gait=guest&&a.lastPoseAge===state.age?undefined:e.gait;
        const speed=(e.speed||0)*(a.remote?.gait??1);
        a.update(a.delta,player?t:poseTime,speed,(e.attack||0)/.42,(e.hurt||0)/.18,a.dead,e.charge||0,climb,gait,e.rest,e,poseTime);
        a.lastPoseAge=state.age;a.delta=0
      }
    }
    for(const e of state.enemies)actor(e,false);
    crowd?.finish();
    if(state.keep&&!swims)swims=makeSwimFX(scene);
    swims?.update(dt,state,actors,cam,mode,fxMotion,crowd);
    status.finish();
    for(const q of state.players)if(q.id!==p.id)actor(q,true);
    infected.update(dt,state,p,actors,fxMotion);
    squad.update(state.players,p,actors,cam,curve,hideGear,state.age);
    for(const [id,a] of actors)if(!active.has(id)){
      a.dead+=dt*1.7;
      if(id===p.id||(crowded&&!a.root.visible)||a.dead>(crowded?1.04:1.5)||typeof id==='string'){removeActor(a);actors.delete(id);continue}
      a.update(dt,t,0,0,0,Math.min(1,a.dead));a.root.position.y=a.shade.position.y-.019-Math.max(0,a.dead-1);
    }
    for(const q of state.items){
      if(!items.has(q.id)){const g=gift(q.kind);items.set(q.id,g);scene.add(g)}
      const obj=items.get(q.id);obj.position.set(q.x,(q.floor||0)+1+Math.cos(3*t)*.13,q.z);obj.visible=q.life>3||Math.sin(t*12)>0;
    }
    for(const [id,g] of items)if(!state.items.some(q=>q.id===id)){removeItem(g);items.delete(id)}
    updateCases(state,p,label);
    drawDefense(scene,state,p,label,T);
    drawTapes(scene,state,p,label);
    const operation=state.operation,goals=availableObjectives(arena.mission,state.map,operation);
    const evacuation=operation?.status==='evac';
    const radius=evacuation?4.3:state.map==='town'&&!operation?.carrier&&operation?.status==='active'?2.1:2.7;
    for(let i=0;i<areas.length;i++){
      const target=goals[i],area=areas[i];
      area.visible=!!target;
      if(!target)continue;
      area.position.set(target.x,(target.floor||0)+.079,target.z);
      area.scale.setScalar(radius);
      const [fill,outer,inner,arc]=area.children;
      const color=evacuation?0x54ffbf:operation.status==='offer'?0x83deff:0xffc551;
      for(const part of [fill,outer,inner])part.material.color.setHex(color);
      fill.material.opacity=ctrl.steady?.09:.09+.038*Math.sin(t*3.8);
      const progress=goals.length===1||arena.mission.nodes[operation.picked]===target?operation.progress||0:0;
      arc.visible=progress>0;arc.material.color.setHex(0xdbffdf);
      if(arc.visible)arc.geometry.setDrawRange(0,6*Math.ceil(96*progress));
    }
    const alarm=arena.alarm;
    if(state.alarm>0){
      label('source',alarm.target.x,2.7,alarm.target.z,alarm.name.toUpperCase()+'  •  '+Math.ceil(state.alarm)+'s','#ffba8d');
    }else if(!state.keep&&!state.alarmUsed&&dist(p,alarm)<13&&dist(p,alarm)>2.2&&Math.abs(p.floor)<1){
      label('alarm',alarm.x,2.1,alarm.z,alarm.name.toUpperCase()+'  •  $'+alarm.cost,'#ffb089');
    }
    const locating=ctrl.locate>performance.now();
    const post=locating?supplyWaypoint(arena,p):storeFor(arena),range=dist(p,post);
    if(range>2.6&&(locating||!state.keep&&(range<14||state.phase==='break'))){
      const title=post.name.toUpperCase()+(state.keep?'':'  /  SUPPLIES');
      label('post',post.x,state.keep?post.floor+1.9:3.46,post.z,title+'   •   '+Math.round(range)+' m','#80ffc3');
    }
    if(!state.keep&&!p.vault&&p.floor===0)for(const [index,l] of arena.ladders.entries()){
      if(dist(p,l)<9&&(p.x-l.x)*l.dx+(p.z-l.z)*l.dz>.15)
        label('ladder'+index,l.x,3.3,l.z,'↑  ROOF','#ffdc89');
    }
    if(!state.keep)for(const [i,q] of stations.entries()){
      const d=dist(p,q);
      if(sameLevel(p,q)&&d>2.45&&d<(q.id==='forge'?16:12)&&clear(p,q,0,q.id==='forge'?arena.blocks.filter(b=>!b.bottom):arena.fixed)){
        if(q.id==='forge'){
          const tip=gun.special?'SWITCH TO UPGRADE':'UPGRADE  •  '+(forgeCosts[load.level||0]?'$'+forgeCosts[load.level||0]:'MAX');
          label('st'+i,q.x,(q.floor||0)+2.58,q.z,tip,'#e4afff');continue
        }
        const ammo=q.id==='ammo'||p.loadout.some(g=>g.id===q.id);
        const stored=p.inventory?.[q.id]||p.owned?.includes(q.id);
        const tip=ammo?'AMMO  •  $'+prices.ammo:guns[q.id].name.toUpperCase()+'  •  '+(stored?'FREE':'$'+q.cost);
        label('st'+i,q.x,(q.floor||0)+.97,q.z,tip,ammo?'#ffdd90':'#a1f5fe');
      }
    }
    fxMotion=reduced?.matches?0:body.motion;
    postArt(t,state,p,ctrl,label,arena,solid,cam);
    yard.update(t,dt,mode,cam,p,state,ctrl,renderer);
    updateStations(t,dt,state,p,!!ctrl.steady||!fxMotion);
    impacts.update(dt,arena,state,updateStations.decks);
    gear.setWeapon(p.gun,load.level||0,load.sight,load.magType,activeFinish(p).id);
    const inside=state.map==='vesper'||p.floor<0||!!houseAt(p,arena.fixed);
    gear.update(dt,{time:t,player:p,stateAge:state.age,flip,inside,map:state.map,floor:p.floor||0,
      bob:body.bob,motion:body.motion,crouch:body.crouch,landing:body.landing,
      strafe:body.strafe,turn:body.turn,turnY:body.turnY,lean:body.lean,acceleration:body.acceleration,grounded:!p.y&&!p.vault,vertical:p.vy||0,climb:p.vault?.climb?Math.sin(Math.PI*p.vault.t/p.vault.len):0,gesture,kind:castKind,speed:p.speed,aim:pose,sprint:(sprint||!!p.vault&&!p.vault.lift)&&!p.reload,reload:Math.min(1,progress/gun.reload),aspect:cam.aspect,
      charge:load.mag/gun.mag,swayX:ctrl.swayX,swayY:ctrl.swayY,visible:p.hp>0});
    gesture=Math.max(0,gesture-dt);
    updateGates(t,state);updateField(t,state,p,label,dt,arena);
    // Resolve the foreground anchor only after the current pose and cameras
    // have settled. Discard delayed confirmations for a hidden or swapped model.
    if(localShot){
      if(!hideGear&&localShot.gun===p.gun&&p.hp>0&&ads<.32&&!p.reload&&fxMotion){
        tip.fromArray(localShot.point).project(cam);
        if(tip.z<1&&tip.z>0&&Math.abs(tip.x)<.5&&Math.abs(tip.y)<.5){
          projectFlash(start,gear.flare,gear.camera,cam,.82);
          trails.round(start,localShot.point,true);
        }
      }
      localShot=null;
    }
    trails.update(dt,cam,mode,fxMotion,renderer.domElement.height);
    hall?.(t,renderer,cam,mode,p);
    yard.reflect?.(renderer,cam,mode);
    if(hdr)pass.begin(mode>=2,scale>=.9,mode===3);
    renderer.clear();renderer.render(scene,cam);
    if(hdr&&mode>=2)pass.shadeWorld(cam);
    if((hdr&&mode>=2)||(p.hp>0&&!hideGear))renderer.clearDepth();
    if(p.hp>0&&!hideGear)renderer.render(gear.scene,gear.camera);
    if(p.hp>0&&p.post!=null)postArt.overlay(renderer);
    if(hdr)pass.end(dt,curve,effect,!!ctrl.steady,t,body.turn*body.freedom,body.turnY*body.freedom,!!state.keep);
    drawEmotes(state,ctrl.observer||p,actors,cam,curve,hideGear,renderer,dt);
  }
  // Warm up programs while the title art is visible.
  function warm(map){
    const [x,z]=arenaFor(map).starts[0];
    const p={x,y:0,z,floor:0,id:'test',hp:100,speed:0,gun:'spark',loadout:[{id:'spark',mag:14}]};
    draw(.01,{map,age:0,players:[p],enemies:[{id:0,x:0,z:2,yaw:0,kind:'walker',burning:true},{id:1,x:1,z:-5,yaw:0,kind:'walker'}],items:[],wires:[],ruins:[],supports:[],flying:[],lures:[]},p,{pitch:0,yaw:0,aim:false});reset();
  }
  return {draw,event,reset,setQuality,warm,select,camera:cam,get lost(){return lost()},get distortion(){return curve}}
}
