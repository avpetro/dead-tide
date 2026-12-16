import * as T from 'three';
import {origin,relays,furnishing} from 'tide/lantern.js';

// The texture array gives each authored surface its own complete mip chain
// and wrap mode. Separate opaque and cutout draws allow early depth rejection.
let library;
export async function warmArcade(){
  const img=new Image();
  img.src=window.fieldArt['arcade.webp'];
  const [raw]=await Promise.all([
    fetch(window.fieldArt['arcade.bin']).then(async r=>{
      if(!r.ok)throw Error('Missing district');
      const gzip=new DecompressionStream('gzip');
      return new Response(r.body.pipeThrough(gzip)).arrayBuffer();
    }),
    img.decode()
  ]);
  const length=new DataView(raw).getUint32(0,true);
  const {models,layers}=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,length)));
  const side=img.width/12,c=document.createElement('canvas');
  c.width=c.height=side;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  const rgba=new Uint8Array(layers*side*side*4);
  ctx.globalCompositeOperation='copy';
  for(let i=0;i<layers;i++){
    ctx.drawImage(img,i%12*side,Math.floor(i/12)*side,side,side,0,0,side,side);
    rgba.set(ctx.getImageData(0,0,side,side).data,i*side*side*4);
  }
  const tiles=new T.DataArrayTexture(rgba,side,side,layers);
  tiles.wrapS=tiles.wrapT=T.RepeatWrapping;
  tiles.generateMipmaps=true;tiles.minFilter=T.LinearMipmapLinearFilter;
  tiles.magFilter=T.LinearFilter;tiles.anisotropy=2;tiles.needsUpdate=true;
  const bytes=new DataView(raw);
  let at=4+length;
  for(const m of Object.values(models)){
    const n=m.count,g=m.geometry=new T.BufferGeometry();
    const p=new Float32Array(n*3),uv=new Float32Array(n*2),normal=new Int8Array(n*3),surface=new Uint8Array(n*3);
    for(let i=0;i<n;i++,at+=16){
      for(let j=0;j<3;j++){
        p[3*i+j]=bytes.getInt16(at+j*2,true)/256;
        normal[3*i+j]=bytes.getInt8(at+10+j);
        surface[3*i+j]=bytes.getUint8(at+13+j);
      }
      uv[i*2]=bytes.getInt16(at+6,true)/256;
      uv[i*2+1]=bytes.getInt16(at+8,true)/256;
    }
    g.setAttribute('position',new T.BufferAttribute(p,3));
    g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setAttribute('district',new T.BufferAttribute(surface,3));
    g.setIndex(new T.BufferAttribute(new Uint32Array(raw.slice(at,at+m.indexCount*4)),1));
    at+=m.indexCount*4;
  }
  if(at!==raw.byteLength||!models.row)throw Error('Incomplete district');
  library={models,tiles,day:{value:1},power:{value:0},wash:{value:null}};
}
function facades(masked=false){
  const mat=new T.MeshPhongMaterial({side:T.DoubleSide,specular:0x171718,shininess:28});
  mat.customProgramCacheKey=()=>masked?'lantern-leaves':'lantern-row';
  mat.onBeforeCompile=s=>{
    s.uniforms.arcadeLayers={value:library.tiles};
    s.uniforms.wash=library.wash;
    s.uniforms.rowDay=library.day;s.uniforms.power=library.power;
    const vars='varying vec3 panelUV;varying vec2 lighting;varying vec3 streetPos;\n';
    s.vertexShader=vars+'attribute vec3 district;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      streetPos=position;
      #ifdef USE_INSTANCING
        streetPos=(instanceMatrix*vec4(position,1.)).xyz-vec3(${origin.x}.,0.,${origin.z}.);
      #endif
      panelUV=vec3(uv,district.x);
      lighting=district.yz/255.;
    `);
    s.fragmentShader=vars+'uniform highp sampler2DArray arcadeLayers;uniform sampler2D wash;uniform float rowDay,power;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec4 paint=texture(arcadeLayers,panelUV);
      ${masked?'if(paint.a<.37)discard;':''}
      vec3 pigment=sRGBTransferEOTF(paint).rgb;
      #ifdef USE_INSTANCING
        // Muted upholstery, wood and sheet metal in the imported interiors.
        float tone=dot(pigment,vec3(.2126,.7152,.0722));
        pigment=mix(pigment,vec3(tone),.36)*(.46+.24*smoothstep(0.,1.4,streetPos.y));
      #endif
      vec3 spill=texture2D(wash,(streetPos.xz+100.)/216.).rgb;
      spill*=1.-smoothstep(4.,13.,streetPos.y);
      vec3 bounced=vec3(.078,.094,.132)*(.25+rowDay)+spill*vec3(1.25,.64,.29)*(.94+.58*power);
      diffuseColor.rgb*=pigment*lighting.x;
      totalEmissiveRadiance+=pigment*bounced*(.38+.62*lighting.x);
      if(lighting.y>.9){
        totalEmissiveRadiance+=vec3(2.2,1.06,.29)*(pigment+.66)*(.6+.7*power);
      }else if(lighting.y>.4){
        // Alternate occupied windows in the upper storeys. Floor-to-floor
        // variation stays fixed as the player walks past the shopfronts.
        float pane=dot(floor(streetPos/vec3(4.,5.,4.)),vec3(.41,.31,.73));
        float warm=step(.49-power*.19,fract(pane));
        vec3 glass=mix(vec3(.038,.086,.132)*(.07+rowDay),vec3(.29,.119,.031)*(.7+.6*power),warm);
        totalEmissiveRadiance+=glass*(.51+pigment);
      }else if(lighting.y>.15){
        // Grazing wet stone picks up the sky and warm shop lights.
        float grazing=pow(1.-abs(normalize(vViewPosition).y),4.);
        totalEmissiveRadiance+=grazing*(vec3(.019,.031,.046)*rowDay+spill*vec3(.14,.069,.026))*(.12+pigment*2.);
      }
    `);
  };
  return mat;
}

export function indoorProps(scene){
  const group=new T.Group(),mat=facades(),tmp=new T.Object3D();
  group.userData.range=88;
  scene.add(group);
  for(const key of new Set(furnishing.map(p=>p.key))){
    const items=furnishing.filter(p=>p.key===key);
    const mesh=new T.InstancedMesh(library.models[key].geometry,mat,items.length);
    mesh.name='Interiors / '+key;mesh.castShadow=mesh.receiveShadow=true;
    items.forEach(({x,z,h,angle,y},i)=>{
      tmp.position.set(x,y,z);tmp.rotation.y=angle;tmp.scale.setScalar(h);tmp.updateMatrix();
      mesh.setMatrixAt(i,tmp.matrix);mesh.setColorAt(i,new T.Color(0xffffff));
    });
    group.add(mesh);
  }
}
export function district(scene){
  const row=library.models.row,geo=row.geometry;
  const mesh=new T.Mesh(geo,[facades(),facades(true)]);
  // Fill depth before drawing terrain, buildings and distant woods
  // behind the storefronts. The sky already renders at the far plane.
  mesh.renderOrder=-10;
  mesh.name='Lantern Row';mesh.castShadow=mesh.receiveShadow=true;
  mesh.frustumCulled=false;mesh.position.set(origin.x,0,origin.z);scene.add(mesh);
  const ids=geo.index.array,active=new T.BufferAttribute(new Uint32Array(ids.length),1).setUsage(T.DynamicDrawUsage);
  geo.setIndex(active);
  const blocks=row.tiles.map(([i,n,k,detail,masked,x,y,z,a,b,c])=>({
    high:ids.subarray(i,i+n),low:k===n?null:ids.subarray(i+n,i+n+k),detail,masked,
    box:new T.Box3(new T.Vector3(x,y,z),new T.Vector3(a,b,c)).translate(mesh.position)
  }));
  return (eye,frustum,shadow,lite,day,signal)=>{
    const filtering=lite?1:2;
    if(library.tiles.anisotropy!==filtering){
      library.tiles.anisotropy=filtering;library.tiles.needsUpdate=true;
    }
    library.day.value=day;
    library.power.value=signal&1;
    let changed=false;
    for(const t of blocks){
      const distance=t.box.distanceToPoint(eye);
      const visible=(!t.detail||distance<(lite?36:71))&&
        (frustum.intersectsBox(t.box)||!!shadow&&shadow.intersectsBox(t.box));
      const use=visible?(t.low&&distance>(lite?23:42)?t.low:t.high):null;
      if(use!==t.current){t.current=use;changed=true}
      t.depth=distance;
    }
    if(!changed)return;
    let n=0;
    geo.clearGroups();
    const visible=blocks.filter(t=>t.current?.length).sort((a,b)=>a.depth-b.depth);
    for(const pass of [0,1]){
      const begin=n;
      for(const t of visible)if(+t.masked===pass){
        active.array.set(t.current,n);n+=t.current.length;
      }
      if(n>begin)geo.addGroup(begin,n-begin,pass);
    }
    geo.setDrawRange(0,n);mesh.visible=n>0;
    if(!n)return;
    active.clearUpdateRanges();active.addUpdateRange(0,n);active.needsUpdate=true;
  };
}

function enamel(p){
  const c=document.createElement('canvas');
  c.width=768;c.height=256;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#112027';ctx.fillRect(0,0,768,256);
  ctx.lineWidth=8;ctx.strokeStyle=p.color;ctx.strokeRect(10,10,748,236);
  ctx.fillStyle=p.color;ctx.fillRect(24,24,186,208);
  ctx.fillStyle='#142330';ctx.textAlign='center';ctx.font='bold 134px sans-serif';ctx.fillText(p.code,117,177,169);
  ctx.fillStyle='#ffebca';ctx.font='bold 110px sans-serif';ctx.fillText(p.sign,481,149,487);
  ctx.fillStyle=p.color;ctx.font='bold 34px monospace';ctx.fillText(p.code==='↑'?'H O L L I S    F A R M    •    1 1 0 m':'B L A C K P I N E   /   E M S',481,206,463);
  for(const x of [38,730])for(const y of [40,216]){
    ctx.fillStyle='#677477';ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.BoxGeometry(3.3,1.1,.064),new T.MeshBasicMaterial({map}));
}
export function festival(scene,batch){
  const group=new T.Group();group.userData.range=150;scene.add(group);
  const {part,box,beam,finish}=batch(group);
  const exit=enamel({sign:'SOUTH GATE   /   SHUTTLE',code:'↑',color:'#80fde1'});
  exit.position.set(292.5,6,483.1);exit.scale.x=3.45;exit.rotation.y=Math.PI-.751;group.add(exit);
  const glows=[];
  const plane=document.createElement('canvas');plane.width=plane.height=432;
  const pen=plane.getContext('2d');
  pen.fillStyle='black';pen.fillRect(0,0,432,432);
  pen.globalCompositeOperation='lighter';
  function splash(x,z,r,color){
    x=(100+x)*2;z=(100+z)*2;
    const glow=pen.createRadialGradient(x,z,0,x,z,r*2);
    glow.addColorStop(0,color);glow.addColorStop(1,'transparent');
    pen.fillStyle=glow;pen.fillRect(x-r*2,z-r*2,r*4,r*4);
  }
  // Pool streetlight vertices so each fixture contributes just one halo.
  const {position:pos,district:surf}=library.models.row.geometry.attributes,fixtures=new Set();
  for(let i=0;i<pos.count;i++){
    if(surf.getZ(i)<254)continue;
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    if(y<3.7||y>9||fixtures.has(Math.round(x)+','+Math.round(z)))continue;
    fixtures.add(Math.round(x)+','+Math.round(z));
    glows.push([origin.x+x,y,origin.z+z,2.8,0xff9538]);
    splash(x,z,6,'#656565');
  }
  for(const p of relays){
    splash(p.x-origin.x,p.z-origin.z,6,p.color);
    const sign=enamel(p);
    sign.position.set(p.x,3.1,p.z);sign.rotation.y=p.angle;group.add(sign);
    for(const side of [-1,1]){
      const x=p.x+Math.cos(p.angle)*1.38*side,z=p.z-Math.sin(p.angle)*1.38*side;
      box(x,1.27,z,.105,2.53,.105,0x253439,0,p.angle);
      box(x,3.78,z,.18,.21,.18,p.color,0,p.angle,0,'light');
    }
    box(p.x,2.53,p.z,3.4,.045,.11,p.color,0,p.angle,0,'light');
  }
  // Strings follow the two street axes. Alternate small bare bulbs with
  // ribbed silk shades. The catenary is fixed so shadows can stay cached.
  const strings=[];
  for(let i=0;i<5;i++)strings.push([[-20+i*6,-8-i*6],[-3+i*5,1-i*7]]);
  for(let i=0;i<5;i++)strings.push([[-11+9*i,17+3.4*i],[-3+9*i,-2+3.5*i]]);
  for(const [index,[[x,z],[a,b]]] of strings.entries()){
    const n=20;
    let prev;
    for(let j=0;j<=n;j++){
      const t=j/n,px=origin.x+x+(a-x)*t,pz=origin.z+z+(b-z)*t;
      const y=8+(index%2)*1.45-8.4*t*(1-t);
      const pt=[px,y,pz];
      if(prev)beam(prev,pt,.025,0x201d1e);
      prev=pt;
      if(!j||j===n)continue;
      if(j%4===2){
        const color=[0xff552b,0xffb743,0xff7648,0xffe590][(index+j/2|0)%4];
        glows.push([px,y-.32,pz,2.2,color]);
        splash(px-origin.x,pz-origin.z,6.8,'#292929');
        part('lens',px,y-.32,pz,.47,.61,.47,color,0,0,0,'light');
        for(const s of [-1,1])part('round',px,y-.32+s*.29,pz,.21,.082,.21,0x612b23);
        part('round',px,y-.73,pz,.046,.24,.046,0xc5241f);
      }else part('lens',px,y-.07,pz,.105,.145,.105,0xffefac,0,0,0,'light');
    }
  }
  const map=new T.CanvasTexture(plane);map.flipY=false;library.wash.value=map;
  finish();
  halos(scene,glows);
}

// Camera-facing additive falloff, batched in one draw with depth testing.
function halos(scene,points){
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 st;varying vec3 hue;
      void main(){
        vec4 pos=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        pos.xy+=position.xy*instanceMatrix[0].x;
        pos.z+=.31;
        gl_Position=projectionMatrix*pos;
        st=uv-.5;hue=instanceColor*(1.-smoothstep(34.,98.,-pos.z));
      }`,
    fragmentShader:`varying vec2 st;varying vec3 hue;
      void main(){
        float f=clamp(1.-length(st)*2.,0.,1.);
        gl_FragColor=vec4(hue,.39*f*f*f);
      }`
  }),points.length);
  const m=new T.Matrix4();
  points.forEach(([x,y,z,w,tint],i)=>{
    mesh.setMatrixAt(i,m.makeScale(w,w,w).setPosition(x,y,z));
    mesh.setColorAt(i,new T.Color(tint));
  });
  mesh.computeBoundingSphere();scene.add(mesh);
}

export function signalLights(parent){
  const lights=relays.map(p=>{
    const mesh=new T.Mesh(new T.CylinderGeometry(.14,.14,.51,12),new T.MeshBasicMaterial({color:p.color}));
    mesh.position.set(p.x,3.94,p.z);parent.add(mesh);return mesh;
  });
  const ring=new T.Mesh(new T.RingGeometry(13.86,14,96),new T.MeshBasicMaterial({
    color:0x42ffd4,transparent:true,depthWrite:false,side:T.DoubleSide
  }));
  ring.rotation.x=-Math.PI/2;
  ring.position.set(relays[2].x,.17,relays[2].z);parent.add(ring);
  return (signal,time,eye)=>{
    for(const [i,m] of lights.entries()){
      m.visible=eye.distanceToSquared(m.position)<110**2;
      const done=signal.mask&(1<<i);
      m.material.color.set(done?0x4cfdbd:relays[i].color);
      if(!done)m.material.color.multiplyScalar(1.25+.72*Math.sin(time*4));
    }
    ring.visible=signal.started&&signal.mask!==7;
    ring.material.opacity=.46+.19*Math.sin(time*4);
  };
}
