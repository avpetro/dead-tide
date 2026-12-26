import * as T from 'three';
import {liftSpan,liftHeight} from 'tide/chairlift.js';
import {H,PI,TAU} from 'tide/scenery.js';
const snow=0xeef6ff,steel=0x293c47,orange=0xe04b1f,pine=0x844526,ice=0xb4dafe;
const sides=[-1,1];

function peaks(scene,rand){
  // Offset the ridgelines at each altitude for fluted faces. The last two
  // rows are the far snow line, seen between the closer slate foothills.
  const positions=[],colors=[],n=208;
  for(let band=0;band<2;band++){
    let last;
    const ring=[];
    for(let i=0;i<n;i++){
      const a=TAU*i/n,r=85+rand()*14+band*27;
      const high=21+band*24+12*Math.sin(7*a+.73)+7*Math.cos(13*a)+rand()*11;
      const row=[];
      for(let j=0;j<6;j++){
        const u=j/5,t=a+.015*Math.sin(3*i+j),d=r+u*35+rand()*8;
        row.push([d*Math.cos(t),-4+u*(high+4),d*Math.sin(t)]);
      }
      ring.push(row);
    }
    for(const row of [...ring,ring[0]]){
      if(last)for(let j=0;j<5;j++){
        const c=new T.Color(j>=(band?2:3)+rand()*1.3?snow:j>1?0x7788a1:0x39495b);
        for(const v of [row[j],last[j],row[j+1],last[j],last[j+1],row[j+1]]){
          positions.push(...v);colors.push(c.r,c.g,c.b);
        }
      }
      last=row;
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const mountain=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mountain.name='North range';scene.add(mountain);
}

// Tapered safety pennants are pinned to the lift roofs. Sculpt the folds
// into the mesh so the backlit side has a changing thickness and silhouette.
function pennants({scene,k,materials}){
  const cloth=materials.all.pennant=new T.MeshLambertMaterial({
    side:T.DoubleSide,shadowSide:T.DoubleSide,vertexColors:true
  });
  cloth.userData.pennant=true;
  const shape=new T.PlaneGeometry(1,1,32,8),{position,uv}=shape.attributes;
  const color=[],dye=new T.Color();
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),v=uv.getY(i)-.5;
    position.setXYZ(i,u*1.9,v*(.95-.51*u)-.24*u*u,.168*Math.sin(8.5*u+v*.51)*u);
    const band=u-.21*(.5-Math.abs(v));
    dye.setHex(band>.19&&band<.32||band>.43&&band<.53?0xffeec2:0xe73912);
    color.push(dye.r,dye.g,dye.b);
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(color,3));shape.computeVertexNormals();
  for(const s of sides){
    const x=-2.99,z=s*liftSpan;
    k.cyl(x,5.44,z,.048,2.02,steel,'trim');
    k.bulb(x,6.46,z,.084,.084,.084,orange,'trim');
    const flag=new T.Mesh(shape,cloth);
    flag.name='Lift pennant';flag.position.set(x,5.87,z);flag.rotation.y=-.29;
    flag.castShadow=flag.receiveShadow=true;scene.add(flag);
  }
}

function tram({k,scene,light}){
  const {at,box,cyl,rod,sign,ring}=k;
  for(const s of sides){
    const end=s*liftSpan;
    at(0,0,end,s===1?PI:0,()=>{
      for(const j of sides){
        box(j*3,2,0,.62,4,.8,steel,'iron');box(j*3,.91,0,.79,1.79,.98,orange,'leather');
        box(j*3,1.51,0,.8,.23,.99,0xffd783);
        rod([j*3,2.25,0],[j*1.72,3.6,0],.1,steel);
        cyl(j*1.3,3.1,0,.375,.28,steel,'trim',16,1,0,0,H);
        ring(j*1.3,3.1,0,.32,.054,orange,'trim',H);
      }
      box(0,3.89,0,7.38,.98,2.1,orange,'trim');
      box(0,4.45,0,7.61,.18,2.27,snow,'plaster');
      for(const j of sides)sign(s===1?'SUMMIT EXPRESS':'BASE EXPRESS',0,3.93,1.062*j,6.04,.77,'#962918','#fff4cb','Cond',j===1?0:PI);
      sign('E   /   BOARD',1.3,2.77,.49,1.94,.31,'#172d35','#ffdf83','Cond');
      for(const x of [-2.16,2.16])box(x,3.36,.77,1.2,.091,.37,0xffc880,'glow');
      light.lamp(0,2.8,.75,7.85,0xffc976,3.27);
      box(0,.012,0,5.6,.043,4.36,0x596165,'clapboard');
      for(const x of [-2.2,0,2.2])box(x,.039,0,.1,.012,4.1,0xffca54);
    });
    let prev;
    for(let z=-liftSpan;z<=liftSpan;z+=2){
      const q=[s*1.3,2.74+liftHeight(z),z];
      if(prev)rod(prev,q,.045,steel,'trim');
      prev=q;
    }
  }
  // The local rider sees a clear first-person view. Other players see
  // the occupied chair travel along the cable on the same clock.
  const chair=new T.Group(),metal=new T.MeshLambertMaterial({color:steel}),pad=new T.MeshLambertMaterial({color:orange});
  function part(x,y,z,w,h,d,m=metal){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);chair.add(mesh);
  }
  part(0,.45,0,1.62,.16,.74,pad);part(0,.87,-.34,1.62,.65,.12,pad);
  part(0,2.7,0,1.84,.11,.11);part(0,.09,.38,1.71,.06,.13);
  for(const s of sides){
    part(s*.82,1.4,0,.055,2.6,.059);
    part(s*.82,.8,0,.076,.06,.85);
  }
  const chairs=Array.from({length:7},()=>{const q=chair.clone();q.name='Express chair';scene.add(q);return q});
  return (state,me)=>{
    let count=0;
    function seat(s,x,y,z){
      const q=chairs[count++];q.visible=true;q.rotation.y=s>0?PI:0;q.position.set(x,y,z);
    }
    for(const s of sides)if(!state.players.some(q=>q.vault?.lift&&q.vault.start===s*liftSpan&&q.vault.t<1.25))
      seat(s,-1.3*s,0,s*liftSpan);
    for(const q of state.players)if(q.id!==me.id&&q.vault?.lift)seat(q.vault.start,q.x,q.y,q.z);
    for(;count<chairs.length;count++)chairs[count].visible=false;
  };
}

function tracks({a,scene}){
  const count=384,dummy=new T.Object3D(),last=new Map();
  const footprints=new T.InstancedMesh(new T.CircleGeometry(1,9),new T.MeshBasicMaterial({color:0x435675,transparent:true,opacity:.47,depthWrite:false}),count);
  footprints.frustumCulled=false;footprints.count=0;footprints.name='Tracks';scene.add(footprints);
  let tick=-1,index=0;
  const bare=[...a.houses,...a.fixed.wings,a.hall,...a.strips.filter(b=>b.detail!=='piste')];
  return state=>{
    if(tick>state.age||!state.enemies.length&&state.phase==='break'&&state.wave===0){
      tick=-1;last.clear();footprints.count=index=0;
    }
    if(state.age-tick<.13)return;
    tick=state.age;
    if(last.size>2000)last.clear();
    let changed=false;
    for(const e of state.enemies){
      if(e.floor||e.rise||e.hp<=0)continue;
      const {x,z}=e,q=last.get(e.id);
      if(q&&Math.hypot(q.x-x,q.z-z)<.67)continue;
      const step=q?.step===1?-1:1;
      last.set(e.id,{x,z,step});
      if(!q||bare.some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1))continue;
      const yaw=Math.atan2(x-q.x,z-q.z);
      dummy.position.set(x+.14*step*Math.cos(yaw),.009,z-.14*step*Math.sin(yaw));
      dummy.rotation.set(-H,yaw,0,'YXZ');dummy.scale.set(.113,.228,1);dummy.updateMatrix();
      footprints.setMatrixAt(index,dummy.matrix);index=(index+1)%count;
      footprints.count=Math.min(count,footprints.count+1);changed=true;
    }
    if(changed)footprints.instanceMatrix.needsUpdate=true;
  };
}

export function resort(ctx,plants,rand){
  const {a,k,scene,light}=ctx,{box,cyl,at,sign,rod,ring,bulb,shade}=k;
  peaks(scene,rand);
  for(const b of a.props){
    const {x,z,w,d}=b;
    if(b.detail==='fir'){
      const size=.94+rand()*.19;
      plants.tree(x,z,size,false,false,'fir');
      bulb(x,.09,z,1.43,.33,1.3,snow,'plaster');
      for(let i=0;i<12;i++){
        const u=i/12,angle=2.4*i,r=1.21*(1-u)*size;
        bulb(x+r*Math.sin(angle),size*(3.1+u*6.7),z+r*Math.cos(angle),.48*(1-u)+.13,.15,.94*(1-u)+.25,snow,'plaster',angle,.37,0,7);
      }
    }
    if(b.detail==='bank'){
      box(x,.47,z,w,1,d,0x91a9b7,'plaster');
      bulb(x,.91,z,w*.56,.42,d*.56,snow,'plaster');
    }
    if(b.detail==='cannon')at(x,0,z,x>0?-1.34:1.47,()=>{
      shade(0,.009,0,3,3);
      box(0,.36,0,1.57,.69,1.72,steel,'iron');
      for(const s of sides)box(s*.77,1.08,0,.16,1.55,.28,orange);
      at(0,1.88,0,0,()=>{
        cyl(0,0,0,.72,1.46,orange,'trim',16,.86,0,H-.29);
        cyl(0,.219,.713,.57,.05,0x0d151b,'trim',16,1,0,H-.29);
        ring(0,.22,.725,.62,.08,steel,'trim',0,-.29);
        for(let i=0;i<10;i++)rod([0,.22,.78],[.54*Math.cos(i*PI/5),.22+.51*Math.sin(i*PI/5),.78-.15*Math.sin(i*PI/5)],.031,ice);
        bulb(0,.23,.8,.17,.17,.13,steel);
      });
      sign('SNOW  /  07',0,.4,.872,1.24,.25,'#223638','#fff6cb','Cond');
    });
  }
  // Frozen lido. Flush coping and lane markings keep the entire pool playable.
  for(const s of sides){
    box(29+10.5*s,.011,1,.39,.047,12.5,snow,'pavers');
    box(29,.011,1+6*s,21,.047,.39,snow,'pavers');
  }
  for(let i=-2;i<=2;i++){
    box(29,.003,1+i*2.29,18,.012,.071,0x648ba7);
    for(const s of sides)box(29+s*9,.004,1+i*2.29,.08,.012,1.11,0x648ba7);
  }
  for(let i=0;i<18;i++){
    let x=21+rand()*16,z=-3+rand()*8;
    for(let j=0;j<5;j++){
      const nx=x+rand()*.84,nz=z+rand()-.5;
      rod([x,.018,z],[nx,.018,nz],.023,snow,'trim');x=nx;z=nz;
    }
  }
  const hut=a.hall;
  for(const b of hut.pieces){
    box(b.x,b.h*.5,b.z,b.w,b.h,b.d,pine,'clapboard');
    box(b.x,.41,b.z,b.w+.16,.82,b.d+.16,0x777278,'brick');
  }
  at(hut.x,0,hut.z,0,()=>{
    for(const s of sides){
      box(0,4.5,2.8*s,14.8,.46,6.23,snow,'plaster',0,s*.36);
      box(0,3.35,s*5.53,14.8,.32,.26,pine,'wood');
      sign('WARMING HUT',s*6.66,3.25,0,5.2,.68,'#682a1b','#ffdea1','Cond',s*H);
      for(const j of sides)box(s*6.41,1.7,j*4.95,.42,3.4,.42,steel,'wood');
    }
    light.lamp(0,2.9,0,9,0xffad64,3.1);
  });
  for(const [x,z] of [[-15.55,24],[-13.53,-26]]){
    box(x,.84,z,.38,.12,3.4,pine,'wood');
    for(let i=-4;i<=4;i++){
      const c=[0xd84325,0xfcd834,0x20619e][(i+6)%3],v=z+i*.33;
      box(x+.12,1,v,.07,2.01,.181,c,'lacquer',0,0,.15);
      box(x+.12,.85,v,.19,.24,.125,steel);
      box(x+.005,2.02,v,.082,.24,.181,c,'lacquer',0,0,-.34);
    }
  }
  pennants(ctx);
  const move=tram(ctx),print=tracks(ctx);
  return (t,dt,mode,cam,p,state)=>{move(state,p);print(state)};
}
