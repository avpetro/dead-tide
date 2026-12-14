// At 40 Hz, 24 commands cover only 600 ms. A relay round trip includes
// several requests. Retain a bounded two seconds of unconfirmed guest input.
export function rememberInput(history,input,guest){
  history.push(input);
  if(history.length>(guest?80:24))history.shift();
}

// Reconciliation changes physics immediately. Absorb the resulting visual
// discontinuity in the camera only, without delaying new keyboard or mouse input.
export class GuestCamera {
  constructor(){this.reset()}
  reset(){this.x=this.z=this.y=0;this.floor=null}
  reconcile(before,after){
    if(!before?.hp||!after.hp||before.id!==after.id||before.vault||after.vault||
       Math.abs(before.floor-after.floor)>.05)return this.reset();
    this.x+=before.x-after.x;
    this.z+=before.z-after.z;
    this.y+=before.y-after.y;
    this.floor=after.floor;
    // A teleport, a different elevation, or a substantial world correction
    // must take effect immediately. Ignore millimetre-level network rounding.
    const d=Math.hypot(this.x,this.z,this.y);
    if(!Number.isFinite(d)||d>1.5||Math.abs(this.y)>.45||d<.003)this.reset();
  }
  view(p,dt,unobstructed,solids){
    if(this.floor===null)return p;
    if(!p.hp||p.vault||Math.abs(p.floor-this.floor)>.05){this.reset();return p}
    const d=Math.hypot(this.x,this.z,this.y);
    // Limit catch-up speed so a small correction during a run doesn't turn
    // into an abrupt step backwards. Decay the last few centimetres gently.
    const k=Math.max(Math.exp(-17*dt),1-3.2*dt/d);
    this.x*=k;this.z*=k;this.y*=k;
    if(d*k<.003){this.reset();return p}
    const shown={...p,x:p.x+this.x,z:p.z+this.z,y:Math.max(0,p.y+this.y)};
    if(!unobstructed(p,shown,.16,solids)){this.reset();return p}
    return shown;
  }
}
