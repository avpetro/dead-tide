import {blocked,ground,floorAt,water,size,clamp} from 'tide/county-land.js';

// Upright steel drums. Metres, kilograms, seconds. The same fixed steps
// run offline and in the room. The renderer only interpolates the results.
const radius=.316,mass=18,gravity=9.81;
const sites=[[394,482.85],[406,482.85],[384,499],[237,697],[233,716],[718,694],[749,704],[727,264],[359,312]];
export function drums(){
  return sites.map(([x,z],i)=>({x,z,y:ground(x,z),yaw:i*2.4,vx:0,vz:0,vy:0,spin:0}));
}
function push(d,body,r,m,vx,vz){
  const x=d.x-body.x,z=d.z-body.z,overlap=r+radius,dist2=x*x+z*z;
  if(dist2>=overlap*overlap||Math.abs(body.y-d.y)>.85)return;
  const dist=Math.sqrt(dist2),nx=dist?x/dist:1,nz=dist?z/dist:0;
  const closing=(vx-d.vx)*nx+(vz-d.vz)*nz;
  if(closing<=0)return;
  const impulse=Math.min(11,1.17*closing*m/(m+mass));
  const tangent=clamp((vx-d.vx)*nz-(vz-d.vz)*nx,-impulse*.27,impulse*.27);
  d.vx+=nx*impulse+nz*tangent;d.vz+=nz*impulse-nx*tangent;
  d.spin-=tangent/radius;
}
function impact(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
  if(d2>=4*radius*radius||Math.abs(a.y-b.y)>.9)return;
  const dist=Math.sqrt(d2),nx=dist?dx/dist:1,nz=dist?dz/dist:0;
  const speed=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
  const j=.5*1.28*Math.max(0,speed),shift=(radius*2-dist)*.5;
  a.vx-=nx*j;a.vz-=nz*j;b.vx+=nx*j;b.vz+=nz*j;
  if(!blocked(a.x-shift*nx,a.y,a.z-shift*nz,radius)){a.x-=shift*nx;a.z-=shift*nz}
  if(!blocked(b.x+shift*nx,b.y,b.z+shift*nz,radius)){b.x+=shift*nx;b.z+=shift*nz}
}
export function updateDrums(g,inputs,dt){
  const bodies=g.drums??=drums();
  for(const p of g.players){
    const i=inputs[p.id];
    if(!i||p.seat>=0||!p.speed||p.down||p.climb)continue;
    const s=p.speed/Math.max(1,Math.hypot(i.f,i.r)),a=Math.sin(p.yaw),b=Math.cos(p.yaw);
    for(const d of bodies)push(d,p,.41,78,(a*i.f+b*i.r)*s,(a*i.r-b*i.f)*s);
  }
  for(const v of g.vehicles)if(v.driver&&v.speed&&v.kind!=='boat'){
    // A capsule along the chassis keeps the nose and rear clear.
    const a=Math.sin(v.yaw),b=-Math.cos(v.yaw),half=v.kind==='bus'?3:v.kind==='atv'?.65:1.57;
    for(const d of bodies){
      const along=clamp((d.x-v.x)*a+(d.z-v.z)*b,-half,half);
      push(d,{x:v.x+a*along,y:v.y,z:v.z+b*along},v.kind==='atv'?.63:1.14,1450,v.speed*a,v.speed*b);
    }
  }
  const n=Math.max(1,Math.ceil(dt/.0167)),h=dt/n;
  for(let k=0;k<n;k++){
    for(const d of bodies){
      if(!d.vx&&!d.vz&&!d.vy&&!d.spin&&d.y===ground(d.x,d.z))continue;
      const x=clamp(d.x+d.vx*h,1,size-1),z=clamp(d.z+d.vz*h,1,size-1);
      if(blocked(x,d.y,d.z,radius)||water(x,d.z))d.vx*=-.24;else d.x=x;
      if(blocked(d.x,d.y,z,radius)||water(d.x,z))d.vz*=-.24;else d.z=z;
      d.vy-=gravity*h;d.y+=d.vy*h;
      const floor=floorAt(d.x,d.z,d.y);
      if(d.y<floor){
        d.y=floor;d.vy=d.vy<-1?-d.vy*.18:0;
        const scale=Math.max(0,1-.45*gravity*h/Math.max(.00001,Math.hypot(d.vx,d.vz)));
        d.vx*=scale;d.vz*=scale;
        d.spin=Math.abs(d.spin)<.012?0:d.spin*Math.exp(-3*h);
      }
      d.yaw+=d.spin*h;
    }
    for(let i=0;i<bodies.length;i++)for(let j=0;j<i;j++)impact(bodies[i],bodies[j]);
  }
}
