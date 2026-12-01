"""Optional visual QA of converted original meshes; does not change game assets."""
import bpy,math,os
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public/assets/models'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for i,ident in enumerate(['Pistol','Carbine','Scattergun','RealityFracture','GravityBreaker','Railstorm']):
 before=set(bpy.context.scene.objects)
 bpy.ops.import_scene.gltf(filepath=str(root/(ident+'.glb')))
 for ob in set(bpy.context.scene.objects)-before:
  ob.location.x+=(i%3-1)*1.2;ob.location.y+=(i//3)*1.1-.5
  ob.location.z+=.18
bpy.ops.mesh.primitive_plane_add(size=200)
floor=bpy.context.object;mat=bpy.data.materials.new('Floor');mat.diffuse_color=(.07,.08,.09,1);floor.data.materials.append(mat)
for pos,power,size in [((0,-2,4),850,5),((-3,2,2),500,3),((3,3,3),600,3)]:
 bpy.ops.object.light_add(type='AREA',location=pos);light=bpy.context.object;light.data.energy=power;light.data.shape='DISK';light.data.size=size;light.rotation_euler=(Vector((0,0,.1))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(2.9,-5.2,5.6));cam=bpy.context.object;cam.rotation_euler=(Vector((0,.1,.15))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=4.4
scene=bpy.context.scene;scene.camera=cam;scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=False;scene.world.color=(.25,.25,.25)
scene.render.resolution_x=1200;scene.render.resolution_y=800;scene.render.resolution_percentage=100;scene.render.filepath=str(Path(os.environ.get('LV_ASSET_PREVIEW_OUTPUT','/tmp/last_vacancy_gun_review.png')).resolve())
bpy.ops.render.render(write_still=True)
