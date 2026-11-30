from pathlib import Path
import pymupdf
from PIL import Image

base = Path(__file__).resolve().parents[1] / 'docs/design/cho-sai-gon-v2'
out = base / 'anh-ban-thiet-ke'
out.mkdir(exist_ok=True)
doc = pymupdf.open(base / 'output/pdf/cho-sai-gon.pdf')
names = ['A00-tong-the'] + [
    f'A{i:02}-{key}' for i, key in enumerate(
        ['NC','RA','TC','QA','SC','DC','HE','TR','KH','GH','RC','NU','DP'], 1)
] + ['A14-mat-cat']
counts = {}
for i, page in enumerate(doc):
    if i < 15:
        name = names[i]
    else:
        code = next(s.strip() for s in page.get_text().splitlines()
                    if len(s.strip()) == 3 and s.strip()[0] == 'B' and s.strip()[1:].isdigit())
        counts[code] = counts.get(code, 0) + 1
        name = f'{code}-toa-do-{counts[code]:02}'
    target = out / (name + '.png')
    page.get_pixmap(dpi=200, alpha=False).save(target)
    with Image.open(target) as im:
        im.verify()
print(f'{len(doc)} pages exported and verified. {out}')
