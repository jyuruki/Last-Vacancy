"""Blender: convert original Last Vacancy FBX source meshes to glTF in metres.
The original Quaternius adaptation and original prototype modeling are preserved.
Stock Epic example weapon exports face -Y; Last Vacancy's authored FBX face +Y.
glTF's Blender exporter maps +Y forward to -Z forward automatically.
"""
import bpy,math,json,os
from pathlib import Path
DEST=Path(__file__).resolve().parents[1]
ROOT=Path(os.environ.get('LAST_VACANCY_SOURCE',DEST/'source_handoff'))
PROJECT=ROOT/'work/MotelNight'
if not PROJECT.exists():raise SystemExit('Set LAST_VACANCY_SOURCE to the supplied source handoff directory.')
OUT=DEST/'public/assets/models'
TEX=DEST/'public/assets/textures'
OUT.mkdir(parents=True,exist_ok=True)
ids=['Pistol','Carbine','Scattergun','SMG','Magnum','Burst','Drum','Marksman','Coach','MachinePistol','Plasma','Blade','Relay','Singularity','Rewind','Hijacker','Horizon','Architect','Harvester','Fracture','RealityFracture','GravityBreaker','Railstorm','PatientZero']
def source(identifier,prefix='SM_'):
 if identifier=='Pistol':return ROOT/'PortableExports/Weapons/Pistol/Meshes/SM_Pistol.fbx'
 if identifier=='Carbine':return ROOT/'PortableExports/Weapons/Rifle/Meshes/SM_Rifle.fbx'
 folder=(ROOT/'work/ArsenalPrep/Converted') if ids.index(identifier)<10 else (PROJECT/'ArtSource/Wonder') if ids.index(identifier)<13 else (PROJECT/'ArtSource/Atlas/Meshes') if identifier in ['RealityFracture','GravityBreaker','Railstorm'] else (PROJECT/'ArtSource/Prototypes/Meshes')
 return folder/(prefix+identifier+'.fbx')
def image_node(material,key):
 p=TEX/(key+'.png')
 if not p.exists():return None
 node=material.node_tree.nodes.new('ShaderNodeTexImage');node.image=bpy.data.images.load(str(p),check_existing=True);return node
for identifier in ids:
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for mesh in list(bpy.data.meshes):
  if mesh.users==0:bpy.data.meshes.remove(mesh)
 paths=[source(identifier)] if identifier in ['Pistol','Carbine'] else [source(identifier,'SMFP_'),source(identifier,'SMAction_')]
 for p in paths:
  if not p.exists():raise RuntimeError('Missing original '+str(p))
  before=set(bpy.context.scene.objects)
  bpy.ops.import_scene.fbx(filepath=str(p),use_anim=False)
  for ob in set(bpy.context.scene.objects)-before:
   if ob.type!='MESH' or ob.name.startswith('UCX_'):
    bpy.data.objects.remove(ob,do_unlink=True);continue
   ob.name='Action' if p.name.startswith('SMAction_') else 'Body'
   if identifier in ['Pistol','Carbine']:ob.rotation_euler.z+=math.pi
   bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
   bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
   for f in ob.data.polygons:f.use_smooth=True
 mat=bpy.data.materials.new(identifier+'_OriginalFinish');mat.use_nodes=True
 shader=mat.node_tree.nodes.get('Principled BSDF')
 shader.inputs['Metallic'].default_value=.58
 shader.inputs['Roughness'].default_value=.38
 key='PistolBase' if identifier=='Pistol' else 'RifleBase' if identifier=='Carbine' else 'ArsenalSurface' if ids.index(identifier)<10 else 'WonderFinish'
 base=image_node(mat,key)
 if base:mat.node_tree.links.new(base.outputs['Color'],shader.inputs['Base Color'])
 else:shader.inputs['Base Color'].default_value=(.19,.23,.24,1)
 if identifier in ['Pistol','Carbine']:
  n=image_node(mat,'PistolNormal' if identifier=='Pistol' else 'RifleNormal')
  if n:
   n.image.colorspace_settings.name='Non-Color';normal=mat.node_tree.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.7
   mat.node_tree.links.new(n.outputs['Color'],normal.inputs['Color']);mat.node_tree.links.new(normal.outputs['Normal'],shader.inputs['Normal'])
 elif ids.index(identifier)>=10:
  glow=image_node(mat,'WonderGlow')
  if glow:mat.node_tree.links.new(glow.outputs['Color'],shader.inputs['Emission Color']);shader.inputs['Emission Strength'].default_value=.5
 for ob in bpy.context.scene.objects:
  if ob.type=='MESH':ob.data.materials.clear();ob.data.materials.append(mat)
 bpy.ops.export_scene.gltf(filepath=str(OUT/(identifier+'.glb')),export_format='GLB',export_yup=True,export_apply=True,export_cameras=False,export_lights=False,export_animations=False)
 print('EXPORTED',identifier,(OUT/(identifier+'.glb')).stat().st_size,flush=True)
print('ALL_WEAPONS_EXPORTED',len(ids),flush=True)
