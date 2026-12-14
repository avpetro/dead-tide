// The hinge is on the outer face of the wall. In this local frame +Z runs
// out across the moat, +Y is up, and the right-hand winch sits at -X.
import * as T from 'three';
import {crankOffset} from 'tide/shared.js';
import {pine} from 'tide/razor.js';

const H=Math.PI/2,iron=0x505b60,black=0x252c31,zinc=0xacb5af,brass=0xc58847;
const wheelHeight=1.34;
function hardware(Assembly,m,width,height){
  const jamb=new Assembly(m),wheel=new Assembly(m),x=-crankOffset;
  for(const side of [-1,1]){
    const z=-.17+.17*side;
    // Cast gearbox, exposed bearing and hooded amber work light.
    jamb.box(x,1.42,z,.72,1.3,.09,black);
    jamb.box(x,1.42,z+.045*side,.65,1.22,.025,iron);
    jamb.add(new T.CylinderGeometry(.243,.25,.15,16),x,wheelHeight,z,black,'metal',H);
    jamb.add(new T.CylinderGeometry(.16,.16,.205,12),x,wheelHeight,z,brass,'metal',H);
    jamb.box(x,1.93,z+.083*side,.51,.115,.068,0xffbb5f,'lit');
    jamb.box(x,2.026,z+.067*side,.65,.05,.21,black);
    for(const u of [-.215,-.1,0,.1,.215])jamb.box(x+u,1.93,z+.12*side,.015,.15,.021,black);
    for(const u of [-.272,.272])for(const y of [.87,1.81])jamb.stud(x+u,y,z+.062*side,.029,zinc,side);
    const offset=side*.32;
    wheel.add(new T.TorusGeometry(.345,.039,7,32),0,0,offset,0xf48132);
    wheel.add(new T.CylinderGeometry(.085,.104,.109,12),0,0,offset,iron,'metal',H);
    wheel.stud(0,0,offset+side*.061,.053,brass,side);
    for(let k=0;k<6;k++){
      const a=k*Math.PI/3,c=Math.cos(a),s=Math.sin(a);
      wheel.box(c*.19,s*.19,offset,.3,.037,.045,brass,'metal',a);
      wheel.box(c*.345,s*.345,offset,.084,.046,.081,k===1?0xffdb83:black,'metal',a);
    }
    wheel.add(new T.CylinderGeometry(.027,.035,.125,9),.17,.294,offset+side*.082,brass,'metal',H);
    wheel.stud(.17,.294,offset+side*.145,.033,zinc,side);
    const end=side*(width/2-.086);
    jamb.box(end,height-.19,-.122,.15,.39,.38,iron);
    jamb.add(new T.CylinderGeometry(.127,.127,.17,14),end,height-.19,-.155,brass,'metal',0,0,H);
    jamb.add(new T.CylinderGeometry(.107,.107,.28,12),end,.032,0,black,'metal',0,0,H);
    for(const offset of [-.092,.092])jamb.add(new T.CylinderGeometry(.116,.116,.035,12),end+offset,.032,0,brass,'metal',0,0,H);
  }
  return {frame:jamb.finish(),crank:wheel.finish()};
}
function panel(Assembly,m,width,length){
  const deck=new Assembly(m),brace=new Assembly(m),plate=new Assembly(m);
  const rows=15,gap=length/rows;
  // Each timber receives a different UV phase, including the exposed
  // underside, which becomes the outside of the raised drawbridge.
  for(let i=0;i<rows;i++){
    const plank=new T.BoxGeometry(width-.012,.14,gap-.008);
    const {uv,position}=plank.attributes;
    for(let j=0;j<uv.count;j++)uv.setXY(j,.5+position.getX(j)/width*(i%2?1:-1),
      .36+.27*Math.sin(i*2)+position.getZ(j)/gap*.68);
    deck.add(plank,0,-.028,(i+.5)*gap,[0xfce7c6,0xe7c8ae,0xfff5ed,0xefdfd1][i%4],'plank');
  }
  deck.box(0,-.035,length/2,width,.074,length,black);
  for(const face of [-1,1]){
    const y=face*.075-.028;
    for(const side of [-1,1]){
      const x=side*(width/2-.118);
      deck.box(x,y,length/2,.228,.032,length,iron);
      for(let k=0;k<rows;k++)deck.add(new T.CylinderGeometry(.023,.025,.024,6),
        x,y+face*.018,(k+.5)*gap,k%3?zinc:brass);
      const span=Math.hypot(width-.42,length-.36);
      brace.add(new T.BoxGeometry(span,.024,.185),0,y+face*(side>0?.029:.054),length/2,
        zinc,'metal',0,side*Math.atan2(length-.36,width-.42));
      const z=side===1?.11:length-.11;
      deck.box(0,y,z,width-.464,.028,.21,iron);
      plate.box(side*.77,y+face*.078,length/2,.265,.031,length-.03,iron);
      for(let k=0;k<7;k++)plate.add(new T.CylinderGeometry(.04,.046,.029,6),
        side*.77,y+face*.098,.273+k*.5,brass);
    }
    brace.add(new T.CylinderGeometry(.243,.243,.068,8),0,y+face*.05,length/2,brass);
    brace.add(new T.CylinderGeometry(.11,.115,.08,8),0,y+face*.065,length/2,iron);
  }
  return {deck:deck.finish(),brace:brace.finish(),plate:plate.finish()};
}

// Only the number of exposed links changes. An instanced chain keeps
// two moving lines to a single draw and doesn't stretch the iron rings.
function chains(frame,width,height){
  const link=new T.TorusGeometry(.038,.012,5,9).scale(1,1.91,1);
  const chain=new T.InstancedMesh(link,new T.MeshStandardMaterial({
    color:0xb5a189,roughness:.6,metalness:.48,emissive:0x14120f}),108);
  chain.frustumCulled=false;frame.add(chain);
  const dummy=new T.Object3D(),tip=height-.28;
  return angle=>{
    const y=height-.19,z=-.155;
    const dy=y-tip*Math.sin(angle)-.065*Math.cos(angle);
    const dz=z-tip*Math.cos(angle)+.065*Math.sin(angle);
    const links=Math.min(54,Math.ceil(Math.hypot(dy,dz)/.103));
    let n=0;
    for(const side of [-1,1])for(let i=0;i<links;i++){
      const t=(i+.5)/links;
      dummy.position.set(side*(width/2-.086),y-dy*t,z-dz*t);
      dummy.rotation.set(Math.atan2(dz,dy),i%2?H:0,0);
      dummy.updateMatrix();chain.setMatrixAt(n++,dummy.matrix);
    }
    chain.count=n;chain.instanceMatrix.needsUpdate=true;
  };
}
export function makeDrawbridges(root,Assembly,materials,dressProp){
  let parts;
  return b=>{
    const width=Math.max(b.w,b.d),height=b.h;
    if(!parts){
      const metal=materials.metal.clone();
      metal.emissive.setHex(0x181512);
      const plank=new T.MeshStandardMaterial({map:pine(),vertexColors:true,roughness:.91,emissive:0x21180f});
      dressProp?.(metal);dressProp?.(plank);
      const m={metal,plank,lit:materials.lit};
      parts={...hardware(Assembly,m,width,height),...panel(Assembly,m,width,height)};
    }
    const frame=parts.frame.clone(),crank=parts.crank.clone(),deck=parts.deck.clone();
    const brace=parts.brace.clone(),plate=parts.plate.clone();
    frame.name='Drawbridge';deck.name='Deck';crank.name='Winch';
    frame.position.set(b.x+.17*b.dx,0,b.z+.17*b.dz);
    frame.rotation.y=Math.atan2(b.dx,b.dz);
    crank.position.set(-crankOffset,wheelHeight,-.17);
    frame.add(crank,deck);deck.add(brace,plate);root.add(frame);
    const wind=chains(frame,width,height);
    let lastAngle,previous=0,kick=0;
    function update(t,dt,state,j){
      const hp=state.bars?.[j]||0,{tier=1,work=0,fall}=state.drawbridges?.[j]||{};
      brace.visible=tier>=2;plate.visible=tier>=3;
      if(hp&&previous>hp)kick=.027;
      previous=hp;
      const lift=work*.01;
      // Let the chain take up slack first, drop under gravity on breach.
      const raised=fall!=null?1-fall*fall:hp?1:lift*(.65+.35*lift);
      const angle=raised*H-kick*Math.abs(Math.sin(t*36));
      if(angle!==lastAngle){
        deck.rotation.x=-angle;wind(angle);lastAngle=angle;
      }
      kick=hp&&kick>.0002?kick*Math.exp(-11*dt):0;
      crank.rotation.z=Math.PI*4*(lift+(fall!=null?1-fall:0));
    }
    update(0,0,{},0);
    return update;
  };
}
