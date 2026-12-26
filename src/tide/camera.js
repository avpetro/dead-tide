// Fixed centre, curved periphery. Invert the same radial equation for tags
// as for the scene. HUD, reticle and all menu text remain at screen resolution.
export function projectLens(v,k){
  if(!k)return v;
  const r2=v.x*v.x+v.y*v.y;
  let f=1;
  // Invert the radial cubic via Newton iterations, including near image
  // corners where the fixed-point approximation loses screen pixels.
  for(let i=0;i<4;i++){
    const d=k*r2*f*f;
    f-=((1+d)*f-(1+2*k))/(1+3*d);
  }
  v.x*=f;v.y*=f;
  return v;
}
export const lensFov=(angle,k)=>Math.atan((1+2*k)*Math.tan(angle*Math.PI/360))*360/Math.PI;

// A pin is a temporary camera cut. Leave the input heading alone so the
// player gets the same heading back on rescue, including on a remote client.
export function pinView(body,p,attacker,blend,motion,age,shake){
  const yaw=attacker.yaw,dx=Math.sin(yaw),dz=Math.cos(yaw);
  const impact=motion*Math.sin(Math.PI*blend);
  const jolt=motion*(.011*Math.sin(8*age)+shake*.46*Math.cos(43*age));
  const angle=yaw-body.yaw;
  body.yaw+=blend*Math.atan2(Math.sin(angle),Math.cos(angle));
  body.pitch+=blend*(1.035+jolt-body.pitch);
  body.roll+=blend*(.14*motion-jolt-body.roll)+.105*impact;
  // Stay inside the survivor's collision radius even with a wall behind us.
  body.x+=blend*(p.x+dx*.245-body.x);
  body.z+=blend*(p.z+dz*.245-body.z);
  body.y+=blend*((p.floor||0)+(p.y||0)+.24+jolt*.54-body.y);
}

// Fragment programs kept separate from Three so they can be tested in isolation.
// Half-float scene values stay linear until the last, single display conversion.
export function createCameraPass(T,renderer){
  const enabled=renderer.extensions.has('EXT_color_buffer_float');
  if(!enabled)return {begin:()=>{},end:()=>{},reset:()=>{},available:false};
  const options={type:T.HalfFloatType,depthBuffer:false};
  const frame=new T.WebGLRenderTarget(1,1,{...options,depthBuffer:true});
  // High and Ultra attach a readable depth buffer. The colour pass remains the
  // same size in Adaptive, with no extra render or depth copy there.
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
  const corners=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,depthBuffer:false});
  const light=new T.WebGLRenderTarget(1,1,{...options,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
  const meter=[0,1].map(()=>new T.WebGLRenderTarget(1,1,options));
  const triangle=new T.BufferGeometry();
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const cam=new T.Camera(),scene=new T.Scene();
  const material=(uniforms,source)=>new T.ShaderMaterial({uniforms,
    depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=.5+.5*position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 st;\n'+source
  });
  // Paired depth slopes cancel on flat surfaces and retain concave contacts.
  // Sample in view-space units so a curb keeps the same penumbra when zooming.
  const shade=material({zMap:{value:depth},nf:{value:new T.Vector2()},project:{value:new T.Vector2()}},`
    uniform highp sampler2D zMap;
    uniform vec2 nf,project;
    float readZ(vec2 p){
      float d=texture2D(zMap,p).r;
      return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));
    }
    float cover(vec2 off,float z,float rad){
      vec2 dz=z-vec2(readZ(st+off),readZ(st-off));
      vec2 slope=dz*inversesqrt(rad*rad+dz*dz);
      vec2 w=1.-smoothstep(vec2(.18),vec2(.75),abs(dz));
      return max(0.,dot(w,slope)-.11);
    }
    void main(){
      float z=readZ(st);
      float occ=0.;
      if(z<48.){
        vec2 px=project/z;
        occ=cover(px*vec2(.104,0.),z,.104)+cover(px*vec2(0.,.104),z,.104)
            +cover(px*vec2(.17,.17),z,.24)+cover(px*vec2(.17,-.17),z,.24);
      }
      gl_FragColor=vec4(1.-min(.43,occ*.151)*(1.-smoothstep(21.,48.,z)),0.,0.,1.);
    }`);
  // Ultra reconstructs the visible surfaces from the world depth, before
  // the hands clear it. Spiral samples integrate contact shading and nearby
  // surface colour. The kernel stays put when the camera stops. No history
  // buffer, temporal ghosting, or readback on the render thread.
  const gathers=new T.WebGLRenderTarget(1,1,{...options,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const resolved=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const zTools=`
    uniform highp sampler2D zMap;
    uniform vec2 nf,project;
    float zAt(vec2 uv){
      float d=texture2D(zMap,uv).r;
      return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));
    }
  `;
  const gather=material({...shade.uniforms,image:{value:frame.texture}},zTools+`
    uniform sampler2D image;
    // Positive X and Y, camera looks down negative Z. Snap the sample to
    // the depth texel's centre to avoid false cavities on sloping planes.
    vec3 pointAt(vec2 p){
      return vec3((p-.5)/project,-1.)*zAt(p);
    }
    vec3 tangent(vec2 p,vec2 stepUV,vec3 here){
      vec3 pos=pointAt(p+stepUV)-here,neg=here-pointAt(p-stepUV);
      return abs(pos.z)<abs(neg.z)?pos:neg;
    }
    void main(){
      vec2 size=vec2(textureSize(zMap,0)),pixel=1./size;
      vec2 uv=(floor(st*size)+.5)*pixel;
      vec3 P=pointAt(uv);
      float z=-P.z;
      gl_FragColor=vec4(1.,1.,1.,z);
      if(z>=52.)return;
      vec3 dx=tangent(uv,vec2(pixel.x,0.),P);
      vec3 dy=tangent(uv,vec2(0.,pixel.y),P);
      vec3 normal=cross(dx,dy);
      normal*=inversesqrt(max(1.e-18,dot(normal,normal)));
      // Interleave four orientations. Resolve across adjacent samples on
      // the same surface, preserving fine railings against distant walls.
      float phase=dot(mod(floor(gl_FragCoord.xy),2.),vec2(1.43,3.18));
      vec2 dir=vec2(cos(phase),sin(phase));
      vec2 radius=project*min(.42,1.22/z);
      float occluded=0.;
      vec3 tint=vec3(0.);
      for(int i=0;i<12;i++){
        float s=(float(i)+.5)/12.;
        vec2 target=(floor((uv+dir*radius*(.052+.948*s*s))*size)+.5)*pixel;
        dir=mat2(-.737369,.675490,-.675490,-.737369)*dir;
        if(any(lessThan(target,vec2(0.)))||any(greaterThan(target,vec2(1.))))continue;
        vec3 v=pointAt(target)-P;
        float d2=dot(v,v);
        float cosine=max(0.,dot(normal,v)*inversesqrt(d2+.00014)-.045);
        float w=cosine*(1.-smoothstep(.012,1.62,d2))/(1.+3.75*d2);
        occluded+=w;
        if(w>.012){
          vec3 incident=clamp(texture2D(image,target).rgb,0.,2.4);
          tint+=w*incident/(incident+vec3(.34));
        }
      }
      float fade=1.-smoothstep(23.,52.,z);
      float shadow=min(.54,occluded*.185);
      vec3 bounce=tint*(.123/(1.+occluded));
      gl_FragColor=vec4(vec3(1.)+fade*(bounce-shadow),z);
    }`);
  const resolveContact=material({...shade.uniforms,nearby:{value:gathers.texture}},zTools+`
    uniform highp sampler2D nearby;
    void main(){
      // The alpha channel holds view-space depth. Reject samples across
      // silhouettes instead of blurring the background over a foreground edge.
      float z=zAt(st);
      vec3 result=vec3(1.);
      if(z<52.){
        vec2 grid=vec2(textureSize(nearby,0));
        vec2 centre=st*grid-.5;
        vec2 frac=fract(centre);
        vec2 start=floor(centre);
        float invBand=1./(.037+z*.008);
        float sum=.026;
        result=vec3(sum);
        for(int i=0;i<4;i++){
          vec2 d=vec2(float(i%2),float(i/2));
          vec4 tap=texture2D(nearby,(start+d+.5)/grid);
          vec2 bilinear=1.-abs(d-frac);
          float dz=(tap.a-z)*invBand;
          float w=(bilinear.x*bilinear.y+.13)/(1.+dz*dz);
          result+=tap.rgb*w;
          sum+=w;
        }
        result/=sum;
      }
      // 1.0 maps exactly to 204 in the compact linear unorm8 buffer.
      gl_FragColor=vec4(result*.8,1.);
    }`);
  const down=material({frame:{value:frame.texture},dx:{value:new T.Vector2()}},`
    uniform sampler2D frame;
    uniform vec2 dx;
    // Extract before averaging. A narrow filament or flame must survive
    // downsampling even if the other three samples are in shadow.
    vec3 bright(vec3 rgb){
      vec3 c=clamp(rgb,vec3(0.),vec3(9.));
      float peak=max(c.r,max(c.g,c.b));
      float excess=max(0.,peak-.65);
      return c*(excess*excess/(.29+excess*excess));
    }
    void main(){
      vec2 a=dx*vec2(1.,-1.);
      vec3 nw=texture2D(frame,st+dx).rgb,se=texture2D(frame,st-dx).rgb;
      vec3 ne=texture2D(frame,st+a).rgb,sw=texture2D(frame,st-a).rgb;
      vec3 c=(nw+se+ne+sw)*.25;
      vec3 bloom=(bright(nw)+bright(se)+bright(ne)+bright(sw))*.25;
      float y=dot(max(c,vec3(0.)),vec3(.2126,.7152,.0722));
      // Log luminance keeps a glint or single lamp from blacking out a room.
      gl_FragColor=vec4(bloom,log2(clamp(y,.008,4.)));
    }`);
  const meterMat=material({midnight:{value:false},shine:{value:light.texture},last:{value:null},delta:{value:0},start:{value:true},steady:{value:false}},`
    uniform sampler2D shine,last;
    uniform float delta;
    uniform bool start,steady,midnight;
    void main(){
      // Meter the centre of the frame rather than the sky, the player's
      // hands or the corners. Work in stops to treat light/dark transitions
      // consistently. This runs on a single 1 x 1 target, not on the CPU.
      float ev=0.,weights=0.;
      for(int i=0;i<5;i++)for(int j=0;j<5;j++){
        vec2 q=(vec2(float(i),float(j))-2.)*.2;
        vec2 p=vec2(.5,.53)+q;
        float w=.12+exp(-10.*dot(q,q));
        w*=1.-.86*smoothstep(.55,.84,p.x)*(1.-smoothstep(.14,.4,p.y));
        ev+=w*clamp(textureLod(shine,p,4.).a,-5.75,1.35);
        weights+=w;
      }
      // Leave unlit forest in shadow when the player looks away from
      // a lamp. Restrict gain, never the user's field of view or aim.
      float target=clamp((-3.22-ev/weights)*.39,-.71,midnight?.58:.88);
      float prev=log2(max(.25,texture2D(last,vec2(.5)).r));
      // Protect bright detail quickly, ease back into a dim interior.
      float response=1.-exp(-delta*(target<prev?5.5:midnight?1.55:2.2));
      float value=exp2(steady?0.:start?target:mix(prev,target,response));
      gl_FragColor=vec4(value,0.,0.,1.);
    }`);
  const controls={detail:{value:false},smoothEdges:{value:false},pixel:{value:new T.Vector2()},corners:{value:corners.texture},maskZ:{value:null},frame:{value:frame.texture},shine:{value:light.texture},exposure:{value:null},curve:{value:0},drift:{value:new T.Vector2()},look:{value:1},seed:{value:0}};
  const output=`
    uniform sampler2D frame,shine,exposure,corners;
    uniform highp sampler2D maskZ;
    uniform bool detail,smoothEdges;
    uniform vec2 pixel,drift;
    float luma(vec3 a){return dot(a,vec3(.2126,.7152,.0722));}
    uniform float curve,look,seed;
    void main(){
      vec2 q=st*2.-1.;
      float r=dot(q,q);
      vec2 uv=.5+.5*q*(1.+curve*r)/(1.+2.*curve);
      vec3 c=max(texture2D(frame,uv).rgb,vec3(0.));
      if(smoothEdges){
        vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
        vec3 a=texture2D(frame,uv+x).rgb,b=texture2D(frame,uv-x).rgb;
        vec3 d=texture2D(frame,uv+y).rgb,e=texture2D(frame,uv-y).rgb;
        float mid=luma(c);
        vec2 g=vec2(luma(a-b),luma(d-e));
        float strength=length(g);
        float edge=smoothstep(.11,.78,strength/(.075+mid));
        // Reconstruct along the edge rather than softening the entire
        // screen. A small bounded detail boost preserves fabric and brick.
        vec3 avg=mix((a+b)*.5,(d+e)*.5,abs(g.x)/(abs(g.x)+abs(g.y)+.0001));
        if(detail&&edge>.05){
          vec2 along=.78*pixel*vec2(g.y,-g.x)/max(strength,.0001);
          avg=.5*(texture2D(frame,uv+along).rgb+texture2D(frame,uv-along).rgb);
        }
        #ifdef TIDE_ULTRA
          // A compact isotropic detail kernel. Suppress the correction near
          // contrast edges so glints and lettering do not gain a dark halo.
          vec3 nw=texture2D(frame,uv-x+y).rgb,ne=texture2D(frame,uv+x+y).rgb;
          vec3 sw=texture2D(frame,uv-x-y).rgb,se=texture2D(frame,uv+x-y).rgb;
          vec3 detailBand=c-((a+b+d+e)*2.+nw+ne+sw+se)/12.;
          float guard=1.-smoothstep(.09,.53,abs(luma(detailBand))/(mid+.035));
          vec3 limit=.23*c+.002;
          c+=clamp(detailBand,-limit,limit)*(.72*guard*(1.-edge));
          c=mix(c,min(avg,c*1.62+.08),edge*.56);
        #else
          vec3 sharpen=c-.25*(a+b+d+e);
          c+=clamp(sharpen,(-.18*c-.001),(.2*c+.009))*(1.-edge)*.41;
          c=mix(c,min(avg,c*1.7+.09),edge*(detail?.69:.52));
        #endif
      }
      // Slight colour separation at the rim and a finite exposure during
      // quick turns. Keep the middle 40 percent and all HUD pixels clean.
      if(curve>.001&&r>.16){
        float rim=smoothstep(.16,1.61,r)*min(1.,curve*12.);
        vec2 offset=(q*.62+drift)*rim*pixel;
        vec3 lo=texture2D(frame,uv-offset).rgb;
        vec3 hi=texture2D(frame,uv+offset).rgb;
        vec3 split=vec3(hi.r,.5*(hi.g+lo.g),lo.b);
        c=mix(c,min(split,c*1.65+.12),rim*.47);
      }
      if(detail){
        // The view model has a separate projection and a freshly cleared
        // depth buffer. Keep the world's occlusion off the player's hands.
        float world=step(.999999,texture2D(maskZ,uv).r);
        #ifdef TIDE_ULTRA
          float falloff=1.-.92*smoothstep(.35,1.85,luma(c));
          c*=mix(vec3(1.),texture2D(corners,uv).rgb*1.25,world*falloff);
        #else
          c*=mix(1.,texture2D(corners,uv).r,world);
        #endif
      }
      // Existing glow mipmaps double as a local log-luminance pyramid.
      // Lift shadows around a doorway without flattening true blacks.
      vec4 lit=textureLod(shine,uv,1.35);
      vec4 broad=textureLod(shine,uv,3.75);
      vec3 core=textureLod(shine,uv,.32).rgb;
      vec3 glow=core*.033+lit.rgb*.054+broad.rgb*.043;
      float gain=texture2D(exposure,vec2(.5)).r;
      float neighborhood=mix(lit.a,broad.a,.72);
      float local=clamp((-3.55-neighborhood)*.105,-.20,.30);
      #ifdef TIDE_ULTRA
        // Use the untouched log-luminance pyramid as a local reference.
        // Keep backlit detail visible as the view moves through a doorway.
        float relative=log2(.014+max(luma(c),0.))-max(-6.16,neighborhood);
        local+=clamp(relative*.073,-.095,.108);
        glow=(core*.041+lit.rgb*.061+broad.rgb*.051)/(1.+.34*broad.rgb);
      #endif
      c=(max(c,vec3(0.))*exp2(local)+glow)*gain;
      float lum=luma(c);
      // Gentle daylight shoulder and warm highlights. A cool low end
      // keeps fog, concrete and steel neutral against amber practicals.
      float chroma=mix(.965,.862,look)-.09*smoothstep(.62,2.15,lum);
      c=mix(vec3(lum),c,chroma);
      c*=mix(vec3(1.),mix(vec3(.88,1.017,1.105),vec3(1.025,1.,.957),smoothstep(.021,.47,lum)),look);
      c*=1.-look*(.116*r+.092*r*r);
      // WebGLRenderer applies its ACES filmic curve only on the final
      // canvas target. The scene, meter, bloom and mirrors stay linear.
      gl_FragColor=vec4(max(c,vec3(0.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 mapped=gl_FragColor.rgb;
      float n=fract(52.982*fract(dot(gl_FragCoord.xy+seed,vec2(.06711056,.00583715))))-.5;
      float grain=mix(.017,.005,smoothstep(.17,.88,luma(mapped)));
      vec3 micro=mapped*(1.-mapped)*(mapped-.47)*.172;
      gl_FragColor.rgb=clamp(mapped+look*(micro+vec3(n*grain)),0.,1.);
    }`;
  // Separate programs keep extra sampling completely off the legacy paths.
  const display=material(controls,output);
  const film=material(controls,'#define TIDE_ULTRA\n'+output);
  const mesh=new T.Mesh(triangle,down);mesh.frustumCulled=false;scene.add(mesh);
  let i=0,first=true,cinema=false;
  function stage(dest,mat){
    mesh.material=mat;renderer.setRenderTarget(dest);renderer.render(scene,cam);
  }
  return {
    available:true,
    reset(release=false){
      first=true;
      if(release){
        // Performance mode bypasses begin(), so retire the screens here.
        // A view cut or warmup only resets the meter, keeping allocations.
        for(const target of [frame,light,corners,gathers,resolved])target.setSize(1,1);
        cinema=false;
      }
    },
    begin(high=false,smoothEdges=false,ultra=false){
      // Use the existing display pass in Adaptive. Release Ultra's buffers
      // when players turn the setting down, including a return to High.
      if(cinema&&!(high&&ultra)){gathers.setSize(1,1);resolved.setSize(1,1)}
      if(!cinema&&(!high||ultra))corners.setSize(1,1);
      cinema=high&&ultra;
      display.uniforms.corners.value=cinema?resolved.texture:corners.texture;
      display.uniforms.smoothEdges.value=high||smoothEdges;
      if(high!==!!frame.depthTexture){
        frame.dispose();frame.depthTexture=high?depth:null;
        display.uniforms.detail.value=high;
        display.uniforms.maskZ.value=high?depth:null;
      }
      const w=renderer.domElement.width,h=renderer.domElement.height;
      if(frame.width!==w||frame.height!==h){
        frame.setSize(w,h);light.setSize(Math.max(16,w/6|0),Math.max(16,h/6|0));
        down.uniforms.dx.value.set(1.5/w,1.5/h);
        display.uniforms.pixel.value.set(1/w,1/h);
      }
      renderer.setRenderTarget(frame);
    },
    shadeWorld(camera){
      const u=shade.uniforms;
      const w=Math.ceil(frame.width/2),h=Math.ceil(frame.height/2);
      u.nf.value.set(camera.near,camera.far);
      u.project.value.set(camera.projectionMatrix.elements[0]*.5,camera.projectionMatrix.elements[5]*.5);
      if(cinema){
        gathers.setSize(w,h);resolved.setSize(frame.width,frame.height);
        stage(gathers,gather);stage(resolved,resolveContact);
      }else{
        corners.setSize(w,h);stage(corners,shade);
      }
      renderer.setRenderTarget(frame);
    },
    end(dt,curve,amount,steady,t,turn=0,turnY=0,midnight=false){
      stage(light,down);
      const a=meterMat.uniforms;
      a.midnight.value=midnight;
      a.last.value=meter[i].texture;a.start.value=first;a.delta.value=Math.min(.1,dt);a.steady.value=steady;
      first=false;i=1-i;stage(meter[i],meterMat);
      const d=display.uniforms;
      d.exposure.value=meter[i].texture;d.curve.value=curve;d.look.value=amount;
      d.drift.value.set(steady?0:turn*1.35,steady?0:-turnY*1.15);
      d.seed.value=steady?0:Math.floor(t*24)%47;
      stage(null,cinema?film:display);
    }
  };
}
