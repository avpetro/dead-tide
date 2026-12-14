import {Color,Vector2,Vector4} from 'three';
import {stencil,motion} from 'tide/enamel.js';
import {finishBy} from 'tide/finishes.js';

// Material slots in the single skinned mesh. Zero is protected for the
// respirator, team-colored lamps, gloves, emote props and exposed skin.
export function panelFor(joint,color,light){
  if(light||joint==='boxers'||/^(palm|bird|fingers)/.test(joint))return 0;
  if(joint==='light')return color==='#72706b'?9:color==='#393734'?10:8;
  if(color==='#435565')return 1; // woven jacket
  if(color==='#3b505b')return 2; // trousers
  if(color==='#2d333e'||color==='#35495a')return 3; // plates and helmet
  if(color==='#393734')return joint==='head'?0:4;
  if(color==='#72706b')return 5; // clasps and fittings
  if(color==='#20242b'&&/^(upper|shin|chest)/.test(joint))return 6;
  if(color==='#647982')return 7;
  return 0;
}

const pattern={field:0,tide:1,ember:2,frost:3,royal:4,ion:5,signal:6};
const functions=`
varying vec2 vPanelData;
uniform vec2 crewKinds;
uniform vec3 suitGround, suitInlay, suitThread, kitGround, kitInlay, kitThread;
uniform float crewPhase;
uniform vec4 suitFlow, kitFlow;
uniform sampler2D crewStencil, kitStencil;
`;

const apply=`
  float vPanel=vPanelData.x;
  vec3 crewGlow=vec3(0.);
  float polish=0.;
  bool carry=vPanel>7.5;
  float styleIndex=carry?crewKinds.y:crewKinds.x;
  if(styleIndex>.5 && vPanel>.5){
    vec3 baseCoat=carry?kitGround:suitGround;
    vec3 inlay=carry?kitInlay:suitInlay;
    vec3 thread=carry?kitThread:suitThread;
    // Sample the very same finish masks as the locker and first-person
    // gloves. Bind-space UVs stay attached to the fabric as limbs bend.
    vec2 p=carry?vec2(vRest.z+vRest.x*.63,vRest.y+vRest.x*.29)*2.96:
       vec2(vRest.x+vRest.z*.45,vRest.y+vRest.z*.28)*1.68;
    if(styleIndex<1.5)p+=vec2(.46,.08);
    vec3 design=carry?texture2D(kitStencil,p).rgb:texture2D(crewStencil,p).rgb;
    vec4 flow=carry?kitFlow:suitFlow;
    float sweep=fract(dot(p,flow.xy)-flow.z*crewPhase);
    float shine=pow(max(0.,1.-abs(sweep-.5)*2.),18.);
    float paint=1.;
    float depth=1.;
    if(vPanel<1.5){paint=.59;depth=.82;}
    else if(vPanel<2.5){paint=.28;depth=.52;}
    else if(vPanel<3.5){polish=.44;}
    else if(vPanel<4.5||vPanel>9.5){paint=0.;baseCoat=inlay*.42;}
    else if(vPanel<5.5||vPanel>8.5){paint=0.;baseCoat=thread;polish=.84;}
    else if(vPanel<6.5){baseCoat=inlay*.72;paint=.36;polish=.59;}
    else if(vPanel<7.5){paint=0.;baseCoat=mix(baseCoat,thread,.31);polish=.94;}
    else polish=.68;
    // Dark binding makes the slot-colored rescue bands readable even
    // when the suit thread is a similar hue.
    if(!carry&&((abs(vRest.y-1.294)<.036&&abs(vRest.x)>.17)||
      (abs(vRest.y-1.338)<.023&&vRest.z<-.20))){
      paint=0.;baseCoat=vec3(.009,.016,.022);polish=.16;
    }
    float filigree=paint*min(1.,design.g*1.8);
    vec3 weave=mix(baseCoat*depth,inlay,min(1.,design.r*1.28)*paint);
    vec3 enamel=mix(weave,thread,filigree);
    vec3 dye=mix(enamel,vec3(.46,.47,.44),design.b*.58)*(vPanelData.y/192.);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye,carry?.82:.57);
    crewGlow=.6*thread*(filigree*(.42+.09*sin(crewPhase*flow.w))+(polish>.8?.11:0.)
      +polish*shine*(.06+.44*filigree));
  }
`;

// Each crewmate owns a handful of uniforms while sharing both the lighting
// program and the underlying geometry. Wrap the map's already-lit material.
export function crewFinish(mesh){
  const source=mesh.material,mat=source.clone();
  const uniform=value=>({value});
  const uniforms={crewStencil:uniform(null),kitStencil:uniform(null),crewKinds:uniform(new Vector2()),crewPhase:uniform(0),
    suitFlow:uniform(new Vector4()),kitFlow:uniform(new Vector4()),
    suitGround:uniform(new Color()),suitInlay:uniform(new Color()),suitThread:uniform(new Color()),
    kitGround:uniform(new Color()),kitInlay:uniform(new Color()),kitThread:uniform(new Color())};
  mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'-crew-livery-1';
  mat.onBeforeCompile=function(s,r){
    source.onBeforeCompile.call(this,s,r);
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='attribute vec2 panel; varying vec2 vPanelData;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vPanelData=panel;');
    s.fragmentShader='#define CREW_SURFACES\n'+functions+'\n'+s.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+apply)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.24,polish);
        metalnessFactor=mix(metalnessFactor,.52,polish);`)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=crewGlow;`);
  };
  mesh.material=mat;
  let suitId,kitId;
  function applyPalette(id,prefix){
    const f=finishBy(id);
    uniforms[prefix+'Flow'].value.fromArray(motion[f.id]||motion.royal);
    uniforms[prefix+'Ground'].value.setHex(f.base);
    uniforms[prefix+'Inlay'].value.setHex(f.trim);
    uniforms[prefix+'Thread'].value.setHex(f.accent);
    uniforms[prefix==='suit'?'crewStencil':'kitStencil'].value=
      f.id==='field'||typeof document==='undefined'?null:stencil(f.pattern);
    return pattern[f.pattern]||0;
  }
  return {
    update(person,time){
      const outfit=person.finish||'field';
      let held=outfit;
      if(person.gun&&Array.isArray(person.loadout)){
        for(const item of person.loadout)if(item?.id===person.gun){
          held=item.finish||outfit;break;
        }
      }
      if(suitId!==outfit)uniforms.crewKinds.value.x=applyPalette(suitId=outfit,'suit');
      if(kitId!==held)uniforms.crewKinds.value.y=applyPalette(kitId=held,'kit');
      uniforms.crewPhase.value=time%3600;
    },
    dispose(){mat.dispose()}
  };
}
