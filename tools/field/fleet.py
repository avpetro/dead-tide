"""Build the five CC BY vehicle files with Blender 4.3.
Run blender -b -P tools/field/fleet.py -- /path/to/source where that
directory holds pickup.glb, rig.glb, boat.glb, tractor.glb and plane.glb.
Sources and permissions are in assets/field/manifest.json.
"""
from pathlib import Path
import bpy,bmesh
import json,struct,sys
import numpy as np

source=Path(sys.argv[-1]).resolve()
out=Path(__file__).resolve().parents[2]/'assets/field'
for name,scale,lift,ratio in [('pickup',1.08,.004,.047),('rig',2.55,.4974,.21),
                             ('tractor',2.21,.6456,.21),('plane',21,0,.34),('boat',.7,-1.32,.42)]:
    path=source/(name+'.glb')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    data=path.read_bytes()
    src=json.loads(data[20:20+int.from_bytes(data[12:16],'little')])
    pigments={}
    for m in src['materials']:
        k=m['name']
        pbr=m['pbrMetallicRoughness']
        color=pbr.get('baseColorFactor',[1,1,1])[:3]
        rough=pbr.get('roughnessFactor',1)
        metal=pbr.get('metallicFactor',1)
        if name in ('tractor','rig'):
            color=[1,1,1]
            rough=metal=1
        if name=='pickup':
            if k.startswith('Oxblood cherry'):color=[.68,.27,.024]
            if k.startswith('Oiled'):color=[.32,.15,.06]
        if name=='plane' and k.startswith('Paint_'):
            color=[.66,.042,.021] if k not in ('Paint_Fin','Paint_Tailplane') else [.86,.81,.57]
        if name=='boat':
            color={'HullPaint.001':[.027,.22,.22],'WheelhousePaint.001':[.83,.8,.69],
                   'DeckWood.001':[.38,.23,.12],'RoofTrimBlue.001':[.03,.11,.17],
                   'NetMesh.001':[.14,.21,.13],'CratePaint.001':[.46,.21,.08]}.get(k,color)
        if 'glass' in k.lower() and not k.startswith('Pressed'):
            color=[.053,.104,.138]
            rough,metal=.16,.53
        pigments[k]=[round(255*f**.5) for f in color]+[round(255*rough),round(255*metal)]
    batches={}
    deps=bpy.context.evaluated_depsgraph_get()
    for obj in bpy.context.scene.objects:
        if obj.type!='MESH' or obj.name in ('AnchorChain','FishingNet'):continue
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
        bm.to_mesh(obj.data)
        bm.free()
        if len(obj.data.polygons)>96:
            mod=obj.modifiers.new('Decimate','DECIMATE')
            mod.ratio=min(1,max(ratio,56/len(obj.data.polygons)))
            mod.use_collapse_triangulate=True
        deps.update()
        o=obj.evaluated_get(deps)
        mesh=o.to_mesh()
        mesh.transform(o.matrix_world)
        mesh.calc_loop_triangles()
        uv=mesh.uv_layers.active
        def xyz(v,h):
            x,y,z=v
            return (-y,z+h,-x) if name=='boat' else (-x,z+h,y)
        for tri in mesh.loop_triangles:
            col=pigments[mesh.materials[tri.material_index].name]
            pivot=(0,0,0)
            if name=='pickup' and ' wheel' in obj.name and 'arch' not in obj.name and not obj.name.startswith('Steering'):
                pivot=(.393,-1.43 if 'front' in obj.name else 1.54,.397)
            if name=='plane':
                if obj.name=='Propeller':pivot=(.109,-.16,-1)
                if obj.name.startswith('Wheel_Main'):pivot=(.0166,-.083,.0166)
            if name in ('rig','tractor'):
                x,y,z=tri.center
                for side,cy,cz,r in ([(.29,-.555,-.311,.193),(.29,.487,-.311,.193)] if name=='rig' else
                                      [(.338,-.663,-.383,.275),(.28,.497,-.168,.48)]):
                    if abs(x)>side and (y-cy)**2+(z-cz)**2<r*r:
                        pivot=(cz,cy,r)
            verts,indices=batches.setdefault(pivot,({},[]))
            for i in tri.loops:
                v=mesh.vertices[mesh.loops[i].vertex_index]
                p=[round(4096*scale*f) for f in xyz(v.co,lift)]
                norm=[round(127*f) for f in xyz(mesh.corner_normals[i].vector,0)]
                u,t=uv.data[i].uv if uv and name in ('tractor','rig') else (0,0)
                blob=struct.pack('<hhhbbbBBBBBhh',*p,*norm,*col,round(u*8192),round(t*8192))
                indices.append(verts.setdefault(blob,len(verts)))
        o.to_mesh_clear()
    buf=bytearray()
    meta=[]
    for (y,z,r),(verts,idx) in batches.items():
        meta.append([len(verts),len(idx),(y+lift)*scale if r else 0,z*scale,r*scale])
        buf+=b''.join(verts)+np.asarray(idx,dtype='<u2' if len(verts)<65536 else '<u4').tobytes()
    info=json.dumps(meta).encode()
    (out/('fleet-'+name+'.bin')).write_bytes(struct.pack('<I',len(info))+info+buf)
    print('fleet',name,sum(a[1] for a in meta)//3,len(buf),flush=True)
