import {contour,bankSteps} from 'tide/moat.js';
// A continuous mountain rim behind the tree line. Vertex heights and
// colours meet at the seam, even when looking back from outside the keep.
import * as T from 'three';
import {seed,TAU,H,clamp} from 'tide/scenery.js';
import {districtMesh} from 'tide/sculpt.js';
import {grove} from 'tide/vegetation.js';
import {riverSurface} from 'tide/keep-river.js';
import {keepSites} from 'tide/keep-sites.js';

function mountains(scene,random){
  const pos=[],rgb=[],index=[];
  for(let j=0;j<3;j++){
    const n=512,r=119-j*20,high=29-7*j,base=pos.length/3;
    const haze=scene.fog.color,rock=new T.Color([0x1a2a39,0x0e1927,0x0a1321][j]);
    for(let i=0;i<n;i++){
      const a=TAU*i/n,dx=Math.sin(a),dz=Math.cos(a);
      const u=a+2.1*j;
      const h=high*(1+.21*Math.sin(6*u)+.14*Math.sin(11*u)+.061*Math.sin(27*u)+.067*Math.cos(51*u)+.07*random());
      for(let k=0;k<3;k++){
        const d=r+8*k+random()*3,y=k===0?-3:k===1?.54*h:h;
        pos.push(dx*d,y,dz*d);
        const t=clamp(1.02-y/high*.84+.022*Math.sin(41*u)+.029*random());
        const c=rock.clone().lerp(haze,t);
        rgb.push(c.r,c.g,c.b);
      }
      const p=base+i*3,q=base+((i+1)%n)*3;
      for(let k=0;k<2;k++)index.push(p+k,q+k,p+k+1,q+k+1,p+k+1,q+k);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(index);
  // Keep the three silhouettes in clear weather. During a whiteout,
  // let the same exponential fog that covers the trees erase the ridge.
  const ridge=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  ridge.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
      #if defined(USE_FOG) && defined(FOG_EXP2)
        float mist=.19+.81*smoothstep(.017,.034,fogDensity);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,mist);
      #endif`);
  };
  const rim=new T.Mesh(g,ridge);
  rim.name='Serrated ridge';scene.add(rim);
}

function woodline(scene,mats,k,random,arena,light){
  // A few dozen close trunks, then three denser bands of distant trees.
  // Each stand shares the original Blender geometry and per-instance tint.
  const groups=new Map(),v=new T.Object3D(),{hedge}=grove(k,random);
  function tree(x,z,size,name,close){
    v.position.set(x,-.09,z);
    v.rotation.set((random()-.5)*.075,TAU*random(),(random()-.5)*.08);
    const w=size*(.86+.34*random());
    v.scale.set(w,size,w);v.updateMatrix();
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push({matrix:v.matrix.clone(),tint:[0xc8e1bf,0x88ab98,0xbfcfb1,0xe9e8c4,0xa2c0ac][Math.floor(random()*5)]});
    if(close){
      k.shade(x,.012,z,4*w,4*w);
      if(random()<.7)hedge(x+.85,.02,z,.82+random());
    }
  }
  const trunks=arena.props.filter(b=>b.detail==='tree');
  for(const [i,b] of trunks.entries()){
    tree(b.x,b.z,b.h*.106,i%3===1?'fir':'fir-far',true);
    // Face the service lights into the field from the existing trunks.
    // No posts in a lane, even with a full pack arriving at that angle.
    if(i%9!==3)continue;
    k.at(b.x,3.73,b.z,Math.atan2(-b.x,-b.z),()=>{
      const cool=i%18===3,bulb=cool?0xafdfff:0xffb568;
      k.box(0,.23,.13,.21,.82,.24,0x705d4c,'iron');
      k.rod([0,.47,.16],[0,.47,1.13],.069,0x675047,'iron');
      k.rod([0,-.06,.17],[0,.47,.81],.042,0x896647,'iron');
      k.cyl(0,.29,1.07,.34,.29,0x596354,'iron',10,.33);
      k.cyl(0,.09,1.07,.16,.23,bulb,'glow',8);
      k.cyl(0,-.04,1.07,.18,.058,0x59483d,'trim',8);
      k.plane(0,.06,1.31,2.03,1.91,bulb,'shine');
      light.lamp(0,-.26,1.29,8.3,bulb,5.7);
    });
  }
  for(const [r,n] of [[54,85],[62,92],[73,119]]){
    for(let i=0;i<n;i++){
      const theta=(i+.8*random())*TAU/n,dist=r+random()*4;
      const x=Math.cos(theta)*dist,z=Math.sin(theta)*dist;
      const name=i%7===2?'elm-far':'fir-far';
      tree(x,z,(r>58?1.26:.88)+random()*.76,name,false);
    }
  }
  for(const [name,rows] of groups)for(const part of ['wood','leaves']){
    const g=districtMesh('botany-'+name+'-'+part),leaf=part==='leaves';
    const mesh=new T.InstancedMesh(g,mats.all[leaf?'canopy':'bark'],rows.length);
    mesh.name='Blackpine / '+name+' '+part;
    mesh.castShadow=true;mesh.receiveShadow=true;
    for(const [i,row] of rows.entries()){
      mesh.setMatrixAt(i,row.matrix);
      mesh.setColorAt(i,new T.Color(leaf?row.tint:0xb4a89b));
    }
    scene.add(mesh);
  }
}

const riverLevel=.006;
function banks(k,wall,crossing){
  const {z0:inner,z1:outer}=crossing,steps=bankSteps;
  const level=riverLevel;
  for(let side=0;side<4;side++)k.at(0,0,0,side*H,()=>{
    // Rows are [distance, elevation, inner/outer contour weight, colour].
    // Each strip shares its edge vertices with the next. World-space UVs
    // line the stones up with the submerged gravel in the river shader.
    function strip(name,rows){
      const xyz=[],uv=[],rgb=[],indices=[],n=rows.length;
      for(let i=0;i<=steps;i++){
        const t=i*2/steps-1;
        for(let j=0;j<n;j++){
          const [d,height,weight,tint]=rows[j];
          const r=d+Math.abs(weight)*contour(side,t,weight>0);
          // Recess the dry approaches beneath the lowered gates. Across
          // the channel, the raised gravel lip must not poke through the
          // narrow plank joints. Keep the wet edge shared with the river.
          const track=clamp((crossing.w*.5+.6-Math.abs(t*r))/.4);
          let y=height;
          // Lift only the background, beyond all four play boundaries.
          // A continuous angle at the corners closes the sightline under
          // the distant fir trees without adding rocks to the spawn lanes.
          if(d>52){
            const angle=side*H+Math.atan(t);
            y*=1+.31*Math.sin(9*angle)+.22*Math.cos(17*angle)+.063*Math.sin(51*angle);
          }
          if(d<inner)y+=(-.022-height)*track*clamp((d-wall)/.25);
          else if(d>outer&&d<=52)y-=height*track;
          xyz.push(t*r,y,r);
          uv.push(t,j/(n-1));
          rgb.push(...new T.Color(tint).toArray());
          if(i&&j){
            const v=i*n+j;
            indices.push(v-n-1,v-n,v-1,v-1,v-n,v);
          }
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.setIndex(indices);g.computeVertexNormals();
      k.put(g,0,0,0,1,1,1,0xffffff,name);
    }
    const left=[inner-1.16,0,-.8,0xb7bda4],right=[outer+1.16,0,.8,0xb7bda4];
    const stonesA=[inner-.46,.024,-1,0xb8afa0],stonesB=[outer+.46,.024,1,0xb8afa0];
    strip('turf',[[wall,0,0,0x94b395],[wall+.25,0,0,0x94b395],[inner-1.74,0,0,0xc3c6aa],left]);
    strip('silt',[left,stonesA]);
    strip('shingle',[stonesA,[inner-.18,.031,-1,0xc5c1ac],[inner-.016,.008,-1,0x718487],[inner,level,-1,0x687e81]]);
    strip('moat',[[inner,level,-1,0xffffff],[outer,level,1,0xffffff]]);
    strip('shingle',[[outer,level,1,0x687e81],[outer+.18,.031,1,0xc5c1ac],stonesB]);
    strip('silt',[stonesB,right]);
    strip('turf',[right,[outer+2,0,0,0xc3c6aa],[36,0,0,0xc5debc],[46,0,0,0x90ab91],
      [52,0,0,0x80957f],[63,1.91,0,0x677768],[72,3.34,0,0x506151],[90,5.5,0,0x465450]]);
  });
  k.flush('Blackpine banks',false);
}

// Blend the forest mud into turf on the dry side and wet gravel at
// the waterline. The silt slope rises 24 mm inwards on either bank.
function bankMaterials(mats){
  const mud=mats.photo('silt','mud_forest',2.94,1.7,.67,.64,'mud_forestN');
  const stone=mats.photo('shingle','river_small_rocks',2.48,1.7,.44,.83,'river_small_rocksN');
  // Reuse the dirt and leaf photographs on the field. Sample both banks
  // in metres so the path continues through the mud right up to the deck.
  const turf=mats.all.turf;
  const field=`
    vec2 land=abs(posSite.xz);
    float rangeXZ=max(land.x,land.y);
    float crossXZ=min(land.x,land.y);
    float patchiness=texture2D(weatherMap,posSite.xz*.026).r-.5;
    float flecks=blades.g-.23;
    float approach=1.-smoothstep(1.17,2.25,crossXZ+patchiness*2.15+flecks*1.4);
    float track=approach*(1.-smoothstep(26.,35.,rangeXZ+patchiness*6.));
    float shade=smoothstep(36.,48.,length(land)+patchiness*18.);
    float earth=clamp(track+.68*smoothstep(.09,.27,patchiness+flecks*.48),0.,1.);
    vec3 ground=mix(blades,soil,earth);
    if(sceneDetail>.5){
      vec3 litter=texture2D(leafLitter,posSite.xz/3.17).rgb;
      ground=mix(ground,litter*vec3(1.24,1.51,1.32),
        shade*smoothstep(-.19,.17,patchiness+.55*flecks+.18*shade));
    }
  `;
  turf.onBeforeCompile=s=>{
    s.uniforms.wetSoil={value:mud.map};
    s.uniforms.leafLitter={value:mats.all.mulch.map};
    s.fragmentShader='uniform sampler2D wetSoil,leafLitter;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 blades=texture2D(map,vMapUv).rgb;
        vec3 soil=sqrt(texture2D(wetSoil,posSite.xz/2.94).rgb);
        ${field}
        diffuseColor.rgb*=ground;`)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor-=.37*earth;`);
  };
  mud.onBeforeCompile=s=>{
    s.uniforms.grass={value:turf.map};
    s.uniforms.pebbles={value:stone.map};
    s.uniforms.leafLitter={value:mats.all.mulch.map};
    s.vertexShader='varying float stony;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      stony=clamp(position.y/.024,0.,1.);`);
    s.fragmentShader='varying float stony;uniform sampler2D grass,pebbles,leafLitter;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 soil=sqrt(texture2D(map,vMapUv).rgb);
        vec3 blades=texture2D(grass,posSite.xz/4.26).rgb;
        vec3 rocks=texture2D(pebbles,posSite.xz/2.48).rgb;
        ${field}
        float t=stony+(soil.g-.14)*1.4*stony*(1.-stony);
        vec3 bank=mix(.953*ground,soil,smoothstep(.0,.49,t));
        diffuseColor.rgb*=mix(bank,rocks,smoothstep(.49,1.,t));`);
  };
}

function crossings(k,light,random,crossing){
  const pebble=new T.IcosahedronGeometry(1);
  const {box,at,cyl}=k,{w,z:mid,z0:inner,z1:outer,d}=crossing;
  for(let side=0;side<4;side++)at(0,0,0,side*H,()=>{
    for(const radius of [inner,outer]){
      for(let i=0;i<35;i++){
        const t=(random()-.5)*1.96;
        const r=radius+contour(side,t,radius===outer);
        if(Math.abs(t*r)<w/2+.67)continue;
        const x=t*r,z=r+(radius===outer?1:-1)*(.51*random()-.23);
        const size=.059+.22*random()**2;
        for(let j=0;j<3;j++){
          const s=size/(1+j*.86);
          k.put(pebble,x+j*.18,.009,z+random()*.21,s*1.44,s*.64,s,0xb3b1a5,'shingle',random()*H,.2,random()*.55);
        }
        if(random()<.45)k.put(districtMesh('botany-reeds-leaves'),x,-.064,z,.67,.51+random()*.34,.71,0xa5ae83,'canopy',random()*H);
      }
    }
    // Continuous timber from the drawbridge toe to the dry landing.
    const length=d+.45,n=32;
    box(0,.009,inner+length/2,w,.03,length,0x4c3f36,'iron');
    for(let i=0;i<n;i++){
      const z=inner+(i+.5)*length/n;
      box(0,.016,z,w,.052,length/n-.012,[0xb59073,0xd3b291,0xbba388][i%3],'clapboard');
    }
    for(const sign of [-1,1]){
      const x=sign*w/2;
      box(x-.076*sign,.056,inner+length/2,.146,.041,length,0x695e52,'iron');
      for(const z of [inner+.3,mid,outer-.3]){
        cyl(x,.26,z,.13,.55,0x8b674a,'bark',8);
        for(const y of [.16,.51,.81])cyl(x,y,z,.142,.079,0x6a5747,'iron',8);
        cyl(x,.66,z,.104,.21,0xffb85d,'glow',8);
        cyl(x,.88,z,.17,.085,0x70554a,'iron',8,.46);
        for(const s of [-1,1])box(x+.096*s,.66,z,.026,.25,.036,0x6a5641,'trim');
        for(const angle of [0,H])k.plane(x,.66,z,1.27,1.14,0xff9e43,'mist',angle);
        light.lamp(x,.79,z,3.36,0xffa253,4.1);
      }
    }
  });
  k.flush('Timber crossings');
}

export function forest(scene,arena,mats,k,light){
  const random=seed(78261),{shoot,hedge}=grove(k,random);
  mountains(scene,random);
  const crossing=arena.strips.find(s=>s.detail==='boardwalk'&&s.z>0);
  bankMaterials(mats);
  const water=riverSurface(mats,crossing,riverLevel);
  mats.all.canopy.emissive.set(0x0a1218);
  // Grazing lights should catch the blades as well as the soil. The
  // downward forest light otherwise leaves dark cutouts over bright grass.
  mats.all.shoot.emissive.set(0x30392a);
  mats.all.shoot.emissiveMap=mats.all.shoot.map;
  banks(k,arena.houses[0].x1,crossing);
  crossings(k,light,random,crossing);
  woodline(scene,mats,k,random,arena,light);
  const fields=keepSites().filter(s=>s.type==='field');
  const towers=arena.houses[0].towers;
  for(let i=0;i<2800;i++){
    const a=random()*TAU,r=16+random()*36,x=r*Math.cos(a),z=r*Math.sin(a);
    const d=Math.max(Math.abs(x),Math.abs(z)),t=Math.min(Math.abs(x),Math.abs(z));
    if(d<arena.houses[0].x1+.35||d>crossing.z0-1.01&&d<crossing.z1+1.01||t<2.5&&d<26)continue;
    // Keep cards out of tower walls, painted build rings and fence feet.
    if(towers.some(b=>Math.abs(x-b.x)<b.w/2+.35&&Math.abs(z-b.z)<b.d/2+.35))continue;
    if(fields.some(b=>{
      const dx=Math.abs(x-b.x),dz=Math.abs(z-b.z);
      return dx*dx+dz*dz<1.35**2||(b.dx?dx<.49&&dz<.5*b.width+.36:dz<.49&&dx<.5*b.width+.36);
    }))continue;
    if(r>43&&random()>.67)hedge(x,0,z,.77+random()*1.23);
    else shoot(x,-.03,z,.25+random()*(r>36?1.11:.45));
  }
  k.flush('Bramble and fern',false);
  return water;
}
