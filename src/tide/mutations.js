// Saltwater mutations. These grow directly into the animated actor's skin.
// Each creature uses one draw, one shared material and the original face rig.
export const mutations={
  wretch: {skin:'#c3c3b2',rags:'#323b3c',light:'#86edff',gape:.058,arm:.48,fore:.483,shoulder:.192},
  blister:{skin:'#99906b',rags:'#544736',light:'#e8fc57',gape:.029,arm:.325,fore:.29,shoulder:.322},
  skitter:{skin:'#9e7162',rags:'#3b3232',light:'#ff4421',gape:.033,arm:.334,fore:.344,shoulder:.236},
  reel:   {skin:'#817981',rags:'#302c36',light:'#ec91ff',gape:.041,arm:.35,fore:.323,shoulder:.194}
};
const {sin,cos,PI,min,max,abs}=Math;

export function growMutation({kind,strain,far,rng,C,V,positions,triangles,vert,shell,cloth,ball,pivot,chest}){
  const {skin,rags,light,arm,fore,shoulder}=strain;
  const w=kind==='wretch',b=kind==='blister',s=kind==='skitter',r=kind==='reel';
  const pale=w?'#d2c9aa':b?'#b9a162':s?'#ba8674':'#af9a9e';
  const meat=w?'#823b42':b?'#7d5031':s?'#9a3529':'#60314d';
  const crust=w?'#373536':b?'#48412e':s?'#48221e':'#3a283c';
  const seam='#431e27',bone='#d3bc94',ink='#201a20',both=[-1,1];
  const glow=v=>C(light).multiplyScalar(v);
  const n=far?8:15;
  // Curved sections using a transported frame. The first and last rings can
  // taper almost to a point, so even thin hooked digits hold up in profile.
  function strand(color,path,tip=color,N=far?4:6,lit=0){
    const start=positions.length/3,base=C(color),end=C(tip);
    let u;
    for(let k=0;k<path.length;k++){
      const [x,y,z,radius]=path[k],a=path[max(0,k-1)],d=path[min(path.length-1,k+1)];
      const dir=V(d[0]-a[0],d[1]-a[1],d[2]-a[2]).normalize();
      if(!u)u=abs(dir.y)>.76?V(0,0,1):V(0,1,0);
      const v=V().crossVectors(dir,u).normalize();
      u=V().crossVectors(v,dir).normalize();
      const t=k/(path.length-1),tone=base.clone().lerp(end,t*t),lamp=lit?glow(lit*t):null;
      for(let j=0;j<N;j++){
        const angle=2*PI*j/N,sx=cos(angle)*radius,sy=sin(angle)*radius;
        vert(x+u.x*sx+v.x*sy,y+u.y*sx+v.y*sy,z+u.z*sx+v.z*sy,tone,lamp,.76+.28*rng()+.08*t);
        if(k){
          const i=start+k*N+j,h=start+k*N+(j+1)%N;
          triangles.push(i-N,h-N,h,i-N,h,i);
        }
      }
    }
  }
  // Haunch, collapsed waist, thorax, and an open boatman's jacket. Keep the
  // shoulders elevated on the large strain and spread them on the pouncer.
  const broad=b?1.67:s?1.19:w?.9:1;
  cloth(skin,0,[[.913,.17,.117,0,.6,0,.81],[.994,.148,.115,0,.76,0,.23],[1.074,.124*broad,.103,0,.76],[1.16,.136*broad,.116,-.006],[1.24,.161*broad,.128,-.006],[1.34,.178*broad,.133,-.004],[1.391,.19*broad,.129,-.009],[1.438,.182*broad,.115,-.012],[1.49,.137*broad,.102,-.024],[1.528,.084,.071,-.009],[1.59,.058,.058,.021],[1.627,.044,.058,.022]],{stain:.76,n:21,rough:.003});
  cloth(rags,0,[[.834,.201,.163,-.01,.65,0,.75,.23],[.942,.189,.14,0,.85,0,.67,.25],[1.032,.159*broad,.124,0,.74,0,.25,.49],[1.157,.163*broad,.132,-.01,.95,0,0,.74],[1.308,.191*broad,.157,-.01,1,0,0,.92],[1.412,.21*broad,.153,-.012,1,0,0,1.03],[1.488,.159*broad,.147,-.011,1,0,0,.86],[1.525,.087,.105,-.004,.84,0,0,.45]],{n:23,open:1,stain:.42,torn:w?.249:.108,bias:.037,rough:.01});
  if(!b){
    for(const side of both){
      for(let j=0;j<(far?3:6);j++){
        const y=1.408-.044*j,z=.112+(j<3?j:6-j)*.006,x=side*broad*(.167-.007*j);
        strand(seam,[[.011*side,y-.024,z,.013],[x*.46,y,z+.003,.02],[x*.84,y-.016,.088,.019],[x,y-.076,.023,.007]],pale);
        strand(s?meat:pale,[[.014*side,y-.022,z+.011,.007],[x*.48,y+.002,z+.014,.011],[x*.85,y-.014,.093,.009],[x,y-.069,.042,.004]],skin);
      }
      strand(meat,[[side*.019,1.419,.103,.019],[side*.092,1.454,.096,.022],[side*shoulder,1.447,.023,.037]],pale);
      strand(skin,[[side*.049,1.571,.045,.021],[side*.038,1.492,.08,.016],[side*.008,1.419,.125,.006]],meat);
    }
    strand(meat,[[0,1.119,.107,.019],[0,1.236,.128,.029],[0,1.35,.136,.025],[0,1.435,.112,.019]],bone);
    if(!far)for(let j=0;j<10;j++){
      const y=1.079+j*.048,z=-.142-.032*sin(PI*j/10);
      ball(meat,0,y,z,.034,.035,.026,.23);
      ball(pale,0,y,z-.017,.019,.022,.028,.47);
    }
  }
  if(w){
    // Pairs of hooked growths fan out from the spine like a torn fishing net.
    for(const side of both){
      for(let j=0;j<4;j++){
        const y=1.239+j*.076,a=.184+j*.036;
        strand(seam,[[.034*side,y,-.126,.038],[a*.69*side,y+.028,-.241,.027],[a*.97*side,y+.129,-.268,.018],[a*side,y+.236+j*.017,-.242,.007],[a*.972*side,y+.261+j*.02,-.218,.0006]],bone,far?4:8);
      }
      for(let j=0;j<(far?2:5);j++){
        const x=(.081+.018*j)*side,fall=.54+.43*rng();
        strand('#34383a',[[x,1.411,-.126,.027],[x+.021*side,1.109,-.165,.02],[x+.049*side,fall+.116,-.21,.021],[x+.025*side,fall,-.221,.002]],'#65413e');
      }
      for(let j=0;j<3;j++){
        const y=1.4-.105*j;
        ball(meat,.015*side,y,.136,.023,.028,.016);
        ball(light,.015*side,y,.146,.009,.016,.008,0,0,.29*side,glow(.38));
      }
    }
  }
  if(s){
    // An overlapping dorsal crest leads the eye back along the leap arc.
    for(let j=0;j<7;j++){
      const y=1.079+j*.069,d=.117+.147*j/6;
      ball(crust,0,y,-.14,.103,.076,.069,-.24);
      strand(meat,[[0,y,-.147,.058],[0,y-.025,-.202,.042],[0,y-.12,-.139-d,.018],[0,y-.201,-.174-d,.001]],ink,7);
      if(!far)for(const side of both)strand(meat,[[.016*side,y+.025,-.194,.013],[.101*side,y+.038,-.152,.008],[.16*side,y-.014,-.089,.004]],light,5,.19);
    }
    for(const side of both){
      ball(crust,side*.138,1.454,-.05,.14,.092,.127,-.24,0,side*.55);
      for(let j=0;j<3;j++){
        const x=side*(.096+j*.055);
        strand(meat,[[x,1.49,-.046,.041],[x*1.3,1.532,-.123,.034],[x*1.61,1.525,-.266,.018],[x*1.79,1.461,-.37,.0006]],ink,far?4:8);
      }
    }
  }
  if(r){
    // The line emerges from this ring. A second muscular loop wraps over
    // the left shoulder and down the back so its silhouette reads from behind.
    for(let i=0;i<3;i++){
      const x=.154+.047*i,y=i*.042,th=.059-.012*i;
      const loop=[[-.043,1.212,.159,.045],[-x,1.294,.176,th],[-x-.028,1.467,.141,th],[-x-.028,1.611+y,.041,th],[-x,1.663+y,-.074,th],[-x*.84,1.604+y,-.176,th],[-x*.54,1.389,-.221,th],[-.052,1.193,-.154,.016]];
      strand(meat,loop,crust,n);
      if(!far)strand(skin,loop.map(([x,y,z])=>[x-th*.9,y,z,.009]),light,5,.17);
    }
    pivot('siphon',chest,0,1.282,.17);
    ball(crust,0,1.282,.157,.15,.141,.094);
    ball(ink,0,1.282,.212,.104,.096,.039);
    const N=far?10:18;
    for(let j=0;j<N;j++){
      const a=2*PI*j/N,h=cos(a),v=sin(a);
      ball(meat,h*.109,1.282+v*.102,.219,.031,.032,.038,0,0,a);
      strand(j%2?skin:bone,[[h*.104,1.282+v*.09,.238,.014],[h*.077,1.282+v*.068,.276,.009],[h*.049,1.282+v*.042,.283,.001]],light,5,.47);
      if(j%2===0)ball(light,h*.069,1.282+v*.064,.247,.011,.012,.013,0,0,0,glow(.81));
    }
    for(const side of both)strand(crust,[[side*.11,1.304,.208,.031],[side*.172,1.25,.257,.022],[side*.189,1.147,.268,.013],[side*.131,1.096,.234,.003]],skin);
  }
  if(b){
    // The distended belly and external sacs inflate together on the fuse.
    pivot('sacs',chest,0,1.207,.01);
    cloth(skin,0,[[.821,.154,.128,0,.47],[.867,.251,.219,.062,.68],[.939,.309,.279,.086],[1.081,.357,.322,.074],[1.187,.362,.327,.066],[1.293,.346,.287,.043],[1.403,.326,.256,-.009],[1.483,.268,.184,-.034],[1.561,.109,.123,-.047]],{n:28,stain:.48,rough:.012});
    function cyst(x,y,z,d){
      const a=rng()-.5,h=.87+.33*rng();
      ball('#694029',x,y,z,d*1.09,d*h*1.12,d*1.09,a,.4,a);
      ball('#c99640',x*1.038,y+.008,z+.027,d,d*h,d,a,.4,a,glow(.089));
      ball('#c1c543',x*1.052,y+.019,z+d*.518,d*.77,d*h*.79,d*.661,a,.4,a,glow(.28));
      if(!far){
        ball('#e7e388',x*1.046-d*.162,y+d*.34,z+d*1.06,d*.23,d*.165,d*.13,0,0,a,glow(.53));
        for(let j=0;j<3;j++){
          const k=j*2.094+a;
          strand('#784023',[[x+d*cos(k),y+d*sin(k),z,.008],[x+.73*d*cos(k+.21),y+.73*d*sin(k+.21),z+d*.75,.006],[x+.38*d*cos(k),y+.38*d*sin(k),z+d*1.08,.002]],'#704632',4);
        }
      }
    }
    for(const side of both){
      const d=side===1?.156:.104;
      cyst(side*.243,1.466,.054,d);
      cyst(side*.199,1.364,.157,.094);
      cyst(side*.267,1.387,-.137,.157);
      cyst(side*.138,1.504,-.199,d);
      cyst(side*.128,side>0?1.183:1.086,.343,side>0?.076:.099);
      cyst(side*.197,side>0?1.043:1.213,.298,side>0?.055:.037);
      cyst(side*.248,1.234,.264,.056);
      if(!far)for(let i=0;i<13;i++){
        const x=side*(.056+.21*rng()),y=.964+.351*rng(),U=x/.36,V=(y-1.11)/.307;
        cyst(x,y,.065+.319*Math.sqrt(max(.15,1-U*U-V*V)),.011+.027*rng());
      }
    }
    // A branching rupture follows the curvature of the abdomen.
    const split=[[-.083,.92,.333,.008],[-.046,.948,.368,.016],[-.038,.973,.378,.017],[-.04,1.013,.395,.024],[-.012,1.047,.398,.029],[.008,1.083,.404,.021],[-.012,1.124,.402,.037],[-.014,1.169,.402,.033],[-.008,1.199,.385,.026],[.035,1.21,.377,.029],[.044,1.237,.363,.013],[.041,1.266,.346,.012],[.059,1.293,.329,.007],[.056,1.333,.299,.002]];
    strand(seam,split,meat,8);
    strand('#c48834',split.map(([x,y,z,t])=>[x,y,z+t*.84,t*.47]),'#9b4b2e',6,.33);
    for(let j=2;j<split.length-2;j++){
      const [x,y,z,t]=split[j],d=j%2?1:-1;
      ball(j%3===0?'#d2ca58':'#d0a039',x,y,z+t,.69*t,.91*t,.56*t,0,0,0,glow(.55));
      strand(seam,[[x,y,z+t*.66,t*.55],[x+.034*d,y+.021,z+.009,.009],[x+.072*d,y+.022,z-.004,.008],[x+.099*d,y+.046,z-.027,.003],[x+.134*d,y+.037,z-.053,.0008]],meat,4);
    }
    for(let j=0;j<2;j++){
      const side=j?1:-1;
      strand(rags,[[side*.16,.89,.26,.027],[side*.251,1.01,.292,.039],[side*.288,1.166,.228,.033],[side*.31,1.29,.173,.021],[side*.304,1.411,.074,.013]],crust);
    }
  }
  // The altered shoulder, elbow and wrist rest offsets are baked into both
  // levels of detail. All finger joints pivot about the metacarpal arch.
  for(const side of both){
    const x=side*shoulder,E=1.419-arm,H=E-fore,F=w?1.84:b?1.21:s?1.45:r&&side<0?1.41:1.1;
    const U=b?1.74:s?1.31:w?.86:1.01;
    const upper=pivot('upper'+side,chest,x,1.419);
    cloth(skin,x,[[E-.036,.038*U,.037*U,0,.62],[E+.027,.046*U,.048*U],[E+.113,.043*U,.052*U],[1.296,.057*U,.061*U],[1.384,.074*U,.078*U,0,.92,-.012*side,.08],[1.445,.081*U,.087*U,0,.96,-.021*side,.27],[1.494,.049*U,.061*U,-.015,.77,-.044*side,.57]],{n:13,rough:.003,stain:.67});
    cloth(rags,x,[[1.303,.069*U,.076*U],[1.365,.078*U,.081*U],[1.442,.09*U,.098*U,0,1,-.017*side,.21],[1.477,.074*U,.089*U,-.01,1,-.038*side,.36],[1.501,.036*U,.052*U,-.021,.8,-.07*side,.68]],{n:12,torn:.106,stain:.59,rough:.008});
    strand(meat,[[x,1.344,.057*U,.017],[x-side*.014,1.277,.054*U,.02],[x+side*.004,E+.087,.049*U,.014],[x,E+.008,.039*U,.006]],pale);
    const lower=pivot('lower'+side,upper,x,E);
    shell(skin,x,[[H-.018,.028*F,.023*F,0,.67],[H+.018,.031*F,.029*F],[H+fore*.34,.037*U,.031*U],[E-.113,.055*U,.053*U],[E-.043,.056*U,.054*U],[E+.009,.043*U,.042*U,0,.7,0,.37],[E+.041,.035*U,.039*U,0,.54,0,.75]],n,.006);
    for(const k of both){
      strand(k===1?meat:crust,[[x+.014*k,E-.006,.037*U,.014],[x+.022*k,E-.082,.049*U,.015],[x+.018*k,H+.093,.034*U,.011],[x+.021*k,H,.02*F,.008]],pale);
      if(!far)strand(meat,[[x+.017*k,E,-.029*U,.012],[x+.027*k,E-.134,-.047*U,.013],[x+.019*k,H+.106,-.03*U,.007],[x+.023*k,H,-.021*F,.009]],pale);
    }
    if(w||s){
      strand(meat,[[x,H+.062,-.019,.019],[x+.025*side,E-.133,-.036,.039],[x+.043*side,E-.068,-.087,.035],[x+.068*side,E+.039,-.142,.02],[x+.076*side,E+.103,-.148,.001]],w?bone:ink,n);
      if(s)for(let j=0;j<3;j++){
        const y=E-.061-.064*j;
        strand(crust,[[x+.046*side,y,-.009,.035],[x+.087*side,y+.035,-.076,.026],[x+.126*side,y+.138,-.113,.001]],'#bb4b39',6,.067);
      }
    }
    if(r||b)for(let j=0;j<5;j++){
      const y=H+.042+j*.057;
      ball(crust,x,y,0,.046*U,.033,.052*U,0,.25,j%2?.34:-.34);
      ball(light,x+side*.026*U,y,.035*U,.014,.012,.017,0,0,0,glow(.2));
    }
    const palm=pivot('palm'+side,lower,x,H);
    const knuckle=H-.084*F;
    shell(w?skin:crust,x,[[knuckle-.019*F,.041*F,.016*F,.008,.61],[knuckle,.055*F,.021*F,.008],[H-.036*F,.043*F,.028*F],[H,.031*F,.027*F,0,.9,0,.26],[H+.027,.026*F,.024*F,0,.75,0,.67]],n,.005);
    strand(meat,[[x-side*.021*F,H-.031*F,.007,.021*F],[x-side*.067*F,H-.067*F,.038*F,.017*F],[x-side*.076*F,H-.104*F,.067*F,.011*F],[x-side*.063*F,H-.126*F,.087*F,.001]],bone);
    pivot('hooks'+side,palm,x,knuckle,.008);
    for(let j=0;j<4;j++){
      const m=j-1.5,A=x+.024*F*m*side,B=x+(w?.068:.047)*F*m*side;
      const L=F*(w?.151:s?.122:.091)*(1-.13*abs(m+.33));
      const z=.007+.006*rng();
      strand(w?skin:meat,[[A,knuckle+.014,z,.012*F],[(A+B)*.5,knuckle-L*.41,z-.015*F,.011*F],[B,knuckle-L*.74,z-.008,.011*F],[B,knuckle-L,z+.029*F,.0087*F]],crust);
      strand(crust,[[B,knuckle-L*.94,z+.022*F,.011*F],[B,knuckle-L-.014*F,z+.044*F,.007*F],[B-m*.009*side,knuckle-L-.021*F,z+(w?.097:.069)*F,.0007]],w?bone:pale);
      if(!far)ball(meat,(A+B)*.5,knuckle-L*.41,z-.015*F,.0127*F,.014*F,.013*F);
    }
  }
  // Keep the human eye line visible among the newly grown plates. Teeth,
  // lids and the moving jaw are supplied by the original face mesh.
  pivot('head',chest,0,1.581,.021);
  for(const side of both){
    strand(w?skin:crust,[[.007*side,1.684,.137,.012],[.044*side,1.698,.128,.019],[.071*side,1.716,.092,.023],[.075*side,1.692,.018,.024]],meat);
    strand(meat,[[.037*side,1.649,.129,.008],[.065*side,1.65,.099,.02],[.072*side,1.607,.073,.014],[.065*side,1.571,.093,.002]],pale);
    if(!far)for(let j=0;j<3;j++){
      const x=side*(.029+.009*j);
      strand(seam,[[x,1.67,.143,.003],[x-.002,1.654,.135,.003],[x+.002,1.621,.135,.001]],meat,4);
    }
    if(w){
      for(let j=0;j<4;j++){
        const x=side*(.028+j*.017),y=1.776-j*.018;
        strand(skin,[[x,y-.041,.103,.019],[x*1.27,y,.039,.023],[x*1.68,y+.038,-.031,.018],[x*2.06,y+.079,-.084,.011],[x*2.16,y+.106,-.145,.0005]],bone);
        strand(crust,[[x*1.31,y,.018,.011],[x*1.47,y-.099,-.043,.01],[x*1.51,y-.263,-.061,.007],[x*1.69,y-.318-.194*rng(),-.038,.0007]],meat);
      }
    }else if(b){
      for(let j=0;j<4;j++){
        const x=side*(.064+.022*rng()),y=1.708-.038*j,z=.034+.019*rng();
        ball(meat,x,y,z,.057,.049,.055);
        ball('#c59646',x*1.17,y,z+.016,.043,.043,.053,0,0,0,glow(.133));
      }
    }else if(s){
      for(let j=0;j<3;j++){
        const x=side*(.013+.025*j),y=1.766-j*.016;
        strand(crust,[[x,y-.061,.103,.023],[x*1.38,y,.07,.037],[x*1.63,y+.019,-.029,.032],[x*1.69,y-.043,-.173,.016],[x*1.73,y-.147,-.221,.001]],meat);
      }
      strand(meat,[[.062*side,1.633,.072,.034],[.111*side,1.611,.106,.021],[.119*side,1.577,.192,.015],[.065*side,1.559,.224,.001]],bone);
    }else{
      for(let j=0;j<3;j++){
        const x=side*(.067+j*.014);
        strand(meat,[[x,1.698,.016,.021],[x*1.19,1.636,.061,.021],[x*1.14,1.539,.116,.017],[x*.77,1.49-j*.028,.163,.012],[x*.63,1.479-j*.028,.203,.001]],pale,6,.16);
      }
    }
  }
}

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
