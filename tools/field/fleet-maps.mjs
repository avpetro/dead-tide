// Extract the two mapped bodies after downloading the GLBs listed in the manifest.
import sharp from 'sharp';
import {readFileSync} from 'node:fs';
for(const kind of ['rig','tractor']){
  const bytes=readFileSync(process.argv[2]+'/'+kind+'.glb');
  const end=20+bytes.readUInt32LE(12);
  const {materials,images,textures,bufferViews}=JSON.parse(bytes.subarray(20,end));
  const {normalTexture,pbrMetallicRoughness:pbr}=materials[0];
  for(const [role,map] of [['',pbr.baseColorTexture],['-arm',pbr.metallicRoughnessTexture],['-nh',normalTexture]]){
    const view=bufferViews[images[textures[map.index].source].bufferView];
    const start=end+8+(view.byteOffset||0);
    const image=sharp(bytes.subarray(start,start+view.byteLength));
    await image.resize(role==='-arm'?512:1024).webp({quality:role?90:88}).toFile('assets/field/fleet-'+kind+role+'.webp');
  }
}
