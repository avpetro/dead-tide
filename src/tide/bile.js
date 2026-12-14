// Blister mist, ground stain and translucent fluid on the survivor's view.
// The host tells us who was exposed. World effects are independent of that
// decision, so cover can block the splash without hiding the explosion.
import * as T from 'three';
import {blisterRadius} from 'tide/shared.js';

const {min,max,sin,cos,sqrt,PI}=Math;
const unit=x=>max(0,min(1,x));
function sequence(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
}
function surface(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;return c;
}
function texture(c){
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

// Layered noise gives each puff a broken, soft silhouette. Its warm core,
// dark rim and tiny flying flecks come from the same density field.
function vapor(){
  const n=160,c=surface(n,n),ctx=c.getContext('2d'),image=ctx.createImageData(n,n);
  const rng=sequence(199),values=Float32Array.from({length:128*128},rng);
  function noise(x,y){
    const a=x|0,b=y|0;
    const i=(a&127)+128*(b&127),j=(a+1&127)+128*(b&127);
    const u=x-a,v=y-b,s=u*u*(3-2*u),t=v*v*(3-2*v);
    return ((1-s)*values[i]+s*values[j])*(1-t)+t*((1-s)*values[(i+128)&16383]+s*values[(j+128)&16383]);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,r=2*Math.hypot(u-.5,v-.5),k=4*(y*n+x);
    const f=.48*noise(5*u,5*v)+.26*noise(12*u,12*v)+.15*noise(27*u,27*v)+.11*noise(72*u,72*v);
    const density=unit((f-.14)*1.68-.76*r*r),light=unit(.38+.7*f-.4*r);
    image.data[k]=255*light;
    image.data[k+1]=251*light;
    image.data[k+2]=220*light;
    image.data[k+3]=245*density*unit((1-r)*5);
  }
  ctx.putImageData(image,0,0);
  return texture(c);
}

// Deposit a thin film into a height field, then light it once. Lobes merge,
// narrow channels drain into hanging beads, and grazing highlights follow
// the local normal. The clear middle keeps the player oriented.
function stain(lens){
  const w=lens?896:384,h=lens?504:384,film=new Float32Array(w*h);
  const rng=sequence(lens?374354:11690);
  function bead(cx,cy,r,amount=1){
    const inv=1/(r*r),x0=max(1,Math.floor(cx-r)),x1=min(w-2,cx+r),y1=min(h-2,cy+r);
    for(let y=max(1,Math.floor(cy-r));y<=y1;y++){
      const yy=(y-cy)**2;
      for(let x=x0;x<=x1;x++){
        const f=1-((x-cx)**2+yy)*inv;
        if(f>0)film[x+y*w]+=amount*f*f;
      }
    }
  }
  function spray(cx,cy,size){
    bead(cx,cy,size,.64);
    for(let i=0;i<28;i++){
      const a=rng()*PI*2,dx=cos(a),dy=sin(a),length=size*(.45+1.85*rng()**2);
      const r=size*(.075+.49*rng()**2);
      const steps=Math.ceil(length/max(1,r*.42));
      const bend=(rng()-.5)*size*.36;
      for(let j=1;j<steps;j++){
        const f=j/steps,s=sin(PI*f)*bend;
        bead(cx+dx*length*f+dy*s,cy+dy*length*f-dx*s,r*(1-.8*f)*(.7+.6*rng()),.42);
      }
      const reach=length+size*rng()*.95;
      bead(cx+dx*reach,cy+dy*reach,1+size*.14*rng());
    }
    if(lens)for(let i=0;i<4;i++){
      const x=cx+(rng()-.5)*size*1.7,drop=size*(.63+2.46*rng());
      const r=1.6+rng()*4;
      let u=x;
      for(let y=0;y<drop;y+=1.5){
        u+=.35*(rng()-.5)+.083*sin(x+y*.09);
        bead(u,cy+y,r*(.41+.71*(1-y/drop)),.45);
      }
      bead(u,cy+drop,r*.95);
    }
  }
  if(lens){
    for(const [x,y,r] of [[.09,.15,83],[.34,-.01,63],[.67,.11,45],[.87,.33,77],
      [.22,.63,41],[.11,.92,81],[.63,.86,53],[.94,.97,83],[.37,.3,17],[.62,.57,14]]){
      spray(x*w,y*h,r);
    }
    for(let i=0;i<660;i++){
      const x=rng()*w,y=rng()*h;
      if(Math.hypot(x-w*.5,y-h*.5)>54)bead(x,y,1+rng()**5*6.4);
    }
  }else{
    spray(w*.5,h*.5,w*.21);
  }
  const c=surface(w,h),ctx=c.getContext('2d'),image=ctx.createImageData(w,h);
  for(let i=w+1;i<film.length-w-1;i++){
    const height=film[i];
    if(height<.023)continue;
    const dx=film[i+1]-film[i-1],dy=film[i+w]-film[i-w];
    const edge=unit(2.4*(dx+dy)/sqrt(.049+dx*dx+dy*dy));
    const glint=edge**4*unit(1.33-height)*(.68+.32*rng());
    const pigment=.53+.23*sin(.053*(i%w)+.093*(i/w)+3*height)+.24*rng();
    const thick=unit(height*.67),tone=pigment*(1-.74*thick);
    image.data[i*4]=51+110*tone+154*glint;
    image.data[i*4+1]=47+124*tone+167*glint;
    image.data[i*4+2]=8+38*tone+112*glint;
    image.data[i*4+3]=unit((height-.023)*7)*(78+96*thick+65*edge);
  }
  ctx.putImageData(image,0,0);return c;
}

export function createBile(root){
  let film,sheet,mist,stainMap,previous=0,age=0,next=0;
  const effects=[];
  // Build the three small maps separately between frames at the menu. A
  // first blast during a live match should never stall the players' input.
  if(globalThis.requestIdleCallback)requestIdleCallback(()=>{
    mist??=vapor();
    requestIdleCallback(()=>{
      stainMap??=texture(stain(false));
      requestIdleCallback(()=>{film??=stain(true)});
    });
  });
  function lens(dt,player,motion){
    const left=player?.hp?player.splatter||0:0;
    if(!left){
      if(sheet&&!sheet.hidden)sheet.hidden=true;
      previous=0;return;
    }
    if(!sheet){
      const hud=globalThis.document?.getElementById('hud');
      if(!hud)return;
      sheet=film??=stain(true);
      sheet.id='dt-splatter';sheet.setAttribute('aria-hidden','true');
      sheet.style.cssText='position:absolute;inset:-6%;width:112%;height:112%;pointer-events:none;';
      hud.prepend(sheet);
    }
    if(left>previous+.1)age=0;
    previous=left;age+=dt;
    const strength=unit(left/2.8),blur=Math.round(10*(motion?4.6:2.5)*strength)/10;
    sheet.hidden=false;
    sheet.style.backdropFilter='blur('+blur+'px) saturate('+(1-.28*strength)+')';
    sheet.style.opacity=String(unit(left/.92)*(.53+.46*strength));
    sheet.style.transform=motion?'translateY('+min(4,age*1.03)+'%) scale('+(1+.13*max(0,1-age/.19)**2)+')':'none';
  }
  function slot(){
    mist??=vapor();stainMap??=texture(stain(false));
    const pool=new T.Group();
    const decal=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      color:0xc5a453,map:stainMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
    }));
    decal.rotation.x=-PI*.5;
    decal.position.y=.042;
    pool.add(decal);
    const clouds=[];
    for(let n=0;n<9;n++){
      const hot=n===0;
      const sprite=new T.Sprite(new T.SpriteMaterial({map:mist,transparent:true,depthWrite:false,
        color:hot?0xffcf65:n%3===0?0x92482d:0xb1ab36,blending:hot?T.AdditiveBlending:T.NormalBlending}));
      sprite.renderOrder=hot?6:5;
      pool.add(sprite);clouds.push(sprite);
    }
    root.add(pool);
    return {pool,decal,clouds};
  }
  function burst(e){
    const i=next++%4;
    const q=effects[i]??=slot();
    q.pool.visible=true;q.pool.position.set(e.x,e.floor||0,e.z);
    q.pool.rotation.y=(e.id||0)*2.39996;
    q.age=0;
  }
  function update(dt,p,motion){
    lens(dt,p,motion);
    for(const q of effects){
      if(!q.pool.visible)continue;
      const t=q.age+=dt;
      if(t>4.1){q.pool.visible=false;continue}
      q.decal.scale.setScalar(2+9*(1-max(0,1-t/.56)**3));
      q.decal.material.opacity=.84*unit((4.1-t)/1.4);
      for(let n=0;n<q.clouds.length;n++){
        const s=q.clouds[n],hot=!n;
        const f=unit(t/(hot?.30:1.12+.23*(n%3)));
        s.visible=f<1&&(motion||n%2===0);
        if(!s.visible)continue;
        const angle=n*PI*.25,d=hot?0:blisterRadius*(.36+.079*(n%4))*(1-(1-f)**4);
        const size=hot?2.3+8*f:1.8+6*sqrt(f);
        s.position.set(d*sin(angle),hot?1.34:1.04+f*(n%2?.66:2.41),d*cos(angle));
        s.scale.set(size,hot?size*.83:size*(n%2?.52:.94),1);
        s.material.rotation=n*2.4+f*(n%2?.62:-.65);
        s.material.opacity=(hot?(motion?1:.5):.92)*(1-f)**1.35;
      }
    }
  }
  function reset(){
    for(const q of effects)q.pool.visible=false;
    lens(0,null,0);
  }
  return {burst,update,reset};
}
