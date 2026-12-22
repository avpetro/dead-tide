import {parkArt,parkFront} from 'tide/park-art.js';
import {aquariumArt,aquariumFront} from 'tide/aquarium-art.js';
import {mesaArt,mesaFront} from 'tide/mesa-art.js';
import {abbeyArt,abbeyFront} from 'tide/abbey-art.js';
import {siteEffects} from 'tide/site-fx.js';
import {buildKeep} from 'tide/keep-art.js';
import {installDistrict} from 'tide/district-kit.js';
import {halo} from 'tide/yard.js';
import {keepsakes} from 'tide/keepsakes.js';
import * as T from 'three';
import {finishes,lettering,workshop,seed,PI,TAU,H,paper,scan} from 'tide/scenery.js';
import {buildLandmarks} from 'tide/landmarks.js';
import {buildHall} from 'tide/hall.js';
import {mapLife} from 'tide/map-life.js';
import {nightGlass,suspended} from 'tide/weather.js';
import {worldLight} from 'tide/illumination.js';
import {collection} from 'tide/collection.js';
import {interior} from 'tide/interiors.js';
import {annexArchitecture} from 'tide/annexes.js';
import {structure} from 'tide/buildings.js';
function prints(mats,hotel){
  // Field sketches and a carpet woven around a repeating diamond motif.
  const random=seed(59542);
  if(hotel){
    // Worn stone and timber hold a broad, soft flashlight highlight. Keep
    // the brightest edges for the tarnished fittings and brass wayfinding.
    const {marble,pavers,wood,wainscot,lacquer,trim,brass,leather,shine}=mats.all;
    marble.roughness=.77;pavers.roughness=.86;
    wood.roughness=.72;wainscot.roughness=.61;leather.roughness=.7;
    lacquer.roughness=.48;trim.roughness=.58;brass.roughness=.44;
    shine.opacity=.14;
    const matted=mats.plain('painting',.75);
    matted.map=collection();matted.userData.gain=2.15;
    const rug=paper(512,512,(c,w,h)=>{
      c.fillStyle='#702530';c.fillRect(0,0,w,h);
      for(let y=0;y<=w;y+=64)for(let x=0;x<=w;x+=64){
        c.save();c.translate(x+y%128*.5,y);c.rotate(PI/4);
        c.strokeStyle='#a6764e';c.lineWidth=1.65;c.strokeRect(-17,-17,34,34);
        c.strokeStyle='#431720';c.lineWidth=2;c.strokeRect(-21,-21,42,42);
        c.fillStyle='#b88455';c.fillRect(-4,-4,8,8);
        for(let j=0;j<4;j++){c.rotate(H);c.fillStyle='#a7653c';c.fillRect(-1,8,2,17)}
        c.restore();
      }
      for(let i=0;i<28434;i++){
        c.fillStyle=random()>.42?'#28120e70':'#c5904f37';
        c.fillRect(random()*512,random()*512,random()*2.3,random()*3.76);
      }
    });
    rug.wrapS=rug.wrapT=T.RepeatWrapping;
    const m=mats.plain('carpet',.96);m.map=rug;m.userData={unit:2.48,gain:1.34};
  }
}
// The host sends one time stamp. Everyone close enough to the fixture sees
// the same sequence, with no physical light or new network entity to update.
function signalLights(scene,a){
  const hotel=a.id==='vesper',group=new T.Group();
  const warm=halo(hotel?0xff4318:0xff9824,hotel?.293:1.16);
  const white=halo(0xffdfab,2.83);
  function lamp(sprite,x,y,z){
    const bulb=sprite.clone();bulb.position.set(x,y,z);group.add(bulb);
  }
  if(!a.echo?.source)return ()=>{};
  const q=a.echo.source;
  lamp(warm,q.x,hotel?5.582:1.6,q.z);
  if(!hotel)lamp(white,q.x,1.1,q.z);
  group.name='Residual power';group.visible=false;scene.add(group);
  return (s,p,ctrl)=>{
    const t=s.age-s.echoAt;
    group.visible=t>=0&&t<3.44&&p.floor>=0&&(!hotel||!s.ruins?.[a.echo.house]?.down);
    if(!group.visible)return;
    const pulse=(time,span)=>Math.exp(-Math.pow((t-time)/span,4));
    const fade=Math.min(1,t*4,Math.max(0,3.44-t)*2);
    warm.material.opacity=ctrl.steady?.51*fade:hotel?
      .93*(pulse(.31,.36)+pulse(2.08,.36)):
      .91*(pulse(.43,.41)+pulse(1.57,.43)+pulse(2.71,.42));
    white.material.opacity=ctrl.steady?.46*fade:.84*pulse(1.23,.84);
  };
}

const specialArt={
  aquarium:[aquariumArt,aquariumFront],mesa:[mesaArt,mesaFront],abbey:[abbeyArt,abbeyFront],
  evergreen:[parkArt,parkFront],eden:[parkArt,parkFront]
};
export function buildCrossroads(scene,a){
  if(a.id==='fortress')return buildKeep(scene,a);
  const hotel=a.id==='vesper',materials=finishes(hotel);
  prints(materials,hotel);keepsakes(materials,hotel);
  if(hotel)nightGlass(materials);
  const label=lettering(materials,hotel);
  const k=workshop(scene,materials,label),light=worldLight(scene,a,k,materials);
  const furnish=interior(k,light,hotel),context={scene,a,k,light,furnish,materials};
  const custom=specialArt[a.id];
  const update=custom?custom[0](context):mapLife(context);
  let hall;
  if(custom||hotel||a.id==='ashfield'){
    for(const h of a.houses){
      annexArchitecture(k,a,h,light);
      installDistrict(k,a,h);
      if(custom)custom[1](context,h);
      structure(k,a,h,light,furnish);
    }
  }else{
    buildLandmarks(scene,a);
    hall=buildHall(scene,a);
    for(const h of a.houses){
      annexArchitecture(k,a,h,light);
      installDistrict(k,a,h);
      k.flush(h.name);
      for(const door of h.doors)light.lamp(door.x,2.67,door.z,4.7,0xffc985,1.65);
      for(const y of [2.92,6.74])light.lamp(h.x,y,h.z,7.85,0xffcd86,2.9);
    }
  }
  light.finish();
  const powers=siteEffects(scene,a);
  const air=suspended(scene,hotel,light,materials);
  const signal=signalLights(scene,a);
  return {hall,dress:light.dress,update(t,dt,mode,cam,p,state,ctrl,renderer){
    k.detail(cam,mode);
    light.update(t,dt,mode,cam,p,state,ctrl,renderer);
    air(t,dt,mode,cam,p,state,ctrl,renderer);
    update?.(t,dt,mode,cam,p,state,ctrl);
    powers?.(state,p,cam,ctrl);
    signal(state,p,ctrl);
  }};
}
