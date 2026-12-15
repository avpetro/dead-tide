import {walk,idle,sprint,scratch,climb as mantle,sampleClip} from 'tide/gait.js';
// The renderer and the host use the same upper-body rig. All joint angles
// are XYZ Euler radians. The host only needs to advance one gait per foe,
// and evaluates the joint transforms lazily when a shot passes nearby.
const {sin,cos,min,max,exp,PI}=Math;
const unit=x=>min(1,max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,t){const x=unit((t-a)/(b-a));return x*x*(3-2*x)}
// Enemy geometry, gait and authoritative hit volumes share the same scale.
const shapes={
  wretch:[1.11,1.307,1.14], blister:[1.46,1.25,1.41],
  quill:[.97,1.1,1.05], skitter:[1.04,.96,1.07], reel:[1.06,1.148,1.13]
};
export function makePose(kind,seed=0){
  const player=kind==='player',brute=kind==='brute'||kind==='canker',sprinter=kind==='sprinter',runner=kind==='runner'||sprinter||kind==='skitter';
  let n=(seed|0)*23819+57853;
  const rng=()=>((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296;
  const phase=rng()*PI*2,tilt=(rng()-.5)*.22;
  const sy=brute?1.24:player?1:.984+rng()*.044;
  const sx=sy*(brute?1.22:runner?.95:player?1:.978+rng()*.106),sz=sy*(brute?1.12:1);
  const reach=[rng()*.26,rng()*.26],stepSize=.95+.10*rng(),limp=runner||player?0:.029+rng()*.045;
  const boss=kind==='warden';
  // Individual resting shoulder height and posture are derived from the
  // enemy ID on both peers. Never add visual-only noise to these joints.
  const stoop=player?0:.12*(rng()-.5),droop=player?0:.038+.082*rng();
  const special=shapes[kind];
  const stance=special?{hunch:0,brace:0,air:0,latch:0,fury:0,roam:0,inhale:0,shriek:0,ready:false}:null;
  return {kind,player,runner,brute,boss,sprinter,phase,tilt,stoop,stance,
    step:new Float32Array(20),other:new Float32Array(20),action:new Float32Array(20),droop,reach,stepSize,limp,sign:tilt>0?1:-1,
    scale:boss?[1.48,1.48,1.48]:special||[sx,sy,sz],cycle:boss?0:phase/(PI*2),
    move:0,rate:0,shock:0,fast:0,length:0,swim:0,synced:false};
}

export function stepPose(r,dt,speed,hurt,cycle,state){
  // The same easing runs on host and client. A late join starts in the
  // attack pose immediately, even half way through a jump.
  if(r.stance&&state){
    const a=state.act,b=r.stance,u=unit(state.wind||0);
    const k=b.ready?1-exp(-20*dt):1;
    b.hunch=mix(b.hunch,a==='sleep'?1:a==='crouch'?.55+.45*u:0,k);
    b.brace=mix(b.brace,a==='prime'||a==='charge'||a==='cast'?.33+.67*u:0,k);
    b.air=mix(b.air,a==='leap'?1:0,k);
    b.latch=mix(b.latch,a==='pin'||a==='pull'?1:0,k);
    b.fury=mix(b.fury,a==='rage'?1:0,k);
    if(r.kind==='wretch'){
      // Drive the recoil and howl from the shared windup. A returning
      // observer sees its current phase instead of replaying the cue.
      b.roam=mix(b.roam,a==='roam'?1:0,k);
      b.inhale=a==='rage'?smooth(0,.14,u)*(1-smooth(.14,.32,u)):0;
      b.shriek=a==='rage'?smooth(.12,.36,u)*(1-smooth(.65,1,u)):0;
    }
    if(r.kind==='skitter')b.crawl=mix(b.crawl||0,a==='pin'||a==='leap'?0:1,k);
    b.ready=true;
  }

  if(r.player)r.pinned=mix(r.pinned||0,state?.pinned?1:0,1-exp(-18*dt));

  let frequency;
  if(r.boss){
    const duck=(state?.duck||0)/15;
    r.duck=r.duck==null?duck:mix(r.duck,duck,1-exp(-13*dt));
    r.move=mix(r.move,unit(speed/1.25),1-exp(-17*dt));
    r.length=r.move*(.294+.095*smooth(1.8,3,speed));
    frequency=min(11.8,speed*PI*.5/max(.3,r.length))/(2*PI);
    r.shock=unit(hurt);
  }else{
    r.rate=mix(r.rate,speed,1-exp(-19*dt));
    r.move=mix(r.move,unit(speed/.94),1-exp(-12*dt));
    r.shock=mix(r.shock,hurt,1-exp(-34*dt));
    r.fast=smooth(1.5,3.77,r.rate);
    r.length=(1.26+.79*r.fast+(r.sprinter?.42:0)*smooth(3.6,6.5,r.rate))*r.stepSize;
    frequency=min(r.kind==='skitter'?3.56:2.73,r.rate/(r.length*r.scale[2]));
  }
  // Keep a swimmer's phase on the same replicated clock as its feet.
  // At rest the arms still scull. Preserve immersion when the death
  // animation is sampled without another live snapshot.
  if(state&&!r.player)r.swim=unit(state.swim||0);
  if(r.swim){
    const stroke=(.43+.79*smooth(.1,3.9,speed))*(r.boss?.67:r.brute?.83:r.stepSize);
    frequency=mix(frequency,stroke,r.swim);
  }
  r.cycle=(r.cycle+dt*frequency)%1;
  // Joiners and actors returning to view converge on the host's footsteps
  // across the 0/1 seam without quantizing every animated frame to network Hz.
  if(Number.isFinite(cycle)){
    const diff=cycle-r.cycle;
    r.cycle=r.synced?(1+r.cycle+(diff-Math.round(diff))*(1-exp(-22*dt)))%1:cycle;
    r.synced=true;
  }
}

// The pelvis trails the network location, keeping the breathing head
// just ahead of it. The roll follows the catching arm. Both joints and
// collision move in the same local space, even during a bank transition.
function swimBody(r,position,hip,chest,head,fall,strike,lift=0){
  const w=r.swim,phase=r.cycle*PI*2,roll=-sin(phase+.26),big=r.boss;
  const dive=cos(phase*2-.74),active=1-fall;
  const bob=.033*dive-.022*r.shock+.027*strike;
  position[0]=mix(position[0],(big?.265:.136)*roll,w);
  position[1]=mix(position[1],(big?-.137:-.171)+bob+.177*lift-.88*fall,w);
  position[2]=mix(position[2],big?-.935:-.489,w);
  hip[0]=mix(hip[0],1.26+.047*dive-.14*lift,w);
  hip[1]=mix(hip[1],-.048*roll,w);
  hip[2]=mix(hip[2],.09*roll,w);
  chest[0]=mix(chest[0],(big?-.436:-.245)-.066*dive-.125*lift-.065*strike,w);
  chest[1]=mix(chest[1],.059*roll,w);
  chest[2]=mix(chest[2],.245*roll*active,w);
  head[0]=mix(head[0],(big?-.826:-1.091)+.056*dive+.064*strike-.15*lift+.55*fall,w);
  head[1]=mix(head[1],.18*r.sign*max(0,roll*r.sign),w);
  head[2]=mix(head[2],-.337*roll,w);
}

// Each side catches half a turn apart. Bend early to push water back,
// then roll the elbow out and lift the hand before the next reach.
// Called only for rendered swimmers, never in the server's pose loop.
export function swimLimbs(r,s,thigh,shin,foot,upper,lower,palm,live,strike,lift=0){
  const w=r.swim*live,cycle=(r.cycle+(s<0?.5:0))%1;
  const catchUp=smooth(.66,.985,cycle);
  const drive=smooth(.03,.59,cycle)-catchUp;
  const bend=smooth(.015,.275,cycle)-smooth(.27,.57,cycle);
  const reach=smooth(.48,.72,cycle)-smooth(.76,.99,cycle);
  const flick=sin(6*PI*cycle+.34);
  const claw=s===r.sign?strike:0,extension=r.boss?1.565:1.925;
  const arm=w*(1-.93*lift);
  upper.rotation.x=mix(upper.rotation.x,-.4-extension*(1-drive)-.325*reach-.225*claw,arm);
  upper.rotation.y=mix(upper.rotation.y,s*(.01-.18*bend-.27*reach),arm);
  upper.rotation.z=mix(upper.rotation.z,s*(.15+.36*bend+1.96*reach),arm);
  lower.rotation.x=mix(lower.rotation.x,-.19-1.02*bend-.86*reach,arm);
  lower.rotation.y=mix(lower.rotation.y,-s*.105,arm);
  lower.rotation.z=mix(lower.rotation.z,-s*.13*reach,arm);
  palm.rotation.x=mix(palm.rotation.x,.19+.16*bend-.34*reach,arm);
  palm.rotation.y=mix(palm.rotation.y,-s*1.46,arm);
  palm.rotation.z=mix(palm.rotation.z,s*.092,arm);
  thigh.rotation.x=mix(thigh.rotation.x,.04+.24*flick,w);
  thigh.rotation.y=mix(thigh.rotation.y,s*.068,w);
  thigh.rotation.z=mix(thigh.rotation.z,s*.084,w);
  shin.rotation.x=mix(shin.rotation.x,.18+.15*sin(6*PI*cycle-.65),w);
  foot.rotation.x=mix(foot.rotation.x,.74+.17*flick,w);
}

// Joint tracks are in local axes. Keep root displacement in the simulation
// so a slow effect, a hard stop and an interrupted attack all stay in sync.
function motionSample(r,time,attack,climb){
  const {step,other,action,cycle,fast,move}=r;
  sampleClip(walk,cycle,step);
  if(fast){
    sampleClip(sprint,cycle,other);
    for(let i=0;i<step.length;i++)step[i]=mix(step[i],other[i],fast);
  }
  if(move<.999){
    sampleClip(idle,(time*.75)%1,other);
    for(let i=0;i<step.length;i++)step[i]=mix(other[i],step[i],move);
  }
  // Align the reaching hand to the simulation's contact frame, halfway
  // through the attack rather than halfway through the longer source clip.
  if(attack>0)sampleClip(scratch,attack>.5?.66*(1-attack):1-1.34*attack,action);
  if(climb>0)sampleClip(mantle,unit((climb-.56)/.44),action);
}

export function actorPose(r,time,attack,climb,dead=0){
  const {player,brute,runner,phase,tilt,limp,sign,cycle,move,shock,fast,stoop,droop}=r;
  const t=time+phase,fall=smooth(0,.87,dead),live=1-fall,flinch=shock*live;
  const a=cycle*PI*2,wave=sin(a),step=cos(a);
  if(!player)motionSample(r,t,unit(attack),climb);
  const flex=player?0:(brute?.32:.49)*move*live;
  const reachOver=climb>0?smooth(.54,.77,climb)*(1-smooth(.83,.99,climb)):0;
  const back=sin(a-.55),lead=cos(a-.26);
  const kick=limp*sign*wave,weight=move*live;
  const breath=sin(t*2.74)+.41*sin(t*4.01);
  const rise=.5-.5*cos(2*(a-fast*.6));
  const pull=climb>0?live*smooth(0,.13,climb)*(1-smooth(.83,1,climb)):0;
  // On a weak step the knee gives way briefly. The torso rolls over
  // this foot and the neck follows a fraction of a stride later.
  const buckle=limp*weight*(.5+.5*step*sign)**3;
  const lurch=player?0:(brute?.04:runner?.066:.091)*sin(a-.93)*weight;
  let hips=mix(.914,.853-.018*fast+rise*(.048+.047*fast)+.17*kick,move)+.003*breath-.38*buckle+
    flex*(r.step[0]+.013)-.16*reachOver;
  const hipTwist=-.102*step*weight,hipRoll=(.035*wave+.4*kick)*weight;
  const position=[(.025*wave+.35*kick)*weight,mix(hips,.148,fall),-.082*fall];
  const hip=[-1.53*fall,hipTwist,hipRoll+.33*fall*sign];
  // Wind up, make contact half-way through the swipe, then recover.
  const u=1-unit(attack);
  const strike=live*(player?0:1)*smooth(.14,.5,u)*(1-smooth(.57,1,u));
  const draw=live*(player?0:1)*smooth(0,.2,u)*(1-smooth(.2,.43,u));
  const yaw=.17*lead*weight+.042*sin(t*1.8)+sign*buckle+flex*r.step[2]*.51;
  const pitch=player?.064:(brute?.196:runner?.282:.227)+stoop+.031*breath+.89*buckle+flex*r.step[1]*.72;
  const stagger=player?0:flinch*(1-flinch)*4;
  const chest=[
    (pitch+.098*fast+.027*cos(2*a-.4)*weight+.23*strike+.08*pull+.39*reachOver-.115*draw-.34*flinch)*live+.07*fall,
    (yaw+(-.39*strike+.24*draw)*sign)*live,
    ((player?.024:.067)*(back*weight+.47*breath)+tilt*.54+.085*strike*sign+droop*sign+lurch+flex*r.step[3])*live+tilt*flinch+.11*stagger*sign
  ];
  const head=[
    -.81*pitch-.085*fast+.028*sin(t*4.3)-.33*flinch+.145*stagger+.4*buckle+.095*strike-.22*fall-.23*pull+.19*reachOver,
    (-.67*yaw+(player?.028:.085)*sin(t*1.4)+.29*strike*sign+flinch*.32*sign)*live,
    (player?.024:tilt+.049*sin(t*2.7)-.04*wave*weight+.039*sin(a-1.28)*weight-.46*droop*sign)+.29*flinch*sign+.47*fall*sign
  ];
  if(r.stance){
    const {hunch,air,brace,latch,fury}=r.stance;
    const k=(1-pull)*live;
    let sink=0,lean=0;
    if(r.kind==='wretch'){
      const {roam,inhale,shriek}=r.stance;
      // Slow, uneven breathing with brief head turns between steps.
      const tick=smooth(.78,.99,sin(2.11*t+.74*sin(3.27*t)));
      sink=.443*hunch+.061*fury+.034*roam+.12*inhale-.075*shriek;
      lean=.853*hunch+.169*fury-.122+.36*roam+.39*inhale-.51*shriek;
      head[0]+=k*(.727*hunch-.24*fury+(.29-.36*tick)*roam+.27*inhale-.33*shriek);
      head[1]+=k*(sign*.42*tick+.12*sin(1.94*t))*roam;
      head[2]+=k*(.23*sign+.046*sin(7*t)+.042*fury*sin(19*t)+sign*(.16-.35*tick)*roam-.16*sign*shriek);
      chest[2]+=k*(.15*hunch*sin(3*t)+roam*(.08*sign+.05*sin(2.14*t))+.037*shriek*sin(36*t));
    }else if(r.kind==='blister'){
      sink=.059+.066*brace;
      lean=-.209-.201*brace;
      head[0]+=k*(.28+.046*sin(8*t));
      chest[2]+=k*(.087*wave+.041*brace*sin(27*t));
    }else if(r.kind==='skitter'){
      // Drop the hips between spread knees. Twist over the planted arm
      // before each alternating rake. Hit volumes use this same pose.
      const rake=sin(t*6.1),crawl=r.stance.crawl||0;
      // A low, shoulder-led bound. Hold the face up even when the torso
      // is nearly parallel to the ground. The opposite hand takes weight.
      sink=.169+.126*hunch+.097*air+(.251+.048*rake*rake)*latch+crawl*(.215+.031*rise-.082*weight);
      lean=.421+.124*hunch+.508*air+(.137+.19*rake*rake)*latch+crawl*(.527-.093*fast);
      chest[1]+=k*crawl*.128*back*weight;
      head[1]-=k*crawl*.106*back*weight;
      head[0]-=k*.135*crawl;
      head[0]+=k*(.058-.11*air+.862*latch);
      chest[1]+=k*latch*.235*rake;
      head[1]-=k*latch*.29*rake;
      chest[2]+=k*(.115*lead*(1-air)*(1-latch)+.068*latch*rake);
      position[2]-=k*(.144*hunch+.061*air);
    }else if(r.kind==='quill'){
      sink=.18*brace;lean=.12+.38*brace;
      chest[2]+=k*.04*brace*sin(t*26);
    }else if(r.kind==='reel'){
      sink=.12*brace+.064*latch;
      lean=-.114-.233*brace+.102*latch;
      chest[2]-=k*(.136+.082*sin(2.7*t));
      head[2]+=k*(.27+.094*sin(t*1.7));
      head[0]-=k*(.14*latch+.29*brace);
    }
    chest[0]+=k*lean;head[0]-=k*lean*.84;
    hips-=k*sink;position[1]-=k*sink;
  }
  if(r.swim)swimBody(r,position,hip,chest,head,fall,strike,r.stance?.shriek);
  return {t,fall,live,flinch,wave,back,lead,weight,breath,pull,hips,hipTwist,hipRoll,strike,draw,
    position,hip,chest,head};
}

export function wardenPose(r,t,attack,charge,rest,dead=0,climb=0){
  // The slam reaches the ground at the end of the 1.6 s warning and
  // recovers on the host's rest timer, including for late joiners.
  const fall=smooth(.035,.86,dead),alive=1-fall;
  const raise=smooth(.02,.87,charge)*alive;
  const release=charge>.90?1-smooth(.90,1,charge):0;
  const slam=(1-release)*(charge>.90?1:1-smooth(.25,.69,.98-rest))*alive;
  const lifted=max(raise*(1-slam),release)*alive;
  const strike=sin(PI*unit(attack))*alive;
  const flinch=r.shock*alive;
  const movement=r.move*(1-lifted)*(1-slam)*alive;
  const stride=r.length*(1-lifted)*(1-slam)*alive;
  const gait=r.cycle*PI*2,swing=cos(gait),sway=sin(gait);
  const impact=(1-sway*sway)**3*movement;
  const rise=.018*sin(2.7*t)+.044*sway*sway*movement-.018*impact;
  const pull=smooth(0,.12,climb)*(1-smooth(.78,1,climb))*alive;
  const tuck=pull*smooth(.5,.79,climb);
  const low=(r.duck||0)*(1-pull)*alive;
  const hipHeight=mix(1.177+rise+.033*lifted-.085*strike-.16*tuck,.812,slam)-low*(.507-.32*slam);

  const position=[.061*sway*movement,mix(hipHeight,.448,fall),-.08*slam-.18*fall];
  const hip=[-1.54*fall,-.072*swing*movement,.038*sway*movement];
  const upright=mix(.136+.051*movement+.041*impact+.019*sin(t*1.8)+.19*strike-.21*flinch-.24*lifted+.29*tuck,.906,slam)*alive;
  const lean=mix(upright,1.125+.07*strike-.08*lifted,low);
  const chest=[lean,-.14*swing*movement-.24*strike+.052*sin(t*2.8)*alive*(1-slam),.074*sin(gait-.5)*movement+.065*flinch*(1-slam)];
  const head=[(.06-.54*lean-.38*low+.034*sin(2.13*t)-.23*flinch+.08*lifted)*alive-.11*fall,.107*swing*movement+.1*sin(t*1.36)*alive,.08*sin(1.67*t)*alive+.24*fall];
  if(r.swim)swimBody(r,position,hip,chest,head,fall,strike,lifted);
  return {fall,alive,slam,lifted,strike,flinch,movement,stride,swing,sway,hipHeight,lean,pull,tuck,
    position,hip,chest,head};
}
