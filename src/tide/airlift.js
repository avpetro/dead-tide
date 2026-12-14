// Single Blackpine rescue transport, carried sling and reversible winch.
// Local +Z points down the approach. Only the rotor groups and the cable
// move independently. The panel work is baked once per material.
import * as T from 'three';

const black=0x182227,under=0x252f31,body=0x667465,pale=0x97a18a,trim=0xaeb8ad,
  paint=0xdd6936,ivory=0xf0e2b6,glass=0x173646,sky=0x365868,ironGrey=0x86939a;
const H=Math.PI/2,sides=[-1,1],up=new T.Vector3(0,1,0);
const smooth=n=>n<=0?0:n>=1?1:n*n*(3-2*n);

function boom(add,a,b,r,c,end=r,n=7){
  const start=new T.Vector3(...a),v=new T.Vector3(...b).sub(start);
  const g=new T.CylinderGeometry(end,r,v.length(),n);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()));
  start.lerp(new T.Vector3(...b),.5);
  add(g,c,start.x,start.y,start.z);
}
// Indexed, flat-shaded panels with real depth on the fuselage, wraparound
// cockpit and swept tail. Quads are batched with the other rigid pieces.
function quad(add,c,a,b,d,e){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...d,...e],3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
  add(g,c);
}
function cabin(add,box,disc){
  // Height, beam and keel follow a tapered body with an elevated rear ramp.
  const stations=[[-3.91,.45,.65,.49],[-2.52,.14,1.27,1.08],[-1.95,0,1.4,1.24],
    [1.67,0,1.4,1.24],[2.47,.01,1.29,1.18],[3.51,-.363,1.116,.64],[3.964,-.52,.854,.406],[4.151,-.56,.491,.276]];
  const section=[[0,-1],[.71,-.97],[.98,-.61],[1,.43],[.79,.86],[.39,1],[0,1]];
  const colors=[under,0x4a574f,body,pale,body,under];
  for(const s of sides){
    const point=(i,j)=>{
      const [z,y,w,h]=stations[i],[x,v]=section[j];
      const sill=(j===3&&i>=4&&i<6)?.024:v;
      return [s*x*w,y+sill*h,z];
    };
    for(let i=0;i<stations.length-1;i++)for(let j=0;j<section.length-1;j++){
      const windscreen=i===4&&j>=3||i===3&&j===3||i===5&&j>=4;
      const a=point(i,j),b=point(i+1,j),d=point(i+1,j+1),e=point(i,j+1);
      quad(add,windscreen?(i===4&&j===4?sky:glass):colors[j],a,b,d,e);
      if(windscreen){
        if(j===3||j===4)boom(add,a,b,.038,black);
        if(i!==4||j===3)boom(add,b,d,.044,under);
        if(i===4&&j>3)boom(add,a,e,.042,black);
        if(j===5&&s>0)boom(add,d,e,.054,under);
      }
    }
    // Seal the rear ramp and the blunt lower nose, including the two
    // small warm-toned identification lights under the windscreen.
    for(const i of [0,stations.length-1]){
      const [z,y]=stations[i];
      for(let j=0;j<6;j+=2)quad(add,under,[0,y,z],point(i,j),point(i,j+1),point(i,j+2));
    }
    boom(add,[s*.59,-.491,3.94],[s*.59,-.491,4.139],.119,ironGrey,.096,9);
    box(0xffdfa0,s*.59,-.49,4.142,.133,.098,.035,true);
    if(s>0)for(let i=0;i<3;i++)box(black,0,-.446-i*.11,4.161,.658,.042,.036);
    // Two sliding rear doors with inset glass and recessed grab bars.
    box(under,s*1.387,-.024,-.54,.086,1.63,2.61);
    box(body,s*1.437,-.018,-.54,.046,1.55,2.51);
    for(const z of [-1.17,.077,1.49]){
      box(black,s*1.471,.24,z,.042,.686,1.01);
      box(glass,s*1.498,.24,z,.033,.57,.906);
      box(sky,s*1.516,.44,z,.012,.081,.885);
      box(ironGrey,s*1.474,-.238,z-.287,.044,.058,.23);
    }
    box(under,s*1.433,.704,-.506,.106,.088,3.79);
    box(paint,s*1.448,-.691,-.159,.067,.136,4.14);
    box(ivory,s*1.489,-.508,.168,.036,.364,.123);
    box(ivory,s*1.49,-.508,.168,.036,.121,.358);
    // Twin turbine fairings, intake lips, exhausts and hot-air louvers.
    const x=.694*s;
    boom(add,[x,1.19,-2.15],[x,1.34,1.37],.427,body,.491,12);
    boom(add,[x,1.34,1.36],[x,1.34,1.51],.5,trim,.47,12);
    boom(add,[x,1.34,1.5],[x,1.34,1.53],.403,black,.405,12);
    boom(add,[x,1.19,-2.1],[x,1.28,-2.74],.339,under,.27,10);
    for(let i=0;i<5;i++)box(under,s*1.149,1.325,-1.54+.178*i,.05,.28,.086);
    // Sponsons and landing gear frame the sling opening, visible from below.
    add(new T.SphereGeometry(1,10,6).scale(.43,.46,1.54),pale,s*1.42,-.784,-1.3);
    box(black,s*1.344,-1.206,-.43,.17,.115,2.76);
    for(const z of [-1.72,1.58]){
      const x=(z<0?1.713:.98)*s;
      boom(add,[s*.82,-.88,z+.26],[x,-1.547,z],.065,trim);
      boom(add,[s*1.16,-.79,z-.33],[x,-1.573,z],.073,under);
      add(new T.TorusGeometry(.229,.096,6,12).rotateY(H),black,x,-1.622,z);
      add(new T.CylinderGeometry(.169,.17,.156,9).rotateZ(H),ironGrey,x,-1.622,z);
    }
    box(s>0?0xff4736:0x62ff95,s*1.84,-.7,-1.28,.102,.105,.237,true);
    for(let i=0;i<4;i++)box(trim,s*.774,-1.22,-1.92+.7*i,.064,.052,.42);
    box(black,s*.446,-1.048,2.367,.446,.25,.42);
    box(0xffde86,s*.446,-1.162,2.438,.311,.067,.245,true);
  }
  // The underside has a broad white relief cross and caution paint around
  // the fairlead so the arriving silhouette is legible from the yard.
  for(const z of [-1.78,1.398])box(paint,0,-1.247,z,1.98,.036,.254);
  box(under,0,-1.24,0,.647,.138,1.09);
  disc(ironGrey,-1.33,.231,.125);
  for(const s of sides)box(ivory,s*.624,-1.247,-.267,.108,.025,1.36);
  box(ivory,0,-1.01,2.18,.804,.034,.195);
  box(ivory,0,-1.01,2.18,.199,.035,.759);
  // Transmission, hub and rotor mast.
  disc(body,1.247,.581,.61);
  disc(black,1.689,.457,.392);
  disc(trim,2.057,.109,.51);
  disc(pale,2.32,.303,.163);
  // Long tapered tail boom, visible bands and swept stabilizers.
  boom(add,[0,.46,-3.55],[0,1.02,-9.19],.601,body,.196,10);
  for(let i=0;i<3;i++){
    const z=-6.96-i*.334,y=.46-(z+3.55)*.099,r=.617+(z+3.55)*.072;
    boom(add,[0,y,z],[0,y+.024,z-.202],r,i===1?ivory:paint,r-.014,10);
  }
  boom(add,[0,.821,-8.64],[0,2.86,-9.399],.444,body,.182);
  for(const s of sides){
    const x=.115*s;
    quad(add,pale,[x,.83,-8.069],[x,2.903,-9.06],[x,2.956,-9.623],[x,.781,-9.413]);
    quad(add,paint,[x,2.936,-9.052],[x,3.179,-9.207],[x,3.179,-9.654],[x,2.941,-9.636]);
    quad(add,body,[0,.877,-7.803],[s*1.74,.994,-8.32],[s*1.74,1.073,-8.793],[0,1.006,-8.54]);
  }
  box(0xff4630,0,3.22,-9.391,.138,.111,.217,true);
  boom(add,[-.28,1.993,-9.074],[.48,1.993,-9.074],.102,ironGrey);
}
function rotor(prop,tail){
  const rotor=prop(tail?'tail rotor':'main rotor',(add,box,disc)=>{
    const r=tail?1.195:6.55,w=tail?.126:.327;
    disc(ironGrey,0,w*1.16,w*.48);
    for(let j=0;j<4;j++){
      const a=j*H;
      const blade=(lo,hi,width,c)=>{
        const v=(lo+hi)*r*.5;
        add(new T.BoxGeometry(width,w*.132,(hi-lo)*r).rotateZ(.083).rotateY(a),c,
          Math.sin(a)*v,0,Math.cos(a)*v);
      };
      blade(.04,.154,w*.43,trim);
      blade(.151,.911,w,under);
      blade(.91,.97,w,ivory);
      blade(.97,1,w,paint);
    }
  });
  return rotor;
}
let falloff;
function shadow(width,length){
  if(!falloff){
    const n=48,data=new Uint8Array(n*n*4);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const r=Math.hypot(2*(x+.5)/n-1,2*(y+.5)/n-1);
      data[(y*n+x)*4+3]=Math.round(255*(1-smooth(r)));
    }
    falloff=new T.DataTexture(data,n,n);
    falloff.magFilter=falloff.minFilter=T.LinearFilter;
    falloff.needsUpdate=true;
  }
  const plane=new T.Mesh(new T.PlaneGeometry(width,length).rotateX(-H),
    new T.MeshBasicMaterial({map:falloff,transparent:true,depthWrite:false}));
  plane.position.y=.042;
  return plane;
}
export function makeTransport(base,prop){
  const group=new T.Group(),vehicle=prop('rescue transport',cabin);
  group.name='Supply helicopter';group.add(vehicle);base.add(group);
  const main=rotor(prop,false),tail=rotor(prop,true);
  main.position.y=2.371;tail.position.set(.48,1.993,-9.074);
  group.add(main,tail);
  const airShadow=shadow(4.78,8.86),boxShadow=shadow(2.69,1.91);
  const cable=new T.Mesh(new T.CylinderGeometry(.027,.027,1,5),new T.MeshBasicMaterial({color:0x706650}));
  const sling=prop('sling',(add,box)=>{
    for(const s of sides)for(const k of sides)
      boom(add,[s*.67,.943,k*.451],[0,2.045,0],.029,paint,.029,4);
    box(trim,0,2.017,0,.121,.132,.123);
  });
  base.add(airShadow,boxShadow,cable,sling);
  const point=new T.Vector3(),diff=new T.Vector3();
  return (pose,load,q,steady)=>{
    group.visible=!!pose;
    airShadow.visible=cable.visible=sling.visible=false;
    boxShadow.visible=load.visible;
    load.position.set(0,.079,0);load.rotation.set(0,0,0);
    if(pose){
      const {elapsed:t,yaw,pitch,roll}=pose;
      group.position.set(pose.x-q.x,pose.y-q.floor,pose.z-q.z);
      group.rotation.set(steady?0:pitch,yaw,steady?0:roll,'YXZ');
      main.rotation.y=steady?.31:t*24.713;
      tail.rotation.set(steady?.32:-t*63.7,0,-H,'XYZ');
      const edge=Math.max(Math.abs(pose.x),Math.abs(pose.z));
      airShadow.visible=edge<9;
      if(airShadow.visible){
        airShadow.position.set(group.position.x,.041,group.position.z);
        airShadow.rotation.y=yaw;
        airShadow.material.opacity=.49*(1-smooth((edge-6)/3));
      }
      // Brake before lowering the pallet. Open the hook for the final
      // 47 cm of the descent, then immediately haul the line back aboard.
      const release=11.69,lower=smooth((t-7)/(release-7));
      const sway=steady?0:(1-lower)*.274*Math.sin(2.76*t);
      const free=Math.max(0,12-release)**2*4.905;
      if(t<12){
        load.position.set(group.position.x+sway,.079+(group.position.y-4.32-.079)*(1-lower)+
          free*lower-4.905*Math.max(0,t-release)**2,group.position.z-.44*sway);
        load.rotation.z=sway*.119;
      }else if(!steady&&t<12.48){
        load.position.y+=Math.abs(Math.sin((t-12)*12.7))*.114*Math.exp((12-t)*9);
      }
      if(t<12){
        sling.visible=true;
        sling.position.copy(load.position);
        sling.rotation.copy(load.rotation);
        sling.scale.y=1-.51*smooth((t-release)/.31);
        sling.position.y+=.94*(1-sling.scale.y);
      }
      if(t<13.14){
        const retraction=smooth((t-release)/1.45);
        point.set(0,-1.359,0).applyQuaternion(group.quaternion).add(group.position);
        if(t<release)diff.set(0,2.045,0).applyQuaternion(sling.quaternion).add(load.position);
        else diff.set(0,free+.079+2.045,0);
        diff.sub(point).multiplyScalar(1-retraction);
        cable.visible=true;
        cable.position.copy(point).addScaledVector(diff,.5);
        cable.scale.y=diff.length();
        cable.quaternion.setFromUnitVectors(up,diff.normalize());
      }
    }
    if(load.visible){
      boxShadow.visible=load.position.y<4.5;
      boxShadow.position.set(load.position.x,.044,load.position.z);
      boxShadow.material.opacity=.79*(1-smooth(load.position.y/4.5));
    }
  };
}
