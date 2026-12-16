import {rowBounds} from 'tide/row-bounds.js';
import {market,origin,relays} from 'tide/lantern.js';
import {size,places,river,width,roads,fields,trees,buildings,ground} from 'tide/county-land.js';
export function atlas(full,mini){
  const layer=document.createElement('canvas');
  layer.width=layer.height=1200;
  const ctx=layer.getContext('2d');
  ctx.scale(1200/size,1200/size);
  ctx.fillStyle='#536246';ctx.fillRect(0,0,size,size);
  for(const tree of trees){
    ctx.fillStyle=tree.fall?'#946536':'#284636';ctx.fillRect(tree.x-7,tree.z-7,15,15);
  }
  for(const [x,z,w,d] of fields){
    ctx.fillStyle='#bb934d';ctx.fillRect(x,z,w,d);
    ctx.fillStyle='#a07d44';for(let i=0;i<w;i+=14)ctx.fillRect(x+i,z,4,d);
  }
  ctx.fillStyle='#398a9c';
  for(let z=0;z<size;z+=2)ctx.fillRect(river(z)-width(z),z,width(z)*2,3);
  ctx.strokeStyle='#dac48d';
  for(const [i,r] of roads.entries()){
    ctx.lineWidth=i===8?4:11;ctx.beginPath();for(const point of r)ctx.lineTo(...point);ctx.stroke();
  }
  ctx.fillStyle='#333f45';ctx.fillRect(786,410,42,527);
  ctx.fillStyle='#fff8c8';for(let i=419;i<927;i+=48)ctx.fillRect(804,i,6,22);
  ctx.fillStyle='#c5b798';for(const a of buildings)ctx.fillRect(a.x-a.w/2,a.z-a.d/2,a.w,a.d);
  ctx.strokeStyle='#d4af78';ctx.lineWidth=10;ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(184,386);ctx.lineTo(market.x,market.z);ctx.lineTo(294,456);ctx.lineTo(293,489);
  ctx.moveTo(market.x,market.z);ctx.lineTo(257,365);ctx.stroke();
  ctx.fillStyle='#392e2c';
  for(const [x,z,w,d] of rowBounds)ctx.fillRect(origin.x+x-w/2,origin.z+z-d/2,w+.25,d+.25);
  ctx.fillStyle='#1d302944';for(let x=555;x<size;x+=20)for(let z=0;z<860;z+=20)if(Math.floor(ground(x,z)/5)%2)ctx.fillRect(x,z,20,20);
  return function draw(g,p,mark,open){
    const c=open?full:mini,sz=c.width,scale=sz/(open?size:145),a=c.getContext('2d');
    const cx=open?size/2:p.x,cz=open?size/2:p.z;
    const X=x=>sz/2+(x-cx)*scale,Y=z=>sz/2+(z-cz)*scale;
    a.fillStyle='#122326';a.fillRect(0,0,sz,sz);
    a.drawImage(layer,X(0),Y(0),size*scale,size*scale);
    const dot=(o,color,r)=>{
      const x=X(o.x),y=Y(o.z);
      if(x< -r||y< -r||x>sz+r||y>sz+r)return;
      a.fillStyle=color;a.beginPath();a.arc(x,y,r,0,7);a.fill();
    };
    a.textAlign='center';a.font='bold 23px Barlow';
    for(const h of g.herds)if(h.n)dot(h,'#ff482f99',Math.min(25,6+Math.sqrt(h.n)*.64));
    const radius=open?2.4:3.1;
    a.fillStyle='#ff6647';a.beginPath();
    for(const e of g.foes){
      const x=X(e.x),y=Y(e.z);
      if(x< -radius||y< -radius||x>sz+radius||y>sz+radius)continue;
      a.moveTo(x+radius,y);a.arc(x,y,radius,0,Math.PI*2);
    }
    a.fill();
    for(const v of g.vehicles){dot(v,'#1b262b',8);dot(v,'#ffe89a',5)}
    for(const [i,b] of g.sites.entries()){
      dot(b,b.level?'#80f6b2':'#ffe2b2',10);
      if(open){
        const s=places[i].name,w=a.measureText(s).width;
        a.fillStyle='#0c1c20ed';a.fillRect(X(b.x)-w/2-10,Y(b.z)-51,w+20,35);
        a.fillStyle=b.level?'#91eabb':'#fff7d6';a.fillText(s,X(b.x),Y(b.z)-26);
      }
    }
    for(const [i,r] of relays.entries()){
      dot(r,'#162829',9);dot(r,g.signal.mask&(1<<i)?'#88eeb7':r.color,6);
    }
    if(open){
      a.fillStyle='#10202a';a.fillRect(X(market.x)-86,Y(market.z)-96,172,35);
      a.fillStyle='#ffda9d';a.fillText(market.name,X(market.x),Y(market.z)-71);
    }
    for(const q of g.players)if(q.id!==p.id)dot(q,'#6bfcf2',6);
    if(g.rescue){
      dot(g.rescue,'#aa3d2e',14);a.fillStyle='#fffbe3';a.fillText('+',X(g.rescue.x),Y(g.rescue.z)+8);
    }
    if(mark){
      a.strokeStyle='#ffba52';a.lineWidth=4;a.setLineDash([8,6]);a.beginPath();a.moveTo(X(p.x),Y(p.z));a.lineTo(X(mark.x),Y(mark.z));a.stroke();a.setLineDash([]);
      a.beginPath();a.arc(X(mark.x),Y(mark.z),15,0,Math.PI*2);a.stroke();
    }
    a.save();a.translate(X(p.x),Y(p.z));a.rotate(p.yaw);a.beginPath();
    a.moveTo(0,-18);a.lineTo(11,12);a.lineTo(0,7);a.lineTo(-11,12);a.closePath();
    a.fillStyle='#fff';a.fill();a.strokeStyle='#18343a';a.lineWidth=3;a.stroke();a.restore();
    a.fillStyle='#fff';a.fillText('N',sz/2,26);
  };
}
