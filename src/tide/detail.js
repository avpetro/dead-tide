// Give round details a second silhouette by skipping intermediate samples
// of the same arc. Vertex positions, shading and UV seams are shared with
// the close view. Straight edges, doorways and all walkable surfaces stay
// identical. The result is cached per primitive, even for a row of railings.
const reduced=new WeakMap();
export function outline(g){
  if(reduced.has(g))return reduced.get(g);
  const {radialSegments:n,tubularSegments,widthSegments,heightSegments}=g.parameters||{};
  const tube=g.type==='CylinderGeometry',ring=g.type==='TorusGeometry',sphere=g.type==='SphereGeometry';
  if(!(ring||sphere||tube&&n>=6))return null;
  const width=tube?n:ring?tubularSegments:widthSegments,height=tube?1:ring?n:heightSegments;
  // Keep the end of each ring at the texture seam.
  const half=(i,last)=>i===last?last:i-i%2;
  const remap=i=>{
    if(tube&&i>=2*(n+1)){
      // Each cylinder cap has n coincident centres then n+1 rim points.
      const j=(i-2*(n+1))%(2*n+1)-n;
      return j<0?i:i-j+half(j,n);
    }
    const x=i%(width+1),y=(i-x)/(width+1);
    return (height>=5?half(y,height):y)*(width+1)+(width>=6?half(x,width):x);
  };
  const result=[],index=g.index.array;
  for(let i=0;i<index.length;i+=3){
    const x=remap(index[i]),y=remap(index[i+1]),z=remap(index[i+2]);
    if(x!==y&&x!==z&&y!==z)result.push(x,y,z);
  }
  reduced.set(g,result);return result;
}

// Culling a world-sized mesh by its bounding sphere draws the whole
// neighbourhood. Split only dense scenery, keeping adjacent pieces of a
// single object in the same cell when possible. Each camera still gets
// ordinary Three.js frustum culling and one call per visible material cell.
export function sections(T,geometry,parts,material,distant){
  const index=geometry.index.array;
  if(index.length<1800||material.transparent)return [geometry];
  const split=index.length>26500&&geometry.boundingSphere.radius>26;
  const span=index.length>63000?30:58;
  const cells=new Map(),v=new T.Vector3(),p=geometry.attributes.position;
  let start=0;
  for(const {x,z,end,base,low} of parts){
    const key=split?Math.floor(x/span)+64*Math.floor(z/span):0;
    let cell=cells.get(key);
    if(!cell)cells.set(key,cell={indices:[],simple:[],box:new T.Box3()});
    for(let i=start;i<end;i++){
      cell.indices.push(index[i]);
      if(!low)cell.simple.push(index[i]);
      if(split)cell.box.expandByPoint(v.fromBufferAttribute(p,index[i]));
    }
    if(low)for(let i=0;i<low.length;i++)cell.simple.push(base+low[i]);
    start=end;
  }
  if(!split)geometry.computeBoundingBox();
  return Array.from(cells.values(),({indices,simple,box})=>{
    const g=new T.BufferGeometry();
    for(const name in geometry.attributes)g.setAttribute(name,geometry.attributes[name]);
    const fine=indices.length,useful=simple.length<fine*.86&&fine-simple.length>420;
    const array=new index.constructor(fine+(useful?simple.length:0));
    array.set(indices);
    if(useful){
      array.set(simple,fine);
      g.setDrawRange(0,fine);
      distant.push({g,fine,coarse:simple.length});
    }
    g.setIndex(new T.BufferAttribute(array,1));
    g.boundingBox=split?box:geometry.boundingBox;
    g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());
    return g;
  });
}

export function updateDetail(distant,cam,mode){
  // Magnified views use the close version. Keep a short hysteresis band
  // so a stationary player at a boundary won't see alternating models.
  const range=mode>=2?Infinity:(mode===0?11:17)*cam.projectionMatrix.elements[5];
  for(const {g,fine,coarse} of distant){
    const far=g.drawRange.start!==0;
    const next=g.boundingBox.distanceToPoint(cam.position)>range+(far?-1:1);
    if(next!==far)g.setDrawRange(next?fine:0,next?coarse:fine);
  }
}
