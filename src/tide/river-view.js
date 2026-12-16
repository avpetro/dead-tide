import * as T from 'three';
import {river,width} from 'tide/county-land.js';
import {fieldMap} from 'tide/field-materials.js';

// The river and lake are one continuous body. Coordinates and currents stay
// in world space, including underneath the four bridge decks.
export function countyRiver(world,sky){
  const bed=new T.BufferGeometry(),p=[],indices=[];
  for(let i=0;i<=424;i++){
    const z=i*2.5-50;
    for(const side of [-1,1])p.push(river(z)+side*(width(z)+1),.014,z);
    if(i){const k=2*i;indices.push(k-2,k,k-1,k-1,k,k+1)}
  }
  bed.setAttribute('position',new T.Float32BufferAttribute(p,3));bed.setIndex(indices);
  const normal=new T.TextureLoader().load(window.art.NormalGL);
  normal.wrapS=normal.wrapT=T.RepeatWrapping;
  const reflection=new T.Matrix4(),sun=new T.Vector3();
  const u={
    waterTime:{value:0},day:{value:1},storm:{value:0},sun:{value:sun},
    waves:{value:normal},panorama:{value:sky},stones:{value:fieldMap('dry_river_pebbles')},
    waterFog:{value:new T.Color()},density:{value:.008},mirrorMatrix:{value:reflection},
    useMirror:{value:0},mirror:{value:null},wake:{value:new T.Vector4()},boat:{value:new T.Vector2()}
  };
  const mesh=new T.Mesh(bed,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,
    vertexShader:`
      varying vec3 spot;
      varying vec4 reflection;
      uniform mat4 mirrorMatrix;
      void main(){
        spot=position;
        reflection=mirrorMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      #include <common>
      varying vec3 spot;
      varying vec4 reflection;
      uniform float waterTime,day,storm,density,useMirror;
      uniform vec3 sun,waterFog;
      uniform vec4 wake;
      uniform vec2 boat;
      uniform sampler2D waves,panorama,stones,mirror;
      void main(){
        vec2 pos=spot.xz;
        float x=pos.x-(479.+9.*sin((pos.y-320.)*.017));
        float z=(pos.y-121.)/86.;
        float bank=13.+37.*sqrt(max(0.,1.-z*z))-abs(x);
        if(bank<0.)discard;
        vec3 eye=cameraPosition-spot;
        float dist=length(eye);
        eye/=max(.001,dist);
        float t=waterTime;
        vec2 current=vec2(.041,.17)*t;
        vec2 slope=texture2D(waves,(pos-current)*.091).rg-.5;
        slope+=.52*(texture2D(waves,pos.yx*vec2(.19,-.19)+t*vec2(-.042,.017)).gr-.5);
        float small=1.-smoothstep(20.,105.,dist);
        if(small>.0)slope+=small*.24*(texture2D(waves,(pos+current)*.58).gr-.5);
        // The moving boat displaces two diverging trains of ripples.
        vec2 offset=pos-wake.xy;
        float aft=-dot(offset,boat);
        float side=dot(offset,vec2(boat.y,-boat.x));
        float v=abs(side)-max(0.,aft)*.32-1.;
        float crest=smoothstep(-2.,1.,aft)*(1.-smoothstep(2.,22.,aft))*exp(-v*v*1.7)*wake.z;
        slope+=vec2(boat.y,-boat.x)*sign(side)*crest*sin(v*7.-t*4.)*.37;
        vec2 chop=slope*mix(.31,.59,storm)*(.45+.55*small);
        vec3 n=normalize(vec3(chop.x,1.,chop.y));
        vec3 bounce=reflect(-eye,n);
        bounce.y=abs(bounce.y);
        vec3 encoded=texture2D(panorama,equirectUv(bounce)).rgb;
        vec3 sky=encoded*encoded/max(vec3(.09),1.-encoded*encoded);
        vec3 reflected=mix(vec3(.32,.47,.54),sky*.72,smoothstep(.02,.44,bounce.y))*day;
        if(useMirror>.0&&reflection.w>0.){
          vec2 coord=reflection.xy/reflection.w*.5+.5;
          coord+=chop*(.082+small*.09);
          vec2 border=min(coord,1.-coord);
          float valid=smoothstep(.001,.038,min(border.x,border.y));
          reflected=mix(reflected,texture2D(mirror,coord).rgb,useMirror*valid);
        }
        float depth=smoothstep(-.14,3.35,bank+chop.y*.84);
        vec3 bottom=texture2D(stones,pos*.5+chop*.32).rgb;
        vec3 water=mix((bottom*vec3(.48,.75,.61)+vec3(.033,.082,.063)),vec3(.009,.063,.068),depth);
        float fresnel=.028+.972*pow(1.-clamp(dot(eye,n),0.,1.),5.);
        float glint=pow(max(0.,dot(sun,bounce)),460.)*7.+pow(max(0.,dot(sun,bounce)),56.)*.28;
        float foam=max(crest,(1.-smoothstep(.02,.39,bank+chop.y*.8))*.64);
        vec3 color=mix(water*day,reflected,.13+.84*fresnel);
        color+=vec3(1.,.81,.58)*glint*day*(1.-storm);
        color=mix(color,vec3(.59,.68,.64)*day,foam*smoothstep(.0,.27,length(slope)));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float fog=dist*density;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,waterFog,1.-exp(-fog*fog*.69));
      }`
  }));
  mesh.name='County water';world.add(mesh);
  // Reproject the last capture in world coordinates between refreshes.
  // A reflected camera and oblique waterline clip exclude submerged geometry.
  const cam=new T.PerspectiveCamera(),forward=new T.Vector3(),up=new T.Vector3();
  const clip=new T.Plane(),plane=new T.Vector4(),corner=new T.Vector4();
  let target,last=-1,level=-1;
  mesh.userData.refresh=(renderer,scene,eye,t,light,overcast,direction,quality,launch,visible)=>{
    u.waterTime.value=t;u.day.value=.07+.93*light;u.storm.value=overcast;sun.copy(direction);
    u.density.value=scene.fog.density;u.waterFog.value.copy(scene.fog.color).convertLinearToSRGB();
    u.wake.value.set(launch?.x||0,launch?.z||0,Math.min(1,Math.abs(launch?.speed||0)*.12),0);
    u.boat.value.set(Math.sin(launch?.yaw||0),-Math.cos(launch?.yaw||0));
    u.useMirror.value=0;
    const p=eye.position;
    if(!visible||quality<2||p.y<.12||p.y>78)return;
    const side=Math.abs(p.x-river(p.z))-width(p.z);
    if(side>69)return;
    if(level!==quality){
      target?.dispose();level=quality;
      const w=quality===3?768:448;
      target=new T.WebGLRenderTarget(w,w*9/16,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
      u.mirror.value=target.texture;last=-1;
    }
    u.useMirror.value=(1.-T.MathUtils.smoothstep(side,36,69))*(1.-T.MathUtils.smoothstep(p.y,43,78));
    if(last>=0&&t>=last&&t-last<(quality===3?.055:.095))return;
    last=t;
    eye.getWorldDirection(forward);forward.y*=-1;
    up.set(0,1,0).applyQuaternion(eye.quaternion);up.y*=-1;
    cam.position.copy(p);cam.position.y=.028-p.y;cam.up.copy(up);
    cam.lookAt(forward.add(cam.position));cam.updateMatrixWorld();
    cam.projectionMatrix.copy(eye.projectionMatrix);
    reflection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    clip.normal.set(0,1,0);clip.constant=-.018;clip.applyMatrix4(cam.matrixWorldInverse);
    plane.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const m=cam.projectionMatrix.elements;
    corner.set(Math.sign(plane.x)/m[0],Math.sign(plane.y)/m[5],-1,(1+m[10])/m[14]);
    plane.multiplyScalar(2/plane.dot(corner));
    m[2]=plane.x;m[6]=plane.y;m[10]=plane.z+1;m[14]=plane.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const old=renderer.getRenderTarget(),dirty=renderer.shadowMap.needsUpdate;
    mesh.visible=false;renderer.shadowMap.needsUpdate=false;
    try{
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,cam);
    }finally{
      renderer.setRenderTarget(old);mesh.visible=true;renderer.shadowMap.needsUpdate=dirty;
    }
  };
  return mesh;
}
