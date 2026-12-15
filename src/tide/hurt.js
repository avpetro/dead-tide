// Camera-relative impact, normalized to a point on the edge of the view.
// A blow from straight ahead lands at the top. Rear attacks hit the bottom.
export function hitEdge(p,source){
  const x=source.x-p.x,z=source.z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const right=x*c-z*s,back=x*s+z*c,span=Math.max(Math.abs(right),Math.abs(back));
  return span>.001?[.5+.5*right/span,.5+.5*back/span]:[.5,1];
}

// Paint one bounded texture per hit, never a particle system per frame.
// The CSS mask cuts out the sight picture, even on very narrow screens.
function spray(canvas,side){
  const ctx=canvas?.getContext('2d');
  if(!ctx)return;
  const w=canvas.width,h=canvas.height,r=Math.random;
  ctx.clearRect(0,0,w,h);
  function drop(x,y,size,angle,stretch){
    ctx.beginPath();ctx.ellipse(x,y,size*stretch,size,angle,0,2*Math.PI);
    ctx.fillStyle=size>4?'rgba(60,0,2,.88)':'rgba(111,0,2,.76)';
    ctx.fill();
    if(size<3)return;
    ctx.beginPath();
    ctx.ellipse(x,y-size*.16,size*stretch*.84,size*.73,angle,0,2*Math.PI);
    ctx.fillStyle='rgba(155,6,3,.6)';ctx.fill();
    ctx.beginPath();ctx.ellipse(x-size*.24,y-size*.57,size*.41,.65,angle*.15,0,2*Math.PI);
    ctx.fillStyle='rgba(255,159,122,.38)';ctx.fill();
  }
  for(let i=0;i<15;i++){
    const near=i<8;
    const u=near?side[0]:(i%2===0?r():Number(i%4===1));
    const v=near?side[1]:(i%2===0?Number(i%4===0):r());
    const x=(u+(r()-.5)*.35)*w,y=(v+(r()-.5)*.38)*h;
    const a=Math.atan2(h*.5-y,w*.5-x)+(r()-.5)*1.65;
    const strength=(near?1.2:.72)*(.55+r()*.7);
    const length=(60+r()*185)*strength;
    const originX=x+Math.cos(a)*length*.32,originY=y+Math.sin(a)*length*.32;
    const mist=ctx.createRadialGradient(originX,originY,0,originX,originY,85*strength);
    mist.addColorStop(0,'rgba(101,0,0,.48)');mist.addColorStop(1,'rgba(141,0,0,0)');
    ctx.fillStyle=mist;ctx.fillRect(originX-150,originY-150,300,300);
    for(let j=0;j<36;j++){
      const t=r(),angle=a+(r()-.5)*1.23;
      const px=x+Math.cos(angle)*t*length+(r()-.5)*38;
      const py=y+Math.sin(angle)*t*length+(r()-.5)*38;
      const size=.6+strength*(1-t*.82)*Math.pow(r(),3)*14;
      drop(px,py,size,angle,1+r()*.88);
      if(size>6)for(let k=0;k<5;k++){
        drop(px+(r()-.5)*size*2,py+(r()-.5)*size*1.7,size*(.25+r()*.44),angle,1+r());
      }
    }
  }
}

let last=-Infinity,previous=0;
export function resetHurt(){
  last=-Infinity;previous=0;
  const layer=document.getElementById('damage');
  layer.style.opacity=0;
  layer.classList.remove('critical');
}
export function showHit(p,source){
  const layer=document.getElementById('damage'),side=hitEdge(p,source);
  layer.style.setProperty('--impact-x',side[0]*100+'%');
  layer.style.setProperty('--impact-y',side[1]*100+'%');
  const now=performance.now();
  // Multiple events can arrive together when the connection recovers.
  if(now-last>150)spray(layer.querySelector('canvas'),side);
  last=now;layer.style.opacity=1;previous=1;
}
export function hurtOpacity(hp,elapsed){
  if(hp<=0)return 0;
  const injury=Math.min(1,Math.max(0,(40-hp)/30));
  const flash=Math.min(1,Math.max(0,(1450-elapsed)/1250));
  return Math.max(flash,injury*.65);
}
export function updateHurt(hp,now){
  if(hp<=0)last=-Infinity;
  const alpha=hurtOpacity(hp,now-last);
  if(!alpha&&!previous)return;
  const layer=document.getElementById('damage');
  layer.style.opacity=alpha;
  layer.classList.toggle('critical',hp>0&&hp<35);
  previous=alpha;
}
