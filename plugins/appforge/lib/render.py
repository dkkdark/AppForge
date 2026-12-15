"""Render an AppForge view list from a trusted, self-contained Blender scene."""
import json
import sys
from pathlib import Path

import bpy

root = Path(sys.argv[sys.argv.index("--") + 1])
views = json.loads((root / "views.json").read_text())
scene = bpy.context.scene
settings = scene.render
if settings.engine not in ("CYCLES", "BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    raise ValueError("Choose Cycles or EEVEE")
if bpy.data.libraries or any(t.use_module for t in bpy.data.texts):
    raise ValueError("Unlink libraries and remove automatic scripts")
if any(im.type not in ("RENDER_RESULT", "COMPOSITING") for im in bpy.data.images):
    raise ValueError("Use geometry and procedural materials only. Remove image textures.")
if any(f.filepath != "<builtin>" and not f.packed_file for f in bpy.data.fonts):
    raise ValueError("Pack custom fonts")
if bpy.data.volumes or bpy.data.cache_files or bpy.data.movieclips:
    raise ValueError("Remove external assets")
result = dict(version=bpy.app.version_string, engine=settings.engine, views={})
for key, view in views.items():
    scene.frame_set(view["frame"])
    camera = scene.objects.get(view["camera"])
    if camera is None or camera.type != "CAMERA":
        raise ValueError("Missing camera for " + key)
    scene.camera = camera
    settings.use_compositing = False
    settings.use_sequencer = False
    settings.use_border = False
    settings.use_multiview = False
    settings.resolution_percentage = 100
    settings.resolution_x = view["width"]
    settings.resolution_y = view["height"]
    settings.image_settings.file_format = "PNG"
    settings.image_settings.color_mode = "RGB"
    settings.image_settings.color_depth = "8"
    settings.filepath = str(root / (key + ".png"))
    solids = [o for o in scene.objects if not o.hide_render and
              o.type in ("MESH", "CURVE", "SURFACE", "META") and min(o.dimensions) > 0.000001]
    if not solids or not any(o.material_slots for o in solids):
        raise ValueError("Model visible objects and assign materials for " + key)
    result["views"][key] = dict(view, solids=len(solids))
    if "FINISHED" not in bpy.ops.render.render(write_still=True):
        raise ValueError("Render failed for " + key)
(root / "render.json").write_text(json.dumps(result, indent=2))
