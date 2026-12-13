"""Prepare ONE scanned prop GLB for the game (detached, re-runnable).

Usage:
  blender -b --python assets-source/props/prepare_one.py -- \
      <in.glb> <out.glb> <kind> <target_tris> <real_height_m> <tex_px>

kinds: jar | sekhmet | ushabti | torch | brazier | sconce | lantern
  - jar/sekhmet/ushabti/brazier/sconce/lantern: origin at bottom-centre.
  - torch: origin at the wall mount (back-centre), flame geometry cut off
    and replaced with crossed emissive quads (kinds torch/brazier/sconce).
  - normal bake resolution: tex_px (1024 for jars regardless of base tex).

Method follows assets-source/fix_explorer.py (which took the explorer from
2M to 100k tris): bake world transform, join, keep a full-detail copy,
weld by distance, decimate via evaluated depsgraph materialization with
use_collapse_triangulate, UV-smear check, texture resample, Cycles
selected-to-active normal bake (1 sample), JPEG GLB export + readback
verification. Decimation runs in TWO passes (to ~300k, then to target)
because a single extreme-ratio collapse (the failed 2M -> 6k attempt) is
the slow path in Blender 5.3; the explorer itself used one 20x pass.

Every stage prints a timestamped line. Hard limit: kill after 20 minutes
per model and report the last completed stage.
"""
import bpy
import bmesh
import math
import os
import struct
import sys
import time
import json
import numpy as np
from mathutils import Matrix, Vector

T0 = time.time()


def log(stage, msg=""):
    print(f"[{time.time() - T0:7.1f}s] {stage}: {msg}", flush=True)


def stop_kinds():
    return ("torch", "brazier", "sconce")


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.materials):
        for item in list(block):
            try:
                block.remove(item)
            except RuntimeError:
                pass


def tri_count(mesh):
    mesh.calc_loop_triangles()
    return len(mesh.loop_triangles)


def uv_smear(m):
    m.calc_loop_triangles()
    lt = m.loop_triangles
    if len(lt) == 0 or not m.uv_layers.active:
        return 0.0
    tl = np.empty(len(lt) * 3, dtype=np.int32)
    lt.foreach_get("loops", tl)
    tl = tl.reshape(-1, 3)
    uv = np.empty(len(m.uv_layers.active.data) * 2, dtype=np.float32)
    m.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    e = np.maximum(
        np.maximum(np.linalg.norm(uv[tl[:, 0]] - uv[tl[:, 1]], axis=1),
                   np.linalg.norm(uv[tl[:, 1]] - uv[tl[:, 2]], axis=1)),
        np.linalg.norm(uv[tl[:, 2]] - uv[tl[:, 0]], axis=1),
    )
    return float((e > 0.15).mean())


def decimate_to(obj, target_tris, label):
    mesh = obj.data
    tris = tri_count(mesh)
    if tris <= target_tris:
        log(label, f"already {tris} tris")
        return
    ratio = target_tris / tris
    mod = obj.modifiers.new("Dec", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get()
    eo = obj.evaluated_get(dg)
    newm = bpy.data.meshes.new_from_object(eo, depsgraph=dg)
    obj.modifiers.remove(mod)
    old = obj.data
    obj.data = newm
    bpy.data.meshes.remove(old)
    obj.data.update()
    log(label, f"{tris} -> {tri_count(obj.data)} tris")


def flame_texture():
    w, h = 64, 128
    img = bpy.data.images.new("prop_flame_alpha", width=w, height=h, alpha=True)
    pixels = []
    for y in range(h):
        v = y / (h - 1)
        half = (math.sin(math.pi * min(v * 1.12, 1.0)) ** 0.8) * (1.0 - v * 0.45)
        for x in range(w):
            u = (x / (w - 1) - 0.5) * 2.0
            d = abs(u) / max(half, 1e-4)
            a = min(1.0, (max(0.0, 1.0 - d) ** 1.5 * (1.0 - v) ** 0.7) * 1.6)
            pixels.extend([1.0, 0.45 + 0.5 * (1.0 - d) * (1.0 - v), 0.08 + 0.35 * (1.0 - d) * (1.0 - v), a])
    img.pixels = pixels
    img.pack()
    return img


def add_flame_quads(center, width, height):
    mat = bpy.data.materials.new("prop_flame")
    mat.use_nodes = True
    mat.blend_method = "BLEND"
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    try:
        bsdf.inputs["Emission Color"].default_value = (1.0, 0.5, 0.12, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 2.4
    except KeyError:
        pass
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = flame_texture()
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    for i, rotz in enumerate((0.0, math.radians(90))):
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=center)
        ob = bpy.context.active_object
        ob.name = f"flame_quad_{i}"
        ob.scale = (width, height, 1.0)
        ob.rotation_euler = (math.radians(90), 0, rotz)
        ob.location.z += height / 2
        ob.data.materials.append(mat)


def read_glb_info(path):
    with open(path, "rb") as f:
        data = f.read()
    off = 12
    js = None
    while off < len(data):
        ln, typ = struct.unpack("<II", data[off:off + 8])
        if typ == 0x4E4F534A:
            js = json.loads(data[off + 8:off + 8 + ln])
        off += 8 + ln
    tris = 0
    pmin = [1e9] * 3
    pmax = [-1e9] * 3
    for me in js.get("meshes", []):
        for pr in me["primitives"]:
            if "indices" in pr:
                tris += js["accessors"][pr["indices"]]["count"] // 3
            acc = js["accessors"][pr["attributes"]["POSITION"]]
            for i in range(3):
                pmin[i] = min(pmin[i], acc["min"][i])
                pmax[i] = max(pmax[i], acc["max"][i])
    return len(data), tris, len(js.get("images", [])), pmin, pmax


def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    src, out_name, kind, target_tris, height_m, tex_px = args[0], args[1], args[2], int(args[3]), float(args[4]), int(args[5])
    normal_px = 1024 if kind == "jar" else tex_px
    out_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
                           "client", "public", "models", "props")
    out_path = os.path.join(out_dir, out_name)
    log("start", f"{src} -> {out_name} kind={kind} tris={target_tris} h={height_m} tex={tex_px} normal={normal_px}")

    clear_scene()
    log("import", src)
    bpy.ops.import_scene.gltf(filepath=src)
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError("no mesh objects in source GLB")
    log("import", f"{len(meshes)} mesh object(s)")

    # Bake world transforms, drop parents, join into one mesh.
    log("join", "baking transforms and joining")
    for o in meshes:
        mw = o.matrix_world.copy()
        o.data.transform(mw)
        o.parent = None
        o.matrix_basis = Matrix.Identity(4)
        for m in list(o.modifiers):
            o.modifiers.remove(m)
    for o in list(bpy.context.scene.objects):
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    obj = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.select_all(action="DESELECT")
        for o in meshes:
            o.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.join()
    obj.name = "Prop"
    mesh = obj.data
    mesh.name = "Prop_mesh"
    bpy.context.view_layer.update()

    # Loose-part removal is a no-op for these single-mesh scans (and
    # mode_set has no active-object context in background mode).
    log("cleanup", "single joined mesh; loose-part separation skipped")

    # Weld by distance (merge by distance), scaled to the model size.
    bm = bmesh.new()
    bm.from_mesh(mesh)
    verts = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", verts)
    span = float(verts.max() - verts.min()) if len(verts) else 1.0
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=max(span * 0.0004, 1e-6))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    log("cleanup", f"welded; {len(mesh.vertices)} verts, {tri_count(mesh)} tris")

    # Flame cut for torch/brazier/sconce scans: delete fused flame geometry
    # above the cut fraction, remember the cut centre for the quads.
    flame_center = None
    if kind in stop_kinds():
        cut = 0.8 if kind == "torch" else 0.95
        co = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
        mesh.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        zmin, zmax = co[:, 2].min(), co[:, 2].max()
        cut_z = zmin + (zmax - zmin) * cut
        top = co[co[:, 2] > cut_z]
        flame_center = (float(top[:, 0].mean()), float(top[:, 1].mean()), float(cut_z)) if len(top) else None
        bm = bmesh.new()
        bm.from_mesh(mesh)
        doomed = [v for v in bm.verts if v.co.z > cut_z]
        bmesh.ops.delete(bm, geom=doomed, context="VERTS")
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        log("flame-cut", f"removed fused flame above z={cut_z:.3f} ({len(top)} verts)")

    if not mesh.uv_layers:
        log("uv-check", "WARNING no UV layer; texture will be dropped")
    smear_before = uv_smear(mesh)
    log("uv-check", f"smear before {smear_before * 100:.2f}%")

    # Keep a full-detail copy for the normal bake (fix_explorer method).
    hi_obj = obj.copy()
    hi_obj.data = mesh.copy()
    hi_obj.name = "Prop_high"
    obj.users_collection[0].objects.link(hi_obj)

    tris0 = tri_count(mesh)
    pass1 = min(300_000, max(target_tris * 4, tris0 // 7))
    if tris0 > target_tris:
        decimate_to(obj, pass1, "decimate pass 1")
        decimate_to(obj, target_tris, "decimate pass 2")
    mesh = obj.data
    mesh.shade_smooth()
    mesh.update()
    smear_after = uv_smear(mesh)
    log("uv-check", f"smear after {smear_after * 100:.2f}% ({tri_count(mesh)} tris)")
    if smear_after > smear_before + 0.03:
        log("uv-check", "WARNING smear increased after decimation")

    # Normal bake from the high-poly copy (selected-to-active, Cycles 1spp).
    log("normal bake", f"{normal_px}px selected-to-active")
    sc = bpy.context.scene
    old_engine = sc.render.engine
    try:
        sc.render.engine = "CYCLES"
        sc.cycles.device = "CPU"
        sc.cycles.samples = 1
        normal_img = bpy.data.images.new("Prop_normal", normal_px, normal_px, alpha=False)
        normal_img.colorspace_settings.name = "Non-Color"
        mat = obj.data.materials[0]
        nt = mat.node_tree
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.image = normal_img
        tex_node.name = "Prop_normal_tex"
        nt.nodes.active = tex_node
        for o in sc.objects:
            o.select_set(False)
        hi_obj.select_set(True)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.bake(type="NORMAL", use_selected_to_active=True, normal_space="TANGENT",
                            cage_extrusion=0.01, max_ray_distance=0.05, margin=12, margin_type="EXTEND")
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.space = "TANGENT"
        if obj.data.uv_layers.active:
            nm.uv_map = obj.data.uv_layers.active.name
        nt.links.new(tex_node.outputs["Color"], nm.inputs["Color"])
        for n in nt.nodes:
            if n.type == "BSDF_PRINCIPLED":
                nt.links.new(nm.outputs["Normal"], n.inputs["Normal"])
        normal_img.pack()
        log("normal bake", "done")
    except Exception as e:
        log("normal bake", f"FAILED ({e}); exporting without normal map")
    finally:
        sc.render.engine = old_engine
        bpy.data.objects.remove(hi_obj, do_unlink=True)
        for m in list(bpy.data.meshes):
            if m.users == 0:
                bpy.data.meshes.remove(m)

    # Texture resample (base colour + any other maps) to at most tex_px.
    log("texture resample", f"max {tex_px}px")
    for img in list(bpy.data.images):
        if img.name.startswith("Prop_normal"):
            continue
        w, h = img.size
        if max(w, h) > tex_px and w > 0 and h > 0:
            k = tex_px / max(w, h)
            img.scale(max(1, int(w * k)), max(1, int(h * k)))
            log("texture resample", f"{img.name} -> {tuple(img.size)}")

    # Orient upright (scans arrive upright in Blender Z), scale, origin.
    log("orient/scale", f"target height {height_m} m, origin per kind={kind}")
    verts = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
    obj.data.vertices.foreach_get("co", verts)
    verts = verts.reshape(-1, 3)
    mn, mx = verts.min(0), verts.max(0)
    factor = height_m / float(mx[2] - mn[2])
    obj.data.transform(Matrix.Scale(factor, 4))
    if flame_center is not None:
        flame_center = (flame_center[0] * factor, flame_center[1] * factor, flame_center[2] * factor)
    verts = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
    obj.data.vertices.foreach_get("co", verts)
    verts = verts.reshape(-1, 3)
    mn, mx = verts.min(0), verts.max(0)
    if kind == "torch":
        # Back-centre of the wall mount: centre x/z, back (+Y) face at y=0.
        offset = Vector((-(mn[0] + mx[0]) / 2, -mx[1], -(mn[2] + mx[2]) / 2))
    else:
        offset = Vector((-(mn[0] + mx[0]) / 2, -(mn[1] + mx[1]) / 2, -mn[2]))
    obj.data.transform(Matrix.Translation(offset))
    if flame_center is not None:
        fc = Vector(flame_center) + offset
        add_flame_quads((fc.x, fc.y, fc.z), 0.17, 0.3)

    log("export", out_path)
    os.makedirs(out_dir, exist_ok=True)
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            o.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", use_selection=True,
                                  export_yup=True, export_apply=False, export_image_format="JPEG",
                                  export_jpeg_quality=88, export_materials="EXPORT",
                                  export_cameras=False, export_lights=False, export_animations=False)
    except TypeError:
        bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", use_selection=True, export_yup=True)
    size, tris, nimg, pmin, pmax = read_glb_info(out_path)
    log("export", f"{size/1024:.0f} KB, {tris} tris, {nimg} images, bounds y [{pmin[1]:.3f},{pmax[1]:.3f}]")
    log("RESULT", f"PASS {out_name} {time.time() - T0:.0f}s")
    print(f"PREPARE_RESULT PASS {out_name} size={size} tris={tris} images={nimg}", flush=True)


main()
