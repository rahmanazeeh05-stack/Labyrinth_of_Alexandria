"""Render a front thumbnail of each candidate source GLB for identification.

Run with the Blender CLI:
  blender --background --python assets-source/props/identify_props.py
Outputs assets-source/props/thumbs/<stem>.png (not committed).
"""
import bpy
import math
import os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
THUMBS = os.path.join(HERE, "thumbs")
os.makedirs(THUMBS, exist_ok=True)
import sys

_argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
CANDIDATES = _argv if _argv else ["0.glb", "1.glb", "3.glb", "wall torch.glb"]


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            try:
                block.remove(item)
            except RuntimeError:
                pass


def render_one(filename):
    clear_scene()
    path = os.path.join(HERE, filename)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        print(f"NO MESH in {filename}")
        return
    # Frame the combined bounds.
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for ob in meshes:
        for corner in ob.bound_box:
            w = ob.matrix_world @ Vector(corner)
            mins = Vector((min(mins.x, w.x), min(mins.y, w.y), min(mins.z, w.z)))
            maxs = Vector((max(maxs.x, w.x), max(maxs.y, w.y), max(maxs.z, w.z)))
    center = (mins + maxs) / 2
    size = max(maxs - mins)
    # Camera in front (-Y), slightly above, ortho.
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = size * 1.25
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = center + Vector((size * 0.35, -size * 1.6, size * 0.35))
    direction = center - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam
    sun_data = bpy.data.lights.new("Sun", type="SUN")
    sun_data.energy = 3
    sun = bpy.data.objects.new("Sun", sun_data)
    bpy.context.scene.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(60), 0, math.radians(30))
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 256
    scene.render.resolution_y = 256
    scene.render.filepath = os.path.join(THUMBS, os.path.splitext(filename)[0].replace(" ", "_") + ".png")
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED {filename} size={tuple(round(v, 3) for v in (maxs - mins))}")


for name in CANDIDATES:
    render_one(name)
print("IDENTIFY DONE")
