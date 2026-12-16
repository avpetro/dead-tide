import * as T from 'three';
import {fieldMap} from 'tide/field-materials.js';

const finishes=new Map();
let decals;
function carriagePaint(){
  if(decals)return decals;
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=512;
  const pen=canvas.getContext('2d');
  for(let i=0;i<4;i++){
    const y=i*128;
    pen.fillStyle='#e9dfc0';pen.font='bold 46px sans-serif';
    pen.fillText('BP   /   '+['6104','8017','3572','2440'][i],58,y+63);
    pen.font='bold 17px monospace';pen.fillText('NORTH DIVISION    LD  67400',60,y+95);
    pen.font='bold 43px sans-serif';pen.fillText('B L A C K P I N E    R A I L',830,y+81);
    for(let k=0;k<5;k++){
      pen.fillStyle='#efab41';pen.fillRect(360+k*330,y+99,90,13);
      pen.fillStyle='#e9dbb5';pen.fillRect(338+k*330,y+99,19,13);
    }
    pen.strokeStyle=pen.fillStyle;pen.lineWidth=2;pen.strokeRect(1770,y+28,183,64);
    pen.font='bold 19px monospace';pen.fillText('RETURN EMPTY',1789,y+54);pen.fillText('IRONWORKS 04',1789,y+77);
  }
  decals=new T.CanvasTexture(canvas);decals.anisotropy=4;decals.colorSpace=T.SRGBColorSpace;
  return decals;
}

// Project the scans in model metres. The generator, coach and roof sections
// keep their wear patterns even as their parent moves through the county.
export function districtFinish(key){
  const category=['tanker','freight','flatcar','diesel','coach'].includes(key)?'rolling':
    /^house|^office|factory/.test(key)?'brick':'steel';
  if(finishes.has(category))return finishes.get(category);
  const rail=category==='rolling',wall=category==='brick';
  const base=wall?'factory_brick':'green_metal_rust';
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.77,metalness:wall?.015:.32});
  mat.customProgramCacheKey=()=> 'county/'+category;
  mat.onBeforeCompile=s=>{
    s.uniforms.skinColor={value:fieldMap(base)};
    s.uniforms.skinWear={value:fieldMap(base,'-arm')};
    s.uniforms.skinSlope={value:fieldMap(base,'-nh')};
    if(rail)s.uniforms.lettering={value:carriagePaint()};
    const shared='varying vec3 panel,axis;varying float serial;\n';
    s.vertexShader=shared+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      axis=normal;
      serial=fract(instanceMatrix[3].x*.307);
      panel=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));`);
    s.fragmentShader=shared+'uniform sampler2D skinColor,skinWear,skinSlope,lettering;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 ab=abs(axis);
        vec2 projected=ab.y>max(ab.x,ab.z)?panel.xz:ab.x>ab.z?panel.zy:panel.xy;
        vec2 st=projected*${wall?'.293':'.486'}+vec2(serial,0.);
        vec3 patina=texture2D(skinColor,st).rgb;
        vec3 arm=texture2D(skinWear,st).rgb;
        float wear=texture2D(skinWear,st*vec2(.75,.16)).g;
        vec3 paint=diffuseColor.rgb;
        float boundary=1.-smoothstep(.19,2.,panel.y+.27*wear);
        float windowMask=0.;
        ${rail?`
        float chassis=1.-smoothstep(1.,1.29,panel.y);
        float safety=smoothstep(.075,.29,paint.r-paint.b);
        float bands=step(.45,serial);
        vec3 lacquer=mix(vec3(.085,.196,.189),vec3(.32,.105,.048),bands);
        if(paint.r>.39&&paint.g>.39)lacquer=vec3(.56,.48,.34);
        paint=mix(lacquer*clamp(paint.g*2.9+.22,.27,1.26),vec3(.76,.265,.026),safety);
        if(panel.y>2.24&&panel.y<3.68&&vColor.b>vColor.r*1.5&&vColor.b>.35){
          windowMask=1.;paint=vec3(.025,.073,.098)+vec3(.047)*smoothstep(2.38,3.68,panel.y);
        }
        float joint=abs(fract((panel.z+.38)*.625)-.5);
        float stripe=1.-smoothstep(.039,.054,abs(panel.y-2.15));
        float side=smoothstep(.53,.92,ab.x);
        paint*=1.-.39*(1.-smoothstep(.003,.012,joint))*side;
        paint=mix(paint,vec3(.85,.51,.115),stripe*side);
        vec2 signUV=vec2(.5+panel.z*sign(axis.x)/11.6,(panel.y-1.22)/.82);
        vec4 ink=texture2D(lettering,vec2(signUV.x,(clamp(signUV.y,0.,1.)+floor(serial*4.))*.25));
        paint=mix(paint,ink.rgb,ink.a*side*step(.0,signUV.y)*step(signUV.y,1.));
        paint=mix(paint,vec3(.046,.038,.032)*(.36+vColor.r*2.6),chassis);
        `:wall?`
        float blue=step(.046,paint.b-paint.r);
        windowMask=blue*step(.17,paint.b);
        paint=mix(paint*(.49+patina*2.28),vec3(.041,.09,.118),windowMask);
        `:`
        paint=mix(paint,vec3(dot(paint,vec3(.3,.6,.1))),.41)*.73;
        `}
        float rust=clamp((wear-.52)*.97+.33*boundary,0.,.66)*(1.-windowMask);
        diffuseColor.rgb=mix(paint,patina*vec3(.81,.57,.37),rust)*(.52+.48*arm.r)*(.69+.46*wear);
        diffuseColor.rgb*=.58+.42*smoothstep(.01,1.34,panel.y);
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(clamp(.17+arm.g*.74,.28,.96),.18,windowMask);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(metalness*arm.b,.47,windowMask);')
      .replace('#include <normal_fragment_maps>',`
        vec2 tangentSlope=texture2D(skinSlope,st).xy*2.-1.;
        vec3 a=dFdx(vViewPosition),b=dFdy(vViewPosition);
        vec3 r=cross(b,normal),u=cross(normal,a);
        vec2 X=dFdx(st),Y=dFdy(st);
        vec3 D=r*X.x+u*Y.x,E=r*X.y+u*Y.y;
        float w=inversesqrt(max(1.e-10,max(dot(D,D),dot(E,E))));
        normal=normalize(normal+(D*tangentSlope.x+E*tangentSlope.y)*w*.69*(1.-windowMask));`);
  };
  finishes.set(category,mat);
  return mat;
}
