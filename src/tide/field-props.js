import {inMarket} from 'tide/lantern.js';
import * as T from 'three';
import {fieldMaterial,equipment} from 'tide/field-materials.js';
import {outcrops,fields,river,width,random,ground,blocked,trees,nearRoad,water,buildings,places} from 'tide/county-land.js';

let library;
function unpack(){
  const binary=atob(window.fieldArt['models.bin'].split(',')[1]);
  const data=Uint8Array.from(binary,s=>s.charCodeAt(0)),length=new DataView(data.buffer).getUint32(0,true);
  const records=JSON.parse(new TextDecoder().decode(data.subarray(4,length+4)));
  let offset=length+4;
  const result={};
  for(const [id,[count,n]] of Object.entries(records)){
    const src=new Int16Array(data.slice(offset,offset+count*16).buffer);
    const p=new Float32Array(count*3),normal=new Int16Array(count*3),uv=new Float32Array(count*2);
    for(let i=0;i<count;i++){
      for(let k=0;k<3;k++){
        p[i*3+k]=src[8*i+k]/4096;normal[i*3+k]=src[8*i+k+3];
      }
      uv[2*i]=src[8*i+6]/4096;uv[2*i+1]=src[8*i+7]/4096;
    }
    offset+=count*16;
    const geo=result[id]=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(p,3));
    geo.setAttribute('normal',new T.BufferAttribute(normal,3,true));
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    geo.setIndex(new T.BufferAttribute(new Uint16Array(data.slice(offset,offset+n*2).buffer),1));
    geo.computeBoundingBox();geo.computeBoundingSphere();geo.name='Poly Haven / '+id;
    offset+=n*2;
  }
  return result;
}
export function scanGeometry(id){
  library??=unpack();
  return library[id];
}

let contact;
export function contactMaterial(){
  if(contact)return contact;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,'#120e09b5');g.addColorStop(.38,'#0e0d0a8c');g.addColorStop(.7,'#17120945');g.addColorStop(1,'#10101000');
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  return contact=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
}

export function undergrowth(world){
  const queue=new Map(),rng=random(9087),obj=new T.Object3D(),tint=new T.Color();
  const ranges={grass_medium_02:33,shrub_04:54,weed_plant_02:34,dead_tree_trunk_02:85,painted_wooden_bench:76,
    concrete_road_barrier_02:86,metal_trash_can:64,power_box_01:56,industrial_caged_sconce:49,fire_hydrant:68,
    exterior_aircon_unit:90,modular_industrial_pipes_01:86,wooden_bookshelf_worn:56,cement_bag:60,flower_ursinia:37,pine_roots:52,rock_face_02:155,boulder_01:93,stone_fire_pit:80,hand_truck:70,industrial_storage_cart:85,metal_tool_chest:70,pendant:59,tuft:45,grass:55,grassB:55,rock:105,stone:85,bark:42,bush:98,fern:64,stump:110,shadow:80};
  function add(key,x,y,z,size,angle=0){
    if(!queue.has(key))queue.set(key,[]);
    queue.get(key).push({x,y,z,size,angle});
  }
  function place(key,x,y,z,h,yaw){
    if(!equipment.has(key)&&!['pendant','barrel','crate','grass','fern','rocks','bush'].includes(key))return false;
    if(key==='rocks')key='rock';
    if(key==='grass')key=rng()>.78?'tuft':rng()>.5?'grass':'grassB';
    if(key==='fern'||key==='grass'||key==='grassB'||key==='tuft')h=Math.min(h,.37);
    if(key==='barrel')h=Math.min(1.02,h);
    if(key==='rock')h=Math.min(h,.88);
    const sink=key==='rock'?.18:key==='bush'?.065:0;
    add(key,x,y-sink*h,z,h,yaw);
    if(h>.5&&key!=='pendant'&&Math.abs(y-ground(x,z))<.24)add('shadow',x,y+.042,z,h*(key==='rock'?2.8:1.7));
    return true;
  }
  function patch(x,z,r,count){
    if(nearRoad(x,z,6.4)||water(x,z))return;
    for(let i=0;i<count;i++){
      const a=rng()*Math.PI*2,d=r*Math.sqrt(rng()),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
      const y=ground(px,pz);
      if(blocked(px,y,pz,.14)||water(px,pz))continue;
      const n=rng();
      const key=n<.43?'grass':n<.85?'grassB':n<.966?'tuft':n<.994?'stone':'bark';
      const h=key==='stone'?.045+rng()*.1:key==='bark'?.052:.11+.2*rng();
      add(key,px,y-(key==='stone'?h*.2:.012),pz,h,a);
    }
  }
  function finish(){
    // Fractured ledges, talus and wildflower pockets follow the slope.
    for(const {x,y,z,h,angle} of outcrops){
      add('rock_face_02',x,y-.38*h,z,h,angle);
      for(const side of [-1,1]){
        const a=x+side*h*.61,b=z+Math.sin(x)*1.4,r=h*(.24+.19*rng());
        if(!water(a,b)&&!nearRoad(a,b,7)){
          add('boulder_01',a,ground(a,b)-r*.34,b,r,angle+side);
          patch(a,b+1,1.9,8);
        }
      }
    }
    // Follow the sunny margin of planted fields, then the high-water
    // line. Keep the bridges, landing ramps and field entrances clear.
    function bloom(x,z){
      if(water(x,z)||nearRoad(x,z,6)||blocked(x,ground(x,z),z,.55)||inMarket(x,z))return;
      patch(x,z,1.3,6);
      for(let j=0;j<5;j++){
        const a=x+rng()*1.8-.9,b=z+rng()*1.8-.9;
        add('flower_ursinia',a,ground(a,b)-.017,b,.16+.24*rng(),rng()*6.28);
      }
    }
    for(const [x,z,w,d] of fields){
      for(let i=1;i<w;i+=3+rng()*3)bloom(x+i,z+d+1.35);
      for(let i=2;i<d;i+=5)bloom(x-1.2,z+i);
    }
    for(let z=17;z<625;z+=3.4){
      for(const side of [-1,1]){
        const x=river(z)+side*(width(z)+3.4+rng()*2.8);
        if(nearRoad(x,z,8)||Math.abs(z-325)<5||blocked(x,ground(x,z),z,1.3))continue;
        if(rng()<.29)bloom(x,z);
        else{
          add('fern',x,ground(x,z)-.04,z,.57+rng()*.6,rng()*6);
          add('boulder_01',x+side*.7,ground(x,z)-.24,z+.3,.41+rng()*.55,rng()*6);
        }
      }
    }
    // The bank's pebble line follows the same channel as the water mesh.
    // Exclude every crossing and keep both sides of the ferry slip clear.
    for(const s of [-1,1])for(let z=4;z<638;z+=.7+rng()*1.5){
      const x=river(z)+s*(width(z)+.2);
      if(nearRoad(x,z,7)||Math.abs(z-325)<6||blocked(x,ground(x,z),z,1))continue;
      const bed=Math.sin(z*.22+s)+Math.cos(z*.067);
      if(bed<-.6){
        const size=.33+rng()*.58;
        add('boulder_01',x,-size*.32,z,size,rng()*6);
        continue;
      }
      for(let j=0;j<4;j++){
        const a=x+s*(rng()**2*2.4+.17),b=z+rng()*1.54;
        add(j?'grass_medium_02':'weed_plant_02',a,ground(a,b)-.07,b,.32+.6*rng(),rng()*6);
      }
      if(bed>.84)add('shrub_04',x+s*2.1,ground(x+s*2.1,z)-.12,z,.8+.82*rng(),rng()*6);
    }
    for(const [x,z,angle] of [[463,278,.28],[458,338,-.55],[495,352,-1.3],[460,409,1.76],
        [351,174,-.57],[339,145,1.5],[376,151,.11],[379,127,-.84],[439,479,1.31],[65,498,.31]]){
      const y=ground(x,z);
      if(blocked(x,y,z,1.15)||water(x,z))continue;
      add('dead_tree_trunk_02',x,y-.13,z,.78,angle);
      for(let j=0;j<8;j++){
        const a=x+rng()*3.4-1.7,b=z+rng()*2-1;
        add(j%3?'fern':'weed_plant_02',a,ground(a,b)-.055,b,.34+.21*rng(),6*rng());
      }
    }
    // Dense, short-range ground cover along edges, away from lanes, stairs
    // and doorways. Seeded patches break up the meadows without a full grid.
    for(let i=0;i<240;i++){
      const x=342+rng()*114,z=429+rng()*98;
      if((x>390&&x<410&&z>475)||buildings.some(b=>Math.abs(x-b.x)<b.w*.5+2&&Math.abs(z-b.z)<b.d*.5+4))continue;
      patch(x,z,1.65,11);
    }
    for(const side of [-1,1]){
      for(let i=0;i<42;i++)patch(400+side*(10.65+rng()*1.8),485+rng()*26,.68,7);
      for(let i=0;i<36;i++)patch(400+side*43.5,443+2*i,1.1,11);
    }
    for(const side of [-1,1]){
      // Weeds at the planters and ruts with a clear corridor to the radio.
      for(let i=0;i<18;i++){
        const z=494+i*.84;
        patch(400+side*7.46,z,.37,4);
        if(i%4===1)patch(400+side*(3.93+rng()),z,.56,6);
      }
    }
    for(const b of buildings)if(b.type==='rowhouse'||b.type==='hangar'||b.type==='city'){
      for(const side of [-1,1])for(let i=0;i<b.d;i+=1.4)patch(b.x+side*(b.w/2+.86),b.z-b.d/2+i,.78,7);
    }
    for(const {x,z,h} of trees){
      const y=ground(x,z);
      if(h>10&&rng()<.7){
        const a=x+rng()*3-1.5,b=z+rng()*2.5-1.25;
        if(!blocked(a,ground(a,b),b,.22)&&!water(a,b)&&!nearRoad(a,b,6.7)){
          add('shrub_04',a,ground(a,b)-.13,b,.66+rng()*.97,rng()*6.28);
          if(rng()<.29)add('grass_medium_02',a+.62,ground(a+.62,b)-.05,b,.62,rng()*6);
        }
      }
      if(y<.1||y>68.8)add('shadow',x,y+.028,z,h*.58);
      if(y<.2&&h>12&&rng()<.22)add('pine_roots',x+.24,y-.057,z,.19+rng()*.09,rng()*6.28);
      if(rng()<.58)patch(x+1,z+1,2.2,7);
      if(rng()<.12){
        const px=x+2.1,pz=z-1.6,py=ground(px,pz);
        if(!blocked(px,py,pz,.8)&&!water(px,pz)&&!nearRoad(px,pz,7)){
          const stump=rng()<.25;
          add(stump?'stump':'rock',px,py-.095,pz,.26+rng()*.33,rng()*6);
        }
      }
    }
    for(const [x,z] of [[389,510],[416,492],[376,497],[426,481],[358,159],[373,305]]){
      const y=ground(x,z);
      if(blocked(x,y,z,.6))continue;
      add('stump',x,y-.065,z,.46,rng()*6);
      add('shadow',x,y+.035,z,2.32);
      for(let i=0;i<5;i++){
        const a=rng()*6.28;
        add('bark',x+1.05*Math.cos(a),y-.009,z+1.05*Math.sin(a),.033+rng()*.04,a);
      }
    }
    // The shrub scan contains thousands of individual leaf islands that
    // disappear at distance. Keep a second mesh only for the near ring.
    queue.set('bushDetail',queue.get('bush'));
    for(const [key,rows] of queue){
      const area=new T.Group();area.userData.range=ranges[key]||185;world.add(area);
      const shadow=key==='shadow';
      const detail=key==='bushDetail';
      area.userData.shrub=detail?1:key==='bush'?2:0;
      const geo=shadow?new T.PlaneGeometry().rotateX(-Math.PI/2):scanGeometry(key);
      const mesh=new T.InstancedMesh(geo,shadow?contactMaterial():fieldMaterial(detail?'bush':key),rows.length);
      mesh.name='pack/field/'+key;
      mesh.castShadow=!shadow&&!['grass','grassB','tuft','bark','flower_ursinia','pine_roots','weed_plant_02','grass_medium_02'].includes(key);
      mesh.receiveShadow=!shadow;
      for(let i=0;i<rows.length;i++){
        const {x,y,z,size,angle}=rows[i];
        obj.position.set(x,y,z);obj.rotation.y=angle;
        obj.scale.setScalar(shadow?size:size/geo.boundingBox.max.y);obj.updateMatrix();
        mesh.setMatrixAt(i,obj.matrix);
        mesh.setColorAt(i,tint.setScalar(shadow?1:.78+.34*(.5+.5*Math.sin(x*17+z))));
      }
      area.add(mesh);
    }
    queue.clear();
  }
  return {place,finish};
}

// Only generate fine meadow blades under the observer. A given grid cell
// always has the same cluster, even after travelling across the county.
export function meadow(world){
  const grass=scanGeometry('grass');
  const patch=new T.InstancedMesh(grass,fieldMaterial('grass'),2048);
  patch.name='Meadow';patch.frustumCulled=false;patch.receiveShadow=true;
  patch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const tmp=new T.Object3D(),tint=new T.Color();
  for(let i=0;i<2048;i++)patch.setColorAt(i,tint.setScalar(1));
  patch.instanceColor.setUsage(T.DynamicDrawUsage);
  world.add(patch);
  let lastX,lastZ,wasNear=false;
  return (eye,lite)=>{
    const near=!lite&&eye.y-ground(eye.x,eye.z)<9;
    const cx=Math.floor(eye.x/2),cz=Math.floor(eye.z/2);
    if(lastX===cx&&lastZ===cz&&near===wasNear)return;
    lastX=cx;lastZ=cz;wasNear=near;patch.visible=near;
    if(!near)return;
    let n=0;
    for(let j=cz-8;j<=cz+8;j++)for(let i=cx-8;i<=cx+8;i++){
      const rand=random(Math.imul(i,73856093)^Math.imul(j,19349663));
      const x=2*(i+rand()),z=2*(j+rand()),r=Math.hypot(eye.x-x,eye.z-z);
      if(r>16||nearRoad(x,z,6.3)||water(x,z)||inMarket(x,z)||Math.abs(x-605)<24&&z>218||z<102&&x<318||
         places.some(p=>Math.hypot(p.x-x,p.z-z)<11)||x>504&&x<590&&z>372&&z<505||
         buildings.some(b=>Math.abs(x-b.x)<b.w/2+.75&&Math.abs(z-b.z)<b.d/2+1)||
         fields.some(([a,b,w,d])=>x>a-1&&x<a+w+1&&z>b-1&&z<b+d+1))continue;
      const scale=(.12+rand()*.25)*(1-T.MathUtils.smoothstep(r,11,16));
      const count=4+Math.floor(rand()*7);
      for(let k=0;k<count&&n<2048;k++){
        const px=x+rand()*2-1,pz=z+rand()*2-1,y=ground(px,pz);
        if(blocked(px,y,pz,.15)||water(px,pz))continue;
        tmp.position.set(px,y-.045,pz);tmp.rotation.y=rand()*Math.PI*2;
        tmp.scale.setScalar(scale*(.63+rand()*.63)/grass.boundingBox.max.y);
        tmp.updateMatrix();patch.setMatrixAt(n,tmp.matrix);
        patch.setColorAt(n++,tint.setRGB(.61+rand()*.37,.82+rand()*.31,.48+rand()*.48));
      }
    }
    patch.count=n;
    for(const attr of [patch.instanceMatrix,patch.instanceColor]){
      attr.clearUpdateRanges();
      if(n){attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true}
    }
  };
}
