"""Run with Blender: --python export_service_sedan.py -- SOURCE_WORK OUTPUT_GLB.

Reuses the supplied prepare-garage-car.py normalization and FleetPaint palette.
The exported mesh uses the browser's native basis (X, Z, Y), ready for captured
Unreal component transforms. It remains centred horizontally with its base at 0.
"""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
work = Path(args[0])
output = Path(args[1])
output.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(work / 'WingProps04/cars/Models/GLB format/sedan.glb'))
objects = [o for o in bpy.context.scene.objects if o.type == 'MESH']
points = [o.matrix_world @ Vector(t) for o in objects for t in o.bound_box]
mins = [min(v[k] for v in points) for k in range(3)]
maxs = [max(v[k] for v in points) for k in range(3)]
centre = Vector(((mins[0] + maxs[0]) * .5, (mins[1] + maxs[1]) * .5, mins[2]))
rotation = Matrix.Rotation(math.pi / 2, 4, 'Z') if maxs[1] - mins[1] > maxs[0] - mins[0] else Matrix.Identity(4)
for obj in objects:
    transform = rotation @ Matrix.Translation(-centre) @ obj.matrix_world
    obj.parent = None
    obj.data = obj.data.copy()
    obj.data.transform(transform)
    obj.matrix_world = Matrix.Identity(4)
    obj.select_set(True)
bpy.context.view_layer.objects.active = objects[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
obj.name = obj.data.name = 'ServiceSedan'
points = [v.co.copy() for v in obj.data.vertices]
bounds = [[min(v[k] for v in points) * 100 for k in range(3)], [max(v[k] for v in points) * 100 for k in range(3)]]

# glTF export changes Blender (X,Y,Z) to (X,Z,-Y). Mirroring Blender Y first
# gives the native port's required (X,Z,Y); fix winding for that reflection.
obj.data.transform(Matrix.Diagonal((1, -1, 1, 1)))
obj.data.flip_normals()
material = bpy.data.materials.new('M_FleetPaint')
material.use_nodes = True
shader = material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .58
texture = material.node_tree.nodes.new('ShaderNodeTexImage')
texture.image = bpy.data.images.load(str(work / 'MotelNight/ArtSource/Service/ServicePalette.png'))
texture.image.pack()
material.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
obj.data.materials.clear()
obj.data.materials.append(material)
for polygon in obj.data.polygons:
    polygon.material_index = 0
bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', use_selection=True, export_yup=True)
print('NATIVE_SERVICE_SEDAN_BOUNDS_CM', json.dumps(bounds))
print('SERVICE_SEDAN_EXPORTED', output)
