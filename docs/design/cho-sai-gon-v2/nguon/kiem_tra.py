from collections import Counter, deque
from pathlib import Path
import json
import math
import xml.etree.ElementTree as ET
import pymupdf
from PIL import Image, ImageDraw

OUT=Path(__file__).resolve().parents[1]
ROOT=OUT.parents[2]
d=json.loads((OUT/"bo-tri.json").read_text(encoding="utf8"))
items=d["instances"];types=d["asset_types"];zones=d["zones"]
index={a["id"]:a for a in items}
assert len(index)==len(items)
def bounds(a):
    x,y,_=a["position_m"];w,h,_=a["size_m"]
    if a["yaw_deg"]%180:w,h=h,w
    return [x-w/2,y-h/2,x+w/2,y+h/2]
def overlap(a,b):
    return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
def area(r):return (r[2]-r[0])*(r[3]-r[1])
def rotate(x,y,yaw):
    co,si=round(math.cos(math.radians(yaw))),round(math.sin(math.radians(yaw)))
    return x*co-y*si,x*si+y*co
def local_rect(a,r):
    x,y,_=a["position_m"]
    corners=[rotate(dx,dy,a["yaw_deg"]) for dx in [r[0],r[2]] for dy in [r[1],r[3]]]
    return [x+min(p[0] for p in corners),y+min(p[1] for p in corners),
            x+max(p[0] for p in corners),y+max(p[1] for p in corners)]
floors=[bounds(a) for a in items if a["type"]=="NEN"]
assert abs(sum(map(area,floors))-48**2)<1e-7
assert not any(overlap(r,s)>1e-7 for i,r in enumerate(floors) for s in floors[:i])
for k,z in zones.items():
    subset=[a for a in items if a["zone"]==k]
    assert Counter(a["type"] for a in subset)==z["bill_of_materials"]
    for a in subset:
        r=bounds(a); assert abs(sum(overlap(r,b) for b in z["rectangles_xyxy_m"])-area(r))<1e-6,a["id"]
        assert min(r)>=-1e-7 and max(r)<=48.000001
        if "support_id" in a:
            p=index[a["support_id"]]
            offset=p["size_m"][2] if a["support_plane"]=="top" else types[p["type"]]["support_planes_m"][a["support_plane"]]
            assert abs(a["position_m"][2]-p["position_m"][2]-offset)<1e-6,a["id"]
            assert min(a["support_edge_margins_m"])>=0,a["id"]
            assert abs(overlap(r,bounds(p))-area(r))<1e-7,a["id"]
        if "mount" in a:
            p=index[a["mount"]["host_id"]];assert abs(bounds(p)[1]-r[3])<1e-7
catalog={m["id"]:m for m in json.loads((ROOT/"asset-library/catalog.json").read_text(encoding="utf8"))["models"]}
for t in types.values():
    source=t["sourcing"]
    if source["mode"]=="reuse_candidate":
        assert (ROOT/source["repo_path"]).is_file()
        assert source["repo_path"]=="asset-library/"+catalog[source["catalog_id"]]["path"]
# Build occupied intervals for the phase when doors are open.
blocks=[]
for a in items:
    z=a["position_m"][2]; t=a["type"];proto=types[t];layer=proto["layer"]
    if layer in ("surface","marking") or t in ("RG","NE"):continue
    if layer=="shell":
        shell=proto["shell_geometry"];w,h,hh=a["size_m"];th=shell["wall_thickness_m"]
        for face in ("x-","x+","y-","y+"):
            horizontal=face[0]=="y"; length=w if horizontal else h
            fixed=(h if horizontal else w)/2*(1 if face.endswith("+") else -1)
            lo,hi=sorted([fixed,fixed-th*(1 if fixed>0 else -1)])
            op=next((g for g in shell["openings"] if g["local_face"]==face),None)
            spans=[(-length/2,length/2,z)]
            if op:
                half=op["width_m"]/2;spans=[(-length/2,-half,z),(half,length/2,z),(-half,half,op["clear_height_m"]+z)]
            for low,high,base in spans:
                r=[low,lo,high,hi] if horizontal else [lo,low,hi,high]
                blocks.append((a["id"],local_rect(a,r),base,z+hh))
        blocks.append((a["id"],bounds(a),shell["roof_base_m"]+z,z+hh))
    elif t=="CY":
        x,y,_=a["position_m"];rad=proto["trunk_diameter_m"]/2
        blocks.append((a["id"],[x-rad,y-rad,x+rad,y+rad],z,z+a["size_m"][2]))
        blocks.append((a["id"],bounds(a),z+proto["clear_height_below_canopy_m"],z+a["size_m"][2]))
    else:blocks.append((a["id"],bounds(a),z,z+a["size_m"][2]))
for route in d["clear_routes"]:
    r=route["rect_xyxy_m"]
    assert all(overlap(r,s)<1e-8 or z>=route["clear_height_m"] or top<=0
               for _,s,z,top in blocks), (route["id"],[name for name,s,z,top in blocks if overlap(r,s)>1e-8 and z<route["clear_height_m"] and top>0])
# Flood fill a 20 cm grid with a conservative square of side 40 cm and height 60 cm.
unit=.2;n=240;mask=Image.new("1",(n,n),0);dr=ImageDraw.Draw(mask)
for name,r,z,top in blocks:
    if z>=.60 or top<=0:continue
    i,j=[math.ceil((v-.2)/unit-.5-1e-7) for v in r[:2]]
    I,J=[math.floor((v+.2)/unit-.5+1e-7) for v in r[2:]]
    dr.rectangle((i,j,I,J),fill=1)
px=mask.load()
root=(130,7);assert not px[root];q=deque([root]);seen={root}
while q:
    i,j=q.popleft()
    for u,v in ((i+1,j),(i-1,j),(i,j+1),(i,j-1)):
        if 0<=u<n and 0<=v<n and (u,v) not in seen and not px[u,v]:
            seen.add((u,v));q.append((u,v))
for r in d["clear_routes"]:
    x,y,X,Y=r["rect_xyxy_m"];assert (int((x+X)/2/unit),int((y+Y)/2/unit)) in seen,r["id"]
for m in d["gameplay_markers"]:
    x,y,_=m["position_m"];assert (int(x/unit),int(y/unit)) in seen,m["name"]
doc=pymupdf.open(OUT/"output/pdf/cho-sai-gon.pdf")
assert len(doc.get_toc())==28
assert len(list((OUT/"ban-ve").glob("*.svg")))==15
for p in (OUT/"ban-ve").glob("*.svg"):ET.parse(p)
table_text="\n".join(p.get_text() for p in doc if p.number>=15)
import re
assert Counter(re.findall(r'(?<![A-Z0-9-])([A-Z]{2}-[A-Z]{2,3}\d{2})(?=\n)',table_text))==Counter(index.keys()),"Missing or duplicate placement table rows"
assert sum(len(p.get_links()) for p in doc)>=26
print(f'{len(items)} IDs, {len(zones)} subtotals, {len(floors)} floor panels, {sum("support_id" in a for a in items)} supports.')
print(f'{len(d["clear_routes"])} clear route volumes. Flood fill reached every route center and all {len(d["gameplay_markers"])} interaction points.')
print(f'{len(doc)} PDF pages, {len(doc.get_toc())} outline destinations, 15 standalone vector sheets.')
