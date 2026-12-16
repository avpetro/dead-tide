import * as T from 'three';
import {districtFinish} from 'tide/district-finish.js';
import {scanGeometry} from 'tide/field-props.js';
import {fieldMaterial} from 'tide/field-materials.js';
import {createActor} from 'tide/actors.js';
import {geometryFor} from 'tide/packs.js';
import {homes,spans,trainZ,trainX,points,tasks} from 'tide/expeditions.js';
import {ground,lots} from 'tide/county-land.js';

const steel=0x384548,wood=0x895538,cream=0xffecc3,amber=0xffbb49;
function fit(parent,entries){
  const tmp=new T.Object3D();
  for(const key of new Set(entries.map(a=>a.key))){
    const geo=geometryFor(key),size=geo.boundingBox.getSize(new T.Vector3());
    const list=entries.filter(a=>a.key===key),mesh=new T.InstancedMesh(geo,districtFinish(key),list.length);
    list.forEach(({x,y,z,w,d,h,yaw},i)=>{
      tmp.position.set(x,y,z);tmp.rotation.set(0,yaw,0);
      const side=Math.abs(Math.sin(yaw))>.5;
      tmp.scale.set((side?d:w)/size.x,h/size.y,(side?w:d)/size.z);
      tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);
      mesh.setColorAt(i,new T.Color().setScalar(.64+i%4*.087));
    });
    mesh.receiveShadow=mesh.castShadow=true;mesh.computeBoundingSphere();parent.add(mesh);
  }
}
function enamel(parent,text,x,y,z,w,rotation=0,color='#054040'){
  const c=document.createElement('canvas');c.width=768;c.height=128;
  const ctx=c.getContext('2d');
  ctx.fillStyle=color;ctx.fillRect(0,0,768,128);ctx.strokeStyle=ctx.fillStyle='#ffedbb';
  ctx.lineWidth=4;ctx.strokeRect(7,7,754,114);
  ctx.font='bold 76px sans-serif';ctx.textAlign='center';ctx.fillText(text,384,91,702);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const m=new T.Mesh(new T.PlaneGeometry(w,w/6),new T.MeshStandardMaterial({map,roughness:.62,emissiveMap:map,emissive:0x5b4935}));
  m.position.set(x,y,z);m.rotation.y=rotation;parent.add(m);
}
export function districts(scene,{box,beam,part},prop,lamp){
  fit(scene,lots);
  // Highwater. Six colour-coded homes and an unbroken loop of suspended walks.
  const colors=[0x90482d,0x376663,0x3f525f,0x923f31,0x76543e,0x3a635e];
  for(const [i,[x,z]] of homes.entries()){
    const paint=colors[i];
    // Mount each unit between the sashes along the solid end walls.
    for(const s of [-1,1]){
      const face=x+s*10.35;
      prop('exterior_aircon_unit',face,4.76,z-2.62,1.08,s*Math.PI/2);
      prop('power_box_01',face,1.14,z+2.55,.67,s*Math.PI/2);
      prop('modular_industrial_pipes_01',face,.12,z-3.35,2.85,s*Math.PI/2);
      prop('industrial_caged_sconce',x+s*2.81,2.32,z+8.64,.48);
      part('round',x+s*9.47,4,z+8.59,.136,7.92,.136,steel);
      for(let y=1;y<8;y+=2)part('round',x+s*9.47,y,z+8.59,.19,.078,.19,steel);
      prop('shrub_04',x+s*8.64,.01,z+9.49,1.08,i*.97);
    }
    prop('metal_trash_can',x-3.95,.02,z+9.26,.95,.31*i);
    prop('exterior_aircon_unit',x-8.67,8,z-.92,1.21,Math.PI/2);
    prop('exterior_aircon_unit',x-8.67,8,z-2.42,1.21,Math.PI/2);
    prop('cement_bag',x+5.82,8,z+4.1,.29,.56);
    prop('cement_bag',x+5.82,8.29,z+4.1,.24,.4);
    box(x,.024,z,22,.1,18,0xc3bba6,0,0,0,'concrete');
    for(const s of [-1,1]){
      const edge=z+s*8.26;
      for(const j of [-7,-3.9,0,3.9,7])for(const y of [2,5.9]){
        if(s>0&&y===2&&(Math.abs(j)<5||j===-7)||s<0&&y>4&&j===0||s>0&&y>4&&j===3.9)continue;
        box(x+j,y,edge,2.49,2.68,.22,cream);
        box(x+j,y,edge+s*.13,2.19,2.4,.08,0x25404a,0,0,0,(i+Math.round(j)+y)%3<1?'litGlass':'glass');
        for(const dx of [-1.36,1.36])box(x+j+dx,y,edge,.33,2.66,.29,paint);
        box(x+j,y,edge+s*.23,.09,2.53,.09,cream);
        box(x+j,y+.33,edge+s*.23,2.26,.1,.09,cream);
        box(x+j,y-1.29,edge+s*.23,2.71,.13,.68,wood);
      }
      for(const y of [3.65,7.75]){
        box(x,y,edge,20.65,.34,.69,paint);
        box(x+s*10.16,y,z,.5,.34,16.2,paint);
        for(const j of [-5,0,5]){
          box(x+s*10.3,y-1.77,z+j,.18,2.39,2.2,0x25404a,0,0,0,'glass');
          box(x+s*10.4,y-1.75,z+j,.2,.13,2.3,cream);
          box(x+s*10.4,y-1.75,z+j,.2,2.45,.12,cream);
        }
      }
      box(x+s*9.82,4,z+8.25,.42,8,.42,cream);
      for(let j=-3;j<=3;j++)prop('bush',x+s*11,0,z+j*2,1.17,j);
      prop('oakFall',x+s*15,0,z-10,9+i%3);
      prop('streetlamp',x+s*13,0,z+13,5.7);
      prop('pot',x+s*5,8,z-6,1.15);
      box(x+s*3.41,1.7,z+9,.24,3.4,.24,cream);
    }
    box(x,3.45,z+8.9,7.1,.27,2.3,paint,.14);
    // The first stair landing opens onto the upstairs refuge.
    for(const dx of [3.24,6.17])box(x+dx,5.33,z+8.22,.14,2.65,.25,cream);
    box(x+4.7,6.78,z+8.22,3.24,.17,.25,cream);
    box(x+4.7,4.02,z+8.72,2.96,.07,1.34,amber);
    lamp(x+5,6.52,z+8.4);
    prop('sofa',x-6,4,z+4,1.2,-Math.PI*.5);
    prop('wooden_bookshelf_worn',x-6.3,4,z-6.87,2.45);
    prop('table',x+5,4,z-4.9,.9);
    prop('vintage_radio_transceiver',x+5,4.91,z-4.9,.52);
    for(const a of [-1,1]){
      box(x+a*1.64,5.81,z-8.13,.15,1.86,.26,cream);
      box(x-7+a*1.41,1.81,z+8.13,.15,1.86,.26,cream);
      prop('pendant',x+a*3,6.94,z,1);
    }
    enamel(scene,'REFUGE  /  2F',x+4.72,7.2,z+8.48,3.45);
    // Small roof gardens and a lit staging area for survivors.
    for(let n=0;n<3;n++){
      box(x-6+n*2.3,8.23,z-6.48,2.2,.46,.86,wood,0,0,0,'timber');
      prop('bush',x-6+n*2.3,8.46,z-6.48,.91+i%3*.11,i);
      prop('crate',x+6.8+n*.06,8+n*.8,z-4.65,.8,.1*n);
    }
    prop('table',x-4.8,8,z+3,.94);
    prop('vintage_radio_transceiver',x-4.8,8.95,z+3,.51);
    prop('barrel',x-6.3,8,z+2.7,1.03);
    prop('tent',x+4,8,z-4,2.3,i*.65);
    prop('sofa',x-4,8,z-4,1.15,Math.PI/2);
    prop('armchair',x-6,0,z+4,1.42);
    prop('wooden_bookshelf_worn',x-7,0,z-6,2.55);
    if(i===0||i===4){
      prop('industrial_storage_cart',x+12.6,0,z+7,1.23,.19);
      prop('vintage_suitcase',x+13.9,0,z+8,.52,-.18);
    }
    for(const side of [-1,1]){
      const a=[x-8,11,z+side*6],b=[x+8,11,z+side*6],mid=[x,10,z+side*6];
      for(const v of [a,b]){box(v[0],9.5,v[2],.14,3,.14,steel);beam(v,mid,.055,steel)}
      for(let j=-7;j<=7;j+=2)lamp(x+j,9.9+Math.abs(j)/8,a[2],.2,.2);
    }
    enamel(scene,['BIRCH','MILLBROOK','ALDER','CEDAR','HIGHWATER','RESCUE'][i],x,4.3,z+8.76,4.7);
  }
  for(const x of [114,145,172,195,224,254]){
    for(const z of [151,188,212,250]){
      prop('pine',x,0,z,7+x%6);
      prop('bush',x+1,0,z+1,1.32,x);
      prop('bush',x-1,0,z+.7,1.07,z);
    }
  }
  // Evacuees left their bags beside the medical intake carts.
  for(const [x,z] of [[204,205],[142,206],[118,243]]){
    prop('industrial_storage_cart',x,0,z,1.23,-.18);
    prop('vintage_suitcase',x+.44,0,z+1.39,.53,.32);
    prop('old_military_crate',x-.53,0,z+1.56,.45,-.11);
  }
  // Keep cross streets and all stair approaches open.
  for(const [a,b] of [[94,151],[164,184],[219,260]]){
    for(const s of [-1,1]){
      const z=197+s*6.74;
      box((a+b)/2,.028,z,b-a,.108,3.02,0xd6cdb9,0,0,0,'concrete');
      box((a+b)/2,.06,z-s*1.5,b-a,.106,.27,0xbbb4a2,0,0,0,'concrete_moss');
      for(let x=a+1;x<b;x+=2.35)box(x,.083,z,.025,.009,2.94,0x554d41);
    }
  }
  for(const [x,z] of [[118,191],[150,203],[168,191],[224,203],[246,191]]){
    prop('fire_hydrant',x,.087,z,1.02,.34);
    for(let j=0;j<3;j++)prop('weed_plant_02',x-.62+j*.33,.007,z+(z>197?2.42:-2.42),.44,.81*j);
  }
  for(const [x,z,w,d] of spans){
    const long=w>d,len=Math.max(w,d),v=(l,q,y)=>[x+(long?l:q),y,z+(long?q:l)];
    for(const s of [-1,1]){
      const q=s*1.61;
      for(let j=-len/2;j<=len/2;j+=2){
        const [a,,b]=v(j,q,8);
        box(a,8.56,b,.12,1.25,.12,steel);
        if((j+len/2)%6===0)lamp(a,9.26,b,.19,.18);
      }
      for(const y of [7.62,8.39,8.76,9.1])beam(v(-len/2,q,y),v(len/2,q,y),y<8?.51:y<9?.035:.095,y<8?wood:steel);
      const cable=t=>9.61+2.36*(t/(len*.5-1))**2;
      for(let j=-len*.5+1;j<len*.5-1;j+=2){
        const next=Math.min(j+2,len*.5-1);
        beam(v(j,q,cable(j)),v(next,q,cable(next)),.068,steel);
        beam(v(j,q,8.04),v(j,q,cable(j)),.046,steel);
        const [a,,b]=v(j,q,8);
        if((j+len*.5-1)%4===0){
          box(a,8.45,b,.154,.47,.154,amber);
          box(a,8.49,b,.164,.097,.164,steel);
        }
      }
      for(const t of [-1,1]){
        const [a,,b]=v(t*(len/2-1),q,8);
        box(a,9.8,b,.24,4.8,.24,wood);
        lamp(a,12.31,b,.23,.18);
      }
    }
  }
  // Rail corridor. The passenger line stays clear for the moving consist.
  box(166,.01,67,319,.09,60,0x877f76,0,0,0,'concrete');
  for(const [z,start,end] of [[trainZ,-130,438],[57,105,193],[58,292,348]]){
    box((start+end)/2,.074,z,end-start,.12,4.2,0xa49b8a,0,0,0,'gravel_ground_01');
    for(let x=start;x<end;x+=1.14)box(x,.169,z,.24,.17,3.35,wood,0,0,0,'timber');
    for(const s of [-1,1]){
      box((start+end)/2,.32,z+s*1.12,end-start,.17,.135,steel,0,0,0,'green_metal_rust');
      box((start+end)/2,.42,z+s*1.12,end-start,.048,.167,0xaaa49b);
    }
  }
  for(let x=30;x<345;x+=27){
    for(const z of [65,75]){
      box(x,4.7,z,.26,9.4,.26,steel);
      beam([x,6.7,z],[x,9,z+(z===65?2:-2)],.2,steel);
      lamp(x,8.5,z,.64,.36);
    }
    box(x,9.1,70,.43,.34,10.8,steel);
    for(const z of [69,71])box(x+13.5,8.71,z,27,.065,.065,steel);
  }
  // Worn safety stripes, station lighting and an evacuation queue.
  box(154,.093,80,142,.12,13,0xccccbc,0,0,0,'concrete');
  for(let i=0;i<46;i++){
    const x=87+i*3;
    box(x,.172,73.8,2.52,.032,.27,amber);
    box(x,.162,84.6,2.66,.03,.12,cream);
    if(i%11===4){
      prop('vintage_suitcase',x,.155,83.2,.61,.18);
      prop('vintage_suitcase',x+.88,.155,83.5,.48,-.24);
      prop('hand_truck',x-1,.155,83.4,1.32,-.25);
    }
  }
  for(const x of [111,128,168,185,222]){
    prop('streetlamp',x,.05,92,6.4);
    prop('concrete_road_barrier_02',x+1,.056,93,1.06,.12);
    prop('cone',x-1,.05,93,.69);
    prop('cone',x-2,.05,94,.68);
    prop('pot',x,.12,85.45,.95);
    prop('bush',x,.88,85.45,1.4);
  }
  for(const x of [100,155,208]){
    for(const s of [-1,1]){
      box(x+s*9,2.7,78,.39,5.4,.39,steel);
      beam([x+s*9,3.4,78],[x+s*7,5.3,78],.17,steel);
      prop('painted_wooden_bench',x+s*7,.155,80,1.04,Math.PI);
      prop('power_box_01',x+s*9,1.25,78.42,.67);
      prop('metal_trash_can',x+s*8.57,.155,80.47,.87,.18);
      box(x+s*9,.5,78,.72,.75,.72,0xab9b83,0,0,0,'concrete_moss');
      for(const z of [75.04,81.04]){
        beam([x+s*9,3.11,78],[x+s*9,5.18,z],.15,steel);
        beam([x+s*9,4.42,z],[x+s*9,5.12,z],.12,steel);
      }
      prop('crate',x+s*11,.1,81,1.15);
    }
    box(x,5.46,78,25,.39,7,0x34585c,-.09,0,0,'iron');
    // The truss line and enamel signs are visible from either track.
    for(const z of [75,81]){
      const h=z===75?4.69:5.21;
      box(x,h-.41,z,24,.12,.14,steel);
      for(let k=-12;k<12;k++){
        beam([x+k,h+(k%2?.18:-.4),z],[x+k+1,h+(k%2?-.4:.18),z],.072,steel);
      }
    }
    enamel(scene,x===155?'IRONWORKS    /    04':'EVACUATION    /    04',x,4.02,75,8.1,Math.PI);
    if(x!==155)enamel(scene,x===100?'WEST   /   03':'EAST   /   05',x,4.18,81.27,6);
    for(let k=-2;k<=2;k++)box(x+k*4,4.99,78,.15,.66,6.42,steel,-.09);
    for(let j=-2;j<=2;j++)prop('pendant',x+j*4,4.15,78,.64);
  }
  for(const lot of lots.filter(l=>l.key==='factory'))for(const side of [-1,1]){
    const x=lot.x+9*side,z=lot.z+lot.d/2+.16;
    prop('modular_industrial_pipes_01',x,.08,z,4.12);
    prop('power_box_01',x+2,.93,z,.84);
    prop('exterior_aircon_unit',x+2,4.75,z,1.42);
    prop('industrial_caged_sconce',x-1.7,3.84,z,.58);
  }
  for(const [x,z] of [[121,85],[149,93],[197,87],[217,84]]){
    const y=z>=86?.056:.155;
    prop('cement_bag',x,y,z,.31,.38);prop('cement_bag',x+.66,y,z,.31,.25);
    prop('cement_bag',x+.28,y+.32,z,.25,1.7);
  }
  enamel(scene,'IRONWORKS   /   04',155,4.42,81.7,10);
  enamel(scene,'LAST TRAIN',100,4.42,81.7,9,0,'#833819');
  enamel(scene,'FERRY MARKET',391,5.35,290.2,12);
  enamel(scene,'KESTREL   09',533,8.2,430.5,11);
  enamel(scene,'PINE RIDGE',364,51.26,142.4,6.5);
  for(const x of [346,381,400,420,437]){
    prop('streetlamp',x,0,314,6.8);
    if(x===346||x===420){
      prop('industrial_storage_cart',x+2,0,315,1.15,1.45);
      prop('hand_truck',x+4,0,315,1.26,.81);
    }
    prop('awning',x,0,299,3.4);
    prop('table',x,0,301,1.1);
    prop('crate',x+1.92,0,298.6,.84);
  }
  for(const side of [-1,1]){
    const x=533+side*11;
    for(let i=0;i<4;i++){
      box(x+2.4*side*i,7.48,430.21,2.09,2.47,.18,0x25404a,0,0,0,i%2?'litGlass':'glass');
      box(x+2.4*side*i,6.2,430.3,2.45,.16,.53,steel);
    }
    for(let i=0;i<3;i++)prop('crate',x+i*1.7,0,432,1.51,i*.07);
    for(let i=0;i<8;i++)box(533+side*4,.112,432+i*2.65,.21,.02,2.2,amber);
    prop('streetlamp',x,0,436,7.2);
    prop('hand_truck',x+3,.07,438,1.33,1.08);
  }
  for(const [x,z] of [[513,467],[515,483],[561,382],[520,377],[76,83],[253,88],[310,505],[327,492],[153,470]]){
    prop('industrial_storage_cart',x+2.2,ground(x,z)+(x>510||z<90?.07:0),z,1.2,-.13);
  }
  for(let z=282;z<579;z+=28)prop('streetlamp',579,0,z,7.45);
  for(let x=142;x<=291;x+=13){
    prop('pole',x,0,533,8);box(x+6.5,7.6,533,13,.05,.05,steel);
  }
  for(const [x,z] of [[339,153],[375,137],[380,170],[344,169]]){
    prop('tent',x,ground(x,z),z,2.56,x);
    prop('pine',x+4,ground(x+4,z),z,12);
    prop('stump',x-4,ground(x-4,z),z,1.13);
    prop('stone_fire_pit',x+2,ground(x+2,z-3.3),z-3.3,.48);
    prop('vintage_suitcase',x-2,ground(x-2,z+.4),z+.4,.56,.32);
  }
}
export function missionArt(scene,mode,batch){
  const train=new T.Group();
  if(mode==='rail'){
    fit(train,['diesel','coach','coach','coach','flatcar','tanker'].map((key,i)=>({
      key,x:-i*12.2,z:0,w:12,d:3.42,h:key==='flatcar'?2.5:4.6,y:.38,yaw:Math.PI/2
    })));
    scene.add(train);
  }
  const markers=points(mode).map(q=>{
    const group=new T.Group(),b=batch(group);
    const color=mode==='rail'?amber:0x66eec6;
    if(mode==='spans'&&q.id<3){
      const family=createActor('player',q.id+1);
      family.root.position.set(-1.3,0,0);group.add(family.root);group.userData.family=family;
    }
    // The actual equipment stays on the shared interaction pivot.
    const gear=mode==='rail'&&q.id<2?'power_box_01':'vintage_radio_transceiver';
    function place(key,h,y){
      const geometry=scanGeometry(key);
      const prop=new T.Mesh(geometry,fieldMaterial(key));
      prop.scale.setScalar(h/geometry.boundingBox.max.y);
      prop.position.y=y;prop.receiveShadow=prop.castShadow=true;
      group.add(prop);
    }
    place('old_military_crate',.61,0);
    place(gear,gear==='power_box_01'?.82:.43,.61);
    b.box(-.61,1.37,-.25,.064,2.74,.064,steel);
    b.box(-.61,2.74,-.25,.16,.2,.16,color,0,0,0,'light');
    b.box(-.61,2.58,-.25,.19,.085,.19,steel);
    const base=mode==='rail'?(q.z>=73.5?.153:.055):q.y;
    b.finish(false);group.position.set(q.x,base,q.z);scene.add(group);
    return group;
  });
  return (g,p,dt)=>{
    if(mode==='rail')train.position.set(trainX(g),0,trainZ);
    if(!markers.length)return;
    const active=tasks(g);
    markers.forEach((o,i)=>{
      o.visible=active.some(q=>q.id===i);
      const ally=o.userData.family;
      if(o.visible&&ally){
        ally.root.rotation.y=Math.atan2(p.x-o.position.x+1.3,p.z-o.position.z);
        ally.update(dt,g.time);
      }
    });
  };
}
