import * as T from 'three';
import {H,PI,TAU} from 'tide/scenery.js';
import {skybridge} from 'tide/vesper.js';
const iron=0x174d42,gold=0xcf993e,ivory=0xf4e6bf,glass=0x95e6dd;
const sides=[-1,1];

function palmCourt({a,k,light}){
  const {box,cyl,rod,ring,sign,plane,bulb,arch}=k;
  // A glazed barrel vault on lattice trusses. Close the fanlights with
  // separate vertical panes so the end walls read from the entrance path.
  const count=22,top=i=>[-14*Math.cos(i*PI/count),4.2+9.8*Math.sin(i*PI/count)];
  for(let j=0;j<=count;j++){
    const [x,y]=top(j);
    box(x,y,0,.11,.13,30.2,iron,'trim');
    if(j===count)continue;
    const [u,v]=top(j+1),w=Math.hypot(u-x,v-y);
    plane((x+u)/2,(y+v)/2,0,w,30,j%3?glass:0x69bcac,'glass',0,-H,Math.atan2(v-y,u-x));
    for(const s of sides){
      const h=(y+v)*.5-4.2;
      plane((x+u)/2,4.2+h/2,s*15,Math.abs(u-x),h,glass,'glass');
      box(x,4.2+(y-4.2)/2,s*15,.094,y-4.2,.11,iron,'trim');
    }
    for(let z=-15;z<=15;z+=3){
      rod([x,y,z],[u,v,z],.104,iron,'trim');
      if(z%6===3||z%6===-3){
        rod([x*.975,y-.46,z],[u*.975,v-.46,z],.065,iron,'trim');
        rod([x,y,z],[u*.975,v-.46,z],.032,gold,'brass');
      }
    }
  }
  for(const s of sides){
    box(0,4.18,s*15,28.25,.39,.43,iron,'trim');
    box(s*13.94,4.18,0,.46,.39,30.3,iron,'trim');
    for(const j of sides)box(j*4.28,2.31,s*15,.38,4.62,.41,iron,'trim');
    for(const r of [3.1,3.42,4.03])arch(0,4.29,15.18*s,r,.069,iron);
    for(let i=0;i<13;i++){
      const t=PI*i/12;
      rod([0,4.3,s*15.19],[4*Math.cos(t),4.3+4*Math.sin(t),s*15.19],.046,gold,'trim');
    }
    ring(0,10.22,s*15.12,1.46,.138,iron,'trim');
    ring(0,10.22,s*15.13,1.22,.052,gold,'brass');
    for(let i=0;i<8;i++){
      const t=i*PI/4;
      bulb(.67*Math.sin(t),10.22+.67*Math.cos(t),s*15.16,.23,.58,.11,gold,'brass',0,0,-t,7);
    }
    box(0,4.27,s*15.26,8.85,1.19,.26,iron,'trim');
    sign('EDEN   •   PALM COURT',0,4.27,s*15.411,8.71,1.07,'#103e34','#ffdd95','serif',s===1?0:PI);
    for(let j=1;j<=5;j++){
      cyl(0,14.37,s*j*2.8,.15,1.09,iron,'trim',8,.27);
      bulb(0,14.93,s*j*2.8,.15,.23,.15,gold,'brass');
    }
  }
  for(const b of a.hall.pieces){
    const {x,z,w,d}=b,side=w<1;
    box(x,.53,z,w,1.06,d,0xd4b389,'brick');
    box(x,1.09,z,w+.11,.16,d+.11,ivory,'cement');
    box(x,2.62,z,side?.13:w,3.02,side?d:.13,glass,'glass');
    const n=Math.ceil(Math.max(w,d)/1.35);
    for(let i=0;i<=n;i++){
      const q=i/n-.5,u=x+(side?0:w*q),v=z+(side?d*q:0),r=i%3===0?.117:.061;
      cyl(u,2.59,v,r,3.14,iron,'trim',8);
      cyl(u,3.95,v,r*1.9,.26,gold,'brass',8);
    }
    box(x,3.37,z,side?.17:w,.13,side?d:.17,iron,'trim');
  }
  for(const z of [-10,0,10])light.lamp(0,4,z,12,0xffedba,1.68);
}

function panes({a,scene},rand){
  const mat=new T.MeshPhongMaterial({color:0x80dccb,transparent:true,opacity:.42,side:T.DoubleSide,depthWrite:false});
  const frame=new T.MeshLambertMaterial({color:iron});
  const chip=new T.BufferGeometry();
  chip.setAttribute('position',new T.Float32BufferAttribute([0,.33,0,-.18,-.28,0,.17,-.19,0],3));
  chip.computeVertexNormals();
  const shards=new T.InstancedMesh(chip,new T.MeshBasicMaterial({color:0xb5fffe,side:T.DoubleSide,transparent:true,opacity:.78}),160);
  const dummy=new T.Object3D(),windows=[];
  shards.frustumCulled=false;shards.count=0;scene.add(shards);
  for(const [index,b] of a.bars.entries()){
    if(!b.glass)continue;
    const group=new T.Group();
    group.position.set(b.x,0,b.z);group.name='Breakable conservatory glass';scene.add(group);
    function bar(z,y,w,h,m){
      const obj=new T.Mesh(new T.BoxGeometry(.08,h,w),m);obj.position.set(0,y,z);group.add(obj);
    }
    bar(0,b.h/2,b.d,b.h,mat);bar(0,b.h/2,.062,b.h,frame);
    for(const y of [.18,1.19,3.32])bar(0,y,b.d,.075,frame);
    windows.push({index,group,open:null,at:-5,pieces:Array.from({length:40},()=>[
      rand()-.5,rand()*3.78+.33,rand()*3.9-1.95,rand()*TAU,rand()*2+.5])});
  }
  return (state,steady)=>{
    let n=0;
    for(const pane of windows){
      const {group,index,pieces}=pane,open=state.bars?.[index]===0;
      if(open&&pane.open===false)pane.at=state.age;
      group.visible=!open;pane.open=open;
      const t=state.age-pane.at;
      if(t<0||t>1.05||steady||!open)continue;
      for(const [x,y,z,r,v] of pieces){
        const h=y+t*v-8*t*t;
        if(h<0)continue;
        dummy.position.set(group.position.x+x*t*5,h,group.position.z+z+t*Math.cos(r));
        dummy.rotation.set(t*v*6,r,t*8);dummy.scale.setScalar(.26+v*.23);
        dummy.updateMatrix();shards.setMatrixAt(n++,dummy.matrix);
      }
    }
    shards.count=n;if(n)shards.instanceMatrix.needsUpdate=true;
  };
}

function fountain(k,x,z){
  const {cyl,ring,bulb,rod,shade}=k;
  shade(x,.013,z,6,6);
  cyl(x,.16,z,2,.32,0xae957b,'cement',24);
  cyl(x,.37,z,1.91,.10,ivory,'marble',24);
  cyl(x,.43,z,1.78,.025,0x85d6c4,'poolTile',24);
  cyl(x,.54,z,1.77,.042,0x449c9d,'pond',24);
  ring(x,.576,z,1.88,.122,ivory,'marble',0,H,0,32);
  cyl(x,.94,z,.41,.98,ivory,'marble',16,.62);
  cyl(x,1.28,z,.24,.36,ivory,'marble',16,3.1);
  ring(x,1.44,z,.72,.067,gold,'brass',0,H);
  bulb(x,1.6,z,.16,.24,.16,gold,'brass');
  for(let j=0;j<8;j++){
    const t=TAU*j/8,dx=Math.sin(t),dz=Math.cos(t);
    let last=[x,1.64,z];
    for(let i=1;i<=9;i++){
      const u=i/9,q=[x+dx*u*1.37,1.64+u*2.16-u*u*3.24,z+dz*u*1.37];
      rod(last,q,.022,0xb8e6ff,'spray',1,6);last=q;
    }
    ring(last[0],.577,last[2],.16,.011,0xc5faff,'spray',0,H,0,18);
  }
}

function air({scene,materials},rand){
  const mist=materials.all.mist;
  const vapor=new T.InstancedMesh(new T.PlaneGeometry(1,1),mist.clone(),32);
  vapor.material.opacity=.2;vapor.frustumCulled=false;scene.add(vapor);
  const butterfly=new T.Shape();
  butterfly.moveTo(0,0);butterfly.bezierCurveTo(.23,.34,.37,.14,.19,-.02);
  butterfly.bezierCurveTo(.25,-.21,.08,-.23,0,0);
  const wings=new T.InstancedMesh(new T.ShapeGeometry(butterfly,5),new T.MeshBasicMaterial({side:T.DoubleSide}),80);
  wings.frustumCulled=false;scene.add(wings);
  const seeds=Array.from({length:40},()=>rand()*TAU);
  for(let i=0;i<80;i++)wings.setColorAt(i,new T.Color([0xff822d,0x6cacff,0xffd847][(i>>1)%3]));
  const obj=new T.Object3D();
  return (t,cam,steady)=>{
    const clock=steady?0:t;
    for(let i=0;i<32;i++){
      const [x,z]=[[-6,4],[7,-8],[-28,2],[34,-1]][i>>3],v=(clock*.19+seeds[i])%1;
      obj.position.set(x+2*Math.sin(seeds[i])+v,1.1+v*1.38,z+(i%8-3.5)*.6);
      obj.quaternion.copy(cam.quaternion);obj.scale.setScalar(3.8*Math.sin(PI*v));
      obj.updateMatrix();vapor.setMatrixAt(i,obj.matrix);
    }
    vapor.instanceMatrix.needsUpdate=true;
    for(const [i,offset] of seeds.entries()){
      const u=clock*.74+offset,[x,z]=i<16?[24,-21]:i<28?[7,8]:[-6,-7];
      obj.position.set(x+2.7*Math.sin(u),1.65+1.18*Math.sin(offset*4)+.39*Math.cos(3*u),z+3.14*Math.cos(u*.76+offset));
      for(const j of sides){
        obj.scale.set(.65*j,.65,.65);
        obj.rotation.set(-.66,u,j*(.63+.56*Math.sin(clock*14+offset)),'YXZ');
        obj.updateMatrix();wings.setMatrixAt(i*2+(j+1)/2,obj.matrix);
      }
    }
    wings.instanceMatrix.needsUpdate=true;
  };
}

// Curve the trunk away from the path. Each date palm carries a crown of
// bent fronds with individual leaflets and young, upright leaves inside it.
function datePalm(k,x,z,top,scale,rand){
  const {rod,bulb}=k,dir=rand()*TAU;
  let last=[x,1,z];
  for(let i=1;i<=11;i++){
    const t=i/11,lean=t*t*.61;
    const end=[x+lean*Math.cos(dir),1+t*(top-1),z+lean*Math.sin(dir)];
    rod(last,end,.31-.12*t,i%2?0x8f7644:0xb29861,'bark',.88,9);
    last=end;
  }
  const [u,y,v]=last;
  for(let i=0;i<15;i++){
    const a=dir+2.4*i,dx=Math.sin(a),dz=Math.cos(a);
    const len=scale*(i<10?2.35+rand()*1.28:1.48+rand()),rise=scale*(i<10?1.43+rand():2.94);
    const point=t=>[u+len*t*dx,y+rise*t-(i<10?3.14:1.52)*t*t*scale,v+len*t*dz];
    const c=[0x498329,0x6dac40,0x327439,0x77a330,0x3f8435][i%5];
    for(let j=0;j<5;j++)rod(point(j/5),point((j+1)/5),.044,0x7a8529,'trim',.7,5);
    for(let j=1;j<=12;j++){
      const t=j/13,[a,b,d]=point(t),width=scale*(.22+.54*Math.sin(PI*t));
      for(const side of sides){
        const tip=[a+dx*.27+dz*side*width,b-.36*width,d+dz*.27-dx*side*width];
        rod([a,b,d],tip,(.053+.046*(1-t))*scale,c,'paint',.07,3);
      }
    }
  }
  for(let j=0;j<6;j++)bulb(u+.26*Math.sin(j),y-.18,v+.26*Math.cos(j),.16,.21,.16,0x895820,'bark',0,0,0,6);
}

export function gardens(ctx,plants,rand){
  const {a,k}=ctx,{box,bulb,plane,shade}=k;
  palmCourt(ctx);
  for(const z of [-9,0,9])for(const x of [-11,11]){
    k.rod([x,10,z],[x,6.54,z],.024,iron);
    k.cyl(x,6.41,z,.44,.48,0x853c22,'plaster',12,1.56);
    plants.palm(x,z,.64,false,6.52);
    for(let i=0;i<8;i++){
      const u=x+.68*Math.sin(i*.79),v=z+.68*Math.cos(i*.79),len=1+rand()*2;
      k.rod([u,6.6,v],[u,6.6-len,v],.019,iron);
      for(let j=0;j<7;j++)plane(u,6.5-j*len/7,v,.25,.56,0x91d467,'frond',i*.79,.1,PI+.48*Math.sin(j*3.1),[.264,.15,.218,.855]);
    }
  }
  for(const b of a.props){
    const {x,z,w,d}=b;
    if(b.detail==='fountain')fountain(k,x,z);
    if(b.detail==='hedge'){
      box(x,.62,z,w,1.27,d,0x486622,'turf');
      const len=Math.max(w,d);
      for(let i=0;i<len;i++)plants.hedge(x+(w>d?i-len/2+.5:0),.61,z+(d>w?i-len/2+.5:0),1.15);
    }
    if(b.detail!=='palm')continue;
    shade(x,.008,z,w+2,d+2,true);
    box(x,.42,z,w,.84,d,0xc69e7e,'brick');
    box(x,.86,z,w+.19,.21,d+.19,ivory,'cement');
    box(x,.99,z,w-.3,.12,d-.3,0x5b3720,'mulch');
    if(Math.abs(x)>20&&Math.abs(z)<5){
      for(const j of sides)plants.palm(x,2.8*j,1.37,false,1.01);
      datePalm(k,x,0,5.15,.79,rand);
    }else{
      const inside=Math.abs(z)<15;
      datePalm(k,x,z,inside?6.5+rand()*1.61:4.55+rand()*2.3,inside?1.18:.88,rand);
      plants.palm(x,z,1.48,false,1.01);
      if(inside)for(const side of sides)plants.palm(x+side,z+side*1.66,1.23,false,1.04);
      for(const j of sides)plants.palm(x+j*w*.25,z+j*d*.28,.74,false,1.01);
    }
    for(let i=0;i<Math.floor(w*d);i++){
      const u=x+(rand()-.5)*(w-.27),v=z+(rand()-.5)*(d-.27);
      const angle=rand()*PI;
      for(const j of sides)plane(u,1.47,v,.78,1.68,i%2?0x98ce56:0x5bc432,'frond',angle+j*.69,.18+rand()*.89,rand()-.5,[.046,.141,.22,.793]);
      if(i%3)continue;
      k.rod([u,1.03,v],[u,1.92,v],.025,0x658632,'paint');
      const c=[0xff782e,0xff4785,0xffd659][i%7%3];
      for(let j=0;j<5;j++){
        const t=j*TAU/5;
        bulb(u+.11*Math.sin(t),1.91,v+.11*Math.cos(t),.086,.14,.18,c,'paint',t,-.56,0,5);
      }
    }
  }
  k.flush('Glasshouse and gardens');
  const spans=a.bridges.map(link=>skybridge(ctx,link,'pavers')),breaks=panes(ctx,rand),animate=air(ctx,rand);
  return (t,dt,mode,cam,p,state,ctrl)=>{
    for(const update of spans)update(state);
    breaks(state,ctrl.steady);animate(t,cam,ctrl.steady);
  };
}
