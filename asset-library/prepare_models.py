"""Run with Blender --background --disable-autoexec --python to prepare GLBs."""
from pathlib import Path
import hashlib
import json
import re
import sys

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parent
PACKS = ROOT / 'packs'


def repair_images(directory):
    images = {p.name.lower(): p for p in directory.rglob('*')
              if p.suffix.lower() in {'.png', '.jpg', '.jpeg', '.tga', '.webp'}}
    missing = []
    for image in bpy.data.images:
        if image.packed_file or image.source != 'FILE':
            continue
        name = Path(image.filepath.replace('\\', '/')).name.lower()
        candidate = images.get(name)
        if candidate:
            image.filepath = str(candidate)
            image.reload()
        elif not Path(bpy.path.abspath(image.filepath)).is_file():
            missing.append(image.name)
    return missing


def prepare(pack_id):
    directory = PACKS / pack_id
    if pack_id == 'psx-tree-pack':
        inputs = sorted(directory.rglob('*.fbx'))
    elif pack_id == 'vietnam-streets':
        inputs = sorted(directory.rglob('*.blend'))
    else:
        inputs = sorted(directory.rglob('*.fbx'))
    output = directory / 'prepared'
    output.mkdir(exist_ok=True)
    records = []
    for path in inputs:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if path.suffix.lower() == '.blend':
            bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
        else:
            bpy.ops.import_scene.fbx(filepath=str(path))
        missing = repair_images(directory)
        if pack_id == 'vietnam-streets':
            for image in bpy.data.images:
                if image.source == 'FILE' and max(image.size) > 512:
                    ratio = 512 / max(image.size)
                    image.scale(max(1, round(image.size[0] * ratio)), max(1, round(image.size[1] * ratio)))
                    image.pack()
        objects = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
        if pack_id == 'psx-tree-pack':
            texture_path = next(directory.rglob(path.stem + '.png'), None)
            if texture_path is None:
                missing.append(path.stem + '.png')
            else:
                material = bpy.data.materials.new(path.stem + '_textured')
                material.use_nodes = True
                shader = material.node_tree.nodes.get('Principled BSDF')
                shader.inputs['Roughness'].default_value = 1
                texture = material.node_tree.nodes.new('ShaderNodeTexImage')
                texture.image = bpy.data.images.load(str(texture_path))
                texture.interpolation = 'Closest'
                material.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
                material.node_tree.links.new(texture.outputs['Alpha'], shader.inputs['Alpha'])
                for obj in objects:
                    obj.data.materials.clear()
                    obj.data.materials.append(material)
        groups = [objects] if pack_id == 'psx-tree-pack' else [[obj] for obj in objects]
        for group in groups:
            if not group:
                continue
            name = path.stem if pack_id == 'psx-tree-pack' else group[0].name
            identity = path.relative_to(directory).as_posix() + ':' + name
            suffix = hashlib.sha256(identity.encode()).hexdigest()[:8]
            filename = re.sub(r'[^a-zA-Z0-9_-]+', '_', name).strip('_') or 'mesh'
            target = output / f'{filename[:90]}-{suffix}.glb'
            points = [obj.matrix_world @ Vector(corner) for obj in group for corner in obj.bound_box]
            lower = Vector([min(point[i] for point in points) for i in range(3)])
            upper = Vector([max(point[i] for point in points) for i in range(3)])
            pivot = Vector(((lower.x + upper.x) / 2, (lower.y + upper.y) / 2, lower.z))
            copies = []
            try:
                bpy.ops.object.select_all(action='DESELECT')
                for obj in group:
                    duplicate = obj.copy()
                    duplicate.data = obj.data.copy()
                    duplicate.parent = None
                    duplicate.matrix_world = obj.matrix_world.copy()
                    duplicate.matrix_world.translation -= pivot
                    bpy.context.scene.collection.objects.link(duplicate)
                    duplicate.hide_viewport = False
                    duplicate.hide_render = False
                    duplicate.hide_set(False)
                    duplicate.select_set(True)
                    copies.append(duplicate)
                if not target.exists() or pack_id in {'psx-tree-pack', 'vietnam-streets'}:
                    bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB',
                                              use_selection=True, export_animations=False,
                                              export_apply=True)
                dimensions = upper - lower
                records.append({
                    'path': target.relative_to(ROOT).as_posix(), 'name': name,
                    'original_file': path.relative_to(ROOT).as_posix(),
                    'dimensions_xyz': [dimensions.x, dimensions.z, dimensions.y],
                    'coordinate_system': 'glTF Y-up', 'units': 'authored units; verify metres before placement',
                    'pivot': 'bottom centre of world bounding box',
                    'piece_type': 'whole_tree' if pack_id == 'psx-tree-pack' else 'scene_mesh',
                    'missing_images': missing,
                    'texture_max_dimension': 512 if pack_id == 'vietnam-streets' else None,
                })
            finally:
                for obj in copies:
                    mesh = obj.data
                    bpy.data.objects.remove(obj, do_unlink=True)
                    bpy.data.meshes.remove(mesh)
        (output / 'prepared.json').write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print('PREPARED', pack_id, len(records), flush=True)


for pack_id in sys.argv[sys.argv.index('--') + 1:]:
    prepare(pack_id)
