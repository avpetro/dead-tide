const {sin}=Math;

// Local rotations override only the arm pass. Climbing, injury and death
// keep their existing clips. The leap uses a tucked rear leg and a lead knee.
export function driveMutation(kind,a,b,s,upper,lower,palm,thigh,shin,boot,t,moving,step,breath,draw,strike,live){
  const {hunch,brace,fury,air,latch}=a;
  const sway=step*s*moving,twist=sin(t*4.3+s),attack=strike*(s===1?1:.62);
  let pitch,yaw,spread,bend,curl,grip;
  if(kind==='wretch'){
    pitch=-.22+.38*sway-.36*fury-.57*hunch+.19*draw-1.42*attack;
    spread=.34+.104*twist-.089*hunch+.43*draw+.18*fury;
    yaw=s*(.114+.19*twist-.35*attack-.58*hunch);
    bend=-.41-.21*twist-.47*fury-1.37*hunch+.23*attack;
    curl=.35+.21*twist-.37*attack;
    grip=-.28-.26*twist-.69*draw-.24*hunch;
  }else if(kind==='blister'){
    pitch=-.26+.34*sway-.26*brace-1.24*attack;
    spread=.45+.052*breath+.53*brace+.31*draw;
    yaw=s*(.18-.54*attack);
    bend=-.44-.076*twist-.24*brace;
    curl=.21+.1*twist;
    grip=-.64+.24*twist+.42*brace;
  }else if(kind==='skitter'){
    pitch=-.797+.74*sway-.48*hunch-1.41*air-.92*attack-.81*latch+.34*latch*sin(16*t+s);
    spread=.49+.28*hunch+.22*draw+.19*air-.24*latch;
    yaw=s*(.114-.14*air-.19*latch);
    bend=-.77-.27*sway+.57*air-.48*hunch+.34*attack;
    curl=.18+.29*twist-.27*air;
    grip=-.58+.26*twist+.51*air;
    if(air>.001){
      thigh.rotation.x+=(s===1?-1.28:.94)*air;
      shin.rotation.x+=.76*air;boot.rotation.x+=.38*air;
    }
  }else{
    pitch=-.29+.43*sway-.47*brace-1.16*latch-1.13*attack;
    spread=.21+.49*brace+.25*draw+.081*twist;
    yaw=s*(.125-.44*latch-.11*brace);
    bend=-.71-.22*twist-.68*brace+.47*latch;
    curl=.29+.34*twist-.31*latch;
    grip=-.58-.19*twist+.44*brace;
  }
  upper.rotation.set(pitch*live-.12*(1-live),yaw*live,s*(spread*live+.29*(1-live)),'YXZ');
  lower.rotation.set(bend*live-.21*(1-live),-s*.14,0);
  palm.rotation.set(curl*live,-s*(.54+.19*twist),s*.12);
  b['hooks'+s].rotation.x=grip*live;
}
