const {sin}=Math;

// Local arm rotations and the Skitter's tucked leap. The Wretch gathers
// her arms, throws them wide on the cry, then reaches into the chase.
export function driveMutation(kind,a,b,s,upper,lower,palm,thigh,shin,boot,t,moving,step,breath,draw,strike,live){
  const {hunch,brace,fury,air,latch}=a;
  const sway=step*s*moving,twist=sin(t*4.3+s),attack=strike*(s===1?1:.62);
  let pitch,yaw,spread,bend,curl,grip;
  if(kind==='quill'){
    // The Quill uses the walker's hands. Brace both arms for a spine shot.
    upper.rotation.x-=.73*brace*live;
    upper.rotation.z+=s*.47*brace*live;
    lower.rotation.x-=.52*brace*live;
    return;
  }
  if(kind==='wretch'){
    const {roam,inhale,shriek}=a;
    pitch=-.22+.38*sway-.36*fury-.57*hunch+.19*draw-1.42*attack;
    spread=.34+.104*twist-.089*hunch+.43*draw+.18*fury;
    yaw=s*(.114+.19*twist-.35*attack-.58*hunch);
    bend=-.41-.21*twist-.47*fury-1.37*hunch+.23*attack;
    curl=.35+.21*twist-.37*attack;
    grip=-.28-.26*twist-.69*draw-.24*hunch;
    // Asymmetric hang during the stalk, with the wrists lagging the gait.
    const spasm=sin(t*20+s);
    pitch+=roam*(-.32-.23*sway+.07*s)+.35*sway*fury-.52*inhale-(1.08-.24*s+.064*spasm)*shriek;
    spread+=roam*(.02-.077*twist)-.13*inhale+(.18+.12*s)*shriek;
    yaw-=s*(.24*inhale+.32*shriek);
    bend+=roam*(-.19+.16*twist+.05*s)-.68*inhale+(-.25+.15*twist+.12*s)*shriek;
    curl+=roam*(-.13*twist+.16*sway)+(.15+.18*spasm)*shriek;
    grip+=(.13*twist-.31)*roam-.67*inhale-.26*shriek;
  }else if(kind==='blister'){
    pitch=-.26+.34*sway-.26*brace-1.24*attack;
    spread=.45+.052*breath+.53*brace+.31*draw;
    yaw=s*(.18-.54*attack);
    bend=-.44-.076*twist-.24*brace;
    curl=.21+.1*twist;
    grip=-.64+.24*twist+.42*brace;
  }else if(kind==='skitter'){
    pitch=-.797+.74*sway-.48*hunch-1.41*air-.92*attack-.81*latch+.13*latch*sin(16*t+s);
    spread=.49+.28*hunch+.22*draw+.19*air-.24*latch;
    yaw=s*(.114-.14*air-.19*latch);
    bend=-.77-.27*sway+.57*air-.48*hunch+.34*attack;
    curl=.18+.29*twist-.27*air;
    grip=-.58+.26*twist+.51*air;
    const crawl=(a.crawl||0)*live;
    if(crawl>.001){
      // Swing opposite the supporting hind foot. Fold the elbow on the
      // forward reach, extend on contact, and let the wrist trail behind.
      const fold=.5+.5*sway;
      pitch+=crawl*(-1.13+.50*sway-.36*hunch-pitch);
      spread+=crawl*(.31+.16*hunch-spread);
      bend+=crawl*(-.27-.77*fold+.11*hunch-bend);
      curl+=crawl*(.62-.38*fold-curl);
      grip+=crawl*(-.2-.28*fold-grip);
      thigh.rotation.z+=s*.30*crawl;
      thigh.rotation.x+=.29*crawl;
      boot.rotation.x+=.21*crawl;
    }
    if(latch>.001){
      const swipe=sin(t*6.1)*s;
      pitch+=latch*(-.05-.88*swipe);
      spread+=latch*(.22+.16*swipe);
      yaw-=s*.12*latch;
      bend-=latch*(.1+.06*swipe);
      thigh.rotation.z+=s*.52*latch;
      thigh.rotation.x+=.43*latch;
      shin.rotation.x+=.07*latch;
      boot.rotation.x+=.38*latch;
    }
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
