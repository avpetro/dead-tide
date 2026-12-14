// Old Town • the last block before the sea wall.
import * as T from 'three';
import {cutGround,groundSize,overOpening,entrances} from 'tide/terrain.js';
import {town} from 'tide/streets.js';

export function buildTown(scene){
  const PI=Math.PI,TAU=2*PI,H=PI/2,{sin,cos,abs}=Math;
  const v=(...a)=>new T.Vector3(...a);
  const clamp=n=>Math.max(0,Math.min(n,1));
  let seed=12312;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const sun=new T.DirectionalLight(0xffb360,3.72);
  sun.position.set(-36.8,36.8,-96);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-75,right:75,top:75,bottom:-75,near:1,far:196});sun.shadow.normalBias=.019;sun.shadow.bias=-.00019;
  scene.add(sun,new T.HemisphereLight(0xc2d7ff,0x928880,1.68));
  scene.fog=new T.FogExp2(0xbd9076,.011);scene.background=new T.Color(0xffb276);
  const sky=new T.TextureLoader().load(window.art.sky);
  sky.colorSpace=T.SRGBColorSpace;
  const dome=new T.Mesh(new T.SphereGeometry(175,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sky:{value:sky}},
    vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec3 dir;
    uniform sampler2D sky;
    void main(){
      vec3 d=normalize(dir);
      float sun=distance(d,normalize(vec3(-.276,.255,-1.)));
      vec2 uv=vec2(atan(d.z,d.x)/6.283185+.5,asin(d.y)/3.14159+.5);
      vec3 c=texture2D(sky,uv).rgb;
      float b=dot(c,vec3(.22,.7,.08));
      float transition=smoothstep(.10,.63,d.y);
      vec3 horizon=vec3(1.9,.61,.22);
      vec3 color=mix(horizon,vec3(.12,.26,.52),transition)*(.43+b*.98);
      color+=mix(vec3(1.04,.54,.2),vec3(.64,.69,.82),transition)*smoothstep(.34,.80,b);
      color+=vec3(2.1,.78,.27)*exp(-sun*4.1)+vec3(4.,2.4,.95)*exp(-sun*17.);
      color+=vec3(8.,6.,3.)*(1.-smoothstep(.049,.052,sun));
      color=mix(vec3(.65,.33,.21),color,smoothstep(-.04,.23,d.y));
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  scene.add(dome);

  function canvas(w,h,draw){
    const el=document.createElement('canvas');el.width=w;el.height=h;
    draw(el.getContext('2d'),w,h);
    const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=T.RepeatWrapping;return t;
  }
  function grit(c,w,h,strength=.12){
    for(let size=8;size<=512;size*=2){
      const tile=document.createElement('canvas');tile.width=tile.height=size;
      const ct=tile.getContext('2d'),d=ct.createImageData(size,size);
      for(let j=0;j<d.data.length;j+=4){
        d.data[j]=d.data[j+1]=d.data[j+2]=255*rnd();d.data[j+3]=255;
      }
      ct.putImageData(d,0,0);c.globalAlpha=strength;c.drawImage(tile,0,0,w,h)
    }
    c.globalAlpha=1;
    for(let n=0;n<10500;n++){
      c.fillStyle=pick(['#392c1d40','#140f1847','#fff0c556','#542b2254']);
      c.fillRect(rnd()*w,rnd()*h,.5+rnd()**5*12,.6+rnd()**3*8)
    }
    for(let i=0;i<400;i++){
      const x=rnd()*w,y=rnd()*h,h0=3+rnd()**3*220;
      const g=c.createLinearGradient(0,y,0,y+h0);
      g.addColorStop(0,pick(['#40241859','#160d2051','#f7e8d036']));g.addColorStop(1,'#160d1200');
      c.fillStyle=g;c.fillRect(x,y,rnd()**3*11+.7,h0)
    }
  }
  const wear=canvas(512,512,(c,w,h)=>{c.fillStyle='#f6f4f0';c.fillRect(0,0,w,h);grit(c,w,h,.079)});
  const bricks=canvas(1024,1024,(c,w,h)=>{
    c.fillStyle='#54443d';c.fillRect(0,0,w,h);
    for(let j=0;j<32;j++)for(let n=-1;n<13;n++){
      const x=(n+.5*(j%2))*w/12,y=j*32;
      c.fillStyle=pick(['#a88c7a','#c39174','#d7b2a0','#ba9680','#b39483','#968378','#ae8270']);
      c.fillRect(x+1,y+2,82,28);c.fillStyle='#fff4e568';c.fillRect(x,y,84,3);
      c.fillStyle='#2d212546';c.fillRect(x+1,y+25,81,4)
    }
    grit(c,w,h,.075);
    for(let n=0;n<3700;n++){
      c.fillStyle=pick(['#c79b7c2a','#381a1659','#ffffea35']);c.fillRect(rnd()*w,rnd()*h,rnd()**5*40,1+rnd()**3*10)
    }
  });
  const wood=canvas(512,512,(c,w,h)=>{
    c.fillStyle='#302521';c.fillRect(0,0,w,h);
    for(let n=0;n<8;n++){
      c.fillStyle=pick(['#d3ae83','#a5775c','#c59977','#ab8269']);c.fillRect(0,n*64+1,w,61);
      for(let j=0;j<130;j++){
        c.fillStyle=j%2?'#33181547':'#edcb992f';c.fillRect(w*rnd(),n*64+64*rnd(),3+rnd()**2*161,1.3)
      }
    }
    grit(c,w,h,.054)
  });
  const face=canvas(1024,2048,(c,w,h)=>{
    const plates=[
      ['HARBOR BELL','PUBLIC HOUSE     •     1873','#52211d','#ffc885'],
      ['WEST PHARMACY','PRESCRIPTIONS  &  SUPPLIES','#103e3f','#c6ffe4'],
      ['QUARANTINE','RESTRICTED    •    NO ENTRY','#9f3615','#fff6db'],
      ['SHELTER','ST. BRIGID’S     •     AID STATION','#102d4b','#f1dfb1'],
      ['STAIRS','SECOND FLOOR','#18383e','#ffecbe'],
      ['FRESH CATCH','OLD TOWN  /  FISH MARKET','#9e4218','#ffedcf'],
      ['EVACUATE','PROCEED TO THE PIER','#e1bc6a','#261b17'],
      ['PUB','OPEN','#702523','#ffaf69'],
      ['CAUTION','BIOHAZARD  ZONE','#d6b160','#301710'],
      ['PETREL','LOCAL  DELIVERY','#0d3d4f','#ffdc86'],
      ['SALTWATER','FINE  PALE  ALE','#51271d','#fbc675'],
      ['EMERGENCY','CLINIC   /   SECTOR  03','#164136','#c7ffd9'],
      ['MISSING','HAVE YOU SEEN THEM?','#e1dabf','#22232b'],
      ['SOUTH DOCK','SHIPPING  CO.','#11363f','#fedf98'],
      ['HOTEL','SEAVIEW','#6e3130','#f3d19b'],
      ['OYSTER BAR','OPEN   TILL   LATE','#103c3a','#bfeceb']
    ];
    for(const [n,[first,second,bg,fg]] of plates.entries()){
      const x=n%2*512,y=Math.floor(n/2)*256;
      c.save();c.translate(x,y);c.beginPath();c.rect(0,0,512,256);c.clip();
      c.fillStyle=bg;c.fillRect(0,0,512,256);c.strokeStyle=fg;c.lineWidth=4;c.strokeRect(11,11,490,234);c.lineWidth=1.5;c.strokeRect(17,17,478,222);
      c.textAlign='center';c.fillStyle=fg;c.font=n===0||n===10?'bold 133px Georgia,serif':'128px Anton,sans-serif';
      c.fillText(first,256,156,445);c.font='bold 31px monospace';c.fillText(second,256,215,444);
      for(let i=0;i<800;i++){
        c.fillStyle=pick(['#392c1d42','#fffcd02f','#31140b5d']);c.fillRect(512*rnd(),256*rnd(),.6+rnd()**5*15,.5+3*rnd())
      }
      c.restore()
    }
  });
  const radial=canvas(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [r,a] of [[0,1],[.15,.55],[.33,.22],[.65,.055],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,w,h)
  });
  const mat=(map)=>new T.MeshLambertMaterial({map,vertexColors:true});
  const mats={
    steel:mat(wear),stone:mat(bricks),wood:mat(wood),
    panel:new T.MeshBasicMaterial({map:face,vertexColors:true}),
    lit:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    soft:new T.MeshBasicMaterial({vertexColors:true,map:radial,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false}),
  };
  // Bake colour and projected texture coordinates into one mesh per material per district.
  const cube=new T.BoxGeometry(),flat=new T.PlaneGeometry(),shaft=new T.CylinderGeometry(1,1,1,12),drum=new T.CylinderGeometry(1,1,1,40);
  let batches={};
  const anchor=new T.Matrix4(),matrix=new T.Matrix4(),normal=new T.Matrix3(),rot=new T.Quaternion(),vec=v(),norm=v(),scl=v(),axis=v(0,1,0),color=new T.Color();
  function place(x=0,z=0,angle=0,y=0){anchor.makeRotationY(angle).setPosition(x,y,z)}
  function put(geo,mat,tint,row=-1){
    const b=batches[mat]??={position:[],normal:[],uv:[],color:[],indices:[]};
    const a=geo.attributes,base=b.position.length/3;
    matrix.premultiply(anchor);normal.getNormalMatrix(matrix);color.set(tint);
    for(let n=0;n<a.position.count;n++){
      vec.fromBufferAttribute(a.position,n).applyMatrix4(matrix);norm.fromBufferAttribute(a.normal,n).applyNormalMatrix(normal);
      const x=vec.x,y=vec.y,z=vec.z;
      b.position.push(x,y,z);b.normal.push(norm.x,norm.y,norm.z);
      const shade=mat==='steel'||mat==='stone'||mat==='wood'?(.45+.55*clamp(y/1.24))*(.96+.09*norm.y)*(mat==='stone'?1.73:mat==='wood'?1.49:1.37):1;
      b.color.push(color.r*shade,color.g*shade,color.b*shade);
      const u=a.uv.getX(n),t=a.uv.getY(n);
      if(row>=0)b.uv.push(((row%2)+.008+u*.984)/2,1-(Math.floor(row/2)+.989-t*.978)/8);
      else if(mat==='soft')b.uv.push(u,t);
      else if(abs(norm.y)>.71)b.uv.push(.24*x,.24*z);
      else b.uv.push(.24*(x*norm.z-z*norm.x),.24*y);
    }
    for(const i of geo.index.array)b.indices.push(base+i)
  }
  function commit(name,shadow=true){
    for(const [mat,b] of Object.entries(batches)){
      const geo=new T.BufferGeometry();
      for(const [key,size] of [['position',3],['normal',3],['uv',2],['color',3]])geo.setAttribute(key,new T.Float32BufferAttribute(b[key],size));
      geo.setIndex(b.indices);
      const mesh=new T.Mesh(geo,mats[mat]);mesh.name='Old Town / '+name+' / '+mat;
      mesh.castShadow=shadow&&(mat==='steel'||mat==='stone'||mat==='wood');
      mesh.receiveShadow=mat==='steel'||mat==='stone'||mat==='wood';
      scene.add(mesh)
    }
    batches={}
  }
  function box(x,y,z,w,h,d,c,m='steel'){
    matrix.makeScale(w,h,d).setPosition(x,y,z);put(cube,m,c)
  }
  function cylinder(x,y,z,r,h,c,m='steel',high=false){
    matrix.makeScale(r,h,r).setPosition(x,y,z);put(high?drum:shaft,m,c)
  }
  function beam(from,to,w,c,d=w,m='steel',geo=cube){
    const vec=v(...to).sub(v(...from)),len=vec.length();
    if(len<.00001)return;
    rot.setFromUnitVectors(axis,vec.divideScalar(len));
    matrix.compose(v(...from).lerp(v(...to),.5),rot,scl.set(w,len,d));
    put(geo,m,c)
  }
  function pipe(a,b,r,c){beam(a,b,r,c,r,'steel',shaft)}
  function cord(a,b,dip,r=.037){
    let p=a;for(let i=1;i<12;i++){const t=i/11,n=v(...a).lerp(v(...b),t);n.y-=4*t*(1-t)*dip;beam(p,n.toArray(),r,0x101419);p=n.toArray()}
  }
  function plate(x,y,z,w,h,row,tint=0xffffff,m='panel',angle=0){
    matrix.makeRotationY(angle).scale(scl.set(w,h,1)).setPosition(x,y,z);put(flat,m,tint,row)
  }
  const shine=(c,f)=>new T.Color(c).multiplyScalar(f);
  const dark=0x212428,iron=0x41515b,pearl=0xe8dcc4,cream=0xe7c998,blue=0x315767,clay=0x9d4430,plum=0x723837,brown=0x835438,plank=0xdcb58b,teal=0x23716e;
  const styles=[{stone:0xb98571,paint:teal,accent:0x97d5bb,id:1},{stone:0xb29388,paint:plum,accent:0xffba7a,id:0}];
  function sign(x,y,z,w,h,row,bright=1.2){
    box(x,y,z-.085,w+.13,h+.1,.135,dark);plate(x,y,z,w,h,row,shine(0xffffff,bright))
  }
  function lamp(x,y,z,c=0xffc26e,size=1){
    box(x,y,z,.37*size,.56*size,.32*size,dark);
    box(x,y,z+.1*size,.29*size,.38*size,.27*size,shine(c,1.44),'lit');
    plate(x,y,z+.31*size,size*2.6,size*2.6,-1,shine(c,.8),'soft');
  }
  function railing(x,y,z,w,paint=iron){
    for(let k=0;k<=Math.ceil(w/.31);k++)box(x-w/2+k*w/Math.ceil(w/.31),y+.445,z,.048,.89,.052,paint);
    for(const j of [.15,.74,.9])box(x,y+j,z,w,.068,.072,paint);
  }
  function floor(x,y,z,w,d,c,m){
    matrix.makeRotationX(-H).scale(scl.set(w,d,1)).setPosition(x,y,z);put(flat,m,c)
  }
  // Worn street surface, patched driveways, markings, contact shadows and pools of lamplight.
  const paving=canvas(2048,2048,(c,w,h)=>{
    c.fillStyle='#5e5a55';c.fillRect(0,0,w,h);
    for(let n=0;n<4;n++){
      const sz=64<<n,el=document.createElement('canvas');el.width=el.height=sz;const ctx=el.getContext('2d');
      const d=ctx.createImageData(sz,sz);
      for(let i=0;i<d.data.length;i+=4){
        const k=rnd()*124+21;d.data[i]=k;d.data[i+1]=k;d.data[i+2]=k;d.data[i+3]=255
      }
      ctx.putImageData(d,0,0);c.globalAlpha=.19;c.drawImage(el,0,0,w,h)
    }
    c.globalAlpha=1;c.translate(w/2,h/2);c.scale(w/groundSize,h/groundSize);
    for(let i=-26;i<26;i++){
      for(let s of [-1,1]){
        c.fillStyle=pick(['#92867b','#928579','#8a8177']);c.fillRect(s===1?5.55:-7.91,i*2,2.36,1.98);
        c.fillStyle='#b0a794';c.fillRect(s===1?5.36:-5.54,i*2,.18,1.95)
      }
    }
    // Recess the outer pavements for the twelve arched carriageways.
    for(let side=0;side<4;side++){
      c.save();c.rotate(side*H);
      const arches=entrances(side);
      for(let i=-26;i<26;i++){
        const x=i*2;
        if(arches.some(a=>Math.abs(x+1-a)<3.25))continue;
        c.fillStyle=i%3?'#867d75':'#7d756c';c.fillRect(x,-52.8,1.98,1.92);
        c.fillStyle='#a4998a';c.fillRect(x,-50.87,1.96,.16);
        if(i%2===0){c.fillStyle='#cfb87c';c.fillRect(x,-50.43,1.89,.11)}
      }
      c.restore();
    }
    c.fillStyle='#d0be96cb';
    for(const s of [-1,1]){
      c.fillRect(s*5.07,-52,.093,104);c.fillRect(s*.11,-52,.074,104);
      // Two cross streets tie the old market to the new outer blocks.
      for(let x=8;x<51;x+=4){
        c.fillRect(x,s*28.5,2.2,.14);c.fillRect(-x-2.2,s*28.5,2.2,.14);
        c.fillRect(s*28.5,x,.14,2.2);c.fillRect(s*28.5,-x-2.2,.14,2.2)
      }
    }
    for(const z of [-31,-25,-11,7,21,31,44])for(let i=-5;i<6;i++)c.fillRect(i*.88-.21,z,.43,1.62);
    // Rubber ground into the crossing, with a curved brake trail ending
    // below the abandoned van. Preserve pavements and side street markings.
    c.save();c.lineCap='round';
    for(const wheel of [-.784,.784]){
      for(let t=-3;t<=3;t++){
        const dx=wheel+t*.029;
        c.strokeStyle=t%2?'#211c1675':'#1e191553';c.lineWidth=.033;c.beginPath();
        c.moveTo(-.41+dx,11.32);c.bezierCurveTo(-.22+dx,3.2,4.64+dx,3.56,4.64+dx,-3.96);c.stroke();
      }
    }
    for(let i=-2;i<=2;i++){
      c.strokeStyle=i===0?'#29241d53':'#332d2519';c.lineWidth=i===0?.28:.103;
      for(const x of [-4.92,-3.13,-1.41,1.38,3.08,4.97]){
        c.beginPath();c.moveTo(x+i*.18,-18);c.lineTo(x+i*.18,17);c.stroke();
      }
    }
    c.restore();
    for(let n=0;n<650;n++){
      c.strokeStyle=pick(['#17151788','#271b1188']);c.lineWidth=.02+rnd()*.022;c.beginPath();
      let x=rnd()*102-51,z=rnd()*102-51;c.moveTo(x,z);
      for(let k=0;k<12;k++){x+=rnd()*.5-.2;z+=rnd()*.35-.03;c.lineTo(x,z)}c.stroke()
    }
    for(let i=0;i<120000;i++){
      c.fillStyle=pick(['#29272d8a','#22191473','#ded9ce42','#1412187c']);
      c.fillRect(rnd()*104-52,rnd()*104-52,.019+rnd()**4*.14,.015+rnd()**3*.094)
    }
    for(const b of town.blocks){
      if(b.outer||b.bottom||b.kind==='barricade')continue;
      c.fillStyle='#100805ce';c.shadowColor='#0c0c14';c.shadowBlur=46;
      c.fillRect(b.x0-.09,b.z0-.09,b.w+.18,b.d+.18)
    }
    c.shadowBlur=0;
    for(const [x,z,col] of [[-7,4,'#40c6ae8c'],[7,6,'#f567359f'],[-6,-8,'#ffae516a'],[7,-5,'#ffa04883'],[0,-16.6,'#ff803978']]){
      const g=c.createRadialGradient(x,z,0,x,z,3.5);g.addColorStop(0,col);g.addColorStop(1,'#ffad4900');c.fillStyle=g;c.fillRect(x-4,z-4,8,8)
    }
  });
  function roadLayer(file){
    const t=new T.TextureLoader().load(window.art[file]);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(24,24);t.anisotropy=2;return t;
  }
  const pavement=new T.Mesh(cutGround(new T.PlaneGeometry(groundSize,groundSize)),new T.MeshStandardMaterial({
    map:paving,normalMap:roadLayer('NormalGL'),normalScale:new T.Vector2(.43,.43),
    roughnessMap:roadLayer('Roughness'),roughness:.89
  }));
  // Reuse the pier asphalt as a fine-grain layer beneath street markings and baked shadows.
  const file='Color',grain=new T.TextureLoader().load(window.art[file]);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=4;
  pavement.material.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:grain};
    shader.fragmentShader='uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb*=clamp(1.+(texture2D(grain,vMapUv*24.).r-.271)*4.3,.39,1.76);
    `);
  };
  pavement.material.addEventListener('dispose',()=>grain.dispose());
  pavement.rotation.x=-H;pavement.receiveShadow=true;scene.add(pavement);

  // Shop blocks are rendered directly from their navigable dimensions.
  for(const b of town.blocks){
    if(b.outer)continue;
    const {x,z,w,h,d,bottom,kind,skin}=b;
    const s=styles[skin],wall=skin===0?0xb78568:0x987774;
    if(['wall','lintel','sill','chapel'].includes(kind)){
      box(x,bottom+h/2,z,w,h,d,kind==='chapel'?0xe1b990:wall,'stone');
      if(kind==='sill')box(x,bottom+h-.047,z,w+.065,.1,d+.065,pearl);
      if(kind==='wall'&&!bottom)box(x,.32,z,w+.061,.63,d+.061,s.paint);
      if(kind==='lintel'&&bottom===3.2){
        const alongX=w>d;
        for(const q of [-1,1]){
          box(x+(alongX?w*.5*q:0),1.61,z+(alongX?0:d*.5*q),alongX?.21:w+.12,3.22,alongX?d+.12:.21,s.paint);
        }
        box(x,3.26,z,w+.14,.17,d+.14,cream)
      }
    }else if(kind==='stairwall'){
      box(x,h/2,z,w,h,d,skin?0x85695c:0x4a7376)
    }else if(kind==='stairrail'){
      const a=w>d;
      place(x,z,a?0:H);railing(0,3.8,0,a?w:d,plank);box(0,4.79,0,a?w:d,.1,.13,dark);place()
    }else if(kind==='counter'||kind==='desk'||kind==='altar'){
      box(x,bottom+h/2,z,w-.1,h-.1,d-.1,kind==='altar'?cream:s.paint,'wood');
      box(x,bottom+h-.051,z,w,.11,d,plank,'wood');
      for(const q of [-1,1]){
        box(x,bottom+.14,z,w,.1,d,brown);
        box(x+q*(w/2-.15),bottom+.48,z,.14,.71,d-.01,brown)
      }
      if(kind==='counter'){
        box(x+.85,1.32,z,.62,.45,.48,iron);box(x+.85,1.4,z+.25,.53,.14,.03,0x102426);
        for(let j=0;j<7;j++){
          cylinder(x-.82+rnd()*.82,1.24,z+.5*rnd()-.2,.064,.28,pick([cream,teal,brown]));
        }
      }
      if(kind==='desk'){
        box(x-.53,4.99,z,.8,.56,.48,dark);box(x-.53,5,z+.249,.67,.45,.061,0x2f4048);
        box(x+.53,4.744,z,.64,.12,.42,pearl);
      }
      if(kind==='altar')for(const q of [-1,1]){
        cylinder(x+q*.89,1.56,z,.062,.51,cream);cylinder(x+q*.89,1.87,z,.044,.11,0xffc96b,'lit');
      }
    }else if(kind==='shelf'){
      place(x,z,H*(skin?-1:1));box(0,1.12,-.241,d,2.24,.1,brown);
      for(let k=0;k<5;k++){
        const y=.18+k*.51;box(0,y,0,d,.089,w,plank,'wood');
        for(let i=0;i<11;i++)if(rnd()<.84){
          const col=pick([pearl,teal,clay,blue,cream]);const h=.19+rnd()*.22;
          box(-1.39+i*.277,y+h/2+.052,0,.17+rnd()*.05,h,.31,col)
        }
      }
      for(const q of [-1,1])box(q*(d*.5-.05),1.19,0,.09,2.38,w,brown);
      place()
    }else if(kind==='pew'){
      if(z===-19||(z===-21.1&&x<0)){
        // In the last days pews gave way to folding hospital cots. Retain
        // the original cover footprint, and leave the side entrances clear.
        const rail=0x798077,canvas=0xc7baa0;
        for(const q of [-1,1]){
          for(const v of [-1,1]){
            const u=x+q*.846;
            beam([u-.331*v,.036,z+v*.247],[u+.331*v,.667,z+v*.247],.058,rail);
          }
          pipe([x-1.27,.664,z+q*.258],[x+1.27,.664,z+q*.258],.034,rail)
        }
        box(x,.648,z,2.2,.051,d-.071,iron);
        box(x,.723,z,2.1,.112,d-.043,canvas);
        const end=x<0?-1:1;
        box(x+.817*end,.821,z,.387,.105,.449,pearl);
        const roll=new T.SphereGeometry(1,12,7);
        matrix.makeScale(.22,.083,.239).setPosition(x+.817*end,.851,z);put(roll,'steel',pearl);
        const c=x>0?0x636f64:0xa29f86;
        box(x-.235*end,.786,z,1.27,.073,.56,c);
        for(let j=-9;j<=9;j++){
          const xx=x-.235*end+j*.066;
          const drop=.103+.049*sin(j*1.32)+.105*cos(j*.45);
          box(xx,.778-drop/2,z+.282,.068,drop+.08,.048,c)
        }
        box(x-.048*end,.824,z,.296,.011,.268,pearl);
        for(const d0 of [0,1])box(x-.048*end,.831,z,d0?.054:.207,.006,d0?.202:.053,0x8c3328)
      }else{
        box(x,.51,z,w,.14,d,plank,'wood');box(x,.7,z+.22,w,.47,.12,plank,'wood');
        for(const q of [-1,1])box(x+q*.95,.23,z,.12,.46,d,brown)
      }
    }
  }
  commit('Masonry');
  const awning=(x,y,z,width,paint)=>{
    const count=Math.ceil(width/.46);
    for(let i=0;i<count;i++){
      const xx=x-width/2+(i+.5)*width/count,c=i%2?pearl:paint;
      matrix.makeRotationX(.255).scale(scl.set(width/count,.085,1.29)).setPosition(xx,y,z+.6);put(cube,'steel',c);
      box(xx,y-.29,z+1.218,width/count,.265,.082,c)
    }
    for(const k of [-1,1]){
      const u=x+k*(width/2-.054);
      beam([u,y-.42,z],[u,y-.19,z+1.2],.066,dark)
    }
  };
  for(const [skin,h] of town.houses.entries()){
    if(h.outer)continue;
    const s=styles[skin],a=h.stair,u=skin?-1:1,x=(h.x0+h.x1)/2,z=(h.z0+h.z1)/2;
    // Four slabs around a single open stairwell. Rendered steps rise from the lower landing.
    const slab=(x0,x1,z0,z1)=>box((x0+x1)/2,3.71,(z0+z1)/2,x1-x0,.18,z1-z0,plank,'wood');
    slab(h.x0,h.x1,h.z0,a.z0);slab(h.x0,h.x1,a.z1,h.z1);
    slab(h.x0,a.x0,a.z0,a.z1);slab(a.x1,h.x1,a.z0,a.z1);
    floor(x,.012,z,h.x1-h.x0,h.z1-h.z0,skin?0xc9a07e:0xa0baab,'wood');
    const sx=(a.x0+a.x1)/2,sz=(a.z0+a.z1)/2;
    place(sx,sz,skin?PI:0);
    const N=20;
    for(let k=0;k<N;k++){
      const height=3.8*(k+1)/N,depth=(a.z1-a.z0)/N,bz=3.3-(k+.5)*depth;
      box(0,height/2,bz,2.8,height,depth,s.paint);
      box(0,height-.033,bz,2.79,.065,depth+.023,plank,'wood');
      box(0,height-.018,bz+depth/2,2.8,.035,.053,0xeac57e)
    }
    sign(0,3.13,3.43,2.54,.61,4,1.56);
    lamp(-1.36,2.14,3.39,s.accent,.64);lamp(1.36,2.14,3.39,s.accent,.64);
    for(const k of [-1,1]){
      beam([k*1.32,1.08,3.31],[k*1.32,4.83,-3.31],.083,plank);
      for(let j=0;j<4;j++)box(k*1.32,1.24+j*.91,2.16-j*1.62,.068,.83,.068,iron)
    }
    place();
    box(x,7.76,z,14.87,.34,19.69,iron);
    box(x,7.88,z,14.36,.1,19.15,s.stone,'stone');
    box(x,7.97,z,14.65,.1,19.35,cream);
    box(x+4.1*u,9.3,z-5.5*u,1.32,2.05,.94,s.stone,'stone');
    box(x+4.1*u,10.34,z-5.5*u,1.49,.16,1.1,dark);
    // Ceiling beams, hanging lamps, notice boards and the two approach doors.
    for(const y of [3.43,7.31]){
      for(let i=0;i<5;i++){
        const z0=z+(i-2)*3.86;
        box(x+2.31*u,y,z0,9.52,.3,.24,brown);
        if(i%2===0){
          cylinder(x+.88*u,y-.28,z0,.035,.44,iron);
          cylinder(x+.88*u,y-.55,z0,.4,.14,dark);
          cylinder(x+.88*u,y-.63,z0,.33,.052,0xffd590,'lit');
          for(const dir of [0,PI])plate(x+.88*u,y-.71,z0,.96,1.06,-1,shine(0xffb04d,.6),'soft',dir)
        }
      }
    }
    for(const c of [0,PI]){
      place(x,c?h.z0:h.z1,c);
      for(const y of [.67,3.78,7.39])box(0,y,.046,14.36,y===3.78?.29:.16,.17,s.paint);
      const du=(14.9-14.725)*u*(c?-1:1);
      sign(du,3.56,.219,4.12,.66,s.id,1.6);
      for(const k of [-1,1]){
        lamp(du+k*2.1,2.27,.183,s.accent,.86);
        sign(du+k*4.55,1.78,.204,1.44,1.19,k===1?2:12);
        box(du+4.53*k,4.63,.21,3.91,.136,.48,cream);
        // Open edges keep the upper windows available as escape routes.
        box(du+k*4.53,3.99,.41,4.03,.21,1,iron);

      }
    }
    // Sidewalk elevation facing the main road. Vary the businesses and shopfronts.
    place(-7.8*u,z,H*u);
    for(const y of [.72,3.71,7.4,7.91]){
      if(y===.72)continue;
      box(0,y,.037,19.2,.18,.22,s.paint)
    }
    box(0,3.694,.18,18.86,1.02,.21,s.paint);
    sign(.65,3.84,.361,5.04,.81,s.id,.73);
    sign(0,1.96,.172,2.13,.98,skin?10:11,.65);
    for(const [x0,w] of [[-5.47,3.55],[4.4,3.76]]){
      awning(x0,3.44,.17,w,s.paint);
      for(const k of [-1,1])if(x0>0||k<0)lamp(x0+k*(w/2+.17),2.42,.124,s.accent,.75);
    }
    for(const [x0,w] of [[-5.75,4.5],[.15,4.2],[5.8,4]]){
      box(x0,4.65,.15,w+.31,.16,.38,cream);
      box(x0,7.13,.075,w+.41,.19,.19,cream);
      for(const i of [-1,1]){
        const xx=x0+i*(w/2+.25);
        box(xx,5.86,.13,.46,2.4,.119,s.paint);
        for(let j=0;j<10;j++)box(xx,4.86+j*.21,.199,.43,.044,.044,iron)
      }
    }
    for(const i of [-8.97,8.96]){
      pipe([i,0,.195],[i,7.77,.195],.071,iron);
      for(const y of [.88,3.21,6.56])cylinder(i,y,.195,.11,.19,iron);
    }
    // Projecting hanging signs are visible along the road.
    const u0=skin?7.99:-7.99;
    box(u0,6.92,1.13,.129,.14,2.31,dark);
    beam([u0,7.43,.17],[u0,6.91,1.31],.091,dark);
    for(const j of [.59,1.92])box(u0,6.62,j,.062,.73,.067,dark);
    if(!skin){
      for(const xx of [-.083,.083]){
        box(u0+xx,5.64,1.25,.11,.46,1.76,0x81c6ac,'lit');
        box(u0+xx,5.64,1.25,.11,1.74,.46,0x81c6ac,'lit')
      }
      box(u0,5.64,1.25,.16,.59,1.9,dark);box(u0,5.64,1.25,.16,1.92,.59,dark);
      for(const j of [-1,1])plate(u0+j*.21,5.64,1.25,3.21,3.22,-1,shine(s.accent,.79),'soft',j*H);
    }else{
      box(u0,5.61,1.25,.22,1.54,2.02,dark);
      for(const j of [-1,1])plate(u0+j*.131,5.61,1.25,1.88,1.44,7,shine(0xffffff,2.23),'panel',j*H)
    }
    place(-22*u,z,-u*H);
    for(const y of [3.65,7.47])box(0,y,.05,19,.28,.19,iron);
    for(const k of [-1,1]){
      sign(k*4.4,1.76,.171,1.75,1.3,skin?12:6);
      plate(k*4.4,1.76,-.406,1.55,.92,skin?10:11,0xffffff,'panel',PI)
    }
    place();
    commit('Streetfront '+skin)
  }

  function gable(x,z,w,d,base,rise,c){
    const angle=Math.atan2(rise,w/2),slope=Math.hypot(rise,w/2);
    for(const side of [-1,1]){
      matrix.makeRotationZ(-angle*side).scale(scl.set(slope+.39,.23,d+.58)).setPosition(x+side*w/4,base+rise/2,z);put(cube,'wood',c);
      for(const f of [-1,1])beam([x+side*w/2,base,z+f*(d/2+.27)],[x,base+rise,z+f*(d/2+.27)],.26,cream)
    }
    for(let n=0;n<26;n++){
      const a=n/26;box(x,base+(a+1/52)*rise,z,w*(1-a),rise/26+.002,d,0xcfa371,'stone')
    }
  }
  function arch(x,y,z,r,depth,tint){
    for(let i=0;i<18;i++){
      const a=i*PI/18,b=(i+1)*PI/18;
      beam([x+r*cos(a),y+r*sin(a),z],[x+r*cos(b),y+r*sin(b),z],.31,tint,depth)
    }
  }
  // St. Brigid's shelter. Church doors align with the central avenue.
  floor(0,.016,-21.44,12.74,9.55,0xdab495,'wood');
  gable(0,-21.43,13.35,10.01,6.07,3.26,0x35424e);
  for(const side of [-1,1]){
    for(const x of [2.02,5.87]){
      box(side*x,3.01,-16.46,.56,6.02,.43,cream);
      for(const y of [.43,5.63])box(side*x,y,-16.38,.78,.39,.62,pearl)
    }
    const u=3.96*side;
    box(u,3.31,-16.44,1.72,3.6,.19,dark);
    for(let i=-1;i<=1;i++)box(u+.48*i,3.3,-16.32,.33,3.33,.088,i===0?0xcf8f46:0x715236,'lit');
    box(u,3.74,-16.23,1.76,.11,.062,dark);
    arch(u,5.02,-16.29,.935,.33,cream);
    lamp(side*2.04,3.1,-16.02,0xe59037,1.04);
    plate(u,3.21,-16.151,3.16,5.03,-1,shine(0xf8ad47,.41),'soft');
    for(let j=0;j<3;j++){
      const zz=-19-j*2.4;
      box(side*5.68,5.23,zz,.26,1.89,.33,cream);
      beam([side*5.59,4.12,zz],[side*3.71,5.96,zz],.21,plank)
    }
    place(side*6.51,-21.45,side*H);
    sign(0,3.95,.21,3.99,.99,3,1.5);
    for(const j of [-1,1])lamp(j*1.47,2.33,.174,0xffcc7c);
    place()
  }
  sign(0,4.38,-16.25,3.34,1.15,3,.96);
  // A leaded rose above each side of the old altar. The low afternoon
  // light continues from the panes onto the aisle with a perspective skew.
  const rose=canvas(512,512,c=>{
    c.translate(256,256);
    c.fillStyle='#151619';c.beginPath();c.arc(0,0,249,0,TAU);c.fill();
    const ring=(r,w,color)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()};
    for(const [r,w,color] of [[238,9,'#c08e50'],[221,4,'#8f5e38'],[181,7,'#efbe76'],[52,6,'#efa84f']])ring(r,w,color);
    for(let j=0;j<12;j++){
      c.rotate(TAU/12);
      c.fillStyle=j%2?'#cd8041':'#73969c';
      c.beginPath();c.moveTo(0,62);c.bezierCurveTo(-44,119,-36,146,0,168);
      c.bezierCurveTo(36,146,44,119,0,62);c.fill();
      c.strokeStyle='#ffd489';c.lineWidth=5;c.stroke();
      for(const y of [110,202]){
        c.beginPath();c.arc(0,y,y===110?11:14,0,TAU);
        c.fillStyle=y===110?'#f3d997':'#ae4c28';c.fill();c.stroke();
      }
    }
    ring(23,34,'#ffdf89');
    c.globalCompositeOperation='source-atop';
    for(let i=0;i<2000;i++){
      c.fillStyle=i%2?'#11171b2d':'#ffe6b833';c.fillRect(rnd()*512-256,rnd()*512-256,rnd()*5,rnd()*12)
    }
  });
  const panes=new T.MeshBasicMaterial({map:rose,alphaTest:.49,color:shine(0xffe3bc,1.7)});
  const hazed=canvas(256,256,c=>{
    c.filter='blur(4px)';c.drawImage(rose.image,0,0,256,256);
    c.filter='blur(16px)';c.globalAlpha=.37;c.drawImage(rose.image,0,0,256,256)
  });
  const spill=new T.MeshBasicMaterial({map:hazed,transparent:true,opacity:.56,depthWrite:false,blending:T.AdditiveBlending});
  const veil=canvas(256,256,c=>{
    const g=c.createLinearGradient(0,0,0,256);
    g.addColorStop(0,'#ffca8000');g.addColorStop(.16,'#ffc689e1');g.addColorStop(1,'#ffcf8610');
    c.fillStyle=g;c.fillRect(0,0,256,256);
    c.globalCompositeOperation='destination-in';
    const edge=c.createLinearGradient(0,0,256,0);
    for(const [k,a] of [[0,0],[.17,.86],[.28,.44],[.32,.7],[.51,.86],[.64,.33],[.85,.71],[1,0]])edge.addColorStop(k,'rgba(255,255,255,'+a+')');
    c.fillStyle=edge;c.fillRect(0,0,256,256);
  });
  const shafts=new T.MeshBasicMaterial({map:veil,transparent:true,opacity:.29,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
  shafts.forceSinglePass=true;
  for(const k of [-1,1]){
    const x=k*3.94,z=-25.794;
    const window=new T.Mesh(flat,panes);window.scale.setScalar(3.07);window.position.set(x,4.03,z);scene.add(window);
    // Clip the eastern pool at the masonry so it can't bleed onto the street.
    const pool=k<0?flat:new T.PlaneGeometry(1,1,1,10);
    if(k>0){
      const {position,uv}=pool.attributes;
      for(let n=0;n<position.count;n++){
        const t=Math.min(position.getX(n),(6-x-1.53-1.72*position.getY(n))/3.09);
        position.setX(n,t);uv.setX(n,t+.5)
      }
    }
    const light=new T.Mesh(pool,spill);
    light.matrixAutoUpdate=false;
    light.matrix.set(3.09,1.72,0,x+1.53, 0,0,1,.032, 0,5.92,0,-20.46, 0,0,0,1);
    scene.add(light);
    const haze=new T.Mesh(flat,shafts);haze.matrixAutoUpdate=false;
    haze.matrix.set(3.06,-1.53,0,x+.759, 0,4.22,0,2.059, 0,-5.32,1,-23.093, 0,0,0,1);
    scene.add(haze);
    arch(x,4.04,z-.06,1.61,.18,cream);
    for(const dir of [-1,1])box(x+dir*1.61,3.19,z-.04,.27,1.71,.17,cream);
    box(x,2.35,z-.013,3.69,.24,.27,cream)
  }
  box(0,3.64,-25.716,.215,2.64,.194,brown,'wood');
  box(0,4.21,-25.709,1.48,.236,.201,brown,'wood');
  sign(-4.4,1.73,-25.62,1.58,.69,6,.89);
  box(0,2.41,-25.84,12.22,.21,.15,brown);

  const clock=canvas(512,512,c=>{
    c.translate(256,256);c.fillStyle='#f4c784';c.beginPath();c.arc(0,0,246,0,TAU);c.fill();
    c.lineWidth=11;c.strokeStyle='#26242a';
    for(const k of [241,224,184]){c.beginPath();c.arc(0,0,k,0,TAU);c.stroke()}
    c.fillStyle='#2b2021';
    for(let k=0;k<12;k++){c.rotate(TAU/12);c.fillRect(-9,-223,18,82)}
    c.rotate(.72);c.fillRect(-12,-150,24,171);c.rotate(2.89);c.fillRect(-9,-205,18,224)
  });
  const dial=new T.Mesh(flat.clone(),new T.MeshBasicMaterial({map:clock,alphaTest:.45,color:shine(0xfff1ce,1.72)}));dial.position.set(0,6.47,-16.23);dial.scale.setScalar(2.36);scene.add(dial);
  box(0,9.99,-20.3,3.58,4.58,3.44,0xe8c28a,'stone');
  for(const j of [9.3,11.96,14.85])box(0,j,-20.3,4.03,.38,3.91,pearl);
  for(const x of [-1.49,1.49])for(const s of [-1,1]){
    box(x,13.52,-20.3+s*1.49,.49,2.95,.49,cream);
  }
  cylinder(0,13.83,-20.31,.68,1.18,0x936334);
  cylinder(0,13.27,-20.31,.87,.27,0xc89e5b);
  cylinder(0,13.01,-20.31,.21,.49,dark);
  const spire=new T.Mesh(new T.ConeGeometry(3.09,4.89,4),mats.steel);
  const cone=spire.geometry;cone.rotateY(Math.PI/4);
  matrix.makeTranslation(0,17.38,-20.3);put(cone,'steel',0x365156);
  cylinder(0,20.31,-20.3,.081,1.76,iron);
  box(0,20.51,-20.3,1.08,.105,.09,iron);
  for(let i=-2;i<=2;i++){
    const z=-21.43+i*1.93;box(0,5.89,z,12.4,.3,.29,plank);
    if(i%2===0){pipe([0,5.9,z],[0,4.41,z],.041,dark);lamp(0,4.25,z,0xffc578)}
  }
  commit('St Brigid');
  // Each spawn lane is a real recessed passage with a dark mouth, springers,
  // a keystone and red warning lamps on either side.
  function passage(x,n){
    const r=2.38;
    box(x,-.09,-4,5.11,.16,9.81,iron);
    box(x,2,-8,5.1,6,.59,0x040607,'lit');
    for(const i of [-1,1]){
      box(x+i*r,1.75,-3.8,.39,3.5,8.41,0x3c4141,'stone');
      box(x+i*r,1.6,.28,.54,3.2,.41,0x977a62);
      box(x+i*r,.47,.39,.68,.93,.59,0x655651);
      lamp(x+i*r,2.7,.63,0xff3e16,.77)
    }
    for(let i=-10;i<=10;i++){
      const u=i/10,q=2.61+Math.sqrt(1-u*u)*r;
      box(x+u*r,(q+6.72)/2,-3.8,.246,6.72-q,8.4,0x654b3e,'stone')
    }
    arch(x,2.61,.36,r,.48,cream);
    box(x,5.03,.56,.47,.68,.41,pearl);
    box(x,6.26,-.41,4.98,.84,1.59,0x846b55);
    sign(x,5.83,.54,3.57,.73,2,1.37);
    for(const z of [-2.11,-4.98,-7.36]){
      box(x,4.2,z,1.37,.076,.31,0xff7a3e,'lit');
      plate(x,4.13,z+.2,2.44,1.43,-1,shine(0xff6824,.67),'soft')
    }
    for(const i of [-1,1])box(x+1.62*i,1.21,-7.7,.22,2.34,.23,dark)
  }
  const recentSigns=[];
  function tenement(x,w,height,side){
    const tint=pick([0xa67b65,0x987264,0xa88761,0xb2937f,0x9a7258,0x976754]);
    box(x,height/2,-2,w,height,4,tint,'stone');
    box(x,1.71,.07,w,3.42,.21,pick([teal,plum,blue,iron]));
    box(x,.24,.19,w,.48,.18,dark);
    for(const y of [3.49,height+.08])box(x,y,.06,w+.11,.31,.63,0xa4907e);
    if(rnd()<.65){
      box(x-1.23,height+.78,-1.74,.92,1.88,1.11,0x976953,'stone');
      box(x-1.23,height+1.73,-1.74,1.07,.16,1.28,dark)
    }
    const count=Math.max(1,Math.floor(w/2.33)),unit=w/count;
    for(let i=0;i<count;i++){
      const dx=x-w/2+unit*(i+.5);
      box(dx,1.59,.186,unit-.44,2.64,.19,0x181e2a);
      box(dx,1.54,.315,unit-.65,2.41,.081,0x263338);
      for(let q=0;q<4;q++)box(dx,.69+.39*q,.39,unit-.56,.21,.07,q%2?brown:plank,'wood');
      for(let y=5.04;y<height-.75;y+=2.81){
        box(dx,y,.091,1.52,2.07,.153,0x423734);
        const warm=rnd()>.81;
        box(dx,y,.19,1.31,1.82,.068,warm?pick([0xfbb774,0xff9252]):pick([0x252930,0x24292c,0x444647]),'lit');
        box(dx,y,.268,.062,1.82,.062,iron);box(dx,y+.12,.261,1.36,.068,.065,iron);
        box(dx,y-1.04,.241,1.63,.16,.49,pearl)
      }
    }
    if(w>4.7){
      const signId=pick([5,6,7,9,10,13,14,15].filter(id=>!recentSigns.includes(id)));
      sign(x,3.19,.49,Math.min(4.56,w-.34),.75,signId);
      recentSigns.push(signId);
      if(recentSigns.length>4)recentSigns.shift();
      if(w>6.5){
        box(x,4.09,.52,w-.61,.19,1.14,iron);
        railing(x,4.18,1,w-.67,dark)
      }
    }
    if(w>4&&rnd()>.46){
      const len=height+1.5;
      pipe([x+1.32,0,.411],[x+1.32,len,.411],.056,iron);
      cord([x+1.32,height+.17,.4],[x-w*.45,height-.18,1.6],1.92);
    }
  }
  const facades=[[0,-52.71,0],[52.71,0,-H],[0,52.71,PI],[-52.71,0,H]];
  for(const [i,[x,z,rot]] of facades.entries()){
    place(x,z,rot);
    let a=-53.12;
    for(const b of [...entrances(i),55.65]){
      const l=b-2.53-a,n=Math.max(1,Math.ceil(l/8.2));
      for(let j=0;j<n;j++){
        const center=a+(j+.5)*l/n;
        const height=6.4+Math.floor(rnd()*3)*2.81;
        tenement(center,l/n,height,i)
      }
      if(b<54)passage(b,i);
      a=b+2.53;
    }
    for(let j=-7;j<=7;j++){
      const h=8+rnd()*6.2;
      box(j*8,h/2,-10,7.95,h,3.71,0x655a52,'stone');
      if(j%2===1){
        cylinder(j*8,h+1.64,-10,1.21,3.96,iron);
        cylinder(j*8,h+3.59,-10,1.31,.21,dark)
      }
    }
    commit('Backstreet '+i,false)
  }

  function truck({x,z,skin}){
    place(x,z,skin?H:0);
    const paint=skin?0xa8b9ac:0x5a8584;
    box(0,.41,0,2.04,.25,4.96,dark);
    box(0,1.29,-.97,2.16,1.76,3.13,paint);
    box(0,.85,1.51,2.08,.85,1.84,paint);
    box(0,1.52,1.08,1.98,.69,1.24,0x2c393d);
    box(0,1.95,1.09,2.08,.13,1.26,paint);
    box(0,1.278,2.088,2.02,.074,.751,paint);
    box(0,.788,2.447,2.055,.066,.081,dark);
    box(0,.619,2.565,.591,.137,.025,pearl);
    for(let j=-3;j<=3;j++)box(.069*j,.62,2.581,.036,.085,.009,dark);
    for(let j=0;j<4;j++)box(0,.873+j*.069,2.517,1.142,.024,.022,iron);
    box(0,1.528,1.732,.052,.705,.057,dark);
    for(const i of [-1,1]){
      beam([.36*i,1.317,1.753],[.816*i,1.411,1.754],.028,iron);
      beam([.24*i,1.37,1.751],[.772*i,1.427,1.753],.044,dark);
      box(i*.995,1.615,1.47,.057,.604,.047,paint);
      box(i*1.067,1.445,1.515,.174,.048,.057,dark);
      box(i*1.16,1.544,1.52,.127,.293,.173,dark);
      box(i*1.049,.991,.779,.044,.067,.252,dark);
      box(i*1.083,1.296,-2.316,.031,1.621,.055,iron);
      box(i*.942,1.007,2.467,.14,.117,.04,0xba551f,'lit');
      box(i*.69,.981,2.468,.193,.139,.042,0xc4c5af,'lit');
      for(const z of [-1.73,1.68]){
        for(let j=0;j<6;j++)pipe([i*1.115,.385+.172*sin(j*TAU/6),z+.172*cos(j*TAU/6)],[i*1.123,.385+.172*sin(j*TAU/6),z+.172*cos(j*TAU/6)],.041,dark)
      }
    }
    for(const i of [-1,1]){
      const u=.956*i;
      beam([u,1.22,1.72],[u,1.98,1.64],.097,paint);
      box(u,1.61,.59,.13,.78,.12,paint);
      for(const v0 of [-1.73,1.68]){
        pipe([u-.135,.385,v0],[u+.135,.385,v0],.398,dark);
        pipe([u-.161,.385,v0],[u+.161,.385,v0],.234,iron)
      }
      box(1.068*i,.819,0,.05,.13,4.62,clay);
      plate(1.086*i,1.54,-1.03,2.21,.72,skin?11:9,0xffffff,'panel',i*H);
      box(.82*i,.928,2.45,.36,.21,.065,i===1?0xa69674:0xffd698,'lit');
      box(.94*i,1.33,-2.55,.11,.55,.041,0xb92913,'lit');
      box(.468*i,1.72,-2.549,.83,.57,.03,dark);
      box(.46*i,.99,-2.56,.84,.69,.035,iron)
    }
    box(0,.55,2.451,2.15,.21,.17,iron);box(0,.55,-2.521,2.15,.17,.1,iron);
    for(let i=-4;i<=4;i++)box(i*.131,.96,2.46,.094,.31,.082,dark);
    box(0,2.22,-.61,.91,.12,.31,dark);
    for(const i of [-1,1])box(.31*i,2.33,-.61,.32,.11,.21,skin&&i>0?0x4798ff:0xff4c2e,'lit')
  }
  function crate(x,y,z,w,d,h){
    box(x,y,z,w-.052,h,d-.051,plank,'wood');
    for(const i of [-1,1]){
      box(x,y+i*(h*.5-.11),z,w,.13,d,brown);
      box(x+i*(w*.5-.21),y,z,.059,h+.014,d+.014,iron)
    }
  }
  for(const b of town.blocks){
    if(b.outer)continue;
    const {kind,x,z,w,d,h,skin}=b;
    if(kind==='van')truck(b);
    if(kind==='catch'){place(x,z);crate(0,h/2,0,w,d,h)}
    if(kind==='stall'){
      place(x,z,skin?H:0);
      box(0,1.24,0,5.27,2.45,2.19,0x5a4732,'wood');
      for(const q of [-1,1]){
        for(const j of [-1,1])box(2.58*q,1.36,1.08*j,.16,2.74,.16,teal);
        box(0,1.48,q*1.1,4.91,1.31,.11,iron);
        for(let j=0;j<11;j++)box(0,.91+j*.111,q*1.17,4.91,.044,.036,dark);
        plate(0,2.33,q*1.174,3.8,.71,5,0xffffff,'panel',q===1?0:PI);
      }
      for(let i=-6;i<=6;i++)box(i*.426,2.73,0,.428,.23,2.55,i%2?pearl:clay)
    }
  }
  place();commit('Market');
  // Utility cables, rails, road clutter, storm drains and discarded notices.
  for(const [x,z] of [[-5,-3.3],[6,6.1],[18.6,23.2],[-14.1,-14.8],[-7.4,15.8],[11.3,-19.6],[-25,15.5],[25,-6.5]]){
    const signX=Math.sign(x);
    cylinder(x,3.31,z,.099,6.62,dark);
    for(const y of [2.2,4.14,6.4])cylinder(x,y,z,.145,.14,iron);
    beam([x,6.51,z],[x-1.29*signX,6.72,z],.11,iron);
    beam([x,5.77,z],[x-signX,6.66,z],.084,iron);
    cylinder(x-signX*1.21,6.55,z,.35,.18,dark);
    cylinder(x-signX*1.21,6.42,z,.28,.11,0xffdeb2,'lit');
    for(const dir of [0,PI])plate(x-signX*1.21,6.37,z,1.76,1.76,-1,shine(0xffb775,.55),'soft',dir);
  }
  for(const [ax,az,bx,bz] of [[-5,-3.3,-7.4,15.8],[-5,-3.3,6,6.1],[6,6.1,11.3,-19.6],[-14.1,-14.8,-5,-3.3],[11.3,-19.6,29.8,-20.2],[-7.4,15.8,18.6,23.2]]){
    cord([ax,6.51,az],[bx,6.51,bz],.74,.026);cord([ax,6.42,az],[bx,6.49,bz],1.21,.034)
  }
  for(let j=0;j<1100;j++){
    const x=rnd()*102-51,z=rnd()*102-51;
    if(overOpening(x,z))continue;
    if(j<390){
      matrix.makeRotationY(rnd()*PI).scale(scl.set(.175+rnd()*.16,.008,.24+rnd()*.13)).setPosition(x,.029,z);
      put(cube,'steel',pick([cream,pearl,plank]));
    }else box(x,.028,z,rnd()*.26,.029+.061*rnd(),rnd()*.14,pick([iron,dark,brown,0x857769]))
  }
  for(const x of [-4.74,4.74])for(const z of [-48,-33,-22,-7,5,18,33,48]){
    box(x,.013,z,.47,.02,.76,dark);
    for(let j=0;j<7;j++)box(x,.034,z-.31+j*.1,.417,.022,.04,iron)
  }
  commit('Harbor road',false);
  // Airborne salt and ash. One small draw call, no live point lights or reflection passes.
  const dust=new Float32Array(2200*3);
  for(let i=0;i<dust.length;i+=3){
    dust[i]=rnd()*102-51;dust[i+1]=rnd()*11;dust[i+2]=rnd()*102-51;
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(dust,3));
  const ash=new T.Points(geo,new T.PointsMaterial({size:.044,color:0xffd595,map:radial,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.76}));scene.add(ash);
  return {update(t,dt,mode){
    ash.visible=mode!==0;ash.position.set(1.2*sin(t*.36),.37*cos(t*.13),.69*sin(t*.21))
  }}
}
