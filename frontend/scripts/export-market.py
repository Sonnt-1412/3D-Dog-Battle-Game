"""Export the full market scene and its playable layout from Blender."""
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def coordinates(vector):
    return [round(value, 4) for value in vector]


def bounds(obj):
    corners = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    return [coordinates([edge(point[axis] for point in corners) for axis in range(3)])
            for edge in (min, max)]


def mesh_visible(obj):
    return obj.type == "MESH" and not obj.hide_render


def scene_layout(source):
    layout = json.loads(source.read_text(encoding="utf8"))
    instances = []
    for entry in layout["instances"]:
        obj = bpy.data.objects[entry["id"]]
        if not any(mesh_visible(child) for child in obj.children_recursive):
            continue
        instances.append({
            "id": entry["id"],
            "zone": entry["zone"],
            "type": entry["type"],
            "size_m": entry["size_m"],
            "position_m": coordinates(obj.matrix_world.translation),
            "yaw_deg": round(math.degrees(obj.matrix_world.to_euler().z)),
        })
    extra_boxes = []
    solid_collections = [
        "RA · Sạp rau theo ảnh", "TC · Dãy hàng khô và gia vị",
        "RA · Người bán", "QA · Người bán", "TC · Người bán",
    ]
    for name in solid_collections:
        for obj in bpy.data.collections[name].objects:
            if not mesh_visible(obj):
                continue
            low, high = bounds(obj)
            # Props at floor level contribute footprints. Roofs, signs and goods
            # on top of tables can share the underlying furniture's collider.
            if low[2] < 0.2 and high[2] > 0.05 and min(high[0] - low[0], high[1] - low[1]) > 0.03:
                extra_boxes.append([low[0], low[1], high[0], high[1]])
    street = bpy.data.collections["DP · Phố ngoài ranh"]
    buildings = []
    for obj in street.objects:
        if obj.name.startswith("Nhà phố · "):
            low, high = bounds(obj)
            buildings.append([low[0], low[1], high[0], high[1]])
    low, high = bounds(street.objects["Chaussée et trottoirs extérieurs"])
    asset_types = {}
    keys = ("layer", "shell_geometry", "trunk_diameter_m")
    for entry in instances:
        asset = layout["asset_types"][entry["type"]]
        asset_types[entry["type"]] = {key: asset[key] for key in keys if key in asset}
    markers = layout["gameplay_markers"]
    for marker in markers:
        obj = bpy.data.objects["Marker · " + marker["name"]]
        marker["position_m"] = coordinates(obj.matrix_world.translation)
    return {
        "title": layout["title"],
        "site_size_m": layout["site_size_m"],
        "instances": instances,
        "asset_types": asset_types,
        "gameplay_markers": markers,
        "street_bounds_m": [low[0], low[1], high[0], high[1]],
        "street_buildings_m": buildings,
        "extra_colliders_m": extra_boxes,
    }


def export_scene(output):
    bpy.ops.object.select_all(action="DESELECT")
    depsgraph = bpy.context.evaluated_depsgraph_get()
    collection = bpy.data.collections["CHO_SAI_GON_V2"]
    for obj in list(collection.all_objects):
        if not mesh_visible(obj):
            continue
        if obj.find_armature() is not None:
            # Bake the vendors in their authored poses for the static scene.
            mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), depsgraph=depsgraph)
            baked = bpy.data.objects.new(obj.name + " · web", mesh)
            collection.objects.link(baked)
            baked.matrix_world = obj.matrix_world
            obj = baked
        obj.hide_set(False)
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(output), use_selection=True,
                             export_animations=False, export_cameras=False, export_lights=False)


if __name__ == "__main__":
    source, model, layout = map(Path, sys.argv[sys.argv.index("--") + 1:])
    bpy.context.window.view_layer = bpy.context.scene.view_layers["ViewLayer"]
    bpy.context.view_layer.update()
    layout.write_text(json.dumps(scene_layout(source), ensure_ascii=False, separators=(",", ":")) + "\n",
                      encoding="utf8")
    export_scene(model)
