"""Download the public source folder linked by the Vietnamese Streets author."""
from html import unescape
from pathlib import Path
import re

import requests

from collect import ROOT, request


FOLDER = '1ybLkV7nVF8Pgb7ReeQnf7am0BCcMWVaa'
DESTINATION = ROOT / 'packs' / 'vietnam-streets' / 'original'


def download_folder(session, folder_id, directory):
    directory.mkdir(parents=True, exist_ok=True)
    page = request(session, 'GET', f'https://drive.google.com/drive/folders/{folder_id}').text
    entries = re.findall(r'<tr data-selectable data-id="([^"]+)".*?<strong class="DNoYtb">(.*?)</strong>.*?</tr>', page, re.S)
    if not entries:
        raise ValueError('Public folder has no accessible entries')
    for file_id, raw_name in entries:
        name = unescape(re.sub('<[^>]*>', '', raw_name))
        target = (directory / name).resolve()
        if not target.is_relative_to(directory.resolve()):
            raise ValueError('Filename escapes destination')
        if name.endswith('.blend1'):
            continue
        if not Path(name).suffix:
            download_folder(session, file_id, target)
            continue
        if target.exists():
            continue
        print('Downloading', name, flush=True)
        url = f'https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm=t'
        with request(session, 'GET', url, stream=True) as response:
            if 'text/html' in response.headers.get('content-type', ''):
                raise ValueError('Google Drive requires confirmation or account access')
            temporary = target.with_suffix(target.suffix + '.part')
            with temporary.open('wb') as output:
                for chunk in response.iter_content(1024 * 1024):
                    output.write(chunk)
            temporary.replace(target)
        print('Saved', name, target.stat().st_size, flush=True)


if __name__ == '__main__':
    with requests.Session() as session:
        download_folder(session, FOLDER, DESTINATION)
