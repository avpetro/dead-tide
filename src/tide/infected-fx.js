import {aimHeight} from 'tide/moat.js';
import * as T from 'three';
import {blisterRadius} from 'tide/shared.js';
import {createChorus} from 'tide/chorus.js';
import {playInfected,sound} from 'tide/audio.js';
import {halo} from 'tide/yard.js';
import {createBile} from 'tide/bile.js';

const {PI,sin,cos,min,max,sqrt}=Math,TAU=2*PI;
const tint={quill:0xdf76ff,canker:0xc7ff42,bloom:0xff793d,breaker:0xff6522,brood:0xc1e64d,maw:0xff2354,wretch:0xc2faff,blister:0xe9fc56,reel:0xe98eff,skitter:0xff5239};
export function ruptureColor(strain){return tint[strain]||tint.breaker}

// All the moving marks on the pavement share one vertex buffer and draw.
// Depth testing keeps a warning on the right level in multistorey spaces.
function warningMesh(root){
  const geo=new T.BufferGeometry(),n=4096;
  const xyz=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(4*n),4).setUsage(T.DynamicDrawUsage);
  const indices=[];
  for(let i=0;i<n;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgba);geo.setIndex(indices);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,
    vertexColors:true,side:T.DoubleSide,forceSinglePass:true,toneMapped:false}));
  root.add(mesh);mesh.frustumCulled=mesh.visible=false;mesh.renderOrder=7;
  const color=new T.Color();
  let cursor=0;
  function segment(ax,az,bx,bz,y,width,hex,opacity){
    if(cursor+4>n)return;
    const dx=bx-ax,dz=bz-az,k=width*.5/sqrt(dx*dx+dz*dz+.000001),u=dz*k,v=-dx*k;
    xyz.setXYZ(cursor,ax+u,y,az+v);xyz.setXYZ(cursor+1,bx+u,y,bz+v);
    xyz.setXYZ(cursor+2,bx-u,y,bz-v);xyz.setXYZ(cursor+3,ax-u,y,az-v);
    color.setHex(hex);
    for(let i=0;i<4;i++)rgba.setXYZW(cursor++,color.r,color.g,color.b,opacity);
  }
  function circle(x,y,z,radius,width,hex,opacity,broken=false){
    const count=radius>5?84:radius>2?60:32;
    for(let i=0;i<count;i++){
      if(broken&&!(i%4))continue;
      const a=i*TAU/count,b=(i+1)*TAU/count;
      segment(x+sin(a)*radius,z+cos(a)*radius,x+sin(b)*radius,z+cos(b)*radius,y,width,hex,opacity);
    }
  }
  function finish(){
    mesh.visible=cursor>0;
    if(cursor){
      geo.setDrawRange(0,cursor*1.5);
      for(const attr of [xyz,rgba]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,cursor*attr.itemSize);attr.needsUpdate=true;
      }
    }
    cursor=0;
  }
  return {segment,circle,finish};
}

export function createInfectedFX(){
  const root=new T.Group(),bile=createBile(root),marks=warningMesh(root),chorus=createChorus(playInfected),splashes=[],glows=[];
  // Model a flexing wet tendon as overlapping tapered sections with a
  // narrower luminous vein. The same instances carry burst debris.
  const geometry=new T.SphereGeometry(1,9,6);
  geometry.rotateX(PI*.5);
  const normal=geometry.getAttribute('normal'),shade=new T.BufferAttribute(new Float32Array(normal.count*3),3);
  for(let i=0;i<normal.count;i++){
    const x=normal.getX(i),y=normal.getY(i),z=normal.getZ(i);
    const v=.56+.3*y+.19*x+1.32*max(0,y*.866+x*.5)**24;
    const width=1+.14*z+.13*cos(11*x*y);
    geometry.attributes.position.setXYZ(i,x*width,y*width,z);
    shade.setXYZ(i,v,v,v);
  }
  geometry.setAttribute('color',shade);
  const cells=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),640);
  cells.frustumCulled=cells.visible=false;
  cells.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(cells);
  const pivot=new T.Object3D(),axis=new T.Vector3(0,0,1),direction=new T.Vector3(),dye=new T.Color();
  let nextGlow=0;
  function glow(x,y,z,size,color,opacity){
    if(nextGlow>=10)return;
    let g=glows[nextGlow++];
    if(!g){g=halo(color,size);glows.push(g);root.add(g)}
    g.position.set(x,y,z);g.scale.setScalar(size);
    g.material.color.setHex(color);g.material.opacity=opacity;g.visible=true;
  }
  function cell(x,y,z,rx,ry,rz,hex,dx=0,dy=0,dz=1){
    if(cells.count>=cells.instanceMatrix.count)return;
    pivot.position.set(x,y,z);pivot.scale.set(rx,ry,rz);
    pivot.quaternion.setFromUnitVectors(axis,direction.set(dx,dy,dz).normalize());
    pivot.updateMatrix();cells.setMatrixAt(cells.count,pivot.matrix);
    cells.setColorAt(cells.count++,dye.setHex(hex));
  }
  function link(ax,ay,az,bx,by,bz,r,hex){
    const x=bx-ax,y=by-ay,z=bz-az;
    cell(ax+x*.5,ay+y*.5,az+z*.5,r,r,.82*sqrt(x*x+y*y+z*z)+r*.35,hex,x,y,z);
  }
  // Track the animated collar on visible Reels. Offscreen attackers do
  // not need a skinned mesh for their tether to cross the player's view.
  const socket=new T.Vector3();
  function locate(e,actor){
    if(actor?.root.visible){
      const joint=actor.siphon??=actor.root.getObjectByName('siphon');
      if(joint)return joint.localToWorld(socket.set(0,0,.058));
    }
    return socket.set(e.x+.39*sin(e.yaw),(e.floor||0)+aimHeight(e,1.45),e.z+.39*cos(e.yaw));
  }
  function tether(p,t,x,y,z){
    const endY=(p.floor||0)+(p.y||0)+1.01-.47*(p.crouch||0);
    const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)||.001;
    const nx=dz/d,nz=-dx/d;
    const count=min(52,15+Math.ceil(d*3.7));
    let px=x,py=y,pz=z,vx=x,vy=y,vz=z;
    for(let i=1;i<=count;i++){
      const u=i/count,m=sin(u*PI),twist=u*d*4.7+t*9;
      const bend=m*.071*sin(u*8+t*15),a=x+dx*u+nx*bend,b=y+(endY-y)*u+m*(-.088+.044*cos(t*14-u*11)),c=z+dz*u+nz*bend;
      const r=.055+.01*cos(1.4*twist)+.061*(1-u)**9;
      link(px,py,pz,a,b,c,r,i%3===0?0x9c213a:0x791025);
      const l=a+nx*r*sin(twist),h=b+r*cos(twist),k=c+nz*r*sin(twist);
      link(vx,vy,vz,l,h,k,.016,i%4?0xea4166:0xe78390);
      if(i%5===1){
        const sx=nx*sin(twist),sy=cos(twist),sz=nz*sin(twist);
        link(l,h,k,l+sx*.069,h+sy*.069,k+sz*.069,.024,0xb16455);
        link(l+sx*.069,h+sy*.069,k+sz*.069,l+sx*.116-.06*dx/d,h+sy*.116,k+sz*.116-.06*dz/d,.013,0xebcab5);
      }
      px=a;py=b;pz=c;vx=l;vy=h;vz=k;
    }
    glow(x,y,z,.92,tint.reel,.49);
  }
  // Both lunges commit to a heading. Keep the cue on that heading even
  // if the targeted player has already sidestepped.
  function lane(e,y,wind,t,actor,prey){
    const cast=e.act==='cast',facing=e.yaw||0,dx=sin(facing),dz=cos(facing);
    const range=min(38,max(.9,e.aimRange||5)),color=tint[e.kind];
    const x=e.x+dx*range,z=e.z+dz*range;
    const width=cast?.045:.048;
    // A roof cast marks the projected lane on the victim's level. The
    // uncoiling tip points downhill, even when the attacker is off screen.
    if(cast&&prey)y=(prey.floor||0)+.056;
    marks.segment(e.x,e.z,x,z,y,width,color,.36);
    marks.segment(e.x,e.z,e.x+dx*range*wind,e.z+dz*range*wind,y+.006,width*1.54,color,.95);
    if(cast)marks.circle(x,y,z,1.21,.047,color,.56+.42*wind,true);
    if(!cast){
      marks.circle(x,y,z,1.28,.042,color,.8,true);
      marks.circle(x,y,z,.88-.62*wind,.036,color,.7);
      for(let i=0;i<3;i++){
        const m=(i+.42)*range/3,ox=e.x+dx*m,oz=e.z+dz*m;
        for(const side of [-1,1])marks.segment(ox-dx*.22+dz*side*.2,oz-dz*.22-dx*side*.2,ox,oz,y,.055,color,.78);
      }
    }
    const pos=cast?locate(e,actor):socket.set(e.x+dx*.39,y+aimHeight(e,.82),e.z+dz*.39);
    const cx=pos.x,cy=pos.y,cz=pos.z;
    glow(cx,cy,cz,.62+wind*.76,color,.53+.45*wind);
    if(cast){
      // The barb uncoils from the chest. The live tether is only drawn
      // once the simulation actually confirms a grab.
      const up=y+1.01-cy,length=Math.hypot(up,range),run=.68*range/length;
      let ax=cx,ay=cy,az=cz;
      for(let i=1;i<=13;i++){
        const u=i/13,spin=t*11+u*8,r=.156*sin(u*PI);
        const a=cx+dx*run*u+dz*r*cos(spin),b=cy+.68*up/length*u+r*sin(spin),c=cz+dz*run*u-dx*r*cos(spin);
        link(ax,ay,az,a,b,c,.036+.03*(1-u),i>11?0xffbdd6:0xb51d54);
        ax=a;ay=b;az=c;
      }
    }
  }
  // Render from the live trajectory so joining late or recovering a room
  // never replays a launch. A grounded warning stays on the targeted floor.
  function volley(q,t,actor,motion){
    if(t>=q.impact)return;
    const color=q.wide?tint.bloom:tint.canker,radius=q.wide?3.4:1.8;
    const y=q.ty-1+.055,flight=q.impact-q.release,windup=q.wide?1.9:1.55;
    const left=min(1,(q.impact-t)/(windup+flight));
    marks.circle(q.tx,y,q.tz,radius,.085,color,.93,true);
    marks.circle(q.tx,y+.003,q.tz,max(.09,radius*left),.055,color,.84);
    if(t<q.release){
      const power=max(0,1-(q.release-t)/windup);
      if(actor?.root.visible){
        const gland=actor.gland??=actor.root.getObjectByName('gland');
        if(gland){
          // Attach the glow to the animated sac rather than a map position.
          const pos=gland.localToWorld(socket.set(-.065,.085,.178));
          glow(pos.x,pos.y,pos.z,.75+power*.92,color,.46+.46*power);
        }
      }
      return;
    }
    // A wet, asymmetric core with droplets breaking away along the tangent.
    const u=(t-q.release)/flight,dx=q.tx-q.x,dz=q.tz-q.z,dy=q.ty-q.y;
    const x=q.x+u*dx,z=q.z+u*dz,h=q.y+u*dy+4*q.arc*u*(1-u);
    const vy=dy+4*q.arc*(1-2*u),r=q.wide?.235:.165;
    cell(x,h,z,r,r*.91,r*1.22,color,dx,vy,dz);
    glow(x,h,z,r*9,color,motion?.84:.49);
    for(let i=1;i<=(motion?14:4);i++){
      const v=u-.009*i;
      if(v<0)break;
      const angle=2.4*i+u*11,offset=r*(.65+.92*(i/14)**2);
      const size=r*(.56-.029*i);
      const a=q.x+dx*v+offset*cos(angle),c=q.z+dz*v+offset*sin(angle);
      const b=q.y+dy*v+4*q.arc*v*(1-v)+offset*sin(1.7*angle)-.002*i*i;
      cell(a,b,c,size,size,size*1.65,i%3?color:q.wide?0xa43b1e:0x789522,dx,vy,dz);
    }
  }
  function event(ev,p){
    const acid=ev.type==='acid'&&ev.action==='impact';
    if(ev.type==='acid'&&ev.action!=='cancel'){
      const pos=acid?{x:ev.tx,z:ev.tz,floor:ev.ty-1}:{x:ev.x,z:ev.z,floor:ev.y-1.52};
      playInfected({...pos,kind:'canker',prey:ev.prey},p,ev.action);
    }
    if(!acid&&ev.type!=='horror'&&ev.type!=='windup'&&ev.type!=='shock')return;
    const act=ev.type==='horror'?ev.act:ev.type;
    if(!acid)chorus.event(ev,p);
    if(!acid&&act!=='burst'&&act!=='rage'&&act!=='shock')return;
    if(splashes.length>=6)splashes.shift();
    const burst=act==='burst',cry=act==='rage';
    if(burst)bile.burst(ev);
    const cloud=acid?
      {x:ev.tx,y:ev.ty-1,z:ev.tz,color:ev.wide?tint.bloom:tint.canker,radius:ev.wide?3.4:1.8,age:0,drops:[]}:
      {x:ev.x,y:ev.floor||0,z:ev.z,color:tint[ev.strain||ev.kind]||tint.breaker,burst,cry,age:0,drops:[]};
    for(let i=0;i<(burst?97:cry?19:44);i++){
      const a=Math.random()*TAU,speed=1+Math.random()*(burst?12:acid?cloud.radius:6);
      const hex=burst?[0x7b1426,0xb62631,0xdbe745,0x5c1418,0xc79543][i%5]:cloud.color;
      cloud.drops.push({x:speed*sin(a),z:speed*cos(a),y:Math.random()*(burst?9:5)-.43,
        r:(burst?.018:.016)+Math.random()**1.7*(burst?.051:.035),hex});
    }
    splashes.push(cloud);
  }
  // One localized cue for a nearby moving pack, including offscreen
  // attackers. Avoid queuing dozens of sounds or adding network events.
  let nextStroke=0;
  function listen(t,state,p){
    if(!state.keep||state.paused||t<nextStroke)return;
    let best=24*24,nearest;
    for(const e of state.enemies){
      if(!(e.swim>.15&&e.speed>.3))continue;
      const d=(e.x-p.x)**2+(e.z-p.z)**2+((p.floor||0)+1.4)**2;
      if(d<best){best=d;nearest=e}
    }
    nextStroke=t+.12;
    if(!nearest)return;
    const e=nearest,d=sqrt(best),yaw=p.yaw||0;
    const pan=((e.x-p.x)*cos(yaw)-(e.z-p.z)*sin(yaw))/max(1,d);
    sound('swim',.69*(1-d/24)*(.64+.36*e.swim),.88*pan);
    nextStroke=t+.51+Math.random()*.29;
  }
  function update(dt,state,p,actors,motion){
    const t=state.age||0;
    nextGlow=cells.count=0;
    chorus.update(dt,state,p);listen(t,state,p);
    bile.update(dt,p,motion);
    for(const q of state.quills||[]){
      const u=max(0,min(1,(t-q.release)/(q.impact-q.release)));
      const dx=q.tx-q.x,dy=q.ty-q.y,dz=q.tz-q.z;
      const x=q.x+dx*u,y=q.y+dy*u,z=q.z+dz*u;
      cell(x,y,z,.075,.075,.54,tint.quill,dx,dy,dz);
      glow(x,y,z,1.52,tint.quill,.85);
    }
    if(state.keep?.acid)for(const q of state.keep.acid)volley(q,t,actors.get(q.id),motion);
    for(const e of state.enemies){
      const color=tint[e.strain||e.kind];if(!color)continue;
      const dx=e.x-p.x,dz=e.z-p.z,d=sqrt(dx*dx+dz*dz);
      if(d>48)continue;
      const y=(e.floor||0)+.056,wind=min(1,max(0,e.wind||0));
      if(e.kind==='quill'&&e.act==='charge'){
        glow(e.x,y+1.6,e.z,.72+wind*1.45,tint.quill,.55+.42*wind);
      }else if(e.act==='pull'){
        const prey=e.prey===p.id?p:state.players.find(q=>q.id===e.prey);
        const pos=locate(e,actors.get(e.id));
        if(prey)tether(prey,t,pos.x,pos.y,pos.z);
      }else if(e.act==='cast'||e.act==='crouch'){
        lane(e,y,wind,t,actors.get(e.id),e.prey===p.id?p:state.players.find(q=>q.id===e.prey));
      }else if(e.act==='prime'){
        marks.circle(e.x,y,e.z,blisterRadius,.094,color,.93);
        marks.circle(e.x,y,e.z,blisterRadius-.25,.044,color,.66,true);
        marks.circle(e.x,y,e.z,.56+wind*(blisterRadius-.56),.091,color,.82);
        glow(e.x,y+1.31,e.z,2.3+wind*2.5,color,.47+.66*wind);
      }else if(e.act==='rage'){
        glow(e.x,y+1.8,e.z,1.23,color,.21+.05*sin(t*6));
      }else if(e.strain==='maw'&&e.charge>0&&e.charge<.86){
        marks.circle(e.x,y,e.z,11,.092,color,.76,true);
        for(let i=0;i<32;i++){
          const u=(i*.381966+t*.94)%1,r=11-10*u,a=2.4*i+u*.67;
          const x=sin(a),z=cos(a);
          cell(e.x+r*x,y+.19+2.46*u**3,e.z+r*z,.019,.029,.12+.31*u,color,-x,.86*u*u,-z);
        }
      }
    }
    for(let i=splashes.length-1;i>=0;i--){
      const b=splashes[i],a=b.age+=dt;
      if(a>1.23){splashes.splice(i,1);continue}
      const floor=b.y+.037,start=b.burst?1.22:b.cry?1.78:b.radius?1:.24;
      if(a<.44){
        const f=1-a/.44;
        glow(b.x,floor+start,b.z,(b.cry?2:4)+a*6,b.color,f*f*(motion?1.5:.48));
        if(b.burst||b.radius)marks.circle(b.x,floor,b.z,(b.radius||blisterRadius)*(1-f**3),.172*f,b.color,.95*f);
      }
      // The thin fluid sheets separate into trailing threads before the
      // heavier debris comes down. Depth-test each strand against the scene.
      if(b.burst&&motion&&a<.34){
        const u=a/.34,reach=blisterRadius*(1-(1-u)**2);
        for(let n=0;n<17;n++){
          const angle=n*2.39996+sin(b.x+b.z)*2,dx=sin(angle),dz=cos(angle);
          const span=reach*(.44+.43*cos(31*n)**2),bend=.22*sin(73*n);
          const arc=(n%3===0?2.4:.47)*sin(2.7*u+n*.29);
          let px,py,pz;
          for(let j=0;j<5;j++){
            const f=.12+.22*j,r=span*(u*.72+f*(1-u*.72));
            const x=b.x+r*dx+dz*bend*f*f,z=b.z+r*dz-dx*bend*f*f;
            const y=floor+max(.05,1.15+.22*sin(13*n)+arc*f-.72*u*u);
            if(j)link(px,py,pz,x,y,z,(.016+.038*(1-f))*(1-u),n%3?0xb7aa32:0x88372c);
            px=x;py=y;pz=z;
          }
        }
      }
      let j=0;
      for(const q of b.drops){
        if(!motion&&++j%3)continue;
        const h=start+a*q.y-8.47*a*a;
        const flight=h>0?a:(q.y+sqrt(q.y*q.y+33.88*start))/16.94;
        const x=b.x+flight*q.x,z=b.z+flight*q.z;
        const r=q.r*min(1,(1.23-a)*2);
        if(h<=0){
          if(b.burst||b.radius)cell(x,floor,z,r*1.71,.008,r*2.11,q.hex);
        }else cell(x,floor+h,z,r,r*.84,r*(1.25+2.63*max(0,1-a*2.3)),q.hex,q.x,q.y-16.94*a,q.z);
      }
    }
    for(let i=nextGlow;i<glows.length;i++)glows[i].visible=false;
    cells.visible=cells.count>0;
    if(cells.visible)cells.instanceColor.needsUpdate=cells.instanceMatrix.needsUpdate=true;
    marks.finish();
  }
  function reset(){
    nextStroke=0;chorus.reset();bile.reset();splashes.length=0;
    for(const g of glows)g.visible=false;
    cells.visible=false;marks.finish();
  }
  return {root,event,update,reset};
}
