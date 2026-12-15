import {makePose,stepPose,actorPose,wardenPose} from 'tide/pose.js';

export function advanceEnemy(e,dt){
  const pose=e.pose??=makePose(e.kind,e.id);
  stepPose(pose,dt,e.speed||0,(e.hurt||0)/.18,undefined,e);
}

// Invert one joint in the skin's hips -> chest -> head hierarchy. Transforming
// the ray retains its original distance parameter, even on nonuniform actors.
function local(ray,[rx,ry,rz],x,y,z){
  const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),f=Math.cos(rz),g=Math.sin(rz);
  ray[0]-=x;ray[1]-=y;ray[2]-=z;
  for(let i=0;i<=3;i+=3){
    const X=ray[i],Y=ray[i+1],Z=ray[i+2];
    const v=a*Y+b*Z,w=a*Z-b*Y,u=c*X-d*w;
    ray[i]=f*u+g*v;ray[i+1]=f*v-g*u;ray[i+2]=d*X+c*w;
  }
}

function ellipsoid([x,y,z,dx,dy,dz],cy,cz,rx,ry,rz){
  x/=rx;y=(y-cy)/ry;z=(z-cz)/rz;dx/=rx;dy/=ry;dz/=rz;
  const a=dx*dx+dy*dy+dz*dz,b=x*dx+y*dy+z*dz,c=x*x+y*y+z*z-1;
  if(c<=0)return 0;
  const disc=b*b-a*c;
  return b>=0||disc<0?Infinity:(-b-Math.sqrt(disc))/a;
}

// Capped elliptical cylinders keep center-mass hits forgiving down to the
// floor, but no longer extend a shoulder-wide rectangle above the face.
function body([x,y,z,dx,dy,dz],bottom,top,rx,rz){
  x/=rx;dx/=rx;z/=rz;dz/=rz;
  const a=dx*dx+dz*dz,b=x*dx+z*dz,c=x*x+z*z-1;
  const disc=b*b-a*c;
  if(disc<0)return Infinity;
  let near=0,far=Infinity;
  if(a<1e-16){if(c>0)return Infinity}
  else{
    const root=Math.sqrt(disc);
    near=Math.max(0,(-b-root)/a);far=(-b+root)/a;
  }
  if(Math.abs(dy)<1e-10){if(y<bottom||y>top)return Infinity}
  else{
    near=Math.max(near,((dy>0?bottom:top)-y)/dy);
    far=Math.min(far,((dy>0?top:bottom)-y)/dy);
  }
  return near<=far?near:Infinity;
}

export function traceEnemy(e,time,p,y0,dx,slope,dz,limit){
  const x=p.x-e.x,z=p.z-e.z,along=-x*dx-z*dz;
  const reach=e.kind==='warden'?2.35:(e.kind==='brute'||e.kind==='canker'||e.kind==='blister')?1.24:
    (e.kind==='skitter'||e.kind==='wretch')?1.1:.75;
  if(along< -reach||along>limit+reach||Math.abs(x*dz-z*dx)>reach)return;
  const r=e.pose??=makePose(e.kind,e.id),boss=r.boss;
  const yaw=e.yaw||0,c=Math.cos(yaw),s=Math.sin(yaw),[sx,sy,sz]=r.scale;
  const ray=[(c*x-s*z)/sx,(y0-(e.floor||0)-(e.air||0)+2.1*(e.rise||0))/sy,(s*x+c*z)/sz,
    (c*dx-s*dz)/sx,slope/sy,(s*dx+c*dz)/sz];
  const attack=(e.attack||0)/.42,climb=e.crossing?.up?e.crossing.t:0;
  const pose=boss?wardenPose(r,time,attack,e.charge||0,e.rest||0,0,climb):actorPose(r,time,attack,climb);
  // As the pelvis sinks, shorten the standing leg volume with it.
  // A fully prone swimmer exposes only the actual rotated trunk and head.
  const top=r.swim?pose.position[1]+(boss?.16:.075):boss?1.28:r.stance?pose.position[1]+.075:.99;
  let torso=top<=0?Infinity:boss?body(ray,0,top,.61,.43):body(ray,0,top,.36,.26);
  local(ray,pose.hip,...pose.position);
  local(ray,pose.chest,0,boss?.16:.075,0);
  torso=Math.min(torso,boss?body(ray,-.28,.93,.81,.56):body(ray,-.19,.49,.366,.255));
  // The Canker's exposed shoulder swells while preparing a lob. Use
  // chest-local coordinates just like the skinned model on the client.
  let gland=Infinity;
  if(e.kind==='canker'){
    const k=e.bloom?1.15:1;
    ray[0]+=.194;
    gland=ellipsoid(ray,.505,-.04,.19*k,.235*k,.2*k);
    ray[0]-=.194;
  }
  if(e.kind==='blister'){
    // Include the distended belly and asymmetric sacs above the collar.
    torso=Math.min(torso,ellipsoid(ray,.131,.055,.39,.37,.366),
      ellipsoid(ray,.411,-.094,.44,.237,.288));
  }
  if(e.kind==='reel')torso=Math.min(torso,ellipsoid(ray,.262,.186,.126,.119,.123));
  if(!boss)torso=Math.min(torso,body(ray,.49,.575,.113,.1));
  local(ray,pose.head,0,boss?.935:.566,boss?.048:.021);
  // Local to each head joint. The boss's outer crown and a glancing
  // contact with a hood still take ordinary damage. Only the inner volume
  // can score a critical hit, and never behind cover or a nearer torso.
  // Bias toward the upper face. The chin, cheeks and neck all stay in
  // the shell, even for a flat ray passing straight through a crowd.
  const core=boss?ellipsoid(ray,e.strain==='maw'?.365:.29,.30,.19,.16,.175):
    r.stance?ellipsoid(ray,.111,.108,.052,.05,.056):ellipsoid(ray,.139,.075,.038,.041,.043);
  const wide=r.brute||r.stance;
  const shell=boss?ellipsoid(ray,.27,.023,.434,.434,.45):
    ellipsoid(ray,.093,.037,wide?.121:.109,wide?.159:.136,.126);
  const t=Math.min(torso,shell,gland);
  if(t<limit)return {t,head:core<Math.min(torso,gland,limit)||(e.act==='spit'&&gland===t)};
}
