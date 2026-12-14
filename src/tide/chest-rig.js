// Locally sampled motion of the chest mount. No input, simulation or network
// state is mutated here. Position follows the body and the view keeps the
// mouse heading, so a turn never waits for an animation or for the server.
const unit=x=>Math.max(0,Math.min(1,x));
const signed=x=>Math.max(-1,Math.min(1,x));
const ease=(v,to,rate,dt)=>to+(v-to)*Math.exp(-rate*dt);
const radians=Math.PI/360;
const {cos,sin}=Math;

// Keep apparent magnification exact at any user-selected vertical field of view.
export function cameraFov(degrees,zoom){
  const field=Math.min(89,Math.max(58,degrees));
  return Math.atan(Math.tan(field*radians)/zoom)/radians;
}

export class ChestRig {
  constructor(){this.reset()}
  reset(){
    this.actor=undefined;
    this.bob=this.speed=this.rush=this.strafe=this.bank=0;
    this.yaw=this.pitch=this.turn=this.turnY=this.vy=0;
    this.surge=this.acceleration=this.contact=this.contactSpeed=0;
    this.vx=this.vz=this.drop=this.air=this.landAt=0;
    this.clock=0;
  }
  land(strength=1){
    // Local prediction and the server's landing sound can arrive on different
    // frames. Absorb one impact, never two in quick succession.
    if(this.clock<this.landAt)return;
    this.landAt=this.clock+.28;
    this.contactSpeed=-Math.max(.3,Math.min(1,strength))*3.65;
  }
  update(p,ctrl,seconds,pose,zoom,shake,recoil){
    const dt=Math.max(0,Math.min(.15,seconds));
    const {yaw,pitch}=ctrl;
    const vx=p.vx||0,vz=p.vz||0,vy=p.vy||0;
    const crouch=unit(p.crouch||0);
    const grounded=!p.vault&&Math.abs(p.y||0)<.012&&Math.abs(vy)<.12;
    const alive=p.hp>0;
    if(this.actor!==p.id){
      this.reset();this.actor=p.id;
      this.yaw=yaw;this.pitch=pitch;this.vx=vx;this.vz=vz;
    }
    const t=this.clock+=dt;
    const cy=cos(yaw),sy=sin(yaw);
    const motion=ctrl.steady?0:unit(ctrl.cameraMotion??1);
    const freedom=(1-pose)*motion;
    // Compute turn rate in radians per second. A change in frame time, DPI
    // or a wrap at +/- pi has no influence on the size of the response.
    const sample=Math.max(dt,1/240),angle=this.yaw-yaw;
    const right=signed(Math.atan2(sin(angle),cos(angle))/(3.6*sample));
    const down=signed((this.pitch-pitch)/(3.6*sample));
    this.turn=ease(this.turn,right,20,dt);
    this.turnY=ease(this.turnY,down,20,dt);
    this.yaw=yaw;this.pitch=pitch;
    const lateral=(vx*cy-vz*sy)/6.4;
    const force=-((vx-this.vx)*sy+(vz-this.vz)*cy)/(sample*32);
    this.acceleration=ease(this.acceleration,signed(force),16,dt);
    this.surge=ease(this.surge,this.acceleration,14,dt);
    this.strafe=ease(this.strafe,signed(lateral),10.2,dt);
    this.vx=vx;this.vz=vz;
    // Two alternating steps per complete gait. Running lengthens the stride.
    // While airborne, the gait fades rather than cycling against empty space.
    const speed=alive&&grounded?p.speed||0:0;
    this.speed=ease(this.speed,speed,grounded?14:22,dt);
    this.rush=ease(this.rush,unit((speed-5.5)/1.65),8.5,dt);
    const rush=this.rush,pace=unit(this.speed/5.15)*(1-.55*crouch);
    this.bob+=dt*this.speed*(3.34+.62*crouch-.71*rush);
    const beat=this.bob,step=sin(beat*.5-.22),cycle=sin(beat)+.2*sin(2*beat-.6);
    this.bank=ease(this.bank,.023*this.turn-.031*this.strafe,13,dt);
    this.drop=ease(this.drop,alive?0:1,6,dt);
    if(grounded&&this.vy< -2.5)this.land(-this.vy/11);
    this.vy=vy;
    this.air=ease(this.air,p.vault?0:signed(vy/9),16,dt);
    // Exact integration of a critically damped spring at every frame rate.
    const k=14.2,b=this.contactSpeed+k*this.contact,f=Math.exp(-k*dt);
    this.contact=(this.contact+b*dt)*f;this.contactSpeed=(this.contactSpeed-b*k*dt)*f;
    const vault=p.vault?Math.sin(Math.PI*unit(p.vault.t/p.vault.len)):0;
    const tilt=step*pace*(.005+.006*rush)+this.bank+vault*.016;
    const lean=step*pace*(.023+.019*rush)+this.strafe*.04+.013*this.turn;
    const forward=-.045*this.surge+.055*rush+.045*vault;
    const breath=sin(t*1.88+.2*sin(t*.8))*.004*(1-pace);
    const rise=(cycle*(.022+.014*rush)+.003*step)*pace-.025*this.air-.024*rush;
    const kick=recoil*.47+this.contact*.093-.009*this.surge+.005*this.air
              +cycle*pace*(.0017+.0021*rush)-.006*this.turnY-.013*vault;
    // Impacts are coherent oscillations. Their decay is handled by the caller.
    const impact=shake*motion*(1-pose*.88)/zoom;
    return {
      x:p.x+(lean*cy-forward*sy)*freedom,
      y:(p.floor||0)+(p.y||0)+1.6-.58*crouch-1.03*this.drop+
        (rise+breath+this.contact)*freedom,
      z:p.z-(lean*sy+forward*cy)*freedom,
      pitch:pitch+kick*freedom+impact*(.28*sin(t*61)+.21*sin(t*37)),
      yaw:yaw+impact*.36*cos(t*58),
      roll:tilt*freedom+impact*.47*sin(t*47)+this.drop*.12*motion,
      crouch,motion,pace,freedom,bob:this.bob,rush,landing:unit(-this.contact*11),
      lean:signed(lean*13),turn:this.turn,turnY:this.turnY,strafe:this.strafe,acceleration:this.surge
    };
  }
}
