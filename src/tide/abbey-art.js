// Saint Orison is open to the sky. Only the chancel vault survives above
// the north entrance. The nave ribs and buttresses stand on their own.
import * as T from 'three';
import {seed,paper,PI,H,TAU} from 'tide/scenery.js';
import {entrances} from 'tide/director.js';

const sides=[-1,1],stone=0xc1bbaa,cut=0xd3c6ab,shadow=0x727578,
  slate=0x405366,bronze=0xbd8643,brass=0xe7ae54,iron=0x353c42,
  wine=0x712039,timber=0x723d21,honey=0xffaa38,ash=0x4c4c45;
const white=0xffffff,ashlar='abbeyStone';

// Offset courses, open joints, chipped arrises and faint trails of rain.
// The concrete normal map supplies the close-grained surface of the blocks.
function finishes(materials){
  const rnd=seed(90911);
  const map=paper(512,512,c=>{
    c.fillStyle='#574e40';c.fillRect(0,0,512,512);
    for(let y=0;y<512;y+=64){
      const x0=-rnd()*96,ends=[x0,x0+104+rnd()*42,x0+230+rnd()*58,x0+360+rnd()*45,x0+512];
      for(let i=0;i<4;i++){
        const w=ends[i+1]-ends[i]-2,t=153+Math.round(34*rnd());
        for(const wrap of [0,512]){
          const x=ends[i]+wrap;
          c.fillStyle='rgb('+t+','+(t-1)+','+(t-7)+')';c.fillRect(x,y,w,62);
          c.fillStyle='#efe5d35b';c.fillRect(x,y,w,2);c.fillRect(x,y,1.3,62);
          c.fillStyle='#241d1633';c.fillRect(x+1,y+59,w,3);
          for(let j=0;j<12;j++){
            c.fillRect(x+rnd()*w,y,1+rnd()*4,rnd()*3);
            c.fillRect(x+rnd()*w,y+61,1+rnd()*4,-rnd()*3);
          }
        }
      }
    }
    for(let i=0;i<1100;i++){
      c.fillStyle=i%2?'#38393309':'#fff9ce0c';
      c.beginPath();c.ellipse(rnd()*512,rnd()*512,3+rnd()*24,6+rnd()*38,0,0,TAU);c.fill();
    }
    const p=c.getImageData(0,0,512,512);
    for(let i=0;i<p.data.length;i+=4){
      const d=(rnd()-.5)*24;
      p.data[i]+=d;p.data[i+1]+=d;p.data[i+2]+=d;
    }
    c.putImageData(p,0,0);
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  const m=materials.all[ashlar]=materials.all.cement.clone();
  m.map=map;m.userData={unit:3.84,gain:1.51};

  // Twelve pointed lights around a gold star. Dark lead outlines separate
  // mirrored feathers of peacock blue, ruby and amber glass.
  const rose=paper(1024,1024,c=>{
    c.translate(512,512);
    const lead='#161627',azure='#1066c9',deep='#17296c',ice='#44dbe4',red='#d72047',ruby='#831247',gold='#ffc543',ivory='#fff4ae';
    function fill(color,w=5){
      c.fillStyle=color;c.fill();
      if(w){c.lineWidth=w;c.strokeStyle=lead;c.stroke()}
    }
    function disc(x,y,r,color,w){c.beginPath();c.arc(x,y,r,0,TAU);fill(color,w)}
    function star(n,r,min,color){
      c.beginPath();
      for(let i=0;i<n*2;i++){
        const a=PI*i/n,v=i%2?min:r;c.lineTo(v*Math.cos(a),v*Math.sin(a));
      }
      c.closePath();fill(color);
    }
    function petal(y,end,spread,color,w){
      const d=end-y;
      c.beginPath();c.moveTo(0,y);
      for(const s of sides){
        c.bezierCurveTo(s*spread,y+d*(s<0?.31:.85),s*spread,y+d*(s<0?.85:.31),0,s<0?end:y);
      }
      fill(color,w);
    }
    for(const [r,color] of [[507,gold],[492,deep],[467,ice],[451,ruby],[416,deep],[392,azure],[378,deep]])disc(0,0,r,color);
    for(let j=0;j<96;j++){
      disc(0,480,8,[ice,gold,red,ivory][j%4],3);c.rotate(TAU/96);
    }
    for(let i=0;i<12;i++){
      c.rotate(PI/12);
      petal(153,455,47,red,9);
      disc(0,416,43,gold,7);disc(0,416,32,ruby);
      for(const [x,y] of [[15,0],[0,15],[-15,0],[0,-15]])disc(x,416+y,12,ice,3);
      disc(0,416,10,ivory,3);
      c.rotate(PI/12);
      petal(51,455,97,gold,10);
      petal(76,440,83,azure);
      petal(114,405,57,ice);
      petal(134,353,42,deep);
      disc(0,271,40,red);disc(0,271,23,gold);
      for(const s of sides){
        for(const [y,w] of [[171,40],[214,51],[317,58],[354,50],[394,30]]){
          c.beginPath();c.moveTo(0,y);c.lineTo(s*w,y+22);c.strokeStyle=lead;c.lineWidth=4;c.stroke();
        }
      }
      petal(128,237,18,gold,4);
      petal(304,372,17,ivory,4);
    }
    disc(0,0,136,lead);disc(0,0,126,gold);disc(0,0,109,red);
    star(12,106,53,azure);star(8,88,30,gold);star(4,101,18,ivory);
    disc(0,0,15,gold);
    c.globalCompositeOperation='source-atop';
    for(let i=0;i<5400;i++){
      c.fillStyle=i%2?'#ffffff19':'#10072e26';
      c.beginPath();c.ellipse(rnd()*1024-512,rnd()*1024-512,1+rnd()*15,2+rnd()*12,0,0,TAU);c.fill();
    }
  });
  materials.flat('orison',rose,{alphaTest:.25}).userData.gain=2.52;
  materials.flat('reflection',rose,{transparent:true,depthWrite:false,
    opacity:.32,blending:T.AdditiveBlending});
  const penon=paper(256,512,c=>{
    c.fillStyle='#742339';c.beginPath();c.moveTo(0,0);c.lineTo(256,0);c.lineTo(256,394);
    c.lineTo(128,506);c.lineTo(0,394);c.fill();
    c.strokeStyle='#dfae52';c.lineWidth=6;
    c.beginPath();c.moveTo(16,0);c.lineTo(16,384);c.lineTo(128,482);c.lineTo(240,384);c.lineTo(240,0);c.stroke();
    c.translate(128,193);
    for(const r of [74,63]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
    c.fillStyle='#edbf66';c.beginPath();
    for(let i=0;i<16;i++){
      const a=PI*i/8,r=i%2?16:i%4?59:i%8?133:95;
      c.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
    c.fill();
    c.globalCompositeOperation='source-atop';
    for(let x=-128;x<128;x++){
      c.fillStyle='rgba(13,7,21,'+(.2+.11*Math.sin(.11*x)+.07*Math.sin(.16*x))+')';
      c.fillRect(x,-193,1,512);
    }
  });
  materials.all.orisonFlag=new T.MeshLambertMaterial({map:penon,vertexColors:true,alphaTest:.45,side:T.DoubleSide});
  const vine=paper(256,384,c=>{
    for(let j=0;j<14;j++){
      const n=6+Math.floor(18*rnd());
      let x=32+rnd()*192,y=382-rnd()*15;
      for(let i=0;i<n;i++){
        const u=x+(rnd()-.5)*17,v=y-14;
        c.strokeStyle='#5a5831';c.lineWidth=2.3;
        c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
        c.save();c.translate(u,v);c.rotate((rnd()-.5)*3);
        const size=.58+rnd()*.62;c.scale(size,size);
        c.fillStyle=['#658222','#84a83b','#526329','#39542d','#a58f37'][rnd()*5|0];
        c.beginPath();c.moveTo(0,0);
        for(const [a,b] of [[8,2],[7,-4],[13,-10],[5,-9],[0,-21],[-5,-9],[-11,-10],[-7,-4],[-8,2]])
          c.lineTo(a,b);
        c.fill();c.beginPath();c.moveTo(0,0);c.lineTo(0,-16);
        c.strokeStyle='#d2c8797f';c.lineWidth=1.2;c.stroke();c.restore();
        x=u;y=v;
      }
    }
  });
  materials.all.orisonVine=new T.MeshLambertMaterial({map:vine,vertexColors:true,alphaTest:.3,side:T.DoubleSide});
  materials.all.orisonVine.userData.gain=2.4;
}

// A single extruded band follows the intrados of a two-centred arch.
// All arches with the same proportions share one construction template.
const curves=new Map();
function rib(k,r,rise,gauge,depth,y,z,tone=cut,mat='cement'){
  const key=[r,rise,gauge].join('/');
  if(!curves.has(key)){
    const p=new T.Shape();
    p.moveTo(-r,0);
    function arc(w,h,s){
      p.bezierCurveTo(-s*w,h*.48,-s*w*.54,h*.81,0,h);
      p.bezierCurveTo(s*w*.54,h*.81,s*w,h*.48,s*w,0);
    }
    arc(r,rise,1);p.lineTo(r+gauge,0);arc(r+gauge,rise+gauge,-1);
    p.closePath();
    curves.set(key,new T.ExtrudeGeometry(p,{depth:1,bevelEnabled:false,curveSegments:9}));
  }
  k.put(curves.get(key),0,y,z-depth/2,1,1,depth,tone,mat);
}
const tipShape=new T.Shape();
tipShape.moveTo(-1,0);tipShape.bezierCurveTo(-1,.48,-.54,.81,0,1);
tipShape.bezierCurveTo(.54,.81,1,.48,1,0);tipShape.closePath();
const pointed=new T.ShapeGeometry(tipShape,8);
function tracery(k,x,y,z,w,h){
  k.at(x,y,z,0,()=>{
    const top=h-w*.76;
    k.box(0,top/2,0,w,top,.075,0x1d2432,'paint');
    k.put(pointed,0,top,.037,w/2,h-top,1,0x1d2432,'paint');
    rib(k,w/2,h-top,.108,.24,top,0,cut);
    k.ring(0,top+w*.25,.11,w*.23,.034,brass,'brass',0,0,0,14);
    k.rod([0,0,.1],[0,h-.03,.1],.044,stone,'cement',1,5);
    for(const s of sides)k.box(w*.5*s,top/2,0,.108,top,.24,cut,'cement');
    k.box(0,0,0,w+.42,.19,.37,stone,'cement');
  });
}
function banner(k,x,y,z,w,h){
  k.box(x,y,z,w+.33,.076,.1,brass,'brass');
  k.plane(x,y-h/2,z,w,h,white,'orisonFlag');
}
function thorn(k,x,y,z,r,h){
  k.cyl(x,y+h*.5,z,r,h,slate,'slate',8,.016);
  k.cyl(x,y,z,r*1.07,.19,shadow,'cement',8);
  k.cyl(x,y+h+.26,z,.037,.78,brass,'brass',6);
  k.box(x,y+h+.42,z,.39,.053,.054,brass,'brass');
}
function lamp({k,light},x,y,z,s=1){
  const {cyl}=k,r=.2*s;
  cyl(x,y,z,r,.51*s,honey,'glow',6);
  cyl(x,y+.36*s,z,r*1.38,.24*s,iron,'trim',6,.17);
  cyl(x,y-.31*s,z,r*.68,.14*s,bronze,'brass',6,1.82);
  for(let j=0;j<6;j++)k.box(x+Math.sin(j*PI/3)*r,y,z+Math.cos(j*PI/3)*r,.038*s,.52*s,.038*s,iron,'trim');
  light.lamp(x,y,z,5.9*s,honey,3.35*s);
  k.plane(x,.02,z,2.8*s,2.8*s,0x934a1c,'shine',0,-H);
}
function candlebank({k,light},x,y,z,n,rnd){
  for(let j=0;j<n;j++){
    const xx=x+(j-(n-1)*.5)*.147,zz=z+rnd()*.14,h=.1+rnd()*.3;
    k.cyl(xx,y+.5*h,zz,.055,h,0xffdf9d,'paint',6);
    k.cyl(xx,y+h+.049,zz,.031,.102,honey,'glow',5,.065);
  }
  light.lamp(x,y+.37,z,2.9,0xff8f32,2.7);
  k.plane(x,y+.004,z,1.9,.92,0xc46b23,'shine',0,-H);
}

function floor({a,k}){
  k.plane(0,-.03,0,104,104,0x8c8c7c,ashlar,0,-H);
  for(const b of a.strips){
    const ashbed=b.detail==='ash',nave=b.detail==='nave';
    k.plane(b.x,nave?-.008:ashbed?-.012:b.w>b.d?-.018:-.022,b.z,b.w,b.d,
      ashbed?0x958373:nave?0xbdb39e:0xb9b7a4,nave?'pavers':ashlar,0,-H);
  }
  // Worn marble stripes continue through all four entrances. Leave the
  // joints open where the bronze compass replaces the central crossing.
  for(const axis of [0,H])k.at(0,0,0,axis,()=>{
    const run=axis?18:33;
    for(const s of sides)for(const j of sides){
      const z=j*(3+run/2);
      k.plane(s*1.66,0,z,.35,run,0x423943,'marble',0,-H);
      k.plane(s*1.68,.002,z,.055,run,brass,'brass',0,-H);
      for(let q=4;q<run+1;q+=4)k.plane(s*1.68,.004,j*q,.14,.14,cut,'marble',PI/4,-H);
    }
  });
  for(const [x,z,r] of [[0,0,3.65],[-30.4,-9,3.2],[28.4,8,3.2],[0,23,3.5],[0,-42,4]]){
    for(const [j,tint] of [slate,brass,0x484453,stone].entries()){
      k.cyl(x,.001+j*.003,z,r*[1,.92,.90,.80][j],.006,tint,'marble',64);
    }
    for(let i=0;i<8;i++){
      k.at(x,0,z,PI*i/4,()=>{
        k.plane(0,.014,r*.85,.175,.175,brass,'brass',PI/4,-H);
        const d=r*(i%2?.56:.7);
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute([-.28,0,.3,0,0,d,.28,0,.3],3));
        g.computeVertexNormals();
        k.put(g,0,.014,0,1,1,1,i%2?bronze:slate,'marble');
      });
    }
    k.cyl(x,.017,z,.51,.012,bronze,'brass',32);
  }
  k.flush('Processional court',false);
}

// The rose is glazed on both sides of the choir wall. Project its colours
// down into the chancel with tapered, translucent streaks and a floor image.
function chancel({k,light}){
  const y=9.65,r=4.72;
  k.box(0,10.275,-19.75,14.65,11.35,.57,stone,ashlar);
  const cheek=new T.Shape();
  cheek.moveTo(-5.16,0);cheek.bezierCurveTo(-5.16,.62,-2.78,1.06,0,1.32);
  cheek.lineTo(0,1.54);cheek.lineTo(-5.16,1.54);cheek.closePath();
  const panel=new T.ExtrudeGeometry(cheek,{depth:.57,bevelEnabled:false,curveSegments:9});
  for(const s of sides)k.put(panel,0,3.06,-19.75+s*.285,1,1,1,stone,ashlar,s>0?PI:0);
  rib(k,5.13,1.27,.4,1.08,3.06,-19.73);
  k.box(0,4.45,-19.73,.34,.57,1.2,cut,'cement');
  for(const angle of [0,PI])k.at(0,0,-19.75,angle,()=>{
    k.plane(0,y,.313,2*r,2*r,white,'orison');
    for(const [off,gauge,color] of [[0,.145,shadow],[.18,.19,stone],[.45,.075,cut],[-.12,.052,brass]])
      k.ring(0,y,.42,r+off,gauge,color,off<0?'brass':'cement',0,0,0,64);
    k.ring(0,y,.365,1.204,.069,iron,'trim',0,0,0,32);
    for(let i=0;i<12;i++){
      const t=(i+.5)*PI/6,x=Math.cos(t),v=Math.sin(t);
      k.ring(x*3.83,y+v*3.83,.37,.391,.043,stone,'cement',0,0,0,16);
    }
    for(const s of sides){
      banner(k,s*6.22,12,.55,1.35,6.38);
      k.plane(s*2.44,y,.48,6.38,9,s<0?0x315692:0x8d3049,'shine');
    }
    k.box(0,15.74,.22,15.2,.37,.78,cut,'cement');
  });
  for(const [x,v,hue] of [[-3,10,0x3b73df],[-1.85,8,0xb33277],[0,10,0xffac52],[1.63,11,0x33acd3],[3.28,9,0xdc3954]]){
    const z=-19.1+v*.66,ang=-.92;
    k.plane(x,v*.5,z,3.38,v*2,hue,'shine',0,ang);
    // A crossed pair remains visible when viewed from the transept.
    k.plane(x,v*.5,z,1.7,v*1.87,hue,'shine',H,0,-.92);
    light.lamp(x,.94,z+v*.58,3.03,hue,1.14);
  }
  k.plane(0,.029,-6.6,9.34,11,white,'reflection',0,-H);
  for(const s of sides){
    k.at(s*9,0,-19.72,0,()=>{
      k.box(0,12,0,3.42,16,.9,stone,ashlar);
      for(const j of sides)k.box(j*1.6,11,.16,.4,15,1.32,shadow,'cement');
      k.box(0,18,.1,3.81,.52,1.67,cut,'cement');
      for(const angle of [0,PI])k.at(0,0,0,angle,()=>{
        tracery(k,0,7.32,.52,1.73,7.7);
        banner(k,0,6.35,.47,1.47,3.76);
      });
      thorn(k,0,20,0,2.28,8.55);
    });
  }
  k.box(0,16.24,-19.72,2,.76,1.62,shadow,ashlar);
  k.box(0,18.44,-19.72,.32,4.08,.35,stone,'cement');
  k.box(0,19.06,-19.72,2.54,.29,.39,stone,'cement');
  k.ring(0,19.06,-19.72,.78,.1,bronze,'brass');
}

function gallery(ctx,rnd){
  const {a,k}=ctx;
  for(const b of a.hall.pieces){
    const {x,z,w,d}=b;
    k.at(x,0,z,w>d?0:H,()=>{
      const span=Math.max(w,d);
      k.box(0,3,0,span,6,.5,stone,ashlar);
      k.box(0,.68,0,span,1.36,.57,shadow,ashlar);
      k.box(0,1.36,0,span,.13,.65,cut,'cement');
      k.box(0,5.9,0,span,.32,.84,cut,'cement');
      k.shade(0,.012,0,span+1,2,true);
      for(const s of sides)k.at(0,0,0,s<0?PI:0,()=>{
        if(w<1||z>0){
          for(let i=0,n=Math.ceil(span/4.85);i<n;i++){
            const u=(i+.5)*span/n-span/2;
            tracery(k,u,1.7,.261,1.31,3.26);
            if(i%2===0)banner(k,u,4.07,.39,.91,2.02);
          }
        }
        for(const j of sides){
          const u=j*(span*.5-.23);
          k.box(u,3.14,.26,.44,6.28,.37,cut,'cement');
          k.box(u,5.9,.27,.65,.38,.66,stone,'cement');
        }
        candlebank(ctx,0,.025,.38,6,rnd);
        for(let i=0;i<span;i+=2.5){
          const u=i-span/2+1;
          k.mark(7,u,3.1,.283,1.41,5.58,0,false,0x695d42);
          if(rnd()<.61)k.plane(u,5.05,.47,1.76,2.2,0xb2b599,'orisonVine',0,0,PI);
        }
      });
      if(w<1)for(let j=1;j<span-.4;j+=1.27){
        const n=Math.floor(2.5*rnd());
        if(n)k.box(j-span/2,6+.23*n,0,1.22,.49*n,.46,shadow,ashlar);
      }
    });
  }
  for(const s of sides)k.at(s*11.75,0,0,-s*H,()=>{
    rib(k,4.5,5.65,.37,.78,4.15,0);
    rib(k,4.94,6.12,.22,.54,4.15,0,shadow);
    k.at(11,0,0,0,()=>rib(k,1.8,2.47,.29,.72,3.33,0));
    const title=s<0?'ASH GARDEN':'MARTYRS’ COURT';
    k.box(0,4.9,0,5.06,.64,.22,iron,'trim');
    k.sign(title,0,4.9,.117,4.97,.57,'#352330','#ffd88e','serif');
    k.sign('BELL NAVE',0,4.9,-.117,4.97,.57,'#352330','#ffd88e','serif',PI);
    for(const j of sides){
      k.rod([j*2.23,5,0],[j*2.23,8.64,0],.041,iron);
      lamp(ctx,j*4.85,2.63,.72);
      lamp(ctx,j*4.85,2.63,-.72);
    }
  });
  rib(k,5.13,6.54,.44,1,4.1,19.73);
  rib(k,5.63,7.04,.18,.73,4.1,19.73,shadow);
  for(const s of sides){
    lamp(ctx,s*5.45,2.62,20.44);
    thorn(k,s*8,6,19.75,1.1,4.1);
  }
  chancel(ctx);
}

function vaults(k){
  // Missing spans let the dawn reach the floor. The surviving stone sail
  // and main arch mouldings have the same profile viewed from either aisle.
  rib(k,8,9.4,.23,6,8,-17,shadow,ashlar);
  for(const z of [-14,-6,6,14]){
    rib(k,7.59,9,.39,.74,8,z,stone,ashlar);
    rib(k,7.4,8.86,.19,.4,8,z,cut);
    rib(k,8.05,9.47,.13,.55,8,z,cut);
    k.cyl(0,16.86,z,.3,.45,bronze,'brass',8,1.54);
  }
  for(const z of [-10,10])for(const s of sides){
    k.at(0,0,z,s*Math.atan2(4,8),()=>rib(k,Math.hypot(8,4)-.19,9.06,.17,.29,7.97,0,cut));
  }
  for(const s of sides){
    for(const [z,r] of [[-10,4],[0,6],[10,4]])k.at(s*8,0,z,H,()=>{
      rib(k,r-.31,r*1.2,.42,.68,7.85,0,stone,ashlar);
      rib(k,r-.44,r*1.2-.14,.12,.82,7.85,0,cut);
    });
    for(const z of [-14,-6,6,14]){
      k.rod([s*11.78,5.82,z],[s*8,10,z],.56,stone,'cement',1,4,true);
      k.cyl(s*8,9.68,z,.46,3.36,stone,ashlar,8,.69);
      thorn(k,s*8,11.4,z,.6,2.88);
    }
  }
}

function column(ctx,pier,h,rnd){
  const {k}=ctx,s=pier?1:.77;
  for(const [y,v,r,c] of [[.14,.28,.81,shadow],[.42,.28,.72,stone],[.63,.14,.78,cut],
    [1,.64,.64,stone],[1.36,.18,.74,cut],[h-.39,.29,.64,shadow],[h-.185,.17,.72,cut],[h,.22,.81,stone]]){
    k.box(0,y,0,r*s*2,v,r*s*2,c,'cement');
  }
  const n=h-1.9;
  k.cyl(0,1.39+n/2,0,.56*s,n,stone,ashlar,12);
  for(let j=0;j<8;j++){
    const a=j*PI/4,x=s*.48*Math.sin(a),z=s*.48*Math.cos(a);
    k.cyl(x,1.4+n/2,z,s*.152,n,cut,'cement',7);
    k.cyl(x,h-.63,z,s*.165,.32,stone,'cement',7,1.54);
  }
  k.cyl(0,h*.64,0,.68*s,.14,shadow,'cement',12);
  candlebank(ctx,0,.026,s*.87,5,rnd);
  if(!pier)thorn(k,0,h+.14,0,.69,2.83);
}
function effigy(ctx,rnd){
  const {k}=ctx;
  for(const [y,w,h] of [[.15,2.15,.3],[.37,1.94,.14],[.9,1.7,1],[1.46,1.94,.21]])
    k.box(0,y,0,w,h,w,stone,ashlar);
  k.cyl(0,2.69,0,.72,2.27,stone,'cement',11,.61);
  for(let i=0;i<11;i++){
    const a=i*TAU/11,x=Math.sin(a),z=Math.cos(a);
    k.rod([x*.66,1.57,z*.66],[x*.32,3.81,z*.32],.117,cut,'cement',.35,5);
  }
  k.bulb(0,3.85,0,.62,.47,.42,stone,'cement');
  k.bulb(0,4.42,0,.36,.54,.36,stone,'cement',0,.33);
  k.bulb(0,4.39,.305,.232,.28,.135,shadow,'cement',0,.33);
  k.ring(0,4.5,-.19,.69,.047,bronze,'brass',0,0,0,32);
  for(const s of sides){
    const elbow=[s*.48,3.28,.32];
    k.rod([s*.41,3.93,0],elbow,.23,stone,'cement',.84);
    k.rod(elbow,[s*.08,3.66,.58],.23,cut,'cement',.48);
    k.bulb(s*.05,3.78,.55,.07,.18,.087,cut,'cement',0,-.25,s*.17);
    k.plane(s*.56,.8,.977,.93,1.57,0xadb78a,'orisonVine',0,0,PI);
  }
  candlebank(ctx,0,1.57,.74,8,rnd);
}

// Split trunk of the burned yew. Tapered limbs twist out from a common
// crown above head height. The roots stay within the marked footprint.
function yew(k,rnd){
  k.shade(0,.019,0,10,9);
  const bark=0x49382c;
  function bough(pos,r,a,h,v,n){
    const mid=[pos[0]+Math.sin(a)*h*.63,pos[1]+v*.29,pos[2]+Math.cos(a)*h*.63];
    const end=[mid[0]+Math.sin(a+.44)*h*.49,mid[1]+v*.71,mid[2]+Math.cos(a+.44)*h*.49];
    k.rod(pos,mid,r,bark,'bark',.8,7);
    k.rod(mid,end,r*.84,bark,'bark',n?.62:.05,7);
    if(!n)return;
    bough(end,r*.52,a-.8+rnd()*.7,h*.61,v*(.34+.52*rnd()),n-1);
    bough(mid,r*.45,a+.51+rnd()*.9,h*(.38+.51*rnd()),v*.69,n-1);
  }
  for(let i=0;i<10;i++){
    const a=i*TAU/10,rx=Math.sin(a),rz=Math.cos(a);
    const q=[.51*rx,.82,.51*rz],tip=[Math.sin(a+.73)*.47,3.27+rnd()*1.19,Math.cos(a+.73)*.47];
    k.rod([1.18*rx,.02,1.18*rz],q,.12,bark,'bark',4,7);
    k.rod(q,tip,.48,bark,'bark',.87,8);
    bough(tip,.43,a,1.3+1.1*rnd(),1.37+2.14*rnd(),3);
  }
}

function props(ctx,rnd){
  const {a,k,light}=ctx;
  for(const b of a.props){
    const {x,z,w,d,h,detail:kind}=b,s=Math.sign(x);
    const yaw=kind==='ruin'&&w<d?H:kind==='effigy'||kind==='arcade'?-H*s:0;
    k.shade(x,.025,z,w+1.1,d+1.1,true);
    k.at(x,0,z,yaw,()=>{
      if(kind==='pier'||kind==='arcade'){
        column(ctx,kind==='pier',h,rnd);
        if(kind==='pier'){
          banner(k,0,h-.11,.88,1.18,3.69);
          lamp(ctx,-s*.81,2.55,0);
        }else if(b.skin){
          k.at(3,0,0,0,()=>{
            if(s<0&&b.skin===3){
              for(const j of sides)for(let i=0;i<(j<0?3:5);i++)
                k.box(j*(2.82-.054*i*i),6+i*.42,0,.53,.48,.71,stone,ashlar,0,0,j*i*.19);
              return;
            }
            rib(k,2.73,3.4,.32,.73,5.98,0,stone,ashlar);
            rib(k,2.6,3.25,.13,.78,5.98,0,cut);
            if(s>0){
              k.ring(0,7.94,0,1.02,.13,stone,'cement',0,0,0,24);
              for(const j of sides){
                k.plane(0,7.94,0,2.03,2.03,white,'orison',j<0?PI:0);
                k.at(j*1.32,0,0,0,()=>rib(k,1.25,1.61,.13,.29,5.94,0));
              }
              k.cyl(0,5.79,0,.033,.34,brass,'brass',8,5.7);
              light.lamp(0,3,-1.8,4.1,0xffd99c,1.81);
              k.plane(0,.03,1.94,3.16,4.12,white,'reflection',0,-H);
            }else if(b.skin===1){
              k.rod([0,9.3,0],[0,7.67,0],.043,iron);
              banner(k,0,7.67,0,2.13,4.26);
            }
            k.plane(-2.95,4.79,.68,1.49,2.83,white,'orisonVine',0,0,PI);
          });
        }
      }
      if(kind==='pew'){
        k.box(0,.49,0,w,.13,d,timber,'wood');
        k.box(0,.79,.34,w,.57,.13,timber,'wood',0,.1);
        k.box(0,1.04,.36,w,.084,.19,0x4b2517,'wood');
        k.box(0,.6,-.06,w-.26,.14,.61,wine,'leather');
        for(const j of sides){
          k.box(j*(w-.18)/2,.4,0,.18,.8,d,timber,'wood');
          k.box(j*(w-.18)/2,.79,-.09,.23,.09,.84,0x4b2517,'wood');
          k.cyl(j*(w-.18)/2,.94,-.33,.085,.22,bronze,'brass',6,.18);
        }
      }
      if(kind==='censer'){
        k.cyl(0,.12,0,.85,.24,shadow,'cement',8);
        k.cyl(0,.4,0,.65,.36,stone,'marble',8,.86);
        k.cyl(0,.62,0,.62,.1,brass,'brass',12);
        k.cyl(0,.89,0,.46,.52,iron,'iron',24,1.56);
        k.cyl(0,1.15,0,.73,.073,bronze,'brass',24);
        k.ring(0,1.21,0,.69,.064,brass,'brass',0,H,0,24);
        k.cyl(0,1.196,0,.65,.025,ash,'mulch',24);
        for(let j=0;j<8;j++)k.at(0,0,0,TAU*j/8,()=>{
          k.rod([0,.61,.51],[0,1.36,.79],.071,bronze,'brass',.46,6);
          k.bulb(0,1.2,.36,.13,.041,.09,j%3?ash:0x962904,j%3?'cement':'glow',j,0,0,6);
        });
        light.lamp(0,1.52,0,3.91,0xff922d,1.64);
      }
      if(kind==='rope'){
        k.cyl(0,h*.5,0,.048,h,0xcab792,'clapboard',8);
        k.cyl(0,1.29,0,.093,.84,wine,'leather',10);
        for(const y of [.89,1.26,1.67])k.cyl(0,y,0,.101,.045,brass,'brass',8);
        k.cyl(0,.17,0,.21,.31,bronze,'brass',10,.55);
        light.lamp(0,2.9,0,5.58,0xffbf55,3.16);
      }
      if(kind==='ruin'){
        const span=Math.max(d,w);
        k.box(0,.51,0,span,1.02,.97,shadow,ashlar);
        const n=Math.ceil(span);
        for(let i=0;i<n;i++){
          const u=span*((i+.5)/n-.5),hh=.29+.2*rnd();
          k.box(u,1+hh/2,0,span/n-.03,hh,1,stone,ashlar,rnd()*.09);
          k.plane(u,1.01+hh,0,span/n,1.07,0xadb78a,'orisonVine',0,-H);
          if(i%2===0)k.plane(u,.4+hh,.56,1.2,1.21,0xadb78a,'orisonVine',0,0,PI);
        }
      }
      if(kind==='effigy')effigy(ctx,rnd);
      if(kind==='yew')yew(k,rnd);
      if(kind==='cypress'){
        k.cyl(0,2.4,0,.32,4.8,0x685443,'bark',8,.45);
        const top=6.88+3*rnd();
        for(let i=0;i<6;i++){
          const a=TAU*i/6,r=.25+rnd()*.19;
          k.bulb(r*Math.sin(a),top*.53,r*Math.cos(a),.52,top*(.29+.11*rnd()),.58,0x344831,'turf',a,.04,0,7);
          k.plane(0,top*.53,0,2.48,top*.91,0x658b57,'leaf',a);
        }
        k.bulb(0,top*.61,0,.69,top*.4,.69,0x384d37,'turf',0,.039,0,7);
      }
      if(kind==='crate'){
        k.box(0,h/2,0,w,h,d,0x885733,'clapboard');
        for(const j of sides){
          k.box(j*.72,h/2,0,.113,h+.017,d+.018,iron,'trim');
          k.box(0,.67,j*d*.5,w*.73,.109,.043,0x997556,'wood',0,0,j*.52);
        }
      }
      if(!['pew','rope','censer','crate'].includes(kind))for(let i=0;i<8;i++){
        const u=(rnd()-.5)*(yaw?d:w)*1.6,v=(i%2?1:-1)*((yaw?w:d)*.5+rnd()*.63);
        k.box(u,.041,v,.08+.26*rnd(),.08+.12*rnd(),.11+.14*rnd(),rnd()<.56?shadow:stone,'cement',rnd()*PI,.19);
        if(i%3===0)k.plane(u,.13,v,.83,.65,0x9c9e69,'shoot',rnd()*PI);
      }
    });
  }

  // Hanging lamps follow each clear line of approach to a brazier,
  // from the peak of the transept arch to the arcade in its court.
  for(const s of sides){
    let last;
    for(let i=0;i<=14;i++){
      const f=i/14,y=9.91-3.74*f-3.08*Math.sin(PI*f);
      const x=(11.75+22.25*f)*s,z=8*s*f;
      const q=[x,y,z];
      if(last)k.rod(last,q,.041,iron,'trim',1,5);
      last=q;
      if(i%2===1){
        k.rod(q,[x,y-.51,z],.027,iron);
        lamp(ctx,x,y-.91,z,.89);
      }
    }
  }
}

function tower(k,h,ruined){
  k.box(0,h/2,0,8.8,h,8.8,shadow,ashlar);
  for(let i=0;i<4;i++)k.at(0,0,0,i*H,()=>{
    k.box(-3.98,h/2,4.1,1.34,h+1,1.68,stone,ashlar);
    for(const y of [h*.35,h-9,h])k.box(0,y,4.36,9.56,.47,.88,cut,'cement');
    for(const s of sides)tracery(k,s*1.37,h-8,4.43,1.87,7);
    if(!ruined||i%2)thorn(k,-4,h+.45,4.11,1.01,6.5);
  });
  if(ruined){
    for(let j=-2;j<=2;j++)k.box(0,h+.63,j*1.99,8.92,1.44,1,stone,ashlar);
  }else{
    k.cyl(0,h+1.82,0,6.5,3.58,slate,'slate',4,.62,PI/4);
    thorn(k,0,h+3.6,0,3.9,h*.66);
  }
}
function boundary({a,k,light},rnd){
  const gates=entrances(a).gates;
  for(const g of gates)k.at(g.x,0,g.z,Math.atan2(g.dx,g.dz),()=>{
    for(const s of sides){
      k.box(s*2.49,2.38,-.23,.84,4.76,1.26,stone,ashlar);
      k.box(s*2.49,4.73,-.23,1.06,.28,1.54,cut,'cement');
      k.box(s*1.25,3.45,0,.21,.21,.21,0xec471e,'glow');
      k.rod([s*1.25,3.59,0],[s*1.25,5.08,0],.052,iron);
      k.box(s*2.4,1.88,-3,.67,3.76,5,shadow,ashlar);
    }
    rib(k,2.07,2.83,.45,1.04,3.14,-.23,stone,ashlar);
    k.box(0,4.05,0,3.78,.55,.19,iron,'trim');
    k.sign(g.name.toUpperCase(),0,4.05,.102,3.68,.47,'#352330','#ffdaa3','serif');
    k.box(0,2.2,-6.87,5.47,4.4,.2,0x21222a,'trim');
    k.box(0,3.95,-3.72,5.47,.36,6.16,shadow,ashlar);
    k.plane(0,-.027,-3.26,5.48,6.84,shadow,ashlar,0,-H);
    light.lamp(0,3,.54,4.3,honey,1.7);
  });
  for(let i=0;i<4;i++){
    const sx=Math.round(Math.sin(i*H)),sz=Math.round(Math.cos(i*H));
    const stops=gates.filter(g=>g.dx===sx&&g.dz===sz).map(g=>g.x*sz-g.z*sx).sort((a,b)=>a-b);
    k.at(0,0,0,i*H,()=>{
      let lo=-51.4;
      for(const stop of [...stops,53.85]){
        const hi=stop-2.45,w=hi-lo;
        k.box(lo+w*.5,.57,-51.4,w,1.21,.78,shadow,ashlar);
        k.box(lo+w*.5,1.18,-51.4,w,.19,.93,cut,'cement');
        for(let u=lo+1;u<hi-.48;u+=2.75){
          if(rnd()<.34)continue;
          k.box(u,1.53,-51.4,1.19,.6,.71,stone,ashlar);
          k.plane(u,.62,-50.91,1.74,1.35,0xadb78a,'orisonVine',0,0,PI);
        }
        lo=stop+2.45;
      }
    });
  }
  k.flush('Gatehouses');
}

// The abbey occupies a single isolated rock. Leave views of open sky
// between the basalt stacks, and lower the far crags below the parapet.
function skyline(k,rnd){
  const g=new T.IcosahedronGeometry(1,0);
  for(const [x,z,y,h,turret] of [[-31,-69,6,28,1],[-51,-79,3,18,2],[36,-69,-6,24,0],
    [68,-39,8,21,2],[72,18,-1,27,1],[80,55,14,22,0],[21,74,-4,23,2],
    [-9,84,5,27,1],[-69,38,7,31,1],[-74,-18,10,29,0],[-61,-63,-9,12,0]]){
    k.at(x,y,z,rnd()*.51,()=>{
      k.cyl(0,-22,0,9,44,slate,'cement',9,.94);
      for(let j=0;j<19;j++){
        const a=TAU*j/19,w=3+6*rnd(),v=15+22*rnd();
        k.put(g,7*Math.cos(a),-v*.86-(turret?4:1)+rnd()*(turret?4:22),7*Math.sin(a),
          w,v,w*.8,j%2?slate:shadow,'cement',a,rnd()*.21,.12);
      }
      if(turret)tower(k,h,turret===2);
      for(let i=0;i<10;i++){
        const a=TAU*i/10,v=3+6*rnd();
        k.cyl(7*Math.cos(a),v/2-.2,7*Math.sin(a),v*.145,v,0x253936,'turf',6,0);
      }
    });
  }
  for(let i=0;i<54;i++){
    const a=i*TAU/54,d=102+rnd()*25;
    k.put(g,Math.cos(a)*d,-38,Math.sin(a)*d,13+rnd()*25,29+43*rnd(),17,slate,'cement',a);
  }
  k.flush('The high cliffs',false);
}

function bell({k,scene,light}){
  const x=-5,y=7.49;
  // Oak corbels and twin longitudinal braces carry a horizontal
  // axle. The rope on the axle end stays clear of the swinging lip.
  k.box(-8,y+.09,0,.67,.7,12,timber,'wood');
  k.box(-5.43,y+.82,0,6.24,.65,.67,timber,'wood');
  for(const s of sides){
    k.rod([-8,6.1,s*5.74],[-2.92,y+.92,0],.42,timber,'wood',1,4,true);
    k.rod([-8,7.8,s*3.5],[-3.91,y+.93,0],.31,timber,'wood',1,4,true);
    k.box(x+s*1.88,y+.34,0,.26,1.52,.83,iron,'iron');
    k.cyl(x+s*1.88,y,0,.34,.42,bronze,'brass',16,1,0,0,H);
  }
  k.cyl(x,y,0,.15,4.63,iron,'trim',16,1,0,0,H);
  light.lamp(-5.84,5.43,1.83,3.47,0xffbd64,1.97);
  k.flush('Bell loft');

  const swing=new T.Group();
  swing.name='Saint Orison';swing.position.set(x,y,0);
  // Flush the sculpted fittings together, then pivot the batch as
  // one casting. World-space vertex positions retain the baked light.
  const first=scene.children.length;
  k.at(x,y,0,0,()=>{
    const profile=[
      [1.55,-3.23],[1.72,-3.22],[1.75,-3.11],[1.71,-3.03],
      [1.59,-2.98],[1.43,-2.88],[1.26,-2.68],[1.15,-2.48],[1.04,-2.13],
      [.97,-1.69],[.946,-1.17],[.907,-.94],[.798,-.81],[.64,-.72],[.19,-.68],
      [.16,-.84],[.6,-.87],[.72,-.96],[.8,-1.16],[.84,-1.69],
      [.9,-2.13],[1.02,-2.51],[1.26,-2.94],[1.55,-3.23]
    ];
    const shell=new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),48);
    const patina=[];
    for(let j=0;j<shell.attributes.position.count;j++){
      const i=j%profile.length;
      const occlusion=i>14?.062+(i-14)*.021:i===3||i===6||i===11?.29:.52;
      patina.push(occlusion,occlusion,occlusion);
    }
    shell.setAttribute('color',new T.Float32BufferAttribute(patina,3));
    k.put(shell,0,0,0,1,1,1,bronze,'brass');
    k.box(0,-.07,0,3.42,.62,.51,timber,'wood');
    for(const u of [-.6,-.21,.21,.6]){
      k.ring(u,-.61,0,.183,.062,brass,'brass',H);
      k.box(u,-.085,0,.134,.74,.57,iron,'trim');
    }
    for(const [v,r] of [[3.1,1.74],[2.99,1.62],[2.53,1.18],[2.45,1.14],[1.47,.96],[1.16,.95],[1.08,.93]])
      k.ring(0,-v,0,r,.026,brass,'brass',0,H,0,40);
    for(let i=0;i<32;i++)k.at(0,0,0,i*PI/16,()=>{
      k.box(0,-1.308,.96,.093,.094,.044,brass,'brass',0,0,PI/4);
      if(i%8)return;
      k.rod([0,-2.32,1.12],[0,-1.57,.99],.047,brass,'brass');
      k.box(0,-1.78,1.004,.46,.065,.053,brass,'brass');
      k.ring(0,-1.78,1.016,.16,.023,brass,'brass');
    });
  });
  k.flush('Orison bronze');
  for(const mesh of scene.children.slice(first)){
    mesh.position.set(-x,-y,0);swing.add(mesh);
  }
  scene.add(swing);
  const clapper=new T.Group(),metal=new T.MeshStandardMaterial({color:iron,roughness:.46});
  const stalk=new T.Mesh(new T.CylinderGeometry(.069,.081,2.58,10),metal);
  stalk.position.y=-1.29;
  const ball=new T.Mesh(new T.SphereGeometry(.238,16,10),metal);
  ball.position.y=-2.39;
  clapper.add(stalk,ball);clapper.position.y=-.69;swing.add(clapper);
  return (state,steady)=>{
    const site=state.operation?.site;
    const e=site?.stage==='peal'?Math.max(0,Math.min(6,state.age-site.at)):0;
    const amplitude=(steady?.25:1)*(1-e/6);
    swing.rotation.x=.73*amplitude*Math.sin(e*3.74);
    clapper.rotation.x=-.51*amplitude*Math.sin(e*3.94);
  };
}

function cinders(scene,rnd){
  const n=366,g=new T.BufferGeometry(),colors=[],p=new Float32Array(n*3);
  for(let i=0;i<n;i++){
    p[3*i]=58*rnd()-29;p[3*i+1]=13*rnd();p[3*i+2]=43*rnd()-21;
    const c=new T.Color(i%4?0xcac1ab:honey).multiplyScalar(.88+rnd());
    colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const dust=new T.Points(g,new T.PointsMaterial({size:.034,vertexColors:true,transparent:true,opacity:.71,depthWrite:false}));
  dust.name='Airborne ash';scene.add(dust);
  return (t,dt,steady)=>{
    if(steady)return;
    dust.position.x=.73*Math.sin(t*.44);
    for(let i=1;i<p.length;i+=3)p[i]=(p[i]+13+dt*(i%4===1?.55:-.29))%13;
    g.attributes.position.needsUpdate=true;
  };
}

export function abbeyArt(ctx){
  const {a,k,scene,materials}=ctx,rnd=seed(197342);
  finishes(materials);
  floor(ctx);
  boundary(ctx,rnd);
  skyline(k,rnd);
  gallery(ctx,rnd);
  vaults(k);
  props(ctx,rnd);
  k.flush(a.name);
  const chime=bell(ctx),ashfall=cinders(scene,rnd);
  return (t,dt,mode,cam,p,state,ctrl)=>{
    chime(state,ctrl.steady);
    ashfall(t,dt,ctrl.steady);
  };
}

// Keep the windows, stair landings, ladders and walkable roof free.
// All of this trim is flushed with its destructible two-storey block.
export function abbeyFront(ctx,h){
  const {k}=ctx;
  const ladder=ctx.a.roofs[h.index].access.find(l=>l.dx===-h.sx);
  const u=ladder?(ladder.z-h.z)*h.sx:Infinity;
  const half=h.d/2+.13,w=Math.max(5,h.name.length*.57);
  const nameX=Math.abs(u)<w/2+1?u-Math.sign(u||1)*(w/2+1):0;
  const bays=ladder?[[-half,u-.89],[u+.89,half]]:[[-half,half]];
  k.at(h.x-h.sx*h.w/2,0,h.z,-h.sx*H,()=>{
    for(const y of [3.64,7.58])for(const [l,r] of bays){
      k.box((l+r)/2,y,.11,r-l,.31,.43,shadow,ashlar);
      k.box((l+r)/2,y+.17,.19,r-l+.16,.14,.56,cut,'cement');
    }
    for(const s of sides){
      const u=s*(h.d/2-.5);
      k.box(u,3.9,.09,.68,7.8,.57,stone,ashlar);
      k.cyl(u,7.81,.33,.47,.51,cut,'cement',8);
      thorn(k,u,8,.33,.51,2.67);
      banner(k,s*h.d*.245,7.44,.51,1.03,2.87);
      lamp(ctx,u,3.02,.68,.84);
      k.plane(u,6.05,.4,1.64,3.06,0xadb78a,'orisonVine',0,0,PI);
    }
    k.box(nameX,7.64,.44,w+.22,.95,.23,shadow,'cement');
    k.sign(h.name.toUpperCase(),nameX,7.62,.567,w,.79,'#352330','#ffdd98','serif');
    k.plane(nameX,8.64,.38,1.51,1.51,white,'orison');
    k.ring(nameX,8.64,.38,.76,.115,stone,'cement',0,0,0,28);
  });
}
