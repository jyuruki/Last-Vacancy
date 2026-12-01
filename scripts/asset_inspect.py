import bpy
import os
from mathutils import Vector
from pathlib import Path
handoff=os.environ.get('LV_SOURCE_HANDOFF')
if not handoff:
 raise RuntimeError('Set LV_SOURCE_HANDOFF to the extracted original Last Vacancy source handoff.')
root=Path(handoff).expanduser().resolve()
for p in [root/'PortableExports/Weapons/Pistol/Meshes/SM_Pistol.fbx',root/'PortableExports/Weapons/Rifle/Meshes/SM_Rifle.fbx',root/'work/ArsenalPrep/Converted/SM_Scattergun.fbx',root/'work/MotelNight/ArtSource/Wonder/SM_Plasma.fbx']:
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 bpy.ops.import_scene.fbx(filepath=str(p))
 print('MODEL',p.name)
 for ob in bpy.context.scene.objects:
  if ob.type=='MESH':
   bounds=[ob.matrix_world@Vector(v) for v in ob.bound_box]
   print(ob.name,'dim',tuple(ob.dimensions),'rot',tuple(ob.rotation_euler),'scale',tuple(ob.scale),'min',tuple(min(v[i] for v in bounds) for i in range(3)),'max',tuple(max(v[i] for v in bounds) for i in range(3)),'mats',[m.name for m in ob.data.materials])
