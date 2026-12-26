// The station river shares one surface and one clock across all four
// reaches. The analytic skyline remains visible beyond the planar capture.
import {causticGLSL,focusMap} from 'tide/caustics.js';
import * as T from 'three';
import {seed,TAU} from 'tide/scenery.js';

let slopes;
function rippleTile(){
  if(slopes)return slopes;
  // Sum derivatives of periodic wave trains directly. Integer spatial
  // frequencies tile without a seam. Mipmaps soften the far shore.
  const n=256,random=seed(78304),cos=Float32Array.from({length:n},(_,i)=>Math.cos(TAU*i/n));
  const field=new Float32Array(n*n*2);
  for(let i=0;i<48;i++){
    const freq=3+59*(i/48)**2,angle=random()*TAU,phase=random()*n|0;
    const u=Math.round(freq*Math.cos(angle)),v=Math.round(freq*Math.sin(angle));
    const gain=11/freq;
    for(let y=0,j=0;y<n;y++)for(let x=0;x<n;x++){
      const c=cos[(x*u+y*v+phase)&255]*gain;
      field[j++]+=u*c;
      field[j++]+=v*c;
    }
  }
  const pixels=Uint8ClampedArray.from(field,s=>127.5+s);
  slopes=new T.DataTexture(new Uint8Array(pixels.buffer),n,n,T.RGFormat);
  slopes.wrapS=slopes.wrapT=T.RepeatWrapping;
  slopes.magFilter=T.LinearFilter;
  slopes.minFilter=T.LinearMipmapLinearFilter;
  slopes.generateMipmaps=true;slopes.anisotropy=4;slopes.needsUpdate=true;
  return slopes;
}

export function riverSurface(mats,crossing,level){
  const mat=mats.all.moat=new T.ShaderMaterial({
    fog:true,uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      clock:{value:0},caustics:{value:focusMap()},slope:{value:rippleTile()},gravel:{value:mats.all.shingle.map},
      deck:{value:new T.Vector3(crossing.w/2,crossing.z,crossing.d/2-.3)}
    },
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 point;
      varying float depth;
      void main(){
        point=position;
        depth=uv.y;
        vec4 mvPosition=modelViewMatrix*vec4(point,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      ${causticGLSL}
      varying vec3 point;
      varying float depth;
      uniform float clock;
      uniform vec3 deck;
      uniform sampler2D slope,gravel;
      const vec3 amber=vec3(1.,.39,.09);

      // Intersect the reflected ray with the station footprint. Paint
      // window slits, lanterns and lookout lights on its nearest face.
      vec3 station(vec3 sky,vec3 ray){
        vec2 inv=1./(ray.xz+vec2(.00001));
        vec2 nearest=-point.xz*inv-13.65*abs(inv);
        float t=max(nearest.x,nearest.y);
        vec3 hit=abs(point+ray*t);
        float x=min(hit.x,hit.z),y=hit.y;
        float tower=step(9.85,x);
        float height=mix(8.4,15.-abs(x-12.)*.91,tower);
        if(t<=0.||max(hit.x,hit.z)>13.7||y>height)return sky;
        float lamps=length(vec2(min(abs(x-2.55),abs(x-8.74)),y-2.46));
        lamps=min(lamps,length(vec2(x-8.74,y-6.22)));
        float slit=length(vec2(abs(x-12.)-1.29,min(abs(y-5.85),abs(y-9.57))*.43));
        float watch=length(vec2((x-12.)*.46,y-13.39));
        float light=.56/(1.+19.*lamps*lamps)+.32/(1.+40.*slit*slit)+.72/(1.+6.*watch*watch);
        return vec3(.014,.019,.026)+amber*light;
      }

      float post(vec3 ray,vec2 delta){
        vec3 axis=vec3(delta.x,.68,delta.y);
        float size=dot(axis,axis);
        vec3 off=axis-dot(axis,ray)*ray;
        return (step(0.,dot(ray,axis))*.26/(.039+dot(off,off)*6.)+.045)/(1.+size*.43);
      }
      void main(){
        vec2 p=point.xz;
        vec2 a=texture2D(slope,p*.134+vec2(-.012,.021)*clock).rg-.5;
        vec2 b=texture2D(slope,p.yx*vec2(.313,-.227)+vec2(.037,.008)*clock).gr-.5;
        float shore=min(depth,1.-depth);
        vec2 tilt=(a*.20+b*vec2(-.103,.103))*(.63+.37*smoothstep(.0,.13,shore));
        vec3 normal=normalize(vec3(tilt.x,1.,tilt.y));
        vec3 view=normalize(cameraPosition-point);
        float fresnel=pow(1.-clamp(dot(view,normal),0.,1.),4.);
        vec3 ray=reflect(-view,normal);

        float moon=max(0.,dot(ray,normalize(vec3(-34.,39.,-68.))));
        float canopy=.21+.041*sin(91.*ray.x+70.*ray.z)+.033*sin(237.*ray.z);
        vec3 sky=mix(vec3(.012,.024,.031),vec3(.08,.145,.215),smoothstep(canopy-.04,canopy+.09,ray.y));
        sky+=vec3(.46,.72,1.)*(.41*pow(moon,38.)+4.6*pow(moon,710.));
        sky*=.53+.47*smoothstep(.05,.53,1.-ray.y);
        vec3 reflected=station(sky,ray);

        // Fold the crossing lamps into one local quadrant.
        vec2 q=abs(p);
        vec3 r=vec3(ray.x*sign(p.x),ray.y,ray.z*sign(p.y));
        if(q.x>q.y){q=q.yx;r=r.zyx;}
        vec2 lamp=deck.xy-q;
        float lights=post(r,lamp)+post(r,lamp+vec2(.0,deck.z))+post(r,lamp-vec2(.0,deck.z));
        reflected+=lights*amber;
        #ifdef TIDE_MIRROR
          reflected=mirrorAt(point,tilt*.26,reflected,.64);
        #endif

        vec3 transmitted=refract(-view,normal,.75);
        vec2 bottom=p+transmitted.xz*min(shore*3.,.64)/max(.3,-transmitted.y);
        vec3 bed=texture2D(gravel,bottom/2.48).rgb;
        bed*=.82+1.46*focusLight(bottom,clock);
        float deep=smoothstep(.0,.18,shore+.031*b.y);
        vec3 water=mix(bed*vec3(.21,.29,.34),vec3(.004,.022,.027),deep);
        water+=reflected*(.24+.71*fresnel)*(.63+.37*deep);
        water*=1.+.36*a.y+.17*b.x;
        water*=.64+.36*smoothstep(deck.x,deck.x+.54,q.x);
        water+=vec3(.045,.078,.092)*(1.-smoothstep(.0,.008,abs(shore-.016+a.x*.027)))*(.55+b.x);
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  mat.userData.waterLevel=level;
  return mat.uniforms.clock;
}
