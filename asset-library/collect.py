"""Collect public free downloads and index local model files for map authoring."""
from datetime import datetime, timezone
from html import unescape
from pathlib import Path
import hashlib
import itertools
import json
import re
import shutil
import struct
import zipfile

import requests


ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
PACKS = ROOT / 'packs'
DOWNLOADS = ROOT / 'downloads'
SOURCES = ROOT / 'sources.json'
MODEL_EXTENSIONS = {'.glb', '.gltf', '.fbx', '.obj', '.blend'}


def save_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def csrf(page):
    match = re.search(r'name="csrf_token" value="([^"]+)"', page)
    if not match:
        raise ValueError('Missing public download form')
    return unescape(match.group(1))


def uploads(page):
    return re.findall(r'data-upload_id="(\d+)"[^>]*>.*?<strong[^>]*>(.*?)</strong>', page, re.S)


def request(session, method, url, **kwargs):
    response = session.request(method, url, timeout=(20, 120), **kwargs)
    response.raise_for_status()
    return response


def download_itch(source):
    with requests.Session() as session:
        url = source['url']
        page = request(session, 'GET', url).text
        token = csrf(page)
        available = uploads(page)
        if source['access'] == 'free-pack' and not available:
            result = request(session, 'POST', url + '/download_url', data={'csrf_token': token}).json()
            page = request(session, 'GET', result['url']).text
            token = csrf(page)
            available = uploads(page)
        if not available:
            raise ValueError('No public free downloads found')
        selected = []
        for upload_id, title in available:
            title = unescape(re.sub('<[^>]*>', '', title))
            if source['access'] == 'free-sample' and not re.search(r'free|sample|demo', title, re.I):
                continue
            if source.get('download_filter') and not re.search(source['download_filter'], title, re.I):
                continue
            selected.append((upload_id, title))
        if not selected:
            raise ValueError('No downloads match the free sample or selected tier')
        files = []
        for upload_id, title in selected:
            archive = DOWNLOADS / f"{source['id']}-{upload_id}.zip"
            if archive.with_suffix('.fbx').exists():
                archive = archive.with_suffix('.fbx')
            if not archive.exists():
                result = request(session, 'POST', url + '/file/' + upload_id,
                                 data={'csrf_token': token}).json()
                if not result.get('url'):
                    raise ValueError('Download requires account or purchase')
                with request(session, 'GET', result['url'], stream=True) as response:
                    with archive.with_suffix('.part').open('wb') as output:
                        for chunk in response.iter_content(1024 * 1024):
                            output.write(chunk)
                archive.with_suffix('.part').replace(archive)
            destination = PACKS / source['id'] / upload_id
            destination.mkdir(parents=True, exist_ok=True)
            if not zipfile.is_zipfile(archive):
                with archive.open('rb') as input_file:
                    header = input_file.read(32)
                if not header.startswith(b'Kaydara FBX Binary'):
                    raise ValueError('Unsupported public download format')
                if archive.suffix != '.fbx':
                    archive = archive.replace(archive.with_suffix('.fbx'))
                filename = Path(title).name if title.lower().endswith('.fbx') else source['id'] + '.fbx'
                shutil.copyfile(archive, destination / filename)
                files.append({'upload_id': upload_id, 'title': title,
                              'archive': archive.relative_to(ROOT).as_posix(),
                              'sha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
                              'actual_format': 'fbx'})
                continue
            with zipfile.ZipFile(archive) as package:
                for member in package.infolist():
                    target = (destination / member.filename).resolve()
                    if not target.is_relative_to(destination.resolve()):
                        raise ValueError('Archive entry escapes pack directory')
                    if member.is_dir():
                        target.mkdir(parents=True, exist_ok=True)
                    else:
                        target.parent.mkdir(parents=True, exist_ok=True)
                        with package.open(member) as input_file, target.open('wb') as output:
                            shutil.copyfileobj(input_file, output)
            files.append({'upload_id': upload_id, 'title': title,
                          'archive': archive.relative_to(ROOT).as_posix(),
                          'sha256': hashlib.sha256(archive.read_bytes()).hexdigest()})
        source['downloads'] = files


def glb_metadata(path):
    with path.open('rb') as stream:
        header = stream.read(20)
        magic, version, length, json_length, chunk_type = struct.unpack('<4sIIII', header)
        if magic != b'glTF' or version != 2 or chunk_type != 0x4E4F534A or length != path.stat().st_size:
            raise ValueError('Invalid GLB header')
        doc = json.loads(stream.read(json_length))
    metadata = {
        'animations': [clip.get('name', '') for clip in doc.get('animations', [])],
        'mesh_count': len(doc.get('meshes', [])),
        'root_objects': [doc['nodes'][i].get('name', str(i))
                         for i in doc.get('scenes', [{}])[doc.get('scene', 0)].get('nodes', [])],
        'extensions_required': doc.get('extensionsRequired', []),
        'has_skin': bool(doc.get('skins')),
    }
    points = []

    def visit(index, ancestors):
        node = doc['nodes'][index]
        chain = [node, *ancestors]
        if 'mesh' in node:
            for primitive in doc['meshes'][node['mesh']]['primitives']:
                accessor = doc['accessors'][primitive['attributes']['POSITION']]
                if 'min' not in accessor or 'max' not in accessor:
                    continue
                for corner in itertools.product(*zip(accessor['min'], accessor['max'])):
                    point = list(corner)
                    for transform in chain:
                        matrix = transform.get('matrix')
                        if matrix:
                            point = [sum(matrix[col * 4 + row] * point[col] for col in range(3)) + matrix[12 + row]
                                     for row in range(3)]
                            continue
                        point = [v * scale for v, scale in zip(point, transform.get('scale', [1, 1, 1]))]
                        x, y, z, w = transform.get('rotation', [0, 0, 0, 1])
                        vx, vy, vz = point
                        tx, ty, tz = 2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)
                        point = [vx + w * tx + y * tz - z * ty,
                                 vy + w * ty + z * tx - x * tz,
                                 vz + w * tz + x * ty - y * tx]
                        point = [v + offset for v, offset in zip(point, transform.get('translation', [0, 0, 0]))]
                    points.append(point)
        for child in node.get('children', []):
            visit(child, chain)

    for index in doc.get('scenes', [{}])[doc.get('scene', 0)].get('nodes', []):
        visit(index, [])
    if points:
        lower = [min(point[i] for point in points) for i in range(3)]
        upper = [max(point[i] for point in points) for i in range(3)]
        metadata['bounds_xyz'] = {'min': lower, 'max': upper}
        metadata['dimensions_xyz'] = [upper[i] - lower[i] for i in range(3)]
        metadata['coordinate_system'] = 'glTF Y-up'
        metadata['units'] = 'authored units; verify metres before placement'
        metadata['bounds_method'] = 'transformed accessor bounding boxes; static pose'
    return metadata


def index_models(sources):
    models = []
    for source in sources:
        directory = PACKS / source['id']
        prepared = {}
        for manifest in directory.rglob('prepared.json'):
            prepared.update({item['path']: item for item in json.loads(manifest.read_text(encoding='utf-8'))})
        count = 0
        for path in sorted(directory.rglob('*')):
            if not path.is_file() or path.suffix.lower() not in MODEL_EXTENSIONS:
                continue
            entry = {
                'id': path.relative_to(PACKS).as_posix(),
                'name': path.stem, 'source_id': source['id'],
                'path': path.relative_to(ROOT).as_posix(), 'format': path.suffix[1:].lower(),
                'bytes': path.stat().st_size,
                'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                'tags': source['tags'], 'license': source['license'],
                'source_url': source['url'],
                'assembly_status': 'needs_import_check',
            }
            if path.suffix.lower() == '.glb':
                try:
                    entry.update(glb_metadata(path))
                except Exception as error:
                    entry['inspection_error'] = str(error)
            if entry['path'] in prepared:
                entry.update(prepared[entry['path']])
                entry['assembly_status'] = 'prepared_mesh_needs_visual_review'
            entry['quality_tier'] = next((part for part in ['psx', 'std', 'hd']
                                          if part in path.parts), 'unspecified')
            models.append(entry)
            count += 1
        source['model_file_count'] = count
    save_json(ROOT / 'catalog.json', {
        'generated_at': datetime.now(timezone.utc).isoformat(),
        'path_base': 'asset-library',
        'model_file_count': len(models),
        'notes': 'Formats and tiers may duplicate the same prop. BLEND/FBX/OBJ files may contain multiple props. Inspect before assembly.',
        'models': models,
    })


def main():
    PACKS.mkdir(exist_ok=True)
    DOWNLOADS.mkdir(exist_ok=True)
    sources = json.loads(SOURCES.read_text(encoding='utf-8'))
    for source in sources:
        if source.get('status') in {'downloaded', 'copied', 'requires_login', 'unavailable'}:
            continue
        try:
            print('Collecting', source['id'], flush=True)
            if source['access'] == 'local':
                shutil.copytree(REPO / source['local_path'], PACKS / source['id'], dirs_exist_ok=True)
                source['status'] = 'copied'
            else:
                download_itch(source)
                source['status'] = 'downloaded'
            source.pop('error', None)
        except Exception as error:
            source['status'] = 'download_failed'
            source['error'] = str(error).split('?')[0]
            print('Unavailable:', source['id'], source['error'], flush=True)
        save_json(SOURCES, sources)
    index_models(sources)
    save_json(SOURCES, sources)
    print('Indexed models in asset-library/catalog.json', flush=True)


if __name__ == '__main__':
    main()
