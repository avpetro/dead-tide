// Procedural two-storey offices. Door frames, railings, sills and floor openings
// read the collision model so the sight lines stay in sync with player movement.
import * as T from 'three';

const half=Math.PI/2;
const steel=0x47565a,dark=0x1d2a2d,lead=0x263538,iron=0x6d7571,ivory=0xdacfb1,
      warning=0xf2ae38,brass=0xb77941,white=0xfff2ba,red=0xc64221,teal=0x52eac6;
const themes=[
  {paint:0x1d657a,wall:0xc6c4ac,ink:'#124253',code:'C',label:'CARGO INSPECTION'},
  {paint:0xb74b22,wall:0x9c9f95,ink:'#7e310f',code:'D',label:'PORT RADIO'},
  {paint:0x177270,wall:0xbdb094,ink:'#114344',code:'P',label:'WATER INTAKE'},
  {paint:0x91352a,wall:0xcbbfa6,ink:'#702a28',code:'R',label:'HIGH VOLTAGE'}
];

export function buildFacades(scene,arena){
  const plant=arena.id==='blackwater',homes=arena.houses.filter(h=>h.parts);
  if(!homes.length)return;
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
  const panels=texture(1024,1024,(c,w,h)=>{
    for(let i=0;i<16;i++){
      c.save();c.translate(i%2*512,Math.floor(i/2)*128);
      c.beginPath();c.rect(0,0,512,128);c.clip();
      const skin=i%2,h=homes[skin],theme=themes[skin+(plant?2:0)];
      c.fillStyle=i<4?theme.ink:'#172d32';c.fillRect(0,0,512,128);
      c.textAlign='center';
      c.fillStyle='#fff1d3';
      if(i<4){
        c.strokeStyle='#e0daba';c.lineWidth=3;c.strokeRect(9,9,494,110);
        c.fillStyle='#f7b247';c.fillRect(19,19,77,90);
        c.font='74px Anton,sans-serif';c.fillStyle='#1d2b30';c.fillText(theme.code,57,97);
        c.fillStyle='#f7f5de';c.fillText(i<2?h.name.toUpperCase():theme.label,300,97,369);
      }else if(i===4||i===5){
        c.fillStyle=i===4?'#edaa32':'#168361';c.fillRect(0,0,512,128);
        c.font='86px Anton,sans-serif';c.fillStyle=i===4?'#121915':'#eff5d4';
        c.fillText(i===4?'STAIRS':'EXIT',309,101);
        c.fillRect(76,33,19,69);c.beginPath();c.moveTo(42,61);c.lineTo(85,16);c.lineTo(128,61);c.lineTo(103,61);c.lineTo(85,43);c.lineTo(68,61);c.fill();
      }else if(i===6){
        c.fillStyle='#e9ad3c';
        for(let x=-128;x<620;x+=98){
          c.beginPath();c.moveTo(x,0);c.lineTo(x+50,0);c.lineTo(x+143,128);c.lineTo(x+93,128);c.fill();
        }
      }else if(i===7){
        for(let y=0;y<128;y+=13){
          c.fillStyle='#151f20';c.fillRect(0,y,512,12);c.fillStyle='#6b7570';c.fillRect(0,y+8,512,4);
        }
      }else if(i===8||i===9){
        for(let j=0;j<4;j++){
          const x=j*128+64;
          c.fillStyle='#f5e5bd';c.beginPath();c.arc(x,64,51,0,Math.PI*2);c.fill();
          c.strokeStyle='#3a3833';c.lineWidth=3;
          for(let k=-10;k<=10;k++){
            const a=k*.205;
            c.beginPath();c.moveTo(x+Math.sin(a)*37,64-Math.cos(a)*37);c.lineTo(x+Math.sin(a)*46,64-Math.cos(a)*46);c.stroke();
          }
          c.fillStyle='#2e2623';c.font='bold 18px monospace';c.fillText(i===8?'kV':'PSI',x,92);
          c.lineWidth=6;c.strokeStyle='#ac341e';c.beginPath();c.moveTo(x,67);c.lineTo(x+rand()*55-27,36);c.stroke();
        }
      }else if(i===10){
        c.strokeStyle='#80dbbd';c.lineWidth=3;
        for(let j=0;j<18;j++)c.strokeRect(rand()*500,rand()*119,rand()*75+32,rand()*22+8);
        c.fillStyle='#dfad50';c.fillRect(30,0,6,120);
      }else if(i===11){
        c.fillStyle='#bb3b1a';c.fillRect(0,0,512,128);
        c.font='80px Anton,sans-serif';c.fillStyle='#fff1d1';c.fillText('DANGER',256,100);
      }else if(i>=14){
        c.fillStyle=i===14?'#b0c1ae':'#d6af64';c.fillRect(0,0,512,128);
        c.fillStyle='#1a282c';c.font='77px Anton,sans-serif';
        c.fillText(i===14?'QUAY    13':'POWER    GRID',256,98);
      }else{
        c.font='78px Anton,sans-serif';c.fillStyle='#fcdb86';c.fillText(i===12?'02    /    UPPER':'01    /    MAIN',256,101);
      }
      stains(c,512,128,530);c.restore();
    }
  });
  const pool=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,1,64,64,63);
    for(const [d,a] of [[0,.72],[.3,.31],[.7,.078],[1,0]])g.addColorStop(d,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const mats={
    body:new T.MeshStandardMaterial({map:surface,roughness:.77,metalness:.12,vertexColors:true}),
    label:new T.MeshBasicMaterial({map:panels,vertexColors:true,toneMapped:false}),
    lamp:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    glow:new T.MeshBasicMaterial({vertexColors:true,map:pool,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),
    shade:new T.MeshBasicMaterial({color:0x090d0f,map:pool,transparent:true,depthWrite:false,opacity:.84})
  };
  // Each building is culled independently. Emit one static buffer per material.
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),tube=new T.CylinderGeometry(1,1,1,10);
  const pose=new T.Matrix4(),matrix=new T.Matrix4(),normal=new T.Matrix3(),pos=new T.Vector3(),norm=new T.Vector3();
  const scale=new T.Vector3(),axis=new T.Vector3(0,1,0),face=new T.Quaternion(),tint=new T.Color();
  let batches;
  function place(x=0,z=0,angle=0,y=0){pose.makeRotationY(angle).setPosition(x,y,z)}
  function emit(geometry,color,mat='body',index=-1){
    const b=batches[mat]??={position:[],normal:[],color:[],uv:[],index:[]};
    const base=b.position.length/3,{position,normal:n,uv}=geometry.attributes;
    matrix.premultiply(pose);normal.getNormalMatrix(matrix);tint.set(color);
    for(let i=0;i<position.count;i++){
      pos.fromBufferAttribute(position,i).applyMatrix4(matrix);
      norm.fromBufferAttribute(n,i).applyNormalMatrix(normal);
      const {x,y,z}=pos;
      b.position.push(x,y,z);b.normal.push(norm.x,norm.y,norm.z);
      const ao=mat==='body'?1.25-.48*Math.max(0,1-Math.min(Math.abs(y-3.8),Math.abs(y))/.55):1;
      b.color.push(tint.r*ao,tint.g*ao,tint.b*ao);
      const u=uv.getX(i),v=uv.getY(i);
      if(index>=0)b.uv.push((index%2+.009+u*.982)/2,1-(Math.floor(index/2)+.97-v*.94)/8);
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
    const {x0,x1,z0,z1,skin,stair:a}=home;
    const w=x1-x0,d=z1-z0,x=(x0+x1)*.5,z=(z0+z1)*.5,s=a.dir;
    const theme=themes[skin+(plant?2:0)],{paint,wall}=theme,light=skin?0xffaf52:0x74ecff;
    batches={};place();
    const slab=(l,r,n,f)=>box((l+r)/2,3.71,(n+f)/2,r-l,.18,f-n,iron);
    slab(x0,a.x0,z0,z1);slab(a.x1,x1,z0,z1);
    slab(a.x0,a.x1,z0,a.z0);slab(a.x0,a.x1,a.z1,z1);
    box(x,.026,z,w,.05,d,0x717a76);
    box(x,7.71,z,w+.38,.22,d+.38,steel);
    for(const b of home.parts){
      if(['desk','counter','stairrail'].includes(b.kind))continue;
      const y=b.bottom+b.h*.5;
      const color=b.kind==='stairwall'?paint:b.kind==='sill'?steel:wall;
      box(b.x,y,b.z,b.w,b.h,b.d,color);
      if(b.kind==='wall'){
        box(b.x,b.bottom+.55,b.z,b.w+.018,1.1,b.d+.018,paint);
        box(b.x,b.bottom+.13,b.z,b.w+.055,.26,b.d+.055,dark);
        box(b.x,b.bottom+1.16,b.z,b.w+.032,.063,b.d+.032,paint);
      }
    }
    for(const sign of [-1,1]){
      for(const acrossX of [false,true]){
        const span=acrossX?w:d;
        place(x+(acrossX?0:sign*w*.5),z+(acrossX?sign*d*.5:0),acrossX?(sign>0?0:Math.PI):half*sign);
        box(0,3.79,0,span+.31,.33,.43,dark);
        box(0,3.85,.236,span+.35,.091,.09,paint);
        box(0,7.65,0,span+.57,.38,.58,paint);
        box(0,7.88,0,span+.59,.116,.64,dark);
        box(-span*.5+.12,3.72,-.115,.41,7.51,.43,steel);
        box(-span*.5+.12,3.69,.124,.188,7.4,.082,paint);
        for(const y of [1.3,3.44,5.2,7.1])box(-span*.5+.12,y,.179,.27,.14,.04,iron);
      }
    }
    for(const g of home.doors){
      const span=g.width;
      place(g.x,g.z,Math.atan2(g.dx,g.dz));
      // Work lights, raised shutter and a matching exit plaque on the inside.
      for(const sign of [-1,1]){
        const q=(span*.5+.06)*sign;
        box(q,1.62,0,.16,3.24,.51,dark);
        box(q,.76,0,.18,1.52,.53,warning);
        for(let i=0;i<3;i++)box(q,.35+i*.42,0,.185,.14,.54,dark);
        box(q,2.39,.27,.08,.77,.04,light,'lamp');
      }
      box(0,3.31,.17,span+.45,.58,.39,steel);
      box(0,3.68,.39,span+.58,.11,.51,dark);
      plate(0,3.32,.38,span+.28,.63,skin);
      plate(0,3.38,-.195,1.56,.39,5,Math.PI);
      box(0,3,.06,span+.16,.093,.53,lead);
      box(0,2.99,.34,span-.22,.069,.084,white,'lamp');
      patch(0,3,.403,3.8,1.19,light,'glow',true);
      patch(0,.066,.65,4.42,4.71,light);
    }
    for(const g of home.windows){
      const span=g.width;
      place(g.x,g.z,Math.atan2(g.dx,g.dz));
      box(0,4.61,0,span+.32,.14,.61,steel);
      box(0,4.64,-.305,span+.21,.066,.051,warning);
      box(0,4.63,.308,span+.21,.062,.04,ivory);
      for(const sign of [-1,1])box(sign*span*.5,5.82,0,.096,2.47,.419,steel);
      box(0,7.02,0,span+.26,.12,.512,dark);
      if(plant){
        for(let j=0;j<3;j++)box(0,7.15+j*.12,.2,span,.077,.12,steel);
      }else{
        box(0,7.25,.38,span+.43,.084,.96,paint);
        for(const sign of [-1,1])beam([span*sign*.5,6.96,.18],[span*sign*.5,7.25,.78],.047,steel);
      }
    }
    // The longest upper walls carry the foreman's illuminated readout.
    const upper=home.windows.filter(g=>g.dz===-s);
    const panelX=(upper[0].x+upper[1].x)*.5;
    const panelWidth=Math.abs(upper[1].x-upper[0].x)-3.47;
    if(panelWidth>1.2){
      place(panelX,upper[0].z+s*.17,s>0?0:Math.PI);
      box(0,5.83,.045,panelWidth,1.67,.095,steel);
      plate(0,6.33,.1,panelWidth-.18,.46,plant?15:14);
      plate(0,5.69,.1,panelWidth-.18,.73,10);
      plate(0,5.18,.1,panelWidth-.18,.174,6);
      box(0,6.76,.12,panelWidth*.66,.058,.088,light,'lamp');
      patch(0,6.75,.18,panelWidth,1.31,light,'glow',true);
    }
    place(x+s*(w*.5-.34),z,-half*s);
    for(const y of [5.29,5.63,5.97]){
      beam([-3.4,y,.102],[3.4,y,.102],.076,y===5.63?brass:steel);
      for(const k of [-1,1])box(k*2.61,y,.098,.073,.197,.211,dark);
    }
    box(0,5.78,.152,1.96,1.58,.278,steel);
    plate(0,6.13,.302,1.65,.455,2+skin);
    plate(0,5.46,.302,1.65,.44,plant?9-skin:7);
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
    plate(0,3.13,.339,2.3,.572,4);
    plate(0,4.38,-.011,1.77,.44,12,Math.PI);
    for(const sign of [-1,1])plate(sign*(width*.5+.156),2.23,.026,.23,1.23,6);
    patch(0,.073,.98,4.5,4.5,warning);
    // Directional chevrons mark the approach from the street.
    for(const side of [-1,1])for(let j=0;j<3;j++){
      const v=.53+j*.49;
      beam([0,.065,v],[.52*side,.065,v+.27],.075,warning,cube);
    }
    // Each stair enclosure doubles as a wall-mounted equipment bank.
    place(ax-s*(width*.5+.2),z,-half*s);
    box(0,1.94,.043,5.82,2.38,.095,steel);
    box(0,2.74,.108,5.85,.09,.076,warning);
    plate(0,2.31,.107,2.82,.65,skin+2);
    for(const k of [-1,1]){
      plate(2.12*k,2.31,.114,1.21,.55,k===1?11:13);
      plate(2.12*k,1.46,.114,1.17,.53,7);
      for(let n=0;n<4;n++){
        box(k*(1.74+.23*n),.96,.118,.11,.087,.057,n===2?teal:red,'lamp');
      }
    }
    if(plant){
      // Pressure gauges in Pump Control and bus bars in Relay Hall.
      plate(0,1.51,.114,2.68,.683,8+skin);
      for(let k=-3;k<=3;k++)box(k*.402,.98,.129,.105,.18,.09,brass);
      place(s*17.7,z);
      for(const q of [-1,1]){
        box(0,8.17,q*2.3,.74,1.94,.107,steel);
        box(0,7.19,q*2.3,.93,.13,.2,warning);
      }
      place(x,z);
      for(let k=-1;k<=1;k++){
        const xx=.67*k;
        beam([xx,7.93,-d*.4],[xx,7.93,d*.4],.223,skin?steel:brass);
        for(const v of [-4,0,4])beam([xx,7.93,v-.06],[xx,7.93,v+.06],.28,dark);
      }
      // One roof support per wing replaces the column in the new passage.
      box(0,10.89,-s*2.8,.97,6.22,1.11,steel);
      for(const u of [-1,1]){
        box(u*.56,10.89,-s*2.8,.16,6.22,1.61,paint);
        beam([0,10.11,-s*2.8],[0,13.62,-s*2.8+u*3.3],.24,steel,cube);
      }
    }else{
      plate(0,1.51,.114,2.68,.686,10);
      plate(0,.992,.114,2.73,.159,6);
      place(x,z);
      for(const k of [-1,1]){
        const q=2.85*k;
        box(0,8.41,q,3.34,1.15,1.93,iron);
        box(0,9.01,q,3.61,.094,2.04,steel);
        for(const side of [-1,1])plate(0,8.42,q+side*.974,2.98,.696,7,side<0?Math.PI:0);
      }
      // Keep silhouettes recognisable across the container stacks.
      if(skin){
        const x=-2,z=.58;
        for(const k of [-1,1]){
          beam([x+k*.55,7.88,z],[x+k*.17,12.87,z],.075,ivory);
          for(let i=0;i<5;i++){
            const q=.55-i*.076;
            beam([x+k*q,7.88+i,z],[x-k*(q-.076),8.88+i,z],.037,red);
          }
        }
        beam([x,12.64,z],[x,14.54,z],.07,steel);
        box(x,14.59,z,.225,.35,.225,red,'lamp');
        for(const side of [-1,1])beam([x,11.81,z],[x+side*2.26,7.82,z+side*4.6],.022,dark);
      }else{
        for(let u=0;u<3;u++){
          const xx=4.1+u*.54;
          beam([xx,7.87,0],[xx,10.32+u*.23,0],.21,brass);
          beam([xx,10.32+u*.23,0],[xx,10.64+u*.23,0],.246,steel);
        }
      }
    }
    // Service lights and painted floor seams. Leave the stairwell open.
    place(x,z);
    for(const y of [.058,3.803]){
      for(let j=1;j<8;j++){
        const q=(j/8-.5)*d,trim=y>3&&Math.abs(q)<run/2?3.62:0;
        box(-s*trim/2,y,q,w-trim,.003,.017,steel);
      }
      for(let j=1;j<6;j++){
        const u=(j/6-.5)*w;
        if(y>3&&x+u>a.x0&&x+u<a.x1)continue;
        box(u,y,0,.015,.003,d,steel);
      }
      for(const k of [-1,1]){
        const q=k*d*.284;
        const cx=s*(plant&&y>3?1.38:-1.77);
        box(cx,y+3.42,q,3.05,.145,.4,lead);
        box(cx,y+3.34,q,2.97,.056,.304,white,'lamp');
        patch(-s*1.84,y+.008,q,5.6,6.4,skin?0xb88553:0x57898d);
      }
    }
    for(const b of home.parts){
      if(b.kind!=='counter'&&b.kind!=='desk')continue;
      place(b.x,b.z,s*half,b.bottom);
      box(0,b.h*.5,0,b.d-.1,b.h-.1,b.w-.08,paint);
      box(0,.13,0,b.d,.24,b.w,dark);
      box(0,b.h-.05,0,b.d,.1,b.w,iron);
      patch(0,.062,0,6.4,4.8,0x000000,'shade');
      for(const side of [-1,1])plate(0,.51,side*b.w*.5,b.d-.35,.44,plant?8+skin:2+skin,side<0?Math.PI:0);
      // Room-specific desk details stay close to the collision surface.
      if(b.bottom>0){
        for(let i=-1;i<=1;i++){
          box(.64*i,.968,.05,.47,.034,.53,ivory);
          for(let n=0;n<5;n++)box(.64*i,.988,-.13+n*.063,.31,.009,.014,lead);
        }
        for(const k of [-1,1]){
          box(1.03*k,1.034,0,.195,.163,.77,paint);
          for(let j=-2;j<=2;j++)box(1.03*k,1.124,.116*j,.132,.028,.058,j===0?light:dark,j===0?'lamp':'body');
        }
      }else if(plant){
        for(let i=-3;i<=3;i++){
          const q=i*.341;
          box(q,1.074,-.21,.23,.079,.62,lead);
          box(q,1.144,-.21,.147,.067,.28,i===1?red:ivory);
          box(q,1.08,.32,.152,.03,.137,i%3?teal:red,'lamp');
        }
      }else if(!skin){
        for(let j=-9;j<=9;j++)beam([.13*j,1.05,-.47],[.13*j,1.05,.47],.052,steel);
        for(const side of [-1,1])box(0,1.048,side*.51,2.71,.153,.072,warning);
      }else{
        for(const k of [-1,1]){
          box(k*.74,1.103,-.07,.78,.149,.72,lead);
          for(let j=-1;j<=1;j++)box(k*.74+j*.205,1.191,-.12,.132,.037,.42,j===0?teal:iron,j===0?'lamp':'body');
        }
      }
    }
    for(const [mat,attr] of Object.entries(batches)){
      const geometry=new T.BufferGeometry();
      for(const key of ['position','normal','color','uv'])geometry.setAttribute(key,new T.Float32BufferAttribute(attr[key],key==='uv'?2:3));
      geometry.setIndex(attr.index);
      const mesh=new T.Mesh(geometry,mats[mat]);
      mesh.name=home.name+' / '+mat;
      mesh.castShadow=mesh.receiveShadow=mat==='body';
      scene.add(mesh);
    }
  }
}
