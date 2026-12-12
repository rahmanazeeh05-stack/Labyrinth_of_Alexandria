"""Prepare runtime prop GLBs for Labyrinth of Alexandria.

Re-runnable with the Blender CLI:
  blender --background --python assets-source/props/prepare_props.py -- torch
  blender --background --python assets-source/props/prepare_props.py -- sconce
  blender --background --python assets-source/props/prepare_props.py -- antique 0.glb canopic-jar-blue 0.35 6000
  blender --background --python assets-source/props/prepare_props.py -- antique 1.glb sekhmet 0.9 12000
  blender --background --python assets-source/props/prepare_props.py -- antique 3.glb canopic-jar-sand 0.35 6000

Outputs land in client/public/models/props/. Budgets: small props <= 6000
triangles, Sekhmet <= 12000, textures <= 1024 px JPEG, each GLB <= 700 KB.
Flames are emissive crossed quads with a painted alpha texture (no geometry
flame). Torch origin is the wall mount, out of the wall is Blender -Y which
the glTF exporter maps to +Z. Antiques keep their scanned texture resized.
"""
import bpy
import math
import os
import sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(HERE)), "client", "public", "models", "props")


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.images):
        for item in list(block):
            try:
                block.remove(item)
            except RuntimeError:
                pass


def material(name, color, metallic=0.0, roughness=0.6, emission=None, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None:
        try:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 2.2
        except KeyError:
            pass
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    return mat


def cylinder_between(name, p1, p2, radius, mat):
    p1, p2 = Vector(p1), Vector(p2)
    mid = (p1 + p2) / 2
    length = (p2 - p1).length
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=radius, depth=length, location=mid)
    ob = bpy.context.active_object
    ob.name = name
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference((p2 - p1).normalized())
    ob.data.materials.append(mat)
    return ob


def flame_texture():
    """Paint a teardrop alpha gradient (64x128) for the crossed flame quads."""
    w, h = 64, 128
    img = bpy.data.images.new("flame_alpha", width=w, height=h, alpha=True)
    pixels = []
    for y in range(h):
        v = y / (h - 1)
        half = (math.sin(math.pi * min(v * 1.12, 1.0)) ** 0.8) * (1.0 - v * 0.45)
        for x in range(w):
            u = (x / (w - 1) - 0.5) * 2.0
            d = abs(u) / max(half, 1e-4)
            a = max(0.0, 1.0 - d) ** 1.5 * (1.0 - v) ** 0.7
            a = min(1.0, a * 1.6)
            # White-yellow core to orange-red edge.
            r = 1.0
            g = 0.45 + 0.5 * (1.0 - d) * (1.0 - v)
            b = 0.08 + 0.35 * (1.0 - d) * (1.0 - v)
            pixels.extend([r, g, b, a])
    img.pixels = pixels
    img.pack()
    return img


def flame_material():
    mat = bpy.data.materials.new("flame")
    mat.use_nodes = True
    mat.blend_method = "BLEND"
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = flame_texture()
    bsdf.inputs["Base Color"].default_value = (1.0, 0.55, 0.15, 1.0)
    try:
        bsdf.inputs["Emission Color"].default_value = (1.0, 0.5, 0.12, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 2.4
    except KeyError:
        pass
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    return mat


def flame_quads(center, width, height, mat):
    """Two crossed vertical planes whose base sits at center."""
    quads = []
    for i, rotz in enumerate((0.0, math.radians(90))):
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=center)
        ob = bpy.context.active_object
        ob.name = f"flame_quad_{i}"
        ob.scale = (width, height, 1.0)
        ob.rotation_euler = (math.radians(90), 0, rotz)
        # Plane local +Y becomes world +Z after the X rotation; lift by half height.
        ob.location.z += height / 2
        ob.data.materials.append(mat)
        quads.append(ob)
    return quads


def build_torch():
    clear_scene()
    bronze = material("bronze", (0.42, 0.28, 0.11), metallic=0.9, roughness=0.35)
    wood = material("dark_wood", (0.23, 0.14, 0.07), roughness=0.85)
    linen = material("resin_linen_wrap", (0.52, 0.42, 0.27), roughness=0.95)

    bpy.ops.mesh.primitive_cube_add(location=(0, 0.012, 0.22))
    plate = bpy.context.active_object
    plate.name = "wall_plate"
    plate.scale = (0.055, 0.012, 0.16)
    bpy.ops.object.transform_apply(scale=True)
    plate.data.materials.append(bronze)

    cylinder_between("bracket_arm", (0, 0.02, 0.33), (0, 0.15, 0.43), 0.011, bronze)
    cylinder_between("torch_handle", (0, 0.035, 0.04), (0, 0.175, 0.5), 0.016, wood)
    cylinder_between("linen_wrap", (0, 0.145, 0.4), (0, 0.175, 0.5), 0.028, linen)

    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.052, radius2=0.02, depth=0.07,
                                    location=(0, 0.185, 0.53))
    cup = bpy.context.active_object
    cup.name = "bronze_cup"
    cup.rotation_euler = (math.radians(18), 0, 0)
    cup.data.materials.append(bronze)

    flame_quads((0, 0.2, 0.56), 0.17, 0.3, flame_material())
    return "wall-torch.glb"


def build_sconce():
    clear_scene()
    bronze = material("bronze_dark", (0.32, 0.22, 0.09), metallic=0.85, roughness=0.4)

    bpy.ops.mesh.primitive_cone_add(vertices=18, radius1=0.17, radius2=0.09, depth=0.1,
                                    location=(0, 0, 0.05))
    base = bpy.context.active_object
    base.name = "pedestal_base"
    base.data.materials.append(bronze)

    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.035, depth=0.52, location=(0, 0, 0.36))
    column = bpy.context.active_object
    column.name = "pedestal_column"
    column.data.materials.append(bronze)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.06, minor_radius=0.016, major_segments=18,
                                     minor_segments=8, location=(0, 0, 0.63))
    collar = bpy.context.active_object
    collar.name = "collar_ring"
    collar.data.materials.append(bronze)

    bpy.ops.mesh.primitive_cone_add(vertices=18, radius1=0.065, radius2=0.16, depth=0.13,
                                    location=(0, 0, 0.72))
    cup = bpy.context.active_object
    cup.name = "sconce_cup"
    cup.data.materials.append(bronze)

    flame_quads((0, 0, 0.78), 0.2, 0.34, flame_material())
    return "floor-sconce.glb"


def triangle_count(ob):
    return sum(len(pol.vertices) - 2 for pol in ob.data.polygons)


def export_glb(filename):
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, filename)
    kwargs = dict(filepath=path, export_format="GLB", export_yup=True)
    try:
        bpy.ops.export_scene.gltf(export_image_format="JPEG", export_jpeg_quality=85, **kwargs)
    except TypeError:
        bpy.ops.export_scene.gltf(**kwargs)
    size_kb = os.path.getsize(path) / 1024
    tris = sum(triangle_count(o) for o in bpy.context.scene.objects if o.type == "MESH")
    print(f"EXPORTED {filename}: {size_kb:.0f} KB, {tris} tris")
    return path


def cleanup_antique(src_name, out_name, target_height, max_tris):
    clear_scene()
    src = os.path.join(HERE, src_name)
    bpy.ops.import_scene.gltf(filepath=src)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"no meshes in {src_name}")
    bpy.ops.object.select_all(action="DESELECT")
    for ob in meshes:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.active_object

    # World bounds -> origin at bottom centre, then scale to target height.
    corners = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    mins = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
    maxs = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
    height = maxs.z - mins.z
    bpy.context.scene.cursor.location = ((mins.x + maxs.x) / 2, (mins.y + maxs.y) / 2, mins.z)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    factor = target_height / height
    ob.scale = (ob.scale.x * factor, ob.scale.y * factor, ob.scale.z * factor)
    bpy.context.view_layer.update()
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    # Resize embedded textures to at most 1024 px on the long side.
    for img in bpy.data.images:
        w, h = img.size
        longest = max(w, h)
        if longest > 1024:
            s = 1024 / longest
            img.scale(int(w * s), int(h * s))

    tris = triangle_count(ob)
    if tris > max_tris:
        mod = ob.modifiers.new("budget_decimate", "DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = max_tris / tris
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.data.update()
    return export_glb(out_name)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if not args:
        print("usage: prepare_props.py -- torch|sconce|antique <src> <out> <height> <tris>")
        return
    mode = args[0]
    if mode == "torch":
        export_glb(build_torch())
    elif mode == "sconce":
        export_glb(build_sconce())
    elif mode == "antique":
        cleanup_antique(args[1], args[2], float(args[3]), int(args[4]))
    else:
        raise SystemExit(f"unknown mode {mode}")
    print("PREPARE DONE")


main()
