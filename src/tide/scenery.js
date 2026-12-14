// Indexed, world-space meshes for static scenery. Geometry is grouped by
// finish and building so damage can hide one structure without rebuilding
// the neighbourhood. Cached primitives avoid an allocation per fence slat.
import * as T from 'three';
import {canopyMaterial} from 'tide/botany.js';
import {geometryFor} from 'tide/packs.js';
import {wearAtlas} from 'tide/aftermath.js';
import {outline,sections,updateDetail} from 'tide/detail.js';
export const PI=Math.PI, H=PI/2, TAU=PI*2;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const seed=value=>()=>((value=Math.imul(value,1664525)+1013904223>>>0)/4294967296);
const cube=new T.BoxGeometry(),plate=new T.PlaneGeometry(),tubes=new Map(),spheres=new Map(),rings=new Map();
const axis=new T.Vector3(0,1,0),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),V=new T.Vector3();
const mat=new T.Matrix4(),basis=new T.Matrix3(),tint=new T.Color(),N=new T.Vector3();
const photos=new Map();
let samples=4;
function textureQuality(mode){
  // Oblique roof and road textures retain detail at grazing angles.
  // Performance keeps the original single sample.
  const next=mode>=3?16:mode===2?8:mode===1?2:1;
  if(next===samples)return;
  samples=next;
  for(const map of photos.values()){
    map.anisotropy=next;
    if(map.image)map.needsUpdate=true;
  }
}
export function scan(file,linear=false){
  if(!photos.has(file)){
    const map=new T.TextureLoader().load(window.art[file]);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    if(!linear)map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=samples;
    photos.set(file,map);
  }
  return photos.get(file);
}
export function paper(w,h,paint){
  const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
  const t=new T.CanvasTexture(sheet);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  if(paint)paint(sheet.getContext('2d'),w,h);
  return t;
}
function edgeTexture(power,square=false){
  return paper(128,128,c=>{
    const a=c.createImageData(128,128);
    for(let i=0;i<128*128;i++){
      const x=Math.abs(i%128-63.5)/64,y=Math.abs((i>>7)-63.5)/64;
      const r=square?Math.max(x,y):Math.sqrt(x*x+y*y);
      a.data.fill(255,4*i,4*i+3);a.data[i*4+3]=255*clamp(1-r*r)**power;
    }
    c.putImageData(a,0,0);
  });
}

// Small sprays are stamped once into a shared alpha-tested canopy card. The
// silhouette has actual gaps between twigs and casts many soft-edged shadows.
function coppice(){
  const random=seed(53572);
  return paper(768,768,(c,w,h)=>{
    c.translate(w/2,h*.89);
    const foliage=['#7a9b45','#88a34c','#bac86a','#648338','#6d863c','#547038'];
    function branch(x,y,t,len,r,steps){
      const u=x+len*Math.sin(t),v=y-len*Math.cos(t);
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
      c.lineWidth=r;c.strokeStyle=steps>1?'#523e27':'#55612d';c.stroke();
      if(!steps){
        for(let i=0;i<11;i++){
          const a=random()*Math.PI*2,l=4+random()*43;
          c.save();c.translate(u+l*Math.cos(a),v+l*Math.sin(a));c.rotate(a+random()*.75);
          const n=12+random()*22;
          c.fillStyle=foliage[random()*foliage.length|0];c.beginPath();c.moveTo(0,0);
          c.bezierCurveTo(n*.4,-n*.52,n*.69,-n*.27,n,0);c.bezierCurveTo(n*.66,n*.3,n*.22,n*.41,0,0);c.fill();
          c.restore();
        }
      }else for(let i=-1;i<=1;i++){
        const u1=u+(x-u)*random()*.34,v1=v+(y-v)*random()*.34;
        branch(u1,v1,t+i*.73+(random()-.5)*.68,len*(.62+random()*.22),r*.65,steps-1);
      }
    }
    for(let j=-1;j<=1;j++)branch(0,0,j*.64,188,7.8,3);
  });
}
export function finishes(hotel){
  const all={},plain=(key,rough=.88,metal=0)=>all[key]=new T.MeshStandardMaterial({roughness:rough,metalness:metal,vertexColors:true});
  function photo(key,file,unit,gain=1,rough=.9,bump=.0,normal){
    const m=plain(key,rough);
    m.map=scan(file);
    if(normal){m.normalMap=scan(normal,true);m.normalScale.setScalar(bump)}
    else if(bump){m.bumpMap=m.map;m.bumpScale=bump}
    m.userData={unit,gain};
    return m;
  }
  function flat(key,map,params={}){
    const m=all[key]=new T.MeshBasicMaterial({map,vertexColors:true,...params});
    return m;
  }
  function leaves(key,file,threshold=.42){
    const m=all[key]=new T.MeshLambertMaterial({map:scan(file),alphaMap:scan(file+'Mask',true),alphaTest:threshold,
      side:T.DoubleSide,vertexColors:true,shadowSide:T.DoubleSide});
    m.userData.gain=2.46;
  }
  all.canopy=canopyMaterial(hotel);
  all.trace=wearAtlas();all.trace.userData.gain=1.68;
  // Mortar leaks should stain the finish underneath. Use a separate
  // transparent pass for the soft edges, keep the debris cutouts crisp.
  all.damp=all.trace.clone();
  Object.assign(all.damp,{transparent:true,depthWrite:false,opacity:hotel?.42:.28,alphaTest:.028});
  plain('paint');plain('trim',.47,.12);plain('brass',.31,.49);plain('lacquer',.23,.13);
  flat('glow',null).userData.gain=3.6;
  flat('ink',null);
  flat('mist',edgeTexture(4.2),{transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  flat('shine',edgeTexture(3),{transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.29});
  flat('shade',edgeTexture(2),{transparent:true,depthWrite:false,opacity:.75,side:T.DoubleSide});
  flat('contact',edgeTexture(1.75,true),{transparent:true,depthWrite:false,opacity:.56});
  flat('glass',null,{transparent:true,depthWrite:false,opacity:.2,side:T.DoubleSide});
  photo('cement','concrete',4.2,1.32,.84,.69,'concreteN');
  photo('iron','patina',3.18,2,.69,.58,'patinaN');
  photo('plaster','painted_plaster_wall',3.85,1.55,.9,.026);
  photo('wood','herringbone_parquet',3.18,1.44,.48,.022);
  photo('bark','jolcham_oak_bark_01',1.61,1.31,.93,.043);
  photo('leather','fabric_leather_01',1.6,2.39,.59,.015);
  photo('pavers','checkered_pavement_tiles',4.8,2.24,.44,.017);
  if(!hotel){
    // Preserve fractional coverage on the long utility lines, even at
    // low dynamic resolutions. Widen slightly with distance and fade
    // in proportion to the covered area.
    const cable=flat('cable',null,{transparent:true,depthWrite:false});
    cable.onBeforeCompile=s=>{
      s.vertexShader='varying float spanAlpha;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float width=max(.023,-(modelViewMatrix*vec4(position,1.)).z*.00208);
        transformed+=normal*(width-.023);
        spanAlpha=clamp(.024/width,.21,1.);
      `);
      s.fragmentShader='varying float spanAlpha;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.a*=spanAlpha;
      `);
    };
    photo('brick','red_bricks_02',3.36,1.22,.95,.051);
    photo('clapboard','distressed_painted_planks',3.84,2.55,.9,.029).userData.flip=true;
    photo('slate','grey_roof_01',2.92,1.08,.86,.037);
    photo('turf','leafy_grass',4.26,1.62,.96,.035);
    photo('mulch','dry_decay_leaves',3.17,.89,.92,.035);
    photo('road','Color',5.6,1.12,.88,.75,'NormalGL');
  }
  photo('wall','decrepit_wallpaper',2.83,1.94,.97,.026);
  photo('wainscot','dark_paneled_wood',3.28,7.33,.38,.032);
  photo('marble','marble_01',3.2,1.48,.31,.013);
  photo('rot','peeling_painted_wall',3.26,2.1,.9,.026);
  if(!hotel){
    all.leaf=new T.MeshLambertMaterial({map:coppice(),alphaTest:.41,side:T.DoubleSide,shadowSide:T.DoubleSide,vertexColors:true,emissive:0x161c0c});
    all.leaf.userData.gain=2.8;
    leaves('shoot','grass_bermuda_01',.22);leaves('ivy','shrub_01',.4);
    leaves('lace','jacaranda_tree_leaves',.28);
  }
  leaves('frond','fern_02',.29);
  return {all,plain,photo,flat};
}

// One atlas carries the printed and engraved signs of a whole district.
// Pad the edges to prevent neighbouring text leaking into the mip chain.
export function lettering(materials,hotel){
  const map=paper(2048,2048),c=map.image.getContext('2d'),labels=new Map();
  const finish=materials.flat('type',map,{alphaTest:.32});
  materials.all.print=new T.MeshStandardMaterial({map,alphaTest:.36,roughness:.73,vertexColors:true});
  const rnd=seed(12315);
  function label(text,bg='#1c2421',fg='#dfd6b7',font=hotel?'serif':'Cond',line=true){
    const key=[text,bg,fg,font,line].join('.');
    if(labels.has(key))return labels.get(key);
    if(labels.size>=128)throw Error('District lettering atlas full');
    const i=labels.size,x=i%4*512,y=(i>>2)*64;
    c.save();c.translate(x,y);
    if(bg){
      c.fillStyle=bg;c.fillRect(0,0,512,64);
      if(line){c.strokeStyle=fg;c.lineWidth=1.7;c.strokeRect(7,4.7,498,54.6)}
    }
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';
    const len=text.length,compact=font==='Cond'||font==='Anton';
    const size=compact?48:45;
    c.font=(compact?'':'bold ')+size+'px '+font;
    const measure=c.measureText(text).width;
    const scale=clamp(468/measure,.36,len<5?4:len<9?2.1:1.45);
    c.translate(256,0);c.scale(scale,1);
    c.fillText(text,0,compact?34:35,464/scale);
    c.restore();
    for(let j=0;j<165;j++){
      c.fillStyle=rnd()>.35?'#180a0652':'#eed8b319';
      if(bg)c.fillRect(x+4+rnd()*504,y+3+rnd()*56,1+rnd()*3,1+rnd()**8*12);
    }
    const uv=[(x+2)/2048,1-(y+62)/2048,508/2048,60/2048];
    labels.set(key,uv);map.needsUpdate=true;return uv;
  }
  return label;
}

class Buffer {
  constructor(){
    this.n=0;this.k=0;this.parts=[];
    this.vertices=new Float32Array(11*256);
    this.indices=new Uint32Array(768);
  }
  grow(n,k){
    if((this.n+n)*11>this.vertices.length){
      const data=new Float32Array(Math.max(this.vertices.length*2,(this.n+n)*11));
      data.set(this.vertices);this.vertices=data;
    }
    if(this.k+k>this.indices.length){
      const data=new Uint32Array(Math.max(this.indices.length*2,this.k+k));
      data.set(this.indices);this.indices=data;
    }
  }
  geometry(){
    const g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(this.vertices.slice(0,this.n*11),11);
    for(const [key,count,j] of [['position',3,0],['normal',3,3],['uv',2,6],['color',3,8]]){
      g.setAttribute(key,new T.InterleavedBufferAttribute(buf,count,j));
    }
    g.setIndex(new T.BufferAttribute(this.n>65535?this.indices.slice(0,this.k):new Uint16Array(this.indices.subarray(0,this.k)),1));
    g.computeBoundingSphere();return g;
  }
}

export function workshop(scene,finishes,letter){
  const {all}=finishes;
  const batches=new Map(),distant=[];
  function detail(cam,mode){
    textureQuality(mode);
    updateDetail(distant,cam,mode);
  }
  let origin=new T.Matrix4();
  function at(x,y,z,angle,fn){
    const previous=origin;
    origin=new T.Matrix4().makeRotationY(angle).setPosition(x,y,z).premultiply(previous);
    fn();origin=previous;
  }
  function put(g,x,y,z,w,h,d,c,m='paint',ry=0,rx=0,rz=0,uv,orientation){
    if(!w||!h||!d)return;
    const material=all[m];
    if(!material)throw Error('Missing finish '+m);
    if(!batches.has(m))batches.set(m,new Buffer());
    const buf=batches.get(m),{position:p,normal:n,uv:t,color:rgb}=g.attributes,index=g.index?.array;
    mat.compose(P.set(x,y,z),orientation||Q.setFromEuler(E.set(rx,ry,rz,'YXZ')),V.set(w,h,d)).premultiply(origin);
    basis.getNormalMatrix(mat);
    const {unit,flip,gain=1}=material.userData;
    // Smooth normals turn through several dominant axes within one triangle.
    // Retain the primitive's unwrap on round parts; otherwise a lantern or
    // handrail far from the origin spans dozens of texture repeats per facet.
    const curved=unit&&!uv&&t&&g.parameters;
    const tube=curved&&g.type==='CylinderGeometry';
    const globe=curved&&g.type==='SphereGeometry';
    const hoop=curved&&g.type==='TorusGeometry';
    const around=hoop||tube||globe?PI*(Math.abs(w)+Math.abs(d))/unit:0;
    const along=hoop?around*g.parameters.tube:globe?PI*h/unit:tube?h/unit:0;
    tint.set(c).multiplyScalar(gain);
    const amount=index?index.length:p.count;
    buf.grow(p.count,amount);
    const data=buf.vertices;
    for(let i=0,j=buf.n*11;i<p.count;i++,j+=11){
      P.fromBufferAttribute(p,i).applyMatrix4(mat);N.fromBufferAttribute(n,i).applyNormalMatrix(basis);
      data[j]=P.x;data[j+1]=P.y;data[j+2]=P.z;
      data[j+3]=N.x;data[j+4]=N.y;data[j+5]=N.z;
      if(unit&&!uv){
        let u,v;
        if(around&&(!tube||Math.abs(n.getY(i))<1)){
          u=t.getX(i)*around;
          v=t.getY(i)*along;
        }else{
          // A sloped plate must pick one projection for the entire face.
          const ax=Math.abs(N.x),az=Math.abs(N.z),flat=Math.abs(N.y)>=Math.max(ax,az);
          u=(!flat&&ax>az?P.z:P.x)/unit;
          v=(flat?P.z:P.y)/unit;
        }
        data[j+6]=flip?v:u;data[j+7]=flip?u:v;
      }else if(!t){
        data[j+6]=0;data[j+7]=0;
      }else{
        data[j+6]=uv?uv[0]+t.getX(i)*uv[2]:t.getX(i);
        data[j+7]=uv?uv[1]+t.getY(i)*uv[3]:t.getY(i);
      }
      const base=m==='paint'||m==='trim'||unit?(.78+.22*clamp(P.y*2))*(.9+.1*N.y):1;
      data[j+8]=tint.r*base;data[j+9]=tint.g*base;data[j+10]=tint.b*base;
      if(rgb){
        data[j+8]*=rgb.getX(i);data[j+9]*=rgb.getY(i);data[j+10]*=rgb.getZ(i);
      }
    }
    for(let i=0;i<amount;i++)buf.indices[buf.k++]=buf.n+(index?index[i]:i);
    // Small decorative studs are subpixel at the distant setting.
    const minor=g===cube&&Math.max(w,h,d)<.115;
    const rounded=g.index&&g!==cube&&g!==plate&&Math.max(w,d)<.88;
    const low=minor?[]:rounded?outline(g):null;
    buf.parts.push({x:mat.elements[12],z:mat.elements[14],base:buf.n,end:buf.k,low});
    buf.n+=p.count;
  }
  // Bake architectural assets into the owning wall's world-space batch.
  // Clip shaders, shadow maps and collapse then apply to trim and fixtures
  // just as they do to the rest of the building.
  const model=(name,x,y,z,h,yaw=0,c=0xffffff,width=1,depth=1)=>
    put(geometryFor(name),x,y,z,h*width,h,h*depth,c,'trim',yaw);
  const box=(x,y,z,w,h,d,c,m,ry,rx,rz)=>put(cube,x,y,z,w,h,d,c,m,ry,rx,rz);
  const plane=(x,y,z,w,h,c,m,ry,rx,rz,uv)=>put(plate,x,y,z,w,h,1,c,m,ry,rx,rz,uv);
  function tube(s,ratio,open=false){
    const key=String(ratio)+'/'+s+'/'+open;
    if(!tubes.has(key))tubes.set(key,new T.CylinderGeometry(ratio,1,1,s,1,open));
    return tubes.get(key);
  }
  const cyl=(x,y,z,r,h,c,m,s=12,ratio=1,ry,rx,rz)=>put(tube(s,ratio),x,y,z,r,h,r,c,m,ry,rx,rz);
  function bulb(x,y,z,a,b,d,c,m,ry=0,rx=0,rz=0,n=10){
    if(!spheres.has(n))spheres.set(n,new T.SphereGeometry(1,n,Math.max(n*.62|0,4)));
    put(spheres.get(n),x,y,z,a,b,d,c,m,ry,rx,rz);
  }
  function ring(x,y,z,r,gauge,c,m,ry=0,rx=0,rz=0,n=20){
    const key=gauge/r+' '+n;
    if(!rings.has(key))rings.set(key,new T.TorusGeometry(1,gauge/r,5,n));
    put(rings.get(key),x,y,z,r,r,r,c,m,ry,rx,rz);
  }
  function rod(a,b,r,c,m='trim',ratio=1,s=7,flat=false){
    V.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=V.length();if(length<.00001)return;
    const q=Q.setFromUnitVectors(axis,V.normalize());
    // The ends of linked, tapered twigs and thin cables are embedded in
    // other pieces. Omit both cap fans, but keep structural posts closed.
    put(flat?cube:tube(s,ratio,m==='bark'&&r<.19||m==='cable'||r<.026),(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,length,r,c,m,0,0,0,null,q);
  }
  function arch(x,y,z,r,gauge,c,m='trim',a=0,b=PI,n=20){
    let start;
    for(let i=0;i<=n;i++){
      const t=a+(b-a)*i/n,end=[x+r*Math.cos(t),y+r*Math.sin(t),z];
      if(start)rod(start,end,gauge,c,m,1,7);
      start=end;
    }
  }
  function sign(text,x,y,z,w,h,bg,fg,face,angle=0,lit=true,line=true){
    plane(x,y,z,w,h,0xffffff,lit?'type':'print',angle,0,0,letter(text,bg,fg,face,line));
  }
  const shade=(x,y,z,w,d,square=false,ry=0)=>plane(x,y,z,w,d,0x040303,square?'contact':'shade',ry,-H);
  function flush(name,cast=true){
    for(const [m,data] of batches)for(const part of sections(T,data.geometry(),data.parts,all[m],distant)){
      const mesh=new T.Mesh(part,all[m]);
      mesh.name=name+' / '+m;
      mesh.castShadow=cast&&!mesh.material.transparent&&!mesh.material.isMeshBasicMaterial;
      mesh.receiveShadow=!mesh.material.transparent;
      // Put the lobby floor and outer envelope behind the nearer walls so
      // hidden pixels skip the marble and rain shaders.
      if(name==='Hotel shell')mesh.renderOrder=6;
      else if(m==='mirrorTile'||m==='mirrorPavers')mesh.renderOrder=4;
      if(mesh.material.transparent)mesh.renderOrder=['mist','shine'].includes(m)?3:1;
      scene.add(mesh);
    }
    batches.clear();
  }
  function mark(i,x,y,z,w,h,angle=0,flat=false,c=0xffffff){
    plane(x,y,z,w,h,c,i===7?'damp':'trace',0,flat?-H:0,angle,[(i%4)*.25+.002,.75-(i>>2)*.25+.002,.246,.246]);
  }
  const position=(x,y,z)=>P.set(x,y,z).applyMatrix4(origin).clone();
  return {detail,mark,put,model,box,plane,tube,cyl,bulb,ring,rod,arch,at,sign,shade,flush,position};
}

// Cut each street and floor material around the four real stair apertures.
export function floorPatch(k,holes,x0,x1,z0,z1,y,c,m){
  function lay(a,b,d,e,i){
    if(b-a<.001||e-d<.001)return;
    for(;i<holes.length;i++){
      const q=holes[i];
      if(b<=q.x0||q.x1<=a||e<=q.z0||q.z1<=d)continue;
      lay(a,Math.min(b,q.x0),d,e,i+1);lay(Math.max(a,q.x1),b,d,e,i+1);
      const left=Math.max(a,q.x0),right=Math.min(b,q.x1);
      lay(left,right,d,Math.min(e,q.z0),i+1);lay(left,right,Math.max(d,q.z1),e,i+1);
      return;
    }
    k.plane((a+b)*.5,y,(d+e)*.5,b-a,e-d,c,m,0,-H);
  }
  lay(x0,x1,z0,z1,0);
}

