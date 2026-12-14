"""Read the saved Blender scenes in rest pose and bake the game mesh library.

blender -b --factory-startup --python-exit-code 1 -P blender/export.py
Pass a subset after -- to update just one scene, e.g. -- infected bosses
"""
from collections import defaultdict
from pathlib import Path
import gzip, hashlib, json, struct, sys
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
SCENES = ('survivors', 'infected', 'bosses', 'architecture', 'botany', 'streets', 'holdouts')

def game(vec):
    return (vec.x, vec.z, -vec.y)

def tint(linear):
    return 12.92*linear if linear < .0031308 else 1.055*linear**(1/2.4)-.055

def u8(x):
    return min(255, max(0, round(x*255)))

def origin(obj):
    return Vector(obj.get('dt_origin', (0., 0., 0.)))

def skeleton(arm, center):
    rig, lookup = [], {}
    for bone in arm.data.bones:
        pos = arm.matrix_world @ bone.head_local - center
        parent = lookup[bone.parent.name] if bone.parent else None
        lookup[bone.name] = len(rig)
        rig.append([bone.name, parent, *(round(x,6) for x in game(pos))])
    if len(rig)>255: raise ValueError('Exceeded byte joint index')
    return rig, lookup

def influences(obj, vertex, lookup):
    groups = sorted(((e.weight, lookup[obj.vertex_groups[e.group].name])
                     for e in vertex.groups if e.weight > .0001 and
                     obj.vertex_groups[e.group].name in lookup),reverse=True)[:4]
    total = sum(w for w,_ in groups)
    if not total: raise ValueError(f'{obj.name}: unweighted vertex {vertex.index}')
    ids = [0]*4
    weights = [0]*4
    for i,(weight,bone) in enumerate(groups):
        ids[i] = bone
        weights[i] = u8(weight/total)
    weights[0] += 255-sum(weights)
    return (*ids,*weights)

def bake(name, items, stream, deps):
    # Characters keep their skin weights. Architecture keeps UVs and hard edges.
    arm = items[0].find_armature()
    rig,lookup = skeleton(arm,origin(items[0])) if arm else ([],{})
    pscale = 8000 if rig else 1000
    layout = struct.Struct('<3h3b3B'+('11B' if rig else '2e'))
    vertices, triangles = bytearray(), []
    for obj in sorted(items, key=lambda o:o.name):
        if obj.find_armature()!=arm: raise ValueError(f'Multiple rigs on {name}')
        # Evaluate non-destructive edit modifiers with each armature at rest.
        ref=obj.evaluated_get(deps)
        mesh=ref.data
        offset=origin(obj)
        mat=ref.matrix_world
        invert=mat.to_3x3().determinant()<0
        normal=mat.to_3x3().inverted_safe().transposed()
        attrs=mesh.attributes
        paint=mesh.color_attributes.get('Color')
        uv=mesh.uv_layers.active
        def point(key):
            attr=attrs.get(key)
            if attr and attr.domain!='POINT': raise ValueError(f'Expected point attribute {key}')
            return attr.data if attr else None
        panel,glow,wet=map(point,('panel','glow','wet'))
        def channel(attr,i,slot,tag):
            return attr[i].value if attr else (slot.get(tag,0) if slot else 0)
        mesh.calc_loop_triangles()
        normals=mesh.corner_normals
        cache={}
        props=[]
        for v in mesh.vertices:
            pos=tuple(round(x*pscale) for x in game(mat@v.co-offset))
            if max(abs(x) for x in pos)>32767:raise ValueError(f'{obj.name} out of range {pos}. Check dt_origin')
            props.append((pos,influences(obj,v,lookup) if arm else None))
        for tri in mesh.loop_triangles:
            slot = mesh.materials[tri.material_index] if mesh.materials else None
            indices=[]
            for loop in tri.loops:
                i = mesh.loops[loop].vertex_index
                pos,skin=props[i]
                n=tuple(round(x*127) for x in game((normal@normals[loop].vector).normalized()))
                if paint:
                    c=paint.data[i if paint.domain=='POINT' else loop].color_srgb
                    rgb=tuple(map(u8,c[:3]))
                else:
                    rgb=tuple(u8(tint(x)) for x in (slot.diffuse_color[:3] if slot else (.5,.5,.5)))
                if arm:
                    tail=(*skin,int(channel(panel,i,slot,'panel')),
                          u8(channel(wet,i,slot,'wet')),u8(channel(glow,i,slot,'glow')))
                else:
                    tail=tuple(uv.data[loop].uv) if uv else (pos[0]/pscale,pos[1]/pscale)
                entry=layout.pack(*pos,*n,*rgb,*tail)
                if entry not in cache:
                    cache[entry]=len(vertices)//layout.size
                    vertices.extend(entry)
                indices.append(cache[entry])
            if len(set(indices))==3:
                triangles.extend(reversed(indices) if invert else indices)
    count=len(vertices)//layout.size
    if not count or not triangles: raise ValueError(f'Empty model {name}')
    start=len(stream)
    stream.extend(vertices)
    stream.extend(struct.pack('<'+str(len(triangles))+('I' if count>65535 else 'H'),*triangles))
    print(f'{name:24s} {count:6d} verts {len(triangles)//3:6d} faces {len(rig):2d} joints',flush=True)
    return [start,count,len(triangles),rig]

def export(scene):
    source=HERE/(scene+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=False,use_scripts=False)
    groups=defaultdict(list)
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH' and obj.get('dt_model'):
            groups[obj['dt_model']].append(obj)
    if not groups: raise RuntimeError(f'{source.name} has no export meshes')
    for arm in bpy.data.armatures:arm.pose_position='REST'
    bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get()
    buf=bytearray()
    manifest={k:bake(k,groups[k],buf,deps) for k in sorted(groups)}
    header=json.dumps(manifest,separators=(',',':')).encode()
    payload=struct.pack('<I',len(header))+header+buf
    packed=gzip.compress(payload,compresslevel=6,mtime=0)
    dest=source.with_suffix('.dtm')
    dest.write_bytes(b'DTM1'+hashlib.sha256(source.read_bytes()).digest()+packed)
    print(f'{source.name}: {len(packed):,} bytes',flush=True)

if __name__=='__main__':
    selected=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else SCENES
    for scene in selected:
        if scene not in SCENES:raise ValueError(scene)
        export(scene)
