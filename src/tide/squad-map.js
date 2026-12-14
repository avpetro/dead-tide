import {colors,clamp} from 'tide/shared.js';

const tau=2*Math.PI,ink='#071618',rescue='#ff655d';

// The radar turns with the camera. The field map stays north-up. Keep the
// numbers upright on both, with a line back to the real position in a crowd.
export function squadMap(c,players,p,{center,unit,radar=false,yaw=0}){
  if(players.length<2)return;
  const size=radar?19:11,cos=Math.cos(yaw),sin=Math.sin(yaw);
  const me={x:radar?center:center+p.x*unit,y:radar?center:center+p.z*unit};
  const occupied=[me],markers=[];
  c.save();
  for(const q of players){
    if(q.id===p.id||(!radar&&(q.floor<-.1)!==(p.floor<-.1)))continue;
    const dx=q.x-p.x,dz=q.z-p.z;
    const scale=radar?Math.min(unit,(center-5)/(Math.hypot(dx,dz)||1)):unit;
    const x=me.x+(dx*cos-dz*sin)*scale,y=me.y+(dx*sin+dz*cos)*scale;
    const color=colors[q.slot];
    const spot=place(x,y,size,center,radar,occupied);
    occupied.push(spot);
    markers.push({q,color,...spot});
    if(Math.hypot(spot.x-x,spot.y-y)>size){
      c.beginPath();c.moveTo(x,y);c.lineTo(spot.x,spot.y);
      c.lineWidth=size*.33;c.strokeStyle=ink;c.stroke();
      c.lineWidth=size*.16;c.strokeStyle=color;c.stroke();
      disc(c,x,y,size*.19,color);
    }
  }
  for(const {q,color,x,y} of markers){
    c.save();c.translate(x,y);c.scale(size,size);
    if(!radar&&q.hp){
      c.save();c.rotate(-q.yaw||0);
      c.beginPath();c.moveTo(-.56,-.72);c.lineTo(0,-1.57);c.lineTo(.56,-.72);
      c.lineWidth=.3;c.strokeStyle=ink;c.stroke();c.fillStyle=color;c.fill();
      c.restore();
    }
    disc(c,0,0,1,ink);disc(c,0,0,.84,color);
    c.save();c.scale(1/size,1/size);
    c.font='bold '+Math.round(size*1.35)+'px Mono,monospace';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=ink;c.fillText(String(q.slot+1),0,1);c.restore();
    if(!q.hp){
      disc(c,.76,.65,.7,ink);disc(c,.76,.65,.59,rescue);
      c.fillStyle='#fff';c.fillRect(.37,.53,.78,.24);c.fillRect(.64,.26,.24,.78);
    }
    c.restore();
  }
  c.restore();
}

function disc(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}

// Prefer a true position, then search short rings around it. The fixed
// five-person limit keeps this cheap, even when the entire squad spawns together.
function place(x,y,r,center,radar,occupied){
  const limit=center-(radar?0:34)-r*1.4;
  const step=Math.PI/6;
  const bearing=Math.atan2(y-occupied[0].y,x-occupied[0].x);
  // A cluster pinned in an atlas corner can only fan out in one quadrant.
  for(let ring=0;ring<=8;ring++){
    for(let k=0;k<(ring?12:1);k++){
      const a=bearing+(k%2?1:-1)*Math.ceil(k/2)*step;
      const dx=x-center+ring*r*1.06*Math.cos(a),dy=y-center+ring*r*1.06*Math.sin(a);
      const scale=Math.min(1,limit/(Math.hypot(dx,dy)||1));
      const spot={x:center+(radar?dx*scale:clamp(dx,-limit,limit)),
                  y:center+(radar?dy*scale:clamp(dy,-limit,limit))};
      if(occupied.every((m,i)=>Math.hypot(m.x-spot.x,m.y-spot.y)>=r*(!radar&&!i?2.55:2.04)))return spot;
    }
  }
  return {x,y};
}
