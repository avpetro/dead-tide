"""Two fictional coastal relics for Dead Tide. Run in Blender 4.3."""
from pathlib import Path
from math import sin, cos, tau
import bpy
from mathutils import Vector, Euler

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
colors={'iron':0x263134,'brass':0xbc8446,'verdigris':0x38767a,'bright':0xe0b87b,
        'enamel':0x182023,'edge':0x657478,'storm':0xff9446,'arc':0x70e8e1,'cable':0x38292a}
materials={}
for name,col in colors.items():
    m=bpy.data.materials.new(name)
    m.diffuse_color=tuple((((col>>shift)&255)/255)**2.2 for shift in (16,8,0))+(1,)
    m.metallic=.48
    m.roughness=.38
    materials[name]=m

def group(label,offset,kind):
    global origin,collection,model
    collection=bpy.data.collections.new(label)
    scene.collection.children.link(collection)
    model=kind
    origin=Vector((offset,0,0))

def finish(name,m,bev=0):
    o=bpy.context.object
    o.name=name
    o.data.materials.append(materials[m])
    if bev:
        mod=o.modifiers.new('Worn rim','BEVEL')
        mod.width=bev;mod.segments=2;mod.limit_method='ANGLE'
    o['dt_model']=model;o['dt_origin']=tuple(origin)
    for c in list(o.users_collection):c.objects.unlink(o)
    collection.objects.link(o)
    return o

def lathe(label,profile,mat,x=0,y=0,n=24):
    vs=[];fs=[]
    for r,z in profile:
        for i in range(n):
            a=i*tau/n
            vs.append((x+r*cos(a),y+r*sin(a),z))
    for i in range(n*(len(profile)-1)):
        j=i+1 if (i+1)%n else i+1-n
        fs.append((i,j,j+n,i+n))
    fs.extend([tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))])
    m=bpy.data.meshes.new(label);m.from_pydata(vs,[],fs);m.update()
    o=bpy.data.objects.new(label,m);scene.collection.objects.link(o)
    o.location=origin;bpy.context.view_layer.objects.active=o
    finish(label,mat)

def pipe(label,a,b,r,mat,n=9):
    v=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=v.length,location=origin+Vector(a)+v*.5)
    o=finish(label,mat)
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()

def box(label,loc,dims,mat,rot=(0,0,0),bevel=.007):
    bpy.ops.mesh.primitive_cube_add(size=1,location=origin+Vector(loc))
    o=bpy.context.object;o.dimensions=dims
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler=Euler(rot);finish(label,mat,bevel)

def ring(label,loc,r,t,mat,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=28,minor_segments=6,location=origin+Vector(loc),rotation=rot)
    finish(label,mat)

for ix,kind in enumerate(('arc','storm')):
    group(['01   /   Arc relay','02   /   Storm bell'][ix],ix*1.55-.775,'post-'+kind)
    lathe('Cast plinth',[(.36,0),(.36,.052),(.32,.09),(.26,.103),(.195,.21),(.16,.24),(.163,.54),(.213,.58),(.205,.651),(.166,.67)],'iron',n=12)
    for i in range(12):
        a=tau*i/12
        x,y=cos(a),sin(a)
        pipe('Foot bolt',(.287*x,.287*y,.072),(.287*x,.287*y,.115),.022,'edge',6)
        pipe('Reed',(.164*x,.164*y,.24),(.164*x,.164*y,.53),.019,'verdigris' if i%2 else 'brass')
    for z,r in [(.095,.27),(.211,.19),(.556,.186),(.608,.209),(.64,.201)]:
        ring('Brass band',(0,0,z),r,.014,'brass')
    for side in (-1,1):
        box('Iron yoke',(.295*side,0,.791),(.057,.114,.65),'verdigris',(0,-.11*side,0),.014)
        for h in (.54,.81,1.03):
            pipe('Rivet',(.296*side,-.074,h),(.296*side,.074,h),.03,'brass')
        pipe('Yoke brace',(0,0,.43),(.29*side,0,.55),.042,'edge')
    if ix:
        lathe('Resonator',[(.247,.727),(.239,.77),(.19,.796),(.139,.93),(.128,1.09),(.109,1.132),(.032,1.173)],'brass',n=36)
        for z,r in [(.759,.238),(.819,.182),(.935,.142),(1.038,.133)]:
            ring('Relief',(0,0,z),r,.01,'bright')
        pipe('Crown',(-.29,0,1.169),(.29,0,1.169),.031,'edge')
        ring('Hanger',(0,0,1.206),.061,.016,'brass',(tau/4,0,0))
        ring('Halo',(0,0,.696),.25,.011,'storm')
    else:
        for n in range(3):
            ring('Meridian',(0,0,.92),.245-.029*n,.017,['brass','verdigris','bright'][n],(tau/4,.1,n*1.04))
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.122,location=origin+Vector((0,0,.92)))
        finish('Tide glass','arc')
        for s in (-1,1):pipe('Trunnion',(.19*s,0,.92),(.346*s,0,.92),.055,'edge')
    box('Console',(0,.226,.699),(.51,.17,.12),'enamel',(-.38,0,0),.018)
    for i in range(7):
        box('Gauge',(i*.047-.141,.259,.757),(.032,.076,.013),kind,(-.38,0,0),.003)
    for side in (-1,1):
        pipe('Knob',(.207*side,.263,.71),(.207*side,.301,.787),.031,'brass')
        pipe('Return line',(.24*side,.101,.65),(.208*side,.14,.17),.022,'cable')
        pipe('Ferrule',(.24*side,.101,.65),(.26*side,.186,.698),.03,'edge')
for obj in bpy.context.selected_objects:obj.select_set(False)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=False;space.shading.color_type='MATERIAL'
            space.region_3d.view_location=(0,0,.67)
            space.region_3d.view_rotation=Vector((-.2,-1,-.25)).to_track_quat('-Z','Y')
            space.region_3d.view_distance=3.7
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).resolve().with_suffix('.blend')),compress=True)
