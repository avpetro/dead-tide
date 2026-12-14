// The skylight, rain-streaked windows and suspended dust use one shared
// texture each. No network requests, video textures or particle simulation.
import * as T from 'three';
import {paper,seed,clamp,TAU} from 'tide/scenery.js';

function glass(seedNo,skylight){
  const r=seed(seedNo);
  return paper(512,768,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [t,a,b] of [[0,'#34475c','#243849'],[.42,'#8195a3','#4d677b'],[.71,'#92b0bf','#4c7182'],[1,'#314962','#13242f']]){
      g.addColorStop(t,skylight?a:b);
    }
    c.fillStyle=g;c.fillRect(0,0,w,h);
    // Out-of-focus clouds and a skyline, seen through imperfect old glass.
    for(let i=0;i<126;i++){
      const x=r()*w,y=r()*h,q=r()*210+60;
      const mist=c.createRadialGradient(x,y,0,x,y,q);
      mist.addColorStop(0,r()<.61?'#2026383a':'#b7dce92c');mist.addColorStop(1,'#29394200');
      c.fillStyle=mist;c.fillRect(x-q,y-q,q*2,q*2);
    }
    if(!skylight){
      c.filter='blur(5px)';
      for(let x=-25;x<w;){
        const a=84+r()*116,base=300+r()*317;
        c.fillStyle=r()>.35?'#17212ec3':'#252e3ec9';c.fillRect(x,base,a,h-base);
        c.fillRect(x+.56*a,base-39,29,50);c.fillRect(x+a*.7,base-96,5,106);
        for(let i=x+10;i<x+a-15;i+=26)for(let j=base+20;j<h;j+=39){
          if(r()<.83)continue;
          c.fillStyle=r()<.8?'#b2afa370':'#e3a960d5';
          c.fillRect(i,j,16,19);
        }
        x+=a;
      }
      c.filter='none';
    }
    for(let i=0;i<139;i++){
      const x=r()*w,y=r()*h,length=r()**2*298+19;
      c.lineWidth=.36+r()*2.2;c.strokeStyle=i%3?'#b0ccde2b':'#111d2d3e';
      c.beginPath();c.moveTo(x,y);
      for(let t=0;t<length;t+=13)c.lineTo(x+.172*t+Math.cos(t*.189+i)*(r()*1.52),y+t);
      c.stroke();
    }
    for(let i=0;i<5754;i++){
      const x=r()*w,y=r()*h,d=r()**3*1.91+.32;
      c.fillStyle='#1e273a6c';c.beginPath();c.ellipse(x,y,d,d*1.27,-.18,0,TAU);c.fill();
      c.fillStyle='#e2fbff89';c.fillRect(x-d*.5,y-d*.76,d,d*.47);
    }
    if(skylight){
      const cracks=(x,y,angle,n,length)=>{
        c.strokeStyle='#142230a8';c.lineWidth=.91;
        for(let j=0;j<n;j++){
          const a=angle+r()*.51-.255,u=x+length*Math.cos(a),v=y+length*Math.sin(a);
          c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
          if(length>8&&r()<.42)cracks(x,y,a+(r()<.5?-.77:.8),7,length*.43);
          x=u;y=v;
        }
      };
      for(let i=0;i<8;i++)cracks(288,130,TAU*r(),6+r()*16,12);
    }
    const vignette=c.createRadialGradient(w/2,h/2,67,w/2,h/2,440);
    vignette.addColorStop(0,'#160f0d00');vignette.addColorStop(.68,'#130e1111');vignette.addColorStop(1,'#0b0b0cca');
    c.fillStyle=vignette;c.fillRect(0,0,w,h);
  });
}

export function nightGlass({flat}){
  for(const roof of [true,false]){
    const map=glass(roof?247:612,roof);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    const m=flat(roof?'skylight':'rain',map,{side:T.DoubleSide});
    m.userData.gain=roof?1.37:1.83;
  }
}

export function suspended(scene,hotel,light,materials){
  const n=hotel?1950:940,r=seed(31791),geometry=new T.BufferGeometry();
  const pos=new Float32Array(n*3);
  for(let i=0;i<n;i++){
    pos[3*i]=(r()-.5)*(i%4?38:97);
    pos[3*i+1]=r()*9.38+.1;pos[3*i+2]=(r()-.5)*(i%2?53:96);
  }
  const uniforms={age:{value:0},width:{value:1},day:{value:hotel?0:1}};
  geometry.setAttribute('position',new T.BufferAttribute(pos,3));
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float age,width,day;
      varying float value;
      void main(){
        float f=position.z*.8+position.x*.231+age*(.46+.05*position.y);
        vec3 leaf=position+vec3(sin(f)*.51,.34*cos(f*.54),sin(.8*f)*.52);
        leaf+=vec3(2.28,.67,-1.15)*day*sin(.71*f);
        vec4 here=modelViewMatrix*vec4(leaf,1.);
        gl_Position=projectionMatrix*here;
        float l=length(here.xyz);
        value=(1.-smoothstep(7.,22.,l))*smoothstep(.5,2.11,l)*(.086+.09*pow(.5+.5*cos(f*2.),3.));
        gl_PointSize=clamp(width*(.026+abs(cos(f))*.012)/max(l,1.5),1.7,6.);
      }`,
    fragmentShader:`varying float value;
      void main(){
        float fade=1.-smoothstep(.02,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.834,.538,value*fade);
      }`
  });
  const points=new T.Points(geometry,material);
  points.name=hotel?'Suspended dust':'Pollen';points.renderOrder=4;scene.add(points);
  return (t,dt,mode,cam,p,state,ctrl,renderer)=>{
    points.visible=!!mode&&p.floor>=0&&!ctrl.steady;
    uniforms.age.value=t;
    uniforms.width.value=renderer.domElement.height;
    if(hotel){
      for(const key of ['skylight','rain'])materials.all[key].color.setScalar(1+light.storm.flash*2.85);
    }
  };
}
