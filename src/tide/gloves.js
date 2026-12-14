// Sculpt the glove as continuous tapered surfaces. Each row is a station
// [x,y,z,radius across,radius deep,shadow]. Details follow that same surface,
// so seams, pads and fabric folds stay attached when the wrist rotates.
import * as T from 'three';
const vector=(...p)=>new T.Vector3(...p);
const {sin,cos,PI}=Math;
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const hide=0x695f4b,canvas=0x4a5042,cloth=0x363935,grip=0x282b29,rim=0x171a1a;
const binding=0x4c4c44,thread=0xb4a789,patch=0x938165;

// Project a stable transverse axis onto each cross-section. Digits use
// oval sections, cuffs use a subtle irregular shape and angled gathers.
function loft(b,rows,axis,color,n=14,folds=false){
  const positions=[],indices=[],uv=[],shade=[];
  const centers=rows.map(row=>vector(...row)),end=rows.length-1;
  const rings=rows.map((row,i)=>{
    const prev=centers[Math.max(0,i-1)],next=centers[Math.min(end,i+1)];
    const d=next.clone().sub(prev).normalize(),v=d.clone().cross(vector(...axis)).normalize(),u=v.clone().cross(d);
    return (a,extra=0)=>{
      const f=folds?.034*sin(5*a+i*.9)+.053*cos(3*a-i*.56):0;
      return centers[i].clone().addScaledVector(u,cos(a)*(row[3]*(1+f)+extra))
        .addScaledVector(v,sin(a)*((row[4]??row[3])*(1+f)+extra))
        .addScaledVector(d,folds?.24*sin(a*2+i*.33):0);
    }
  });
  for(let i=0;i<=end;i++){
    const row=rows[i],off=i*n;
    for(let j=0;j<n;j++){
      const a=j*2*PI/n,p=rings[i](a);
      positions.push(...p.toArray());uv.push(j/n,i/end);
      shade.push((row[5]??1)*(folds?1+.079*sin(4*a+i):1));
      if(i<end){
        const l=off+j,r=off+(j+1)%n;
        indices.push(l,r,l+n,r,r+n,l+n)
      }
    }
  }
  for(let j=1;j<n-1;j++)indices.push(0,j+1,j,n*end,n*end+j,n*end+j+1);
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('occlusion',new T.Float32BufferAttribute(shade,1));
  geo.computeVertexNormals();b.add(geo,color,'weave');
  return (t,a,e=0)=>{
    const k=Math.floor(t);
    return rings[k](a,e).lerp(rings[Math.min(end,k+1)](a,e),t-k).toArray()
  }
}
function seam(b,surface,t0,t1,a,segments,thick=.033,color=thread){
  const step=(t1-t0)/segments;
  for(let i=0;i<segments;i++){
    const t=t0+step*i;
    b.rod(surface(t,a,.013),surface(t+step*.61,a,.013),thick,thick,color,'weave',5)
  }
}
// Stitched outer panel in the same coordinate frame as its fabric base.
function panel(b,base,range,a,w,depth,color){
  const positions=[],uv=[],shade=[],indices=[],step=8;
  const start=range[0],end=range.at(-1);
  const ts=[start,start+.17,...range.slice(1,-1),end-.17,end].sort((l,r)=>l-r);
  for(let i=0;i<ts.length;i++){
    const t=ts[i],radius=vector(...base(t,a)).distanceTo(vector(...base(t,a+.5)))*2;
    const width=Math.min(1.27,w/Math.max(.5,radius));
    const f=Math.min(1,(t-start)*4,(end-t)*4);
    for(let j=0;j<=step;j++){
      const k=(2*j-step)/step;
      const elevation=depth*Math.min(f,1-k*k)+.016;
      positions.push(...base(t,a+k*width*(.61+f*.39),elevation));
      uv.push(k,i);shade.push(.64+.36*Math.min(f,1-k*k));
      if(i&&j){
        const h=(step+1)*i+j;
        indices.push(h-step-2,h-step-1,h-1,h-step-1,h,h-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('occlusion',new T.Float32BufferAttribute(shade,1));
  geo.computeVertexNormals();b.add(geo,color,'weave');
}
function joint(parent,b,name,position){
  const pivot=new T.Group(),shape=b.build();
  pivot.name=name;pivot.position.set(...position);shape.position.copy(pivot.position).negate();
  pivot.add(shape);parent.add(pivot);
}
function sleeve(b,start,dir,watch){
  const point=vector(...start),d=vector(...dir).normalize();
  const at=t=>point.clone().addScaledVector(d,t);
  const up=Math.abs(d.y)<.85?Y:Z;
  function cuff(rows,color,n=20,folds=false){
    return loft(b,rows.map(([t,r,s=1])=>[...at(t).toArray(),r*.92,r,s]),up,color,n,folds)
  }
  // A flattened wrist and gathered jacket, without hard cylinder joins.
  cuff([[-2.6,2.42],[-1.7,3.07],[-.6,3.32],[1.4,3.39],[3.8,3.94],[8.4,4.11]],cloth);
  const band=cuff([[.35,3.29,.6],[.5,3.64],[.82,3.76],[1.63,3.87],[2.25,3.92],[2.56,3.68,.59]],hide);
  for(let i=0;i<15;i++){
    const a=-2.1+.21*i;
    b.rod(band(1.8,a),band(1.8,a+.116),.038,.038,thread,'weave',5)
  }
  cuff([[2.26,3.57,.5],[2.68,3.78],[5.84,4.18],[7.27,4.24],[8.2,4.02,.5]],grip);
  cuff([[3.51,3.85],[3.64,4.09],[4,4.13],[6.85,4.35],[7.1,4.23]],rim);
  for(let i=0;i<3;i++)cuff([[4.2+i*.66,4.13+i*.05],[4.39+i*.66,4.24+i*.05],[4.6+i*.66,4.16+i*.05]],cloth);
  if(watch){
    // The wrist display follows the wrist frame instead of hovering over it.
    const right=d.clone().cross(vector(...up)).normalize(),normal=right.clone().cross(d);
    normal.applyAxisAngle(d,.04);
    const center=at(5.35);
    const rot=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(d.clone().cross(normal),normal,d.clone().negate()));
    function face(x,y,z,w,h,depth,c,round,mat='weave',a=0){
      const pos=vector(x,y,z).applyQuaternion(rot).add(center);
      b.box(...pos.toArray(),w,h,depth,c,round,mat,rot.clone().multiply(new T.Quaternion().setFromAxisAngle(vector(...Y),a)))
    }
    face(0,3.89,0,4.25,1.37,4.06,rim,.48);
    face(0,4.52,0,3.97,.45,3.77,binding,.24,'metal');
    face(0,4.74,0,3.66,.21,3.41,rim,.15);
    face(0,4.86,0,2.97,.06,2.77,0x152020,.05,'paint');
    // Electrocardiogram trace and three tiny charging contacts.
    const trace=[[-1.25,.14],[-.74,.14],[-.32,-.61],[.05,.75],[.39,-.24],[.67,.14],[1.25,.14]];
    for(let i=1;i<trace.length;i++){
      const [x,z]=trace[i-1],[x1,z1]=trace[i];
      face((x+x1)/2,4.91,(z+z1)/2,Math.hypot(x1-x,z1-z)+.04,.04,.113,0xffffff,0,'pulse',-Math.atan2(z1-z,x1-x))
    }
    for(let i=-1;i<2;i++)face(i*.46,4.92,1.03,.27,.057,.083,patch,0,'metal');
    for(const j of [-1,1])for(const k of [-1,1])face(j*1.69,4.755,k*1.56,.16,.06,.19,rim,.03,'metal');
  }
  const folds=cuff([[7.11,3.99,.58],[7.48,4.45,.76],[8.13,4.76],[8.73,4.88],[9.56,4.6,.66],
    [9.93,4.84,.93],[10.52,5.02],[10.91,4.93],[11.7,4.48,.59],[12.44,4.85,.96],
    [13.18,5.06],[13.9,5.25],[14.75,5.15],[15.8,5.04,.79],[17,5.39],[20,5.75],[25,6.1],[41,6.8]],canvas,22,true);
  seam(b,folds,1,14,.31,23,.049,binding);
  seam(b,folds,1,14,.45,23,.037,patch);
}

function rightHand(b,short){
  const high=short?0:-.61;
  sleeve(b,[3.35,-8.1,1.8],[.55,-.46,.69],false);
  loft(b,[
    [3.41,-8.4,2.18,2.43,2.55],[2.63,-8.09,1.11,3.04,2.93],
    [2.3,-7.79,-.25,3.68,2.28],[2.82,-7.87,-1.96,3.97,1.87],
    [3.07,-7.94,-3.48,4.05,1.79],[3.16,-7.87,-4.86,3.94,1.41],[3.05,-8,-5.88,3.52,.86]
  ],Y,cloth,18);
  // The four digits share a single palm but have different distal lengths.
  for(let i=0;i<4;i++){
    const y=-4.92-i*1.91+(i===0?high:0),z=-6.74+i*.39,r=[.92,.99,.92,.83][i];
    const curl=i===0?-1.88:i===3?-1.91:-2.59;
    const p=loft(b,[
      [3.37,y,-3.44,r*.94,r],[3.49,y,-4.83,r,r*1.1],
      [3.22,y,z+.33,r*1.01,r*1.08],[2.72,y,z-.41,r*.9,r*.95,.7],
      [1.81,y-.08,z-.72,r,r*1.05],[.29,y-.13,z-.74,r*.9,r*.95],
      [-1.28,y-.19,z-.61,r*.84,r*.91,.68],[curl,y-.24,z-.09,r*.88,r],
      [curl-.16,y-.3,z+.85,r*.76,r*.74],[curl-.09,y-.32,z+1.27,r*.33,r*.31]
    ],Y,hide,12);
    panel(b,p,[.3,.84,1.6,2.35],PI*.5,r*.75,.27,grip);
  }
  // Thumb web sweeps around the heel, the tip lies next to the other glove.
  const thumb=loft(b,[
    [3.31,-7.62,2,2.48,2.23],[1.72,-6.29,1.81,2.96,2.04],
    [.35,-5.41,1.49,2.86,1.82],[-1.21,-5.11,1.14,2.31,1.59],
    [-2.52,-5.37,.13,1.71,1.45],[-3.01,-5.14,-.93,1.4,1.29],
    [-3.08,-4.94,-1.66,1.19,1.19,.67],[-3.06,-4.78,-2.64,1.25,1.19],
    [-3.02,-4.66,-3.94,1.09,1.1],[-2.99,-4.63,-4.63,.78,.91],[-2.94,-4.67,-4.99,.31,.41]
  ],Y,hide,18);
  panel(b,thumb,[1,2,3,4,5],-1.32,1.44,.27,cloth);
  panel(b,thumb,[5.77,6.24,7,8,9,9.8],-.99,.94,.23,grip);
  seam(b,thumb,1.5,5.61,-.47,9);
}
function compactPalm(b,fingers,thumb){
  // A close two-handed pose needs a different wrist and a cupped palm.
  sleeve(b,[-5,-9.48,-2.82],[-.61,-.45,.69],true);
  const palm=loft(b,[
    [-5.19,-9.55,-1.44,2.32,2.44],[-4.91,-9.03,-3.32,3.06,2.05],
    [-4.41,-8.54,-4.91,3.73,1.97],[-3.89,-8.59,-6.15,3.72,1.92],
    [-3.36,-8.72,-7.58,3.48,1.74],[-2.18,-8.75,-8.2,2.94,.82]
  ],Y,cloth,18);
  seam(b,palm,.8,4.2,-.66,8);
  for(let i=0;i<4;i++){
    const y=-6.53-i*1.69,z=-9.05+i*.43,r=[.94,.97,.91,.83][i],tip=[3.27,3.71,3.33,2.27][i];
    const digit=loft(fingers,[
      [-4.84,y+.21,-5.35,r,r*.82],[-4.51,y,-6.42,r,r],
      [-3.75,y,z+.61,r*1.04,r*1.04],[-2.68,y,z+.08,r*.93,r],
      [-1.19,y,z-.03,r*.83,r*.93,.66],[.4,y,z-.09,r*.92,r],
      [tip*.67,y,z+.04,r*.85,r*.92],[tip-.21,y+.17,z+.61,r*.79,r*.83,.87],
      [tip,y+.27,z+1.37,r*.66,r*.71],[tip-.05,y+.32,z+1.73,r*.27,r*.31]
    ],Y,hide,12);
    panel(fingers,digit,[.17,.79,1.8,2.46,3.1],-PI*.5,r*.8,.29,grip);
    panel(fingers,digit,[4.68,5.23,6.36,7.28,8.53],-PI*.5,r*.91,.14,binding);
  }
  const top=loft(thumb,[
    [-5.21,-8.78,-3.56,2.17,1.69],[-4.82,-6.93,-4.46,2.01,1.47],
    [-4,-4.97,-5.75,2.03,1.71],[-3.46,-3.91,-7.31,1.63,1.54],
    [-3.42,-3.66,-8.72,1.42,1.31],[-3.33,-3.37,-9.22,1.21,1.21,.74],
    [-3.25,-3.17,-10.16,1.18,1.26],[-3.11,-3.06,-11.31,1.03,1.09],
    [-3.08,-3.27,-11.86,.81,.91],[-3,-3.32,-12.18,.29,.27]
  ],Y,hide,18);
  thumbDetails(thumb,top);
}
function thumbDetails(b,top){
  panel(b,top,[.61,1.5,2.37,3.2,4],-1.09,1.15,.22,cloth);
  panel(b,top,[5.2,5.5,6.1,7.2,8,8.8],-.9,.94,.19,grip);
  seam(b,top,1,4.64,-.18,8);
  for(const i of [3.61,4.01,4.47]){
    for(let j=0;j<4;j++){
      const a=-1.07+.32*j;
      b.rod(top(i,a,.062),top(i,a+.327,.062),.079,.079,binding,'weave',7)
    }
  }
}
// The hand follows the outer shell of each design. The common reference
// is the contact patch at the base of the palm, also used for reloads.
const holds={
  ripper:[2.74,-3.89,-26.5],breaker:[2.91,-4.36,-28.35],tempest:[3.56,-3.89,-27.43],
  ember:[3.51,-3.67,-28],frost:[3.29,-3.03,-27.48],rocket:[4.26,-5.08,-29.9]
};
function longPalm(b,fingers,thumb,id){
  const [w,y,z]=holds[id]||[2.98,-3.89,-27];
  const x=-w-1.19;
  sleeve(b,[x-.84,y-3.16,z+4.7],[-.69,-.34,.69],true);
  const palm=loft(b,[
    [x-.67,y-3.36,z+5.96,2.02,2.56],[x-.59,y-2.88,z+4.23,2.88,2.64],
    [x-.57,y-2.49,z+2.4,3.09,2.35],[x-.38,y-2.23,z+.92,3.09,2.22],
    [x-.04,y-2.13,z-.73,2.98,2.11],[x+.39,y-2.08,z-2.41,2.73,1.73],
    [x+.94,y-2.16,z-3.83,2.13,1.47],[x+1.42,y-2.3,z-4.63,1.14,.93]
  ],Y,hide,18);
  panel(b,palm,[.74,1.72,2.83,4,5,6],-1.2,1.31,.27,cloth);
  seam(b,palm,1.4,5.78,-.72,9);
  for(let i=0;i<4;i++){
    const r=[.99,1.08,.99,.87][i],k=z-3.79+i*2.02,drop=i===3?.39:0;
    const level=y-1.26-drop;
    const back=loft(b,[
      [x-.22,y-2.78,k+.46,r,r*.78],
      [x+.54,y-3.17,k+.12,r*1.09,r*1.26],
      [x+1.39,y-3.13,k,r*1.07,r*1.23],
      [x+2.43,y-2.32,k,r*1.05,r*1.19],
      [-1.06,level,k,r*.95,r*.93,.77],[.17,level+.26,k,r,r*1.03],
      [w-.7,level+.16,k,r*.91,r*.97],[w+.24,level+.22,k,r*.94,r*.99],
      [w+.86,level+.25,k,r*.72,r*.77],[w+1.17,level+.29,k,r*.18,r*.21]
    ],Z,hide,12);
    panel(b,back,[.3,.81,1.61,2.44,3.01],1.38,r*.83,.34,grip);
    const rise=[2.67,3.13,2.65,1.84][i];
    const end=loft(fingers,[
      [w-.69,level+.18,k,r*.27,r*.28],[w+.21,level+.25,k,r*.94,r],
      [w+.81,y-.55-drop,k,r*.88,r*.95,.68],[w+.97,y+.26,k,r*.97,r],
      [w+.94,y+rise-.87,k-.16,r*.94,r*.87],[w+.83,y+rise-.27,k-.21,r*.7,r*.7],
      [w+.77,y+rise,k-.21,r*.24,r*.33]
    ],Z,cloth,12);
    panel(fingers,end,[2.28,3,4,4.7,5.6],-PI*.5,r*.78,.24,grip);
  }
  const top=loft(thumb,[
    [x-.89,y-2.72,z+4.17,2.03,1.82],[x-.94,y-1.77,z+2.96,2.25,1.71],
    [x-.79,y-.56,z+1.67,2.04,1.52],[x-.34,y+1.12,z+.29,1.82,1.53],
    [x-.11,y+1.71,z-1.44,1.43,1.39],[x-.05,y+1.82,z-2.07,1.21,1.22,.74],
    [x+.06,y+1.97,z-2.96,1.31,1.24],[x+.28,y+2.07,z-4.11,1.11,1.14],
    [x+.39,y+2.06,z-4.83,.8,.87],[x+.44,y+2.03,z-5.12,.27,.35]
  ],Y,hide,18);
  thumbDetails(thumb,top);
  return {anchor:[0,y-.28,z],thumb:[x-.89,y-1.77,z+2.96],fingers:[w+.15,y-1.17,z-.71]};
}

// These poses are shared across viewmodels. Only the articulated joints
// are cloned. Their geometry, textures and materials stay in the cache.
const cache=new Map();
export function glove(Batch,id,off){
  const short=id==='spark',key=off?(short||holds[id]?id:'long'):short?'right-short':'right';
  if(!cache.has(key)){
    const b=new Batch(),thumb=new Batch(),fingers=new Batch();
    let pose;
    if(!off)rightHand(b,short);
    else if(short){
      compactPalm(b,fingers,thumb);
      pose={anchor:[0,-7.36,-7.71],thumb:[-4.82,-6.93,-4.46],fingers:[-4.51,-9.02,-6.42]}
    }else pose=longPalm(b,fingers,thumb,id);
    const model=b.build();
    if(off){
      model.userData.anchor=pose.anchor;
      joint(model,thumb,'thumb',pose.thumb);
      joint(model,fingers,'fingers',pose.fingers);
    }
    cache.set(key,model)
  }
  return cache.get(key).clone()
}

// The camera sees the palm when gesturing and its edge as the arm throws.
// Curl only the short fingers for the emote. Spread them for the follow-through.
export function openHand(Batch,flip){
  const key=flip?'flip':'toss';
  if(!cache.has(key)){
    const b=new Batch();
    sleeve(b,[0,-.29,-.12],[-.24,-.933,.27],true);
    const hand=loft(b,[
      [.04,-1.05,.11,2.62,2.57],[0,.81,.08,3.4,2.71],
      [0,2.82,.07,3.83,2.68],[0,5.03,0,4.21,2.17],
      [0,6.38,0,4.31,1.72],[0,7.31,0,4.09,1.3],[0,7.97,0,3.61,.61]
    ],X,cloth,18);
    panel(b,hand,[.99,1.68,2.19,2.78,3.21,3.64],-1.31,2.18,.24,grip);
    seam(b,hand,.94,4.28,-.54,11,.037,patch);
    for(const i of [0,1,2,3]){
      const x=-3.06+i*2.09,y=[7.56,7.94,7.66,6.97][i],r=[1.03,1.12,1.016,.91][i];
      if(flip&&i!==1){
        const digit=loft(b,[
          [x,y-1.22,.16,r*.92,r],[x,y+.52,.17,r*1.04,r*1.14],[x,y+1.28,1.19,r,r*1.1],
          [x,y+1.36,2.18,r,r],[x,y+.81,3.17,r*.91,r*.96,.72],
          [x,y+.07,3.47,r,r*1.02],[x,y-1.23,3.33,r*.9,r],
          [x,y-1.87,3.16,r*.88,r*.88,.69],[x,y-2.38,2.73,r*.78,r*.81],[x,y-2.47,2.31,r*.46,r*.34]
        ],X,hide,14);
        panel(b,digit,[1.25,2.16,3,3.71,4.05],1.57,.78,.16,grip);
        panel(b,digit,[4.68,5.23,6,6.75,7.02],1.57,.72,.16,binding)
      }else{
        const length=[7.96,8.96,8.39,6.16][i],s=flip?.19:(i-1.45)*1.51;
        const q=(t,depth,width,shade=1)=>[x+s*t,y+t*length,depth,r*width,r*width,shade];
        const digit=loft(b,[
          q(-.17,.01,1.16),q(.09,.12,1),q(.24,.22,.94),q(.39,.33,1.01),q(.44,.34,.91,.63),
          q(.52,.37,.9),q(.67,.42,.86),q(.71,.49,.78,.68),q(.79,.58,.86),q(.88,.61,.83),
          q(.96,.63,.65),q(1,.63,.23)
        ],X,hide,14);
        panel(b,digit,[.74,1.07,2,2.74,3.53],-1.57,.87,.13,cloth);
        panel(b,digit,[4.81,5.17,5.93,6.78],-1.57,.73,.14,grip);
        panel(b,digit,[7.18,7.82,8.7,9.81,10.8],-1.57,1.02,.19,grip);
        seam(b,digit,1.1,7.1,-.47,10,.028);
      }
    }
    const thumb=loft(b,flip?[
      [-1.72,2.24,1.01,1.95,2.27],[-3.03,3.41,1.78,2.11,1.95],[-4.14,4.72,2.31,1.73,1.61],
      [-4.33,5.87,3.47,1.42,1.31],[-3.36,6.31,4.33,1.29,1.27],[-2.28,6.67,4.52,1.13,1.16,.7],
      [-1.01,6.89,4.38,1.17,1.11],[.08,6.97,4.25,1.02,1],[.84,6.99,4.17,.74,.84],[1.09,6.97,4.11,.24,.27]
    ]:[
      [-1.72,2.24,1.01,1.95,2.27],[-3.03,3.41,1.78,2.11,1.95],[-4.14,4.75,2.31,1.73,1.61],
      [-5.22,5.66,2.89,1.42,1.31],[-6.26,6.37,3.34,1.29,1.27],[-6.64,6.96,3.65,1.13,1.16,.7],
      [-7.16,7.59,3.93,1.17,1.11],[-7.63,8.23,4.25,1.02,1],[-7.96,8.77,4.48,.74,.84],[-8.11,8.99,4.56,.24,.27]
    ],Y,hide,16);
    panel(b,thumb,[5.2,5.71,6.36,7.29,8,8.8],flip?1.34:-1.27,1.27,.19,grip);
    cache.set(key,b.build())
  }
  return cache.get(key).clone()
}
