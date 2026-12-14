import {kitAvailable} from 'tide/district-kit.js';
import {wallHeight} from 'tide/buildings.js';
// District architecture is generated from the collision pieces and gaps, with
// each lot batched separately to keep the rest of the district cullable.
import * as T from 'three';
import {buildAtmosphere} from 'tide/environment.js';
import {buildAftermath} from 'tide/aftermath.js';

const half=Math.PI/2;
const steel=0x47565a,dark=0x1d2a2d,lead=0x263538,iron=0x6d7571,ivory=0xdacfb1,
      warning=0xf2ae38,brass=0xb77941,white=0xfff2ba,red=0xc64221,teal=0x52eac6;
const townStyles=[
  [0xa03324,0xcbbba1,0xff9555,'#a3281c'],
  [0x187775,0xc0d2b8,0x72ffed,'#0a6764'],
  [0xc87931,0x849591,0xffb444,'#7b330e'],
  [0x473f52,0xe0c4a2,0xffdf9b,'#502137']
];

export function buildLandmarks(scene,arena){
  if(!arena.props)buildAtmosphere(scene,arena);
  const homes=arena.houses.filter(h=>h.outer).sort((a,b)=>a.style-b.style);
  if(!homes.length)return;
  const plant=arena.id==='blackwater',port=arena.id==='pier';
  // Pigment, wall finish, lamp temperature, and enamel ink.
  const styles=plant?[
    [0x9d4828,0x988f7e,0xff783b,'#823e25'],[0xb9973a,0x8d9b98,0xffcf78,'#927024'],
    [0x314f59,0x98abae,0x94eeff,'#1c3f49'],[0x317967,0xb7cdc6,0x8ffff3,'#145549']
  ]:port?[
    [0xc2522d,0xdfddcd,0xff925e,'#a13f1c'],[0x426776,0xb5c4c7,0xb2ebff,'#275268'],
    [0x995040,0xd5d1c8,0xff6e4b,'#88392c'],[0x1f5768,0xc8c6b3,0xffdfac,'#174355']
  ]:townStyles;
  let seed=7843291;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function texture(w,h,paint){
    const el=document.createElement('canvas');el.width=w;el.height=h;
    paint(el.getContext('2d'),w,h);
    const tex=new T.CanvasTexture(el);
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    return tex;
  }
  function stains(c,w,h,n){
    for(let j=0;j<n;j++){
      c.fillStyle=rand()<.55?'#1518171c':'#fff8dd2b';
      c.fillRect(rand()*w,rand()*h,.6+rand()**5*11,.8+rand()**5*11);
    }
  }
  const surface=texture(512,512,(c,w,h)=>{
    c.fillStyle='#eeeae3';c.fillRect(0,0,w,h);
    for(let k=2;k<=256;k*=2){
      const t=document.createElement('canvas');t.width=t.height=k;
      const ctx=t.getContext('2d'),raw=ctx.createImageData(k,k);
      for(let i=0;i<raw.data.length;i+=4){
        raw.data[i]=raw.data[i+1]=raw.data[i+2]=rand()*190+60;raw.data[i+3]=255;
      }
      ctx.putImageData(raw,0,0);c.globalAlpha=.076;c.drawImage(t,0,0,w,h);
    }
    c.globalAlpha=1;
    for(let j=0;j<280;j++){
      const x=rand()*w,y=rand()*h,len=rand()*122;
      const g=c.createLinearGradient(0,y,0,y+len);
      g.addColorStop(0,rand()<.4?'#73340042':'#1a1e181e');g.addColorStop(1,'#54513200');
      c.fillStyle=g;c.fillRect(x,y,rand()**3*7+.3,len);
    }
    stains(c,w,h,6700);
  });
  // World-aligned courses continue around the openings and across the
  // parapets. Wear and runoff are baked at construction time.
  const lining=texture(1024,512,(c,w,h)=>{
    c.drawImage(surface.image,0,0);c.drawImage(surface.image,512,0);
    if(port){
      // Corrugated marine cladding with salt and rust below the fasteners.
      for(let i=0;i<w;i+=32){
        const rib=c.createLinearGradient(i,0,i+32,0);
        for(const [stop,col] of [[0,'#1d27314f'],[.26,'#1f281f2b'],[.31,'#ffffff5c'],[.8,'#fffdf111'],[1,'#251a0e48']])rib.addColorStop(stop,col);
        c.fillStyle=rib;c.fillRect(i,0,32,h);
        for(let y=26;y<h;y+=152){
          c.fillStyle='#35303099';c.fillRect(i+20,y,4,4);
          const rust=c.createLinearGradient(0,y+4,0,y+rand()*80+12);
          rust.addColorStop(0,'#872e1261');rust.addColorStop(1,'#71361e00');
          c.fillStyle=rust;c.fillRect(i+19,y+4,rand()*5+2,91);
        }
      }
    }else if(plant){
      for(let j=0;j<h;j+=128)for(let i=0;i<w;i+=256){
        c.strokeStyle='#1a272556';c.lineWidth=2;c.strokeRect(i,j,256,128);
        for(const x of [22,232])for(const y of [18,109]){
          c.fillStyle='#11212c66';c.beginPath();c.arc(i+x,j+y,3.78,0,Math.PI*2);c.fill();
          c.fillStyle='#fffceb77';c.fillRect(i+x-2,j+y+3,4,2);
        }
        c.fillStyle='#273c3319';c.fillRect(i,j,256,4+rand()*4);
      }
    }else{
      for(let j=0;j<32;j++)for(let i=-1;i<32;i++){
        const x=i*32+(j%2)*16,y=j*16;
        c.fillStyle=rand()<.4?'#711f081f':'#52342b0c';c.fillRect(x,y,32,16);
        c.fillStyle='#fffdee88';c.fillRect(x,y+1,32,1);c.fillRect(x+1,y,1,16);
        c.fillStyle='#362b233d';c.fillRect(x,y,32,1);c.fillRect(x,y,1,16);
      }
    }
    for(let i=0;i<180;i++){
      const x=rand()*w,len=35+rand()**4*460;
      const drips=c.createLinearGradient(0,0,0,len);
      drips.addColorStop(0,'#3216054c');drips.addColorStop(1,'#30201300');
      c.fillStyle=drips;c.fillRect(x,0,2+rand()**3*27,len);
    }
    stains(c,w,h,5300);
  });
  const signs=[...homes.map(h=>h.name.toUpperCase()),
    ...(plant?['STEAM','MACHINE SHOP','HIGH VOLTAGE','ANALYSIS']:
        port?['LIFEBOATS','FREEZER','COAST RADIO','DEPARTURES']:
        ['ENGINE 04','FRESH FISH','ON AIR','RECEPTION']),
    '↑  STAIRS  ↑','EXIT','HOLDOUT','SUPPLIES','02   /   UPPER','01   /   MAIN','', ''];
  const panels=texture(1024,2048,c=>{
    for(const [i,title] of signs.entries()){
      c.save();c.translate((i%2)*512,(i>>1)*128);
      const ink=i<8?styles[i%4][3]:i===9?'#117456':i===10?'#9f2e17':'#182426';
      const chalk=i===8||i>=12?'#ffc55b':'#fff3c9';
      c.fillStyle=ink;c.fillRect(0,0,512,128);
      if(i===14){
        c.fillStyle=chalk;
        for(let k=-1;k<=8;k++){
          c.beginPath();c.moveTo(k*65,128);c.lineTo(k*65+28,128);
          c.lineTo(k*65+70,0);c.lineTo(k*65+42,0);c.fill();
        }
      }else if(i===15){
        for(let j=0;j<7;j++){
          c.fillStyle=rand()<.44?'#dc9c54':'#a07345';c.fillRect(4+72*j,5,67,118);
          c.fillStyle='#dcdaca';c.fillRect(8+72*j,11,59,81);
          c.fillStyle='#53361e';c.fillRect(18+72*j,19,39,9);
          c.fillRect(25+72*j,103,25,12);
        }
      }else{
        c.strokeStyle=chalk;c.lineWidth=2;c.strokeRect(11,10,490,108);
        c.fillStyle=chalk;c.textAlign='center';c.textBaseline='middle';
        c.font='bold 84px Anton, sans-serif';
        c.fillText(title,256,69,455);
      }
      stains(c,512,128,580);c.restore();
    }
    // The lower half of this same atlas carries four distressed enamel signs.
    for(let i=0;i<4;i++){
      c.save();c.translate((i%2)*512,1024+(i>>1)*512);
      const ink=styles[i][3],chalk=i===2?'#ffd48c':'#fbe7b7';
      const brand=plant?['PRESSURE','ASSEMBLY','POWER','FILTRATION']:port?
        ['RESCUE','COLD CHAIN','CHANNEL','CROSSING']:['FIRE BRIGADE','FISH MARKET','RADIO','GRAND'];
      const sub=plant?['NO. 04','PARTS','AC 03','WATER LAB']:port?
        ['CREW 04','BERTH 13','16','QUAY 3']:['UNIT 04','OLD TOWN','FM 97.3','HOTEL'];
      c.fillStyle=ink;c.fillRect(0,0,512,512);
      c.fillStyle=c.strokeStyle=chalk;c.lineWidth=4;c.strokeRect(14,14,484,484);
      c.font='80px Anton, sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillText(brand[i],256,74,414);c.fillText(sub[i],256,439,418);
      c.lineWidth=10;c.beginPath();c.arc(256,256,124,0,Math.PI*2);c.stroke();
      for(const x of [46,382])for(const y of [226,251,276])c.fillRect(x,y,84,11);
      c.translate(256,256);
      function polygon(points,color=chalk){
        c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.fillStyle=color;c.fill();
      }
      if(i===0){
        if(port){
          c.lineWidth=54;c.beginPath();c.arc(0,0,64,0,Math.PI*2);c.stroke();
          c.fillStyle=ink;c.rotate(Math.PI/4);
          for(let j=0;j<4;j++){c.fillRect(32,-14,64,28);c.rotate(half)}
        }else if(plant){
          c.lineWidth=10;c.beginPath();c.arc(0,0,85,0,Math.PI*2);c.stroke();
          for(let j=-3;j<=3;j++){c.save();c.rotate(j*.61);c.fillRect(-6,-85,12,24);c.restore()}
          polygon([[-16,0],[11,17],[41,-46]]);
        }else{
          c.beginPath();c.moveTo(-4,92);c.bezierCurveTo(-127,71,-60,-42,-55,-43);
          c.quadraticCurveTo(-49,-13,-29,-12);c.quadraticCurveTo(9,-51,-7,-101);
          c.quadraticCurveTo(62,-57,38,-8);c.lineTo(68,-26);c.quadraticCurveTo(96,72,-4,92);c.fill();
          polygon([[-33,96],[1,19],[31,96]],ink);
        }
      }else if(i===1){
        if(port||plant){
          for(let j=0;j<6;j++){
            c.fillRect(-6,-93,12,94);
            if(plant)c.fillRect(-22,-90,44,41);
            else polygon([[-6,-35],[-34,-64],[-34,-78],[0,-49],[34,-78],[34,-64],[6,-35]]);
            c.rotate(Math.PI/3);
          }
          if(plant){c.beginPath();c.arc(0,0,68,0,Math.PI*2);c.fill();c.fillStyle=ink;c.beginPath();c.arc(0,0,32,0,Math.PI*2);c.fill()}
        }else{
          c.beginPath();c.ellipse(-21,0,77,48,0,0,Math.PI*2);c.fill();
          polygon([[29,0],[87,-57],[87,57]]);polygon([[-54,-24],[-12,-73],[9,-21]]);
          c.fillStyle=ink;c.beginPath();c.arc(-58,-9,10,0,Math.PI*2);c.fill();
          c.strokeStyle=ink;c.lineWidth=6;c.beginPath();c.arc(-58,-8,31,-1.1,1.2);c.stroke();
        }
      }else if(i===2){
        if(plant)polygon([[-3,-93],[68,-93],[14,-23],[59,-23],[-41,103],[-12,21],[-55,21]]);
        else{
          polygon([[-36,83],[0,-35],[36,83]]);c.beginPath();c.arc(0,-23,17,0,Math.PI*2);c.fill();
          for(const r of [42,69,96])for(const a of [0,Math.PI]){c.beginPath();c.arc(0,-23,r,a-.79,a+.79);c.stroke()}
        }
      }else if(plant){
        c.beginPath();c.moveTo(0,-99);c.bezierCurveTo(-210,155,210,155,0,-99);c.fill();
      }else if(port){
        c.fillRect(-41,-61,82,66);c.fillRect(-13,-87,26,34);
        polygon([[-90,-10],[90,-10],[49,48],[-49,48]]);c.fillRect(-62,59,124,11);
      }else{
        polygon([[-83,-44],[-34,-6],[0,-77],[34,-6],[83,-44],[58,38],[-58,38]]);
        c.fillRect(-53,51,106,15);
      }
      c.restore();c.save();c.translate((i%2)*512,1024+(i>>1)*512);stains(c,512,512,5300);c.restore();
    }
    // Solid colour lamps use the same unlit draw call as the enamel signs.
    c.fillStyle='#fff';c.fillRect(0,0,6,6);
  });
  const pool=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,1,64,64,63);
    for(const [d,a] of [[0,.72],[.3,.31],[.7,.078],[1,0]])g.addColorStop(d,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const mats={
    siding:new T.MeshStandardMaterial({map:lining,roughness:port?.61:.89,metalness:port?.28:.035,vertexColors:true}),
    body:new T.MeshStandardMaterial({map:surface,roughness:.77,metalness:.12,vertexColors:true}),
    label:new T.MeshBasicMaterial({map:panels,vertexColors:true,toneMapped:false}),
    glow:new T.MeshBasicMaterial({vertexColors:true,map:pool,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),
    shade:new T.MeshBasicMaterial({color:0x090d0f,map:pool,transparent:true,depthWrite:false,opacity:.84})
  };
  // Each building is culled independently. Emit one static buffer per material.
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),tube=new T.CylinderGeometry(1,1,1,10);
  const pose=new T.Matrix4(),matrix=new T.Matrix4(),normal=new T.Matrix3(),pos=new T.Vector3(),norm=new T.Vector3();
  const scale=new T.Vector3(),axis=new T.Vector3(0,1,0),face=new T.Quaternion(),tint=new T.Color();
  const drum=new T.CylinderGeometry(.84,1,1,12);
  const oval=new T.SphereGeometry(1,10,6),ring=new T.TorusGeometry(1,.19,6,18);
  function curved(shape,x,y,z,w,h,d,color){
    matrix.makeScale(w,h,d).setPosition(x,y,z);emit(shape,color);
  }
  let batches;
  function place(x=0,z=0,angle=0,y=0){pose.makeRotationY(angle).setPosition(x,y,z)}
  function emit(geometry,color,mat='body',index=-1){
    if(mat==='lamp'){index=-2;mat='label'}
    const b=batches[mat]??={position:[],normal:[],color:[],uv:[],index:[]};
    const base=b.position.length/3,{position,normal:n,uv}=geometry.attributes;
    matrix.premultiply(pose);normal.getNormalMatrix(matrix);tint.set(color);
    for(let i=0;i<position.count;i++){
      pos.fromBufferAttribute(position,i).applyMatrix4(matrix);
      norm.fromBufferAttribute(n,i).applyNormalMatrix(normal);
      const {x,y,z}=pos;
      b.position.push(x,y,z);b.normal.push(norm.x,norm.y,norm.z);
      const ao=mat==='body'||mat==='siding'?1.25-.48*Math.max(0,1-Math.min(Math.abs(y-3.8),Math.abs(y))/.55):1;
      b.color.push(tint.r*ao,tint.g*ao,tint.b*ao);
      const u=uv.getX(i),v=uv.getY(i);
      if(mat==='trace')b.uv.push((index%4+.015+u*.97)/4,1-(Math.floor(index/4)+.985-v*.97)/4);
      else if(index===-2)b.uv.push(3/1024,1-3/2048);
      else if(index>=16)b.uv.push((index%2+.009+u*.982)/2,1-(Math.floor((index-16)/2)+2.99-v*.98)/4);
      else if(index>=0)b.uv.push((index%2+.009+u*.982)/2,1-(Math.floor(index/2)+.97-v*.94)/16);
      else if(mat==='siding')b.uv.push((x*norm.z-z*norm.x)/7.6,y/3.8);
      else if(mat!=='body')b.uv.push(u,v);
      else if(Math.abs(norm.y)>.7)b.uv.push(x*.44,z*.44);
      else b.uv.push((x*norm.z-z*norm.x)*.45,y*.44);
    }
    for(const n of geometry.index.array)b.index.push(base+n);
  }
  function box(x,y,z,w,h,d,c,m){
    matrix.makeScale(w,h,d).setPosition(x,y,z);emit(cube,c,m);
  }
  function beam(a,b,r,color,geo=tube){
    const line=new T.Vector3(...b).sub(new T.Vector3(...a)),len=line.length();
    face.setFromUnitVectors(axis,line.normalize());
    pos.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
    matrix.compose(pos,face,scale.set(r,len,r));
    emit(geo,color);
  }
  function plate(x,y,z,w,h,i,angle=0,color=0xffffff){
    matrix.makeRotationY(angle).scale(scale.set(w,h,1)).setPosition(x,y,z);
    emit(plane,color,'label',i);
  }
  function patch(x,y,z,w,h,color,mat='glow',wall=false){
    matrix.makeRotationX(wall?0:-half).scale(scale.set(w,h,1)).setPosition(x,y,z);
    emit(plane,color,mat);
  }
  for(const home of homes){
    const {x0,x1,z0,z1,style,stair:a,sx,sz}=home;
    const w=x1-x0,d=z1-z0,x=(x0+x1)*.5,z=(z0+z1)*.5,s=a.dir;
    const [paint,wall,light]=styles[style];
    const trim=plant?lead:port?(style===3?ivory:steel):style===3?brass:style===1?ivory:dark;
    batches={};place();
    const slab=(l,r,n,f)=>box((l+r)/2,3.71,(n+f)/2,r-l,.18,f-n,iron);
    slab(x0,a.x0,z0,z1);slab(a.x1,x1,z0,z1);
    slab(a.x0,a.x1,z0,a.z0);slab(a.x0,a.x1,a.z1,z1);
    box(x,.026,z,w,.05,d,0x717a76);
    box(x,7.71,z,w+.38,.22,d+.38,steel);
    for(const b of home.pieces){
      if(b.wing!=null)continue;
      if(['barricade','stairrail'].includes(b.kind))continue;
      if(b.kind==='furniture'){
        const tall=b.w<b.d;
        place(b.x,b.z,(tall?half:0)+half*b.dir,b.bottom);
        const span=Math.max(b.w,b.d),depth=Math.min(b.w,b.d);
        // Furniture uses the same pivot, orientation and footprint as
        // cover in the shared simulation. Keep the running lane clear.
        patch(0,b.bottom?.011:.059,0,span*1.7,depth*3,dark,'shade');
        if(b.prop==='lifeboat'){
          for(const side of [-1,1]){
            box(side*1.65,.25,0,.24,.51,depth,steel);
            box(side*1.65,.44,0,.42,.16,depth+.08,warning);
          }
          curved(oval,0,.81,0,span*.5,.53,depth*.498,red);
          curved(oval,0,1.1,0,span*.5,.29,depth*.481,ivory);
          curved(oval,0,1.25,0,span*.461,.194,depth*.426,dark);
          for(const k of [-1,0,1])box(k*1.43,1.399,0,.33,.094,1.48,brass);
          for(const side of [-1,1]){
            curved(ring,0,1.02,side*.98,.43,.43,.42,red);
            for(const k of [-1,1])box(k*1.53,1,side*.87,.23,.43,.11,ivory);
          }
          place();continue;
        }
        if(b.prop==='pressure'){
          const r=depth*.438;
          beam([0,.13,0],[0,3.29,0],r,0x876149);
          for(const y of [.18,.81,2.62,3.18])beam([0,y,0],[0,y+.18,0],r+.087,y<1?steel:paint);
          for(const side of [-1,1]){
            box(0,1.87,side*r,.72,1.18,.073,lead);
            plate(0,2.04,side*(r+.05),.63,.63,16,side===1?0:Math.PI);
            beam([.61,1.04,side*.94],[.61,1.04,side*1.33],.09,iron);
            curved(ring,.61,1.04,side*1.24,.29,.29,.31,red);
            box(.61,1.04,side*1.26,.48,.036,.053,red);
          }
          for(const k of [-1,1])beam([k*.56,3.18,0],[k*.56,3.62,0],.22,steel);
          place();continue;
        }
        if(b.prop==='seat'){
          box(0,.28,0,span-.36,.19,.29,iron);
          const n=Math.max(2,Math.round(span/.91)),pitch=span/n;
          for(const k of [-1,1])box(k*span*.36,.13,0,.12,.28,depth-.1,dark);
          for(let k=0;k<n;k++){
            const x=(k-(n-1)/2)*pitch;
            box(x,.442,0,pitch-.069,.19,depth-.04,paint);
            box(x,.758,-depth*.33,pitch-.069,.625,.16,steel);
            box(x,.758,-depth*.33+.105,pitch-.115,.46,.061,paint);
          }
          place();continue;
        }
        if(b.prop==='bank'||b.prop==='cooler'){
          const freezer=b.prop==='cooler',n=freezer?4:3;
          box(0,b.h/2,0,span,b.h,depth-.125,steel);
          for(const side of [-1,1])for(let j=0;j<n;j++){
            const w=span/n,x=w*(j-(n-1)/2),z=side*(depth/2-.039);
            box(x,b.h*.51,z,w-.074,b.h-.15,.087,freezer?wall:lead);
            if(freezer){
              box(x,b.h*.76,z+side*.05,w-.18,.18,.06,paint);
              box(x+w*.34,1.2,z+side*.06,.062,.56,.11,dark);
              for(let l=0;l<4;l++)box(x,.28+l*.065,z+side*.056,.71,.032,.04,lead);
            }else{
              plate(x,1.61,z+side*.05,.79,.79,18,side===1?0:Math.PI);
              for(const k of [-1,0,1])box(x+k*.18,.95,z+side*.07,.094,.11,.06,k===j-1?teal:red,'lamp');
              for(let l=0;l<4;l++)box(x,.27+l*.121,z+side*.062,.91,.059,.062,iron);
            }
          }
          place();continue;
        }
        if(b.prop==='hose'){
          for(const side of [-1,1]){
            box(side*span*.461,.92,0,.12,1.8,depth,paint);
            for(const k of [-1,1]){
              curved(ring,k*.8,.94,side*.33,.67,.67,.57,ivory);
              beam([k*.8,.94,0],[k*.8,.94,side*.4],.525,red);
              beam([k*.8,.94,0],[k*.8,.94,side*.445],.132,brass);
              for(const y of [.14,1.77])box(0,y,side*.31,span,.104,.11,steel);
            }
          }
          place();continue;
        }
        box(0,.51,0,span,.99,depth,b.prop==='rack'?paint:lead);
        box(0,1.026,0,span+.03,.11,depth+.03,style===3?brass:iron);
        for(const side of [1,-1]){
          box(0,.15,side*depth/2,span,.14,.07,trim);
          if(b.prop==='rack'){
            for(const y of [.41,.8])plate(0,y,side*(depth/2+.008),span-.18,.34,15,side>0?0:Math.PI);
          }else{
            box(0,.64,side*depth/2,span-.26,.45,.06,paint);
            for(let n=-1;n<=1;n++)box(n*span*.29,.75,side*(depth/2+.05),.31,.05,.1,ivory);
          }
        }
        if(b.prop==='rack'){
          // Open storage above the doors reaches the top of the solid shelf.
          for(const side of [-1,1])box(side*(span*.5-.052),(b.h+1.08)*.5,0,.1,b.h-1.08,depth,steel);
          box(0,b.h-.036,0,span,.072,depth,steel);
          for(let i=-1;i<=1;i++){
            const w=span*.271,y=.35+.106*(i+1);
            box(i*span*.299,1.084+y*.5,0,w,y,depth*.83,i?lead:paint);
            box(i*span*.299,1.084+y*.5,depth*.42,w*.4,.08,.023,ivory);
          }
        }else if(b.prop==='radio'){
          for(const k of [-1,1]){
            box(k*span*.226,1.302,0,span*.421,.43,.8,dark);
            for(const side of [-1,1]){
              box(k*span*.226,1.327,side*.403,.49,.205,.024,plant?teal:warning,'lamp');
              for(const offset of [-.4,.4])beam([k*span*.226+offset,1.3,0],[k*span*.226+offset,1.3,side*.44],.069,iron);
            }
          }
        }else if(b.prop==='lathe'){
          const end=span*.5-.45;
          for(const i of [-1,1]){
            box(i*end,1.29,0,.81,.52,depth-.31,paint);
            beam([i*(end-.44),1.45,0],[i*(end+.12),1.45,0],.296,steel);
            curved(ring,i*end,1.34,i*(depth*.5-.114),.232,.232,.29,red);
          }
          beam([.23-end,1.451,0],[end-.23,1.451,0],.143,iron);
          box(.58,1.203,0,.26,.23,.99,warning);
        }else if(b.prop==='sample'){
          for(const i of [-1,0,1]){
            const x=i*span*.31;
            beam([x,1.08,0],[x,1.91,0],.39,0x3b7b7a);
            for(const y of [1.08,1.82])beam([x,y,0],[x,y+.125,0],.421,ivory);
            for(const side of [-1,1])box(x,1.48,side*.381,.114,.49,.067,i?teal:warning,'lamp');
          }
        }else if(b.prop==='chart'){
          box(0,1.091,0,span-.29,.02,depth-.17,ivory);
          for(let i=0;i<8;i++)box((i-3.5)*.32,1.104,0,.013,.006,.95,steel);
          for(let j=0;j<3;j++)box(0,1.104,(j-1)*.321,2.66,.006,.012,steel);
          for(let i=0;i<7;i++)box(-1+i*.3,1.117,Math.sin(i)*.31,.14,.013,.071,red);
        }else if(b.prop==='fish'){
          for(let i=-2;i<=2;i++){
            const x=i*span*.174;
            box(x,1.12,0,span*.161,.09,depth-.07,0xcfdde1);
            curved(oval,x,1.204,.089,.136,.097,.406,0x6d807e);
            box(x,1.204,-.326,.257,.092,.161,steel);
          }
        }else if(b.prop==='luggage'){
          const count=Math.floor(span/.79);
          for(let i=0;i<count;i++){
            const x=(i-(count-1)/2)*.793;
            box(x,1.256,0,.7,.346,.63,i%2?0x5f3020:0x9c5e34);
            box(x,1.459,0,.17,.061,.076,brass);
            for(const side of [-1,1])box(x+side*.197,1.256,0,.064,.369,.65,ivory);
          }
        }else if(b.prop==='table'){
          for(const k of [-1,0,1]){
            box(k*span*.29,1.13,0,.63,.11,.79,dark);
            for(let j=-1;j<=1;j++)box(k*span*.29+.18*j,1.215,.09,.113,.07,.43,j===0?warning:ivory);
          }
        }
        place();continue;
      }
      const color=b.kind==='stairwall'||b.kind==='transom'?paint:b.kind==='sill'?trim:wall;
      const rise=wallHeight(b);
      box(b.x,b.bottom+rise*.5,b.z,b.w,rise,b.d,color,b.kind==='wall'||b.kind==='partition'?'siding':'body');
      if(b.kind==='wall'||b.kind==='partition'){
        const h=style===3 ? .74 : style===1 ? .97 : 1.15;
        box(b.x,b.bottom+h/2,b.z,b.w+.017,h,b.d+.017,paint);
        box(b.x,b.bottom+.1,b.z,b.w+.06,.2,b.d+.06,dark);
        box(b.x,b.bottom+h+.09,b.z,b.w+.023,.07,b.d+.023,trim);
        // Recessed displays face into side rooms. Street-side enamel badges
        // remain legible from either approach to a corner.
        const span=Math.max(b.w,b.d),vertical=b.d>b.w;
        const face=vertical?Math.sign(b.x-x):Math.sign(b.z-z);
        const angle=vertical?half*face:face>0?0:Math.PI;
        if(b.kind==='wall'&&span>5.71&&(!b.bottom||span>8.35)){
          place(b.x,b.z,angle,b.bottom);
          if(!b.bottom||(!kitAvailable()&&(vertical?sx:sz)*face<0)){
            const size=b.bottom?1.94:2.21;
            box(0,1.98,.221,size+.15,size+.15,.09,trim);
            plate(0,1.98,.28,size,size,16+style);
            box(0,3.23,.38,size+.27,.12,.54,steel);
            box(0,3.16,.46,size-.13,.057,.1,light,'lamp');
            patch(0,2.72,.335,3.67,2.39,light,'glow',true);
          }
          if(span>7.25&&(!b.bottom||!kitAvailable())){
            for(let j=-1;j<=1;j+=2){
              const q=j*span*.34;
              box(q,2.08,.221,1.47,1.32,.102,trim);
              for(let i=-3;i<=3;i++)box(q,2.08+.162*i,.284,1.28,.094,.061,iron);
            }
          }
          place(b.x,b.z,angle+Math.PI,b.bottom);
          if(style===2||plant){
            for(const y of [1.81,2.21,2.61]){
              beam([-2.27,y,.29],[2.27,y,.29],.073,y===2.21?brass:lead);
              for(const q of [-1,1])box(q*1.78,y,.28,.09,.19,.19,steel);
            }
            box(.1,2.19,.36,2.34,1.35,.19,lead);
            plate(.1,2.48,.464,1.91,.46,4+style);
            for(let k=-3;k<=3;k++)box(.1+.26*k,1.94,.46,.18,.14,.049,k%4===0?teal:red,'lamp');
          }else if(style===3){
            for(const q of [-1,0,1]){
              box(q*1.58,2.19,.212,1.21,1.51,.064,brass);
              plate(q*1.58,2.19,.253,1.06,1.31,19,0,q?0xa4b3cc:0xffeabc);
            }
          }else{
            const sign=b.bottom?12:4+style;
            box(0,2.02,.218,4.22,1.47,.12,trim);
            plate(0,2.22,.282,3.88,.83,sign);
            plate(0,1.59,.284,3.88,.23,14);
          }
          place();
        }

      }
    }
    for(const dir of [-1,1]){
      for(const across of [true,false]){
        const span=across?w:d;
        const front=dir===-(across?sz:sx);
        place(x+(across?0:dir*w*.5),z+(across?dir*d*.5:0),across?(dir>0?0:Math.PI):dir*half);
        box(0,3.82,.02,span+.38,.34,.4,trim);
        box(0,3.92,.25,span+.62,.08,.13,paint);
        box(0,7.63,0,span+.52,.38,.56,paint);
        box(0,7.87,0,span+.67,.13,.68,trim);
        box(-span*.5+.11,3.72,-.1,.37,7.52,.41,trim);
        if(plant){
          // Painted process lines pass above all four door heads. Facing
          // the street, these make the laboratory and plant visible at dusk.
          for(const y of [3.86,4.13]){
            beam([-span*.5,y,.39],[span*.5,y,.39],.104,y>4?paint:brass);
            for(const k of [-1,0,1])box(k*span*.36,y,.36,.14,.26,.34,steel);
          }
        }else if(port&&front){
          // Floodlights on the dock edge and timber fenders at the corners.
          for(const k of [-1,1]){
            const dx=k*(span*.5-.284);
            box(dx,1.63,.094,.39,3.26,.25,0x553d2f);
            for(const y of [.75,2.61])box(dx,y,.115,.433,.13,.34,steel);
            box(dx*.77,7.43,.48,1.05,.24,.51,dark);
            box(dx*.77,7.327,.69,.87,.085,.19,light,'lamp');
          }
        }else if(style===2||style===0){
          for(const k of [-1,1]){
            beam([k*span*.46,.08,.1],[k*span*.46,7.64,.1],.09,style===2?brass:steel);
            for(const y of [.3,2.8,5,7.2])box(k*span*.46,y,.08,.24,.11,.25,dark);
          }
        }
        if(style===3&&!plant&&!port){
          for(const q of [-1,1]){
            const u=q*(span/2-.38);
            beam([u,.21,.19],[u,7.6,.19],.31,ivory);
            for(const y of [.18,3.52,4.06,7.25])box(u,y,.17,.74,.32,.74,brass);
          }
          box(0,7.34,.13,span+.72,.13,.49,brass);
        }
        // A roof sign on both inward faces marks the building from a distance.
        if(front){
          // Keep both hands and the camera clear at the ladder head.
          const ladder=arena.ladders[home.index];
          const mounted=dir===(across?ladder.dz:ladder.dx);
          const tangent=across?dir*(ladder.x-x):-dir*(ladder.z-z);
          const width=mounted?5.96:style===3?8.1:6.88;
          const u=mounted?(tangent<0?1:-1)*3.96:0;
          for(const k of [-1,1])box(u+k*width*.41,8.35,.45,.16,1.52,.14,steel);
          box(u,8.79,.55,width+.24,1.65,.24,trim);
          plate(u,8.79,.69,width,1.48,style);
          box(u,7.98,.735,width+.12,.052,.092,light,'lamp');
        }
      }
    }
    for(const g of home.windows){
      place(g.x,g.z,Math.atan2(g.dx,g.dz));
      for(const k of [-1,1]){
        const q=k*(g.width/2+.05);
        box(q,5.84,0,.14,2.64,.54,trim);
        if(style===3&&!plant&&!port)box(q,5.85,-.3,.22,2.58,.16,0x923126);
      }
      box(0,4.59,0,g.width+.3,.14,.67,ivory);
      box(0,7.08,.14,g.width+.31,.18,.36,trim);
      if(!plant&&!port&&(style===1||style===3)){
        for(let i=-4;i<=4;i++){
          const breadth=(g.width+.44)/9;
          box(i*breadth,7.14,.49,breadth,.19,.83,i%2?ivory:paint);
          box(i*breadth,7.03,.89,breadth,.18,.07,i%2?ivory:paint);
        }
      }
    }
    for(const g of [...home.doors,...home.passages]){
      place(g.x,g.z,Math.atan2(g.dx,g.dz),g.floor);
      const span=g.width,external=home.doors.includes(g);
      for(const k of [-1,1]){
        const q=k*(span*.5+.051);
        box(q,1.61,0,.14,3.22,external ? .54 : .32,trim);
        box(q,.82,0,.15,1.64,external ? .56 : .34,paint);
        box(q,2.26,external ? .285 : .175,.092,.87,.043,g.board?red:light,'lamp');
      }
      if(g.covered){
        // The old marquee would cut across the new annex roof. Hang its
        // destination directly under the ceiling at the connecting door.
        box(0,2.403,.114,span+.164,.226,.111,trim);
        plate(0,2.403,.178,Math.min(2.26,span),.211,style);
        plate(0,2.403,.048,1.24,.211,9,Math.PI);
        continue;
      }
      if(external){
        box(0,3.38,.17,span+.39,.51,.32,paint);
        if(style!==3||plant||!g.front)plate(0,3.37,.343,span+.15,.49,g.board?10:4+style);
        plate(0,3.35,-.19,1.85,.422,g.board?10:9,Math.PI);
        if(style===3&&!plant&&g.front){
          // Keep the marquee inside the sill vault's landing distance.
          box(0,3.56,.58,span+1.3,.16,.97,port?steel:brass);
          box(0,3.4,1.04,span+1.27,.28,.12,paint);
          for(let i=-7;i<=7;i++)box(i*.31,3.41,1.117,.091,.091,.062,white,'lamp');
          plate(0,3.43,1.158,span,.46,style);
        }else if((port&&style===0)||(plant&&style===1)){
          box(0,3.71,.62,span+.79,.19,.95,steel);
          for(const k of [-1,1]){
            const q=k*(span/2+.11);
            beam([q,2.93,.23],[q,3.64,1.06],.091,iron,cube);
          }
          plate(0,3.69,1.107,span+.64,.18,14);
        }else if(style===0||style===2){
          box(0,3.69,.48,span+.47,.13,.72,trim);
          plate(0,3.687,.85,span+.33,.128,14);
        }
        patch(0,.073,.32,span*1.47,4.8,light);
      }else{
        const number=g.floor?12:style%2?4+style:10;
        plate(0,3.38,.145,1.88,.42,number);
        plate(0,3.38,-.145,1.88,.42,number,Math.PI);
      }
    }
    // The ramp in the simulation follows the centre of each tread.
    const ax=(a.x0+a.x1)*.5,run=a.z1-a.z0,width=a.x1-a.x0,step=run/21;
    place(ax,s>0?a.z0:a.z1,s>0?Math.PI:0);
    for(let j=0;j<21;j++){
      const y=(j+1)*3.8/21;
      box(0,y*.5,-step*(j+.5),width,y,step+.001,lead);
      box(0,y-.034,-step*(j+.5),width,.066,step+.024,iron);
      box(0,y-.009,-step*j,width,.027,.053,warning);
    }
    for(const side of [-1,1]){
      const q=(width*.5-.062)*side;
      for(let j=0;j<=4;j++){
        const height=j*.95+.08;
        box(q,height+.43,-j*run/4,.065,.86,.065,steel);
        box(q,4.28,-j*run/4,.071,.97,.071,steel);
      }
      beam([q,1,0],[q,4.8,-run],.052,warning);
      for(const y of [4.34,4.8])box(q,y,-run*.5,.078,.084,run,y>4.5?warning:steel);
    }
    for(const y of [4.34,4.8])box(0,y,0,width,.084,.078,y>4.5?warning:steel);
    box(0,3.13,.21,width+.25,.68,.23,lead);
    plate(0,3.13,.339,2.3,.572,8);
    plate(0,4.38,-.011,1.77,.44,12,Math.PI);
    for(const sign of [-1,1])plate(sign*(width*.5+.156),2.23,.026,.23,1.23,14);
    patch(0,.073,.98,4.5,4.5,warning);
    // Directional chevrons mark the approach from the street.
    for(const side of [-1,1])for(let j=0;j<3;j++){
      const v=.53+j*.49;
      beam([0,.065,v],[.52*side,.065,v+.27],.075,warning,cube);
    }
    const inward=a.x0-x0>w/2?-1:1;
    if(style===1&&port){
      // Cold room ventilation grilles on the reverse of the central stair.
      place(inward>0?a.x0:a.x1,z,-half*inward);
      box(0,1.89,.29,4.52,1.69,.14,lead);
      for(let i=-1;i<=1;i++){
        box(i*1.44,1.89,.37,1.31,1.41,.052,trim);
        for(let j=-3;j<=3;j++)box(i*1.44,1.9+j*.171,.41,1.23,.102,.043,steel);
      }
      box(0,2.71,.43,4.38,.072,.09,light,'lamp');
    }
    // Wall maps beside the landing and light pools at both ends of the stair.
    place(inward>0?a.x1:a.x0,z,half*inward);
    box(0,1.97,.27,4.31,1.74,.1,trim);
    plate(0,2.33,.332,4.08,.86,style);
    plate(-1,1.62,.332,1.91,.48,13);
    plate(1,1.62,.332,1.91,.48,style%2?11:10);
    box(0,2.94,.37,4.31,.089,.21,light,'lamp');
    patch(0,2.78,.51,6.2,3.4,light,'glow',true);
    place();
    for(const floor of [0,3.8]){
      const lid=floor?7.6:3.62;
      // A brass carpet runner in the gallery. The loading bays have inset
      // gear tracks and the workshop has a central tiled prep area.
      if(style===3&&!port&&!plant){
        const tileY=floor+.058;
        const centre=x-sx*2.73;
        box(centre,tileY,z,11.36,.011,2.09,plant?0x367879:0x752b28);
        for(const k of [-1,1])box(centre,tileY+.009,z+k*.92,11.36,.01,.046,brass);
      }
      if(!floor&&!plant&&!port&&style===0){
        for(const bay of [3.46,9.73])for(const k of [-1,1]){
          const offset=x+sx*(bay-w/2)+k*1.11;
          box(offset,.056,z-sz*4.72,.14,.012,7.12,steel);
          for(let i=0;i<4;i++)box(offset,.065,z-sz*(2.09+1.62*i),.15,.011,.56,warning);
        }
      }
      if(style===1){
        for(const k of [-1,1])for(let j=0;j<5;j++){
          const t=j*2.16-4.32;
          box(x+k*4.18,floor+.056,z+t,3.7,.009,2.12,0x798786);
        }
      }
      for(const sign of [-1,1])for(const edge of [-1,1]){
        const lx=x+sign*w*.269,lz=z+edge*d*.291;
        const warm=(edge===sign)?white:light;
        box(lx,lid-.091,lz,2.29,.18,.44,lead);
        if(style===3&&!plant&&!port){
          for(const k of [-1,1]){
            beam([lx+k*.74,lid,lz],[lx+k*.74,lid-.37,lz],.037,brass);
            beam([lx+k*.74,lid-.39,lz],[lx+k*.74,lid-.71,lz],.196,ivory);
            box(lx+k*.74,lid-.728,lz,.3,.064,.3,warm,'lamp');
          }
        }else{
          for(const k of [-1,1])box(lx,lid-.214,lz+k*.091,1.96,.074,.062,warm,'lamp');
        }
        patch(lx,lid-.251,lz,4.6,2.9,warm,'glow',true);
        patch(lx,floor+.063,lz,7.5,7.5,warm);
      }
      // A regular pattern makes it easier to judge distance across the hall.
      for(const sign of [-1,1]){
        box(x,lid-.064,z+sign*d*.386,w-.7,.13,.26,trim);
        for(let q=-2;q<=2;q++)box(x+q*2.6,lid-.14,z+sign*d*.386,.15,.051,.29,iron);
      }
    }
    // Different rooflines still identify the districts through fog and above
    // the old centre blocks. Leave clearance under Blackwater's high gantries.
    // Keep the route from each ladder clear around the central roof plant.
    if(kitAvailable()){flush(home.name);continue}
    function setBack(sx,sy,sz){
      pose.scale(scale.set(sx,sy,sz)).setPosition(x,7.8*(1-sy),z);
    }
    if(plant){
      place(x,z);
      if(style===0){
        // Twin stacks and offset make-up air housing above the boiler room.
        for(const k of [-1,1]){
          const top=13.9+k*.89;
          beam([k*2.29,7.72,0],[k*2.29,top,0],1.22,0x814332);
          for(const y of [9.25,top-2,top-.51]){
            beam([k*2.29,y,0],[k*2.29,y+.32,0],1.259,ivory);
          }
          beam([k*2.29,top,0],[k*2.29,top+.26,0],1.29,dark);
          box(k*2.29,top+.33,0,.19,.16,.19,red,'lamp');
        }
        for(const k of [-1,1]){
          beam([k*2.29,8.63,0],[k*2.29,8.63,4.73],.44,brass);
          beam([k*2.29,8.63,4.73],[k*2.29,7.8,4.73],.44,steel);
        }
      }else if(style===1){
        setBack(.63,.94,5/d);
        // Sawtooth skylights over each row of workshop benches.
        for(const dx of [-4.77,0,4.77]){
          box(dx-2.1,8.82,0,.22,2.03,d-.81,lead);
          for(let i=-3;i<=3;i++)box(dx-2.25,8.92,i*2,.11,1.55,1.89,0xffbf70,'lamp');
          matrix.makeRotationZ(-.421).scale(scale.set(4.86,.24,d-.59)).setPosition(dx,8.87,0);
          emit(cube,iron);
          for(const k of [-1,1])for(let i=0;i<4;i++){
            const rise=2.02-i*.48;
            box(dx-1.71+i*1.09,7.8+rise*.5,k*(d*.5-.41),1.09,rise,.12,steel);
          }
        }
      }else if(style===2){
        // A three-phase busbar, each circuit carried on separate insulators.
        for(const side of [-1,1]){
          for(const dx of [-4.71,4.71])box(dx,9.83,side*3.91,.28,4.31,.31,iron);
          box(0,11.68,side*3.91,11.74,.36,.4,steel);
          for(const dx of [-3.1,0,3.1]){
            beam([dx,11.86,side*3.91],[dx,12.92,side*3.91],.219,ivory);
            for(let i=0;i<4;i++)box(dx,12.06+i*.22,side*3.91,.72,.117,.72,dark);
          }
        }
        for(const dx of [-3.1,0,3.1])beam([dx,12.91,-3.91],[dx,12.91,3.91],.112,brass);
      }else{
        // Filtration towers and a high crossing pipe above the laboratory.
        for(const side of [-1,1]){
          const dx=3.63*side;
          beam([dx,7.81,0],[dx,11.39,0],2.86,wall);
          curved(oval,dx,11.34,0,2.89,.81,2.89,steel);
          for(const y of [8.46,10.97])beam([dx,y,0],[dx,y+.41,0],2.9,paint);
          for(const k of [-1,1])plate(dx,9.89,2.91*k,1.67,1.67,19,k>0?0:Math.PI);
          beam([dx,12.03,0],[dx,12.8,0],.28,iron);
        }
        beam([-3.63,12.8,0],[3.63,12.8,0],.28,iron);
      }
    }else if(port){
      place(x,z);
      if(style===0){
        // A yellow davit above the rescue slip, with a suspended hook.
        for(const k of [-1,1]){
          const dx=k*4.3;
          box(dx,10.42,0,.49,5.47,.55,warning);
          for(const dir of [-1,1]){
            beam([dx,7.83,dir*3.16],[dx,12.77,0],.3,warning,cube);
            beam([dx,10.92,0],[dx-k*2.03,12.84,0],.26,warning,cube);
          }
        }
        box(0,13.03,0,12.4,.68,.85,warning);
        for(const k of [-1,1])plate(0,13.04,.44*k,9.67,.38,14,k>0?0:Math.PI);
        box(-1.28,12.48,0,1.67,.49,1.03,dark);
        for(const k of [-1,1])beam([-1.28+k*.51,12.32,0],[-1.28+k*.13,10.68,0],.033,steel);
        curved(ring,-1.28,10.34,0,.36,.36,.35,red);
      }else if(style===1){
        for(const k of [-1,1]){
          // The white fan banks have visible heat exchangers at both ends.
          box(0,8.96,k*3.44,w*.71,2.3,4.31,ivory);
          for(const x of [-3.67,0,3.67]){
            const z=k*5.623;
            beam([x,8.98,z-k*.17],[x,8.98,z+k*.051],.964,steel);
            for(let j=0;j<6;j++){
              const angle=j*Math.PI/3;
              beam([x,8.98,z+k*.081],[x+Math.cos(angle)*.81,8.98+Math.sin(angle)*.81,z+k*.081],.157,iron,cube);
            }
          }
          for(const x of [-1,1])for(let j=-2;j<=2;j++)box(x*w*.356,9+j*.33,k*3.44,.11,.214,3.81,lead);
        }
      }else if(style===2){
        // Striped harbor beacon and an elevated lantern gallery.
        for(let i=0;i<3;i++)curved(drum,0,8.94+i*2.18,0,2.48-i*.396,2.23,2.48-i*.396,i%2?red:ivory);
        beam([0,14.32,0],[0,14.62,0],2.01,steel);
        box(0,15.37,0,1.94,1.52,1.94,0xffdb93,'lamp');
        for(const dx of [-1,1])for(const dz of [-1,1])box(dx,15.37,dz,.21,1.62,.21,dark);
        curved(oval,0,16.19,0,1.74,.75,1.74,red);
        beam([0,16.92,0],[0,17.88,0],.06,steel);
      }else{
        setBack(.64,.83,6.64/d);
        // Riveted barrel vault above departures. Radial ribs at each end.
        for(let i=-4;i<=4;i++){
          const angle=i*.212,offset=7.71*Math.sin(angle),rise=5.1+5.96*Math.cos(angle);
          matrix.makeRotationZ(-angle*.86).scale(scale.set(1.76,.25,d-.39)).setPosition(offset,rise,0);
          emit(cube,paint);
          for(const k of [-1,1]){
            const dz=k*(d/2-.34);
            box(offset,7.76+(rise-7.76)*.5,dz,1.68,rise-7.76,.089,dark);
            box(offset,7.81+(rise-7.81)*.5,dz+k*.05,1.16,rise-8.08,.03,light,'lamp');
          }
        }
      }
    }else if(style===0){
      place(x+sx*4.6,z-sz*4.35);
      box(0,9.97,0,4.11,4.3,4.14,paint);
      for(const sign of [-1,1]){
        for(let i=-1;i<=1;i++){
          box(i*1.01,11.08,sign*2.1,.69,1.39,.15,dark);
          box(i*1.01,11.08,sign*2.189,.46,1.08,.05,light,'lamp');
          box(sign*2.08,11.08,i*1.01,.15,1.39,.69,dark);
          box(sign*2.167,11.08,i*1.01,.05,1.08,.46,light,'lamp');
        }
        box(sign*1.93,9.92,0,.27,4.24,4.3,ivory);
      }
      for(const y of [10.1,12.11])box(0,y,0,4.59,.24,4.62,trim);
      box(0,12.37,0,3.91,.41,3.94,steel);
      place(x-sx*4.7,z+sz*3.21);
      for(const k of [-1,1]){
        const height=11.2;
        beam([k*.86,7.8,0],[k*.86,height,0],.48,steel);
        for(const y of [8.34,9.29,height-.28])beam([k*.86,y,0],[k*.86,y+.13,0],.52,brass);
      }
    }else if(style===1){
      place(x,z);
      setBack(.58,.67,4.2/d);
      // Twin pitched sheds with glazed clerestories above each market aisle.
      for(const k of [-1,1]){
        const centre=k*w/4;
        box(centre,8.21,0,w/2,.82,d,paint);
        for(const side of [-1,1]){
          const front=side*d/2;
          box(centre,8.99,front,w/2-.17,.86,.13,dark);
          box(centre,9.72,front,w*.28,.71,.13,paint);
          box(centre,10.23,front,w*.11,.35,.13,paint);
          for(let j=-4;j<=4;j++)box(centre+j*.81,8.96,front+side*.09,.63,.57,.065,0x8dcec1,'lamp');
          matrix.makeRotationZ(-side*.397).scale(scale.set(w*.283,.24,d+.6)).setPosition(centre+side*w/8,9.53,0);
          emit(cube,steel);
          for(let i=-3;i<=3;i++)beam([centre,10.48,i*2.51],[centre+side*w/4,8.71,i*2.51],.096,trim,cube);
        }
        box(centre,10.49,0,.25,.19,d+.72,trim);
      }
    }else if(style===2){
      place(x+sx*1.94,z+sz*1.99);
      const rise=8.02;
      box(0,8.14,0,3.92,.68,3.92,steel);
      const point=(n,i)=>{
        const radius=1.52-i*.306;
        return [Math.cos(n*half+.65)*radius,8.42+rise*i/4,Math.sin(n*half+.65)*radius];
      };
      for(let i=0;i<4;i++)for(let n=0;n<4;n++){
        const col=i%2?ivory:paint;
        beam(point(n,i),point(n,i+1),.081,col);
        beam(point(n,i),point(n+1,i),.077,col);
        beam(point(n,i),point(n+1,i+1),.039,col);
      }
      beam([0,8.42,0],[0,rise+8.91,0],.119,dark);
      box(0,rise+9,0,.31,.29,.31,red,'lamp');
      for(let j=0;j<3;j++){
        const y=9.21+j*rise*.29;
        beam([-1.44,y,0],[1.44,y,0],.046,iron);
        for(const k of [-1,1])box(k*1.38,y,0,.24,1.33,.19,wall);
      }
      place(x-sx*4.25,z-sz*3.42);
      box(0,8.55,0,3.48,1.49,4.21,paint);
      for(let k=-3;k<=3;k++)box(0,8.6+.151*k,0,3.59,.068,4.31,steel);
    }else{
      place(x,z);
      box(0,8.35,0,w*.58,1.05,d*.58,wall);
      box(0,8.91,0,w*.62,.21,d*.62,trim);
      box(0,9.64,0,w*.58,1.31,d*.58,paint);
      for(const k of [-1,1])for(let j=-3;j<=3;j++){
        box(j*1.28,9.63,k*d*.292,.88,.84,.081,0xffbd67,'lamp');
        box(k*w*.292,9.63,j*1.13,.081,.84,.76,0xffbd67,'lamp');
      }
      box(0,10.4,0,w*.63,.29,d*.63,trim);
      for(let j=0;j<3;j++)box(0,10.64+j*.23,0,w*.52-j*1.4,.25,d*.52-j*1.4,steel);
    }
    flush(home.name);
  }

  // One set of buffers per street. The broad side of each vehicle or kiosk
  // is its local X axis; both approaches have details and night markings.
  for(let lane=0;lane<4;lane++){
    batches={};
    for(const b of arena.blocks){
      if(!b.outer||b.lane!==lane)continue;
      const w=Math.max(b.w,b.d),d=Math.min(b.w,b.d),h=b.h,edge=d*.5;
      const paint=(lane+Math.round(Math.abs(b.z)))%2?0x25606d:0x983d2c;
      place(b.x,b.z,(b.w>b.d?0:half)+(lane%2?Math.PI:0));
      patch(0,.054,0,w*1.91,d*2.74,0,'shade');
      if(b.detail==='float'){
        // Parade carts have a broad, walkable top and gilt sideboards.
        box(0,1.01,0,w-.16,1.21,d-.32,0x853b2a);
        box(0,1.65,0,w,.18,d,brass);
        for(let j=-4;j<=4;j++)box(j*.462,1.736,0,.443,.021,d-.12,0x8a6c55);
        for(const k of [-1,1]){
          plate(0,1.169,k*(edge-.148),2.19,.58,7,k>0?0:Math.PI);
          for(const i of [-1,1]){
            const x=i*1.36;
            beam([x,.49,k*(edge-.26)],[x,.49,k*(edge-.067)],.493,dark);
            curved(ring,x,.49,k*(edge-.041),.366,.366,.141,brass);
            box(x,.49,k*edge,.073,.61,.06,brass);box(x,.49,k*edge,.61,.073,.06,brass);
          }
        }
      }else if(b.detail==='drumRack'){
        box(0,.111,0,w,.22,d,lead);
        box(0,h-.09,0,w,.18,d,iron);
        for(const k of [-1,1]){
          const x=k*1.15;
          beam([x,.22,0],[x,h-.2,0],.89,0x886b4a);
          for(let i=0;i<6;i++)beam([x,.34+i*.221,0],[x,.461+i*.221,0],.965,0xad8656);
          for(const y of [.22,h-.34])beam([x,y,0],[x,y+.15,0],1.078,0x623d29);
          plate(0,h-.09,k*(edge+.007),w-.16,.147,14,k>0?0:Math.PI);
        }
      }else if(b.detail==='rescue'){
        // A derelict service van. The collision roof doubles as a platform.
        box(0,.84,0,w-.07,1.02,d-.21,ivory);
        box(.41,1.79,0,w-.95,1.15,d-.18,ivory);
        box(.41,2.37,0,w-.88,.09,d-.13,steel);
        box(-2.05,1.81,0,.061,.76,d-.34,lead);
        box(-2.09,1.81,0,.057,.85,.066,iron);
        for(const side of [-1,1]){
          const q=side*(edge-.091);
          box(0,1.18,q,w-.07,.31,.069,red);
          box(0,.44,q,w-.13,.12,.074,dark);
          box(-1.41,1.81,q,1.11,.78,.085,lead);
          box(-1.41,1.78,q,.99,.54,.087,steel);
          box(-1.05,1.34,q+side*.063,.26,.06,.04,dark);
          box(.94,1.82,q,3.33,.69,.09,paint);
          plate(.94,1.82,q+side*.055,3.21,.64,4,side>0?0:Math.PI);
          for(const x of [-1.91,1.91]){
            beam([x,.432,q-side*.29],[x,.432,q+side*.074],.431,0x141c20);
            beam([x,.432,q+side*.071],[x,.432,q+side*.095],.235,iron);
            beam([x,.432,q+side*.092],[x,.432,q+side*.109],.116,lead);
          }
          box(w*side*.5,.46,0,.105,.18,d-.04,dark);
          box(-w*.5,1.11,.81*side,.066,.25,.34,white,'lamp');
          box(w*.5,.93,.84*side,.061,.49,.19,red,'lamp');
          const tail=w*.5;
          box(tail-.025,1.83,.51*side,.056,.71,.77,lead);
          box(tail-.004,1.87,.51*side,.065,.53,.6,0x303c3b);
          box(tail-.01,1.37,.505*side,.058,.18,.97,red);
          box(tail,1.08,.127*side,.052,.068,.184,dark);
          box(tail-.02,.83,side*.5,.04,.245,.55,side>0?0xccad55:ivory);
          for(const y of [.66,1.42,2.25])box(tail-.01,y,.914*side,.064,.087,.092,steel);
          for(const x of [-.72,2.03]){
            box(x,1.54,q+.056*side,.047,1.46,.026,lead);
            box(x-.16,1.08,q+.056*side,.226,.058,.029,dark);
          }
          box(.782,2.034,q+.073*side,1.58,.312,.035,lead);
          box(.782,2.019,q+.084*side,1.43,.246,.043,dark);
          box(-1.87,1.76,q+.071*side,.19,.25,.13,iron);
          box(-1.855,1.764,q+.08*side,.17,.211,.114,steel);
          box(-1.52,2.43,side*.47,.39,.075,.63,0x862419);
        }
        box(w*.5-.013,1.39,0,.056,1.78,.034,dark);
        box(w*.5,2.2,0,.039,.071,.35,0xaf271b);
        for(let i=0;i<4;i++)box(-w*.5,.765+i*.122,0,.064,.082,1.08,lead);
        patch(-3.8,.061,0,4,3.51,white);
      }else if(b.detail==='freight'){
        box(0,h*.5,0,w-.11,h-.076,d-.096,paint);
        for(const k of [-1,1]){
          const q=k*(edge-.041);
          for(let n=-9;n<=9;n++)box(.29*n,h*.5,q,.112,h-.19,.079,paint);
          for(const y of [.095,h-.095])box(0,y,q,w,.18,.11,steel);
          for(const j of [-1,1])box(k*(w*.5-.04),h*.5,j*.58,.14,h-.17,.075,dark);
          plate(1.15*k,1.71,q+k*.063,1.68,.46,1,k>0?0:Math.PI);
          plate(-1.76*k,.69,q+k*.064,.91,.91,17,k>0?0:Math.PI);
        }
      }else if(b.detail==='transformer'){
        box(0,h*.5,0,w,h,d,steel);
        for(const k of [-1,1]){
          for(let n=0;n<=9;n++)box(k*(1.87-n*.22),1.08,k*edge,.11,1.56,.15,dark);
          box(-k*1.16,1.06,k*edge,1.31,1.81,.091,lead);
          plate(-k*1.16,1.33,k*(edge+.055),.98,.98,18,k>0?0:Math.PI);
          for(let n=-1;n<=1;n++)box(-k*1.16+n*.21,.51,k*(edge+.07),.114,.124,.083,n?warning:teal,'lamp');
        }
      }else if(b.detail==='garden'){
        box(0,.5,0,w-.09,.97,d-.09,0x8b7161);
        box(0,1.01,0,w,.17,d,0xb3997b);
        box(0,1.08,0,w-.32,.11,d-.32,0x322722);
        for(let j=-3;j<=3;j++){
          const x=j*.563,q=rand()*.53-.265;
          for(let n=0;n<4;n++){
            const tip=[x+rand()*.69-.345,1.29+rand()*.52,q+rand()*.75-.375];
            beam([x,1.09,q],tip,.099,n%2?0x6e6940:0x5e5834,cube);
          }
        }
        // A leafless plane tree above the low stone planter.
        beam([0,1.1,0],[-.31,3.56,.07],.171,0x433731);
        for(let j=0;j<6;j++){
          const angle=j*2.29,dx=Math.cos(angle),dz=Math.sin(angle);
          const root=[-.31,2.61+j*.14,.07];
          const joint=[dx,3.81+rand(),dz];
          beam(root,joint,.077,0x433731,cube);
          for(const k of [-1,1])beam(joint,[dx*1.6+k*.36,4.41+rand()*1.57,dz*1.7],.044,0x55483e,cube);
        }
      }else if(b.detail==='roadblock'){
        box(0,.18,0,w,.36,d,iron);
        box(0,.61,0,w-.11,.61,d*.68,iron);
        box(0,.97,0,w-.18,.27,d*.47,lead);
        for(const k of [-1,1]){
          plate(0,.676,k*(edge*.68+.01),w-.18,.37,14,k>0?0:Math.PI);
          box(k*1.57,1.16,0,.194,.19,.19,warning,'lamp');
        }
        patch(0,.06,0,3.31,4.43,warning);
      }else if(b.detail==='boiler'){
        box(0,.216,0,w,.43,d,steel);
        for(const k of [-1,1]){
          const x=k*.997;
          beam([x,.43,0],[x,4.17,0],.978,iron);
          for(const y of [.71,2.05,3.63])beam([x,y,0],[x,y+.18,0],1.007,y===2.05?red:lead);
          beam([x,.42,1.081],[x,3.47,1.081],.091,brass);
          beam([x,3.47,1.081],[x,3.47,.91],.091,brass);
        }
        box(0,2.64,0,w,.28,d,steel);
        for(const k of [-1,1]){
          box(0,2.66,edge*k,1.33,1.41,.12,lead);
          plate(0,2.66,k*(edge+.073),1.19,1.23,16,k>0?0:Math.PI);
          box(k*1.68,2.64,edge*k,.39,.16,.052,red,'lamp');
        }
      }else{
        const stall=b.detail==='market',color=stall?0x835b46:steel;
        for(const k of [-1,1]){
          box(k*(w*.5-.062),h*.45,0,.081,h*.89,d-.107,lead);
          box(k*(w*.5-.012),h*.53,0,.044,1.65,1.65,ivory);
          plate(k*(w*.5+.02),h*.53,0,1.54,1.54,stall?17:19,k*half);
        }
        box(0,h*.46,0,w-.19,h*.91,d-.24,color);
        for(const side of [-1,1]){
          const k=side*edge;
          box(0,h*.58,k-side*.11,w-.51,1.35,.058,dark);
          box(0,h*.58-.72,k-side*.079,w-.11,.14,.43,ivory);
          if(stall){
            for(let i=-6;i<=6;i++){
              box(.34*i,h-.11,k*.63,.34,.22,edge+.32,i%2?ivory:paint);
              if(i%3===0)box(.26*i,h*.58,k-side*.09,.086,1.37,.12,brass);
            }
            for(const i of [-1,0,1])plate(i*1.06,h*.58-.45,k,.99,.34,15,side>0?0:Math.PI);
          }else{
            for(let i=-2;i<=2;i++)box(.712*i,h*.58,k-side*.05,.62,1.21,.083,0x557988);
            if(side===1)box(0,h-.17,0,w,.33,d,paint);
            for(const i of [-1,1])box(i*1.95,1.72,k-side*.09,.15,3.4,.19,warning);
          }
          plate(0,h-.42,side*(edge+.036),2.82,.46,stall?5:7,side>0?0:Math.PI);
          box(0,h-.69,k,2.7,.063,.12,stall?white:teal,'lamp');
          patch(0,.062,k*1.54,5.2,3.45,stall?white:teal);
        }
      }
      if(b.climb){
        // The same painted handholds mark all usable platforms.
        for(const k of [-1,1]){
          box(0,h+.008,k*(edge-.101),w-.32,.021,.077,warning);
          box(k*(w*.5-.119),h+.008,0,.076,.021,d-.29,warning);
          box(0,h-.212,k*(edge+.074),.78,.077,.094,warning);
          for(const j of [-1,1])box(j*.341,h-.206,k*(edge-.009),.079,.124,.206,steel);
        }
      }
      // Loose scraps trail the larger silhouettes; no per-frame particles.
      for(let j=0;j<6;j++){
        matrix.makeRotationY(rand()*Math.PI).scale(scale.set(.11+rand()*.22,.011,.16+rand()*.16))
          .setPosition((rand()-.5)*(w+.83),.055,(rand()>.5?1:-1)*(edge+rand()*1.48));
        emit(cube,j%3?lead:ivory);
      }
    }
    flush('Outer lane '+lane);
  }

  batches={};place();
  if(!arena.props)buildAftermath(arena,mats,{place,box,beam,patch,curved,ring,oval,emit,matrix,scale,plane,cube});
  flush('Evacuation');

  function flush(name){
    for(const [mat,attr] of Object.entries(batches)){
      const geometry=new T.BufferGeometry();
      for(const key of ['position','normal','color','uv'])geometry.setAttribute(key,new T.Float32BufferAttribute(attr[key],key==='uv'?2:3));
      geometry.setIndex(attr.index);
      const mesh=new T.Mesh(geometry,mats[mat]);
      mesh.name=name+' / '+mat;
      mesh.castShadow=mesh.receiveShadow=mat==='body'||mat==='siding';
      scene.add(mesh);
    }
  }
}
