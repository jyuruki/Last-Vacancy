"""Convert the original Signal House FBXs to self-contained, metre-scale GLBs.

Run with Blender:
  blender --background --python scripts/export-gallery.py -- PC/ArtSource/Gallery public/assets/gallery --source-tree pc-tree.json

The FBX importer preserves the centimetre authoring/export convention. The glTF
exporter changes Z-up to Y-up, matching browser coordinates (x, z, -y). Geometry
is not simplified. Joining objects matches the PC import's combine_meshes flag.
The PC assigns Gallery.cpp surface colours by material-slot name; bake those
linear colours here because the original FBXs contain placeholder grey slots.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import sys

import bpy

PALETTE = {
    "Brass": (.61, .409, .173), "Ivory": (.78, .67, .45),
    "Walnut": (.27, .132, .062), "Petrol": (.102, .188, .161),
    "Steel": (.025, .036, .039),
}


def git_blob_sha(raw):
    return hashlib.sha1(f"blob {len(raw)}\0".encode() + raw).hexdigest()


def export(source, destination, tree_path):
    destination.mkdir(parents=True, exist_ok=True)
    prefix = "work/MotelNight/ArtSource/Gallery/"
    expected = {row["path"][len(prefix):]: row["sha"]
                for row in json.loads(tree_path.read_text())["tree"]
                if row["type"] == "blob" and row["path"].startswith(prefix)}
    provenance = {"repository": "jyuruki/Last-Vacancy-PC",
                  "commit": "d46861c557ef88723b915b6ad84b325d40f01f7f",
                  "coordinates": "Y-up metres; original (x, y, z) maps to (x, z, -y)",
                  "materialSource": "MotelGallery.cpp Gallery surface palette",
                  "models": {}, "textures": {}}
    for name in ("SM_Armillary", "SM_RegattaCup", "SM_ServiceClock", "SM_WatchLamp"):
        original = source / (name + ".fbx")
        digest = git_blob_sha(original.read_bytes())
        if expected.get(original.name) != digest:
            raise ValueError(f"Original FBX checksum mismatch: {name}")
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=str(original))
        meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
        points = [obj.matrix_world @ vertex.co for obj in meshes for vertex in obj.data.vertices]
        minimum = [min(point[i] for point in points) for i in range(3)]
        maximum = [max(point[i] for point in points) for i in range(3)]
        for material in bpy.data.materials:
            colour = next((value for key, value in PALETTE.items() if key in material.name), PALETTE["Steel"])
            material.diffuse_color = (*colour, 1)
            material.use_nodes = True
            shader = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
            shader.inputs["Base Color"].default_value = (*colour, 1)
            shader.inputs["Metallic"].default_value = 0
            shader.inputs["Roughness"].default_value = .5
        bpy.ops.object.select_all(action="DESELECT")
        for obj in meshes:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.context.object.name = name
        target = destination / (name + ".glb")
        bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", use_selection=True,
                                  export_yup=True, export_animations=False, export_cameras=False,
                                  export_lights=False)
        provenance["models"][name] = {
            "sourceSha": digest, "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
            "minimum": [minimum[0], minimum[2], -maximum[1]],
            "maximum": [maximum[0], maximum[2], -minimum[1]],
        }
    for name in ("HarbourDial", "LaneRegistry"):
        original = source / (name + ".png")
        digest = git_blob_sha(original.read_bytes())
        if expected.get(original.name) != digest:
            raise ValueError(f"Original artwork checksum mismatch: {name}")
        shutil.copyfile(original, destination / original.name)
        provenance["textures"][name] = {"sourceSha": digest}
    (destination / "source.json").write_text(json.dumps(provenance, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--source-tree", type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    export(args.source, args.destination, args.source_tree)
