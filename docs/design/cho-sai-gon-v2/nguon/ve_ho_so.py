"""Render the human drawing set from the same world data as the placement manifest."""
import json
import math
import textwrap
from collections import Counter
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A3, landscape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import pymupdf

OUT=Path(__file__).resolve().parents[1]
PDF=OUT/"output/pdf/cho-sai-gon.pdf"
PDF.parent.mkdir(exist_ok=True,parents=True)
svgdir=OUT/"ban-ve"
svgdir.mkdir(exist_ok=True)
d=json.loads((OUT/"bo-tri.json").read_text(encoding="utf8"))
zones=d["zones"]; types=d["asset_types"]; items=d["instances"]; routes=d["clear_routes"]
for key,filename in [("R","arial.ttf"),("B","arialbd.ttf"),("M","consola.ttf")]:
    pdfmetrics.registerFont(TTFont(key,"C:/Windows/Fonts/"+filename))
W,H=landscape(A3)
c=canvas.Canvas(str(PDF),pagesize=(W,H),pageCompression=1)
c.setTitle("Chợ Sài Gòn | Hồ sơ bố trí kiến trúc và assets"); c.setAuthor("VN-Dog")
ink="#223937"; green="#22665A"; mute="#566E68"; light="#B4C5BA"; white="#FFFFFF"
paper="#FAFAF5"; linecol="#C7D0C4"; clay="#975638"; cream="#F3E8D4"; cool="#DBE9E4"
pal={"surface":"#EEF0E6","structure":"#748780","shell":"#E5E8DA","overhead":"#73968B",
     "landscape":"#D4DFB8","furniture":"#D4C0A0","container":"#ECDDBE","goods":"#9DB884",
     "detail":"#CAD6CB","marking":"#E2C18A"}
filenames=[]
page=0
def pen(color,w=.6,dash=None):
    c.setStrokeColor(color); c.setLineWidth(w); c.setDash(dash or [])
def box(x,y,w,h,fill=None,edge=None,lw=.6,dash=None):
    pen(edge or ink,lw,dash)
    if fill:c.setFillColor(fill)
    c.rect(x,y,w,h,fill=int(bool(fill)),stroke=int(bool(edge)))
def seg(x,y,X,Y,color=ink,w=.7,dash=None):
    pen(color,w,dash); c.line(x,y,X,Y)
def circ(x,y,r,fill=None,edge=None,w=.6):
    pen(edge or ink,w)
    if fill:c.setFillColor(fill)
    c.circle(x,y,r,fill=int(bool(fill)),stroke=int(bool(edge)))
def txt(x,y,s,n=11,font="R",color=ink,align="left"):
    c.setFillColor(color); c.setFont(font,n)
    getattr(c,{"left":"drawString","right":"drawRightString","center":"drawCentredString"}[align])(x,y,str(s))
def wrap(s,width,n=11,font="R"):
    rows=[]; v=""
    for token in s.split():
        candidate=(v+" "+token).strip()
        if v and pdfmetrics.stringWidth(candidate,font,n)>width:
            rows.append(v); v=token
        else:v=candidate
    return rows+[v]
def fmt(n):
    return f"{n:.2f}".replace(".",",")
def size(s):
    return " × ".join(f"{v:.3f}".rstrip("0").rstrip(".").replace(".",",") for v in s)
def top(code,title,sub):
    global page
    page+=1;box(0,0,W,H,paper)
    txt(42,H-33,"VN–DOG    /    THIẾT KẾ MÔI TRƯỜNG",10,"B",green)
    txt(W-42,H-33,"CHỢ DÂN SINH   /   SÀI GÒN, THẬP NIÊN 1990",10,"B",mute,"right")
    seg(42,H-45,W-42,H-45,green,1.1)
    txt(42,H-93,code,27,"M",clay);txt(140,H-93,title,32,"B")
    txt(143,H-114,sub,11,"R",mute)
def bottom(code):
    seg(42,43,W-42,43,green,.8)
    txt(42,25,"DOG SCAN    /    MÔI TRƯỜNG 3D",9,"B",green)
    txt(W/2,25,"Hệ Blender · mét · cao độ nền ±0,00 · khổ A3 ngang",9,"R",mute,"center")
    txt(W-42,25,f"{code}    /    {page:02}",10,"M",green,"right")
    c.showPage()
def labelrow(x,y,s):
    txt(x,y,s,10,"B",green)
def bounds(z):
    rs=z["rectangles_xyxy_m"]
    return [min(r[0] for r in rs),min(r[1] for r in rs),max(r[2] for r in rs),max(r[3] for r in rs)]
def hit(r,t):
    return min(r[2],t[2])>max(r[0],t[0]) and min(r[3],t[3])>max(r[1],t[1])
def footprint(a):
    x,y,_=a["position_m"];w,h,_=a["size_m"]
    if a["yaw_deg"]%180:w,h=h,w
    return x-w/2,y-h/2,x+w/2,y+h/2
def clip(x,y,w,h):
    p=c.beginPath();p.rect(x,y,w,h);c.clipPath(p,fill=0,stroke=0)
class View:
    def __init__(self,frame,r):
        x,y,w,h=frame;self.frame=frame; self.r=r
        a,b,A,B=r
        self.s=min(w/(A-a),h/(B-b))
        self.x=x+(w-(A-a)*self.s)/2-a*self.s;self.y=y+(h-(B-b)*self.s)/2-b*self.s
    def p(self,x,y):return self.x+x*self.s,self.y+y*self.s
    def rect(self,r,fill,edge,lw=.6,dash=None):
        x,y=self.p(r[0],r[1]);box(x,y,(r[2]-r[0])*self.s,(r[3]-r[1])*self.s,fill,edge,lw,dash)
    def line(self,p,q,col,w=.6,dash=None):seg(*self.p(*p),*self.p(*q),col,w,dash)
def outside(r,m):
    return [r[0]-m,r[1]-m,r[2]+m,r[3]+m]
def symbol(v,a,ghost=False,focus=False):
    t=a["type"];layer=types[t]["layer"];r=footprint(a);x,y,z=a["position_m"];w,h,height=a["size_m"]
    if not hit(v.r,outside(r,.03)):return
    X,Y=v.p(x,y);s=v.s;fill=pal[layer];edge=ink;lw=.65
    if ghost:fill="#F1F2EA";edge="#C6CFC5";lw=.45
    if layer=="surface":
        col="#EEF0E7"
        if a["zone"]=="DP":col="#DFE3DB" if a["size_m"][1]>2 else "#EBEDE4"
        elif a["zone"] in ["RA","TC","NC","GH","RC"]:col="#F3F0E5"
        elif a["zone"] in ["QA","NU","TR"]:col="#E5EADA"
        v.rect(r,"#F4F5EF" if ghost else col,"#C3C9B9",.36)
        return
    if layer=="shell":
        # Draw the actual wall runs and gaps, also on rotated frontages.
        c.saveState();c.translate(X,Y);c.rotate(a["yaw_deg"]);ww=w*s;hh=h*s
        openings={"NH":[1.4,0,0,0],"KH":[3,2,0,0],"TR":[1.4,0,1.4,0]}[t]
        for j,gap in enumerate(openings):
            length=ww if j%2==0 else hh; off=-hh/2 if j%2==0 else -ww/2
            c.saveState();c.rotate(90*j)
            segments=[(-length/2,-gap*s/2),(gap*s/2,length/2)] if gap else [(-length/2,length/2)]
            for lo,hi in segments: seg(lo,off,hi,off,edge,max(.9,.14*s))
            c.restoreState()
        c.restoreState();return
    if layer=="overhead":
        v.rect(r,None,"#C0CBC1" if ghost else "#688E80",.8,[3,2])
        return
    if layer=="marking":
        v.rect(r,None,clay,.7,[3,2]);return
    if t=="CY":
        circ(X,Y,w*s/2,fill,edge,lw)
        circ(X,Y,w*s*.33,None,"#B3C1A4",.45)
        circ(X,Y,.11*s,edge);return
    if t in ["NO","CH","TX","LU","DT","TO","DK","CD","DS"]:
        circ(X,Y,min(w,h)*s/2,fill,edge,lw)
        if not ghost and s>14:circ(X,Y,min(w,h)*s*.31,None,edge,.38)
        return
    v.rect(r,fill,edge,lw)
    if ghost:return
    if t in ["BR","BT","BA","KE","PL"] and s>11:
        v.line((r[0]+.05,r[1]+.07),(r[2]-.05,r[1]+.07),edge,.45)
    if t in ["RA","BC","CA","BI","FI","TT","VU"] and s>14:
        for dx in [-.22,0,.22]:
            circ(X+dx*w*s,Y,min(h*s*.16,4),None,green,.42)
    if t in ["RG","NE","PH"] and s>12:
        for f in [.25,.5,.75]:
            xx=r[0]+f*(r[2]-r[0]);v.line((xx,r[1]),(xx,r[3]),edge,.36)
    if t=="TH":
        v.line((r[0],r[1]),(r[2],r[3]),edge,.48)

sort_order=["surface","shell","marking","overhead","structure","landscape","furniture","container","goods","detail"]
def map_content(v,k=None,grid=0):
    ordered=sorted(items,key=lambda a:(sort_order.index(types[a["type"]]["layer"]),a["position_m"][2]))
    for a in ordered:
        if a["type"]=="NEN":symbol(v,a,k and k!=a["zone"] and k not in ("RA","TC"))
    for r in routes:
        if (k is None or r["zone"]==k or (k in ("RA","TC") and r["zone"]=="NC")) and hit(r["rect_xyxy_m"],v.r):
            v.rect(r["rect_xyxy_m"],"#DEEBDE",None)
    if grid:
        a,b,A,B=v.r
        for i in range(math.ceil(a/grid),math.floor(A/grid)+1):
            v.line((i*grid,b),(i*grid,B),"#D7DFD3",.26,[1.4,2.4])
        for i in range(math.ceil(b/grid),math.floor(B/grid)+1):
            v.line((a,i*grid),(A,i*grid),"#D7DFD3",.26,[1.4,2.4])
    for a in ordered:
        if a["type"]!="NEN":symbol(v,a,k is not None and k!=a["zone"])
def dimension(v,p,q,o):
    if p[0]==q[0]:
        s=(p[0]+o,p[1]);e=(q[0]+o,q[1]);val=abs(p[1]-q[1])
    else:
        s=(p[0],p[1]+o);e=(q[0],q[1]+o);val=abs(p[0]-q[0])
    v.line(p,s,clay,.4);v.line(q,e,clay,.4);v.line(s,e,clay,.6)
    X,Y=v.p(*s);xx,yy=v.p(*e)
    for u,h in [(X,Y),(xx,yy)]:seg(u-2,h-3,u+2,h+3,clay,.7)
    c.saveState();c.translate((X+xx)/2,(Y+yy)/2)
    if p[0]==q[0]:c.rotate(90)
    word=fmt(val);tw=pdfmetrics.stringWidth(word,"M",8)
    box(-tw/2-2,1.5,tw+4,9.5,white);txt(0,3,word,8,"M",clay,"center");c.restoreState()
def tag(x,y,s,muted=False):
    tw=pdfmetrics.stringWidth(s,"M",8)+7
    box(x-tw/2,y-5,tw,11.5,paper,light if muted else green,.5)
    txt(x,y-2,s,8,"M",mute if muted else green,"center")
def site_tag(v,k,p):
    names={"NC":"Nhà lồng","RA":"Hàng rau","TC":"Thịt và cá","QA":"Quán ăn","SC":"Sân chợ",
           "DC":"Nhà dân","HE":"Hẻm sau","TR":"Chỗ trú","KH":"Kho hàng","GH":"Bãi giao","RC":"Gom rác","NU":"Nước","DP":"Đường phố"}
    x,y=v.p(*p);s=names[k];w=max(26,pdfmetrics.stringWidth(s,"B",8.2)+10)
    box(x-w/2,y-8,w,19,paper,light,.45)
    txt(x,y+3,zones[k]["sheet"],6.2,"M",clay,"center")
    txt(x,y-5,s,8.2,"B",ink,"center")
def mapkey(x,y,v):
    s=v.s
    length=next((n for n in [10,5,2,1,.5] if s*n<90),.25);w=s*length
    seg(x,y,x+w,y,ink,1.2);seg(x,y-2,x,y+4,ink,.8);seg(x+w,y-2,x+w,y+4,ink,.8)
    txt(x+w+5,y-2,f"{length:g} m".replace(".",","),8,"M",mute)
def compass(x,y):
    seg(x,y-9,x,y+5,green,1);p=c.beginPath();p.moveTo(x,y+11);p.lineTo(x-3,y+3);p.lineTo(x+3,y+3);p.close()
    c.setFillColor(green);c.drawPath(p,fill=1,stroke=0);txt(x,y+15,"B",8,"B",green,"center")
anchors={"NC":(26,19.2),"RA":(18,24),"TC":(34.1,24),"QA":(16,8.3),"SC":(26,12.3),
         "DC":(4,24),"HE":(30,36),"TR":(5,43.1),"KH":(18.5,43),"GH":(32,42),"RC":(44,42),"NU":(46,15.6),"DP":(26,1.8)}
def master():
    code="A00";top(code,"Mặt bằng tổng thể","Bố trí 13 khu vực · trục chính phố – sân – nhà lồng – hậu chợ")
    c.bookmarkPage(code);c.addOutlineEntry("A00 · Mặt bằng tổng thể",code)
    box(42,77,687,621,white,linecol);v=View((64,97,642,580),[-3,-3,51,52])
    c.saveState();clip(43,78,685,619);map_content(v,grid=4)
    v.rect([0,0,48,48],None,ink,1.05)
    dimension(v,[0,0],[48,0],-1.45);dimension(v,[0,0],[0,48],-1.45)
    for k,p in anchors.items():site_tag(v,k,p)
    site_tag(v,"QA",(36,8.3))
    for n in range(8,48,8):
        X,Y=v.p(n,48);txt(X,Y+4,str(n),6.5,"M",mute,"center")
        X,Y=v.p(48,n);txt(X+3,Y-2,str(n),6.5,"M",mute)
    c.restoreState();mapkey(58,88,v);compass(704,650)
    x=755
    labelrow(x,680,"DANH MỤC BẢN VẼ");txt(x,655,"Khu vực và số lượt đặt",19,"B")
    txt(x,632,"TỜ",8,"B",mute);txt(x+51,632,"KHU VỰC",8,"B",mute);txt(W-44,632,"LƯỢT ĐẶT",8,"B",mute,"right")
    for i,(k,z) in enumerate(zones.items()):
        y=609-i*23.5
        seg(x,y-7,W-43,y-7,linecol,.5);txt(x,y,z["sheet"],10,"M",clay)
        txt(x+51,y,z["name"],11,"B");txt(W-45,y,z["instance_count"],11,"M",green,"right")
        c.linkRect("",z["sheet"],(x,y-6,W-42,y+13),relative=0,thickness=0)
    y=277;txt(x,y,f"{len(items)} lượt đặt  /  {len(types)} loại asset",15,"B",green)
    txt(x,y-22,"Gốc (0, 0) ở góc tây nam. Bắc ở phía trên.",11,"R",mute)
    seg(x,y-41,W-43,y-41,green,.8);labelrow(x,y-63,"QUY ƯỚC ĐỌC BẢN VẼ")
    box(x,y-91,20,11,"#DEEBDE",linecol);txt(x+31,y-90,"Dải lưu thông phải giữ trống",10)
    box(x,y-114,20,11,None,green,.8,[3,2]);txt(x+31,y-113,"Mái và chi tiết phía trên mặt cắt",10)
    seg(x,y-131,x+20,y-131,clay,.7);txt(x+31,y-135,"Kích thước lọt lòng hoặc giữa hai mốc, đơn vị m",10)
    txt(x,y-163,"A14  /  Mặt cắt nhà lồng, sạp rau và điểm nước",10,"B")
    txt(x,y-181,"B01–B13  /  Tọa độ, cao độ và hướng của từng asset",10,"B")
    filenames.append("A00-tong-the");bottom(code)
def zone_labels(k,v):
    if k in ("RA","TC"):
        for a in items:
            if a["zone"]==k and a["type"] in ("BR","BT"):
                x,y,_=a["position_m"]; tag(*v.p(x,y+(-1 if a["yaw_deg"]==0 else 1)),a["group"])
        return
    allowed={"NC":{"TU","CO"},"QA":{"QF","BA"},"SC":{"CY","CB"},"DC":{"NH"},"HE":{"CY","DS"},
             "TR":{"NE","PH"},"KH":{"KE","PL"},"GH":{"PL","XE"},"RC":{"TX","GC","RG"},
             "NU":{"VA","BO","RG"},"DP":{"CD","XM"}}[k]
    occupied=[]
    for a in items:
        if a["zone"]!=k or a["type"] not in allowed:continue
        x,y,_=a["position_m"];X,Y=v.p(x,y)
        for dx,dy in [(0,10),(0,-13),(17,11),(-17,11),(17,-12),(-17,-12)]:
            px,py=X+dx,Y+dy
            if all(abs(px-u)>32 or abs(py-w)>13 for u,w in occupied):
                seg(X,Y,px,py,light,.55);tag(px,py,a["id"].split("-")[1],True);occupied.append((px,py));break
def inset(k,z):
    fx,fy,fw,fh=42,72,687,178
    box(fx,fy,fw,fh,white,linecol)
    txt(fx+12,fy+fh-19,"CHI TIẾT A",9,"B",clay);txt(fx+83,fy+fh-19,z["focus_title"],11,"B")
    frame=(fx+8,fy+8,425,fh-39);r=z["focus_xyxy_m"];v=View(frame,r)
    c.saveState();clip(*frame);map_content(v,k,0)
    for dim in z["detail_dimensions"]:
        dimension(v,dim["from_xy_m"],dim["to_xy_m"],dim["offset_m"])
    c.restoreState()
    matched=[a for a in items if a["zone"]==k and a["type"]!="NEN"
             and r[0]<=a["position_m"][0]<=r[2] and r[1]<=a["position_m"][1]<=r[3]]
    if k in ("TC","RA"):matched=[a for a in matched if a.get("group")=="S01"]
    matched=matched[:8]
    if not matched:
        matched=[a for a in items if a["zone"]==k and a["type"] in ("TU","CO") and hit(r,footprint(a))][:4]
    # Keep adjacent leader ends ordered vertically on either side of the zoom.
    groups=[[],[]];center=(r[0]+r[2])/2
    for j,a in enumerate(matched,1):
        u,w,_=a["position_m"]
        u=max(r[0]+.1,min(r[2]-.1,u));w=max(r[1]+.05,min(r[3]-.05,w))
        if types[a["type"]]["layer"] in ["goods","detail"]:u+=.08
        groups[int(u>center)].append((j,*v.p(u,w)))
    for side,records in enumerate(groups):
        cx=frame[0]+(frame[2]-9 if side else 9);records.sort(key=lambda t:t[2])
        for i,(j,tx,ty) in enumerate(records):
            cy=frame[1]+frame[3]*(i+1)/(len(records)+1)
            bend=cx+(-12 if side else 12)
            seg(tx,ty,bend,cy,mute,.42);seg(bend,cy,cx,cy,mute,.42)
            circ(tx,ty,1.3,green);circ(cx,cy,5.3,paper,green,.6);txt(cx,cy-2.25,j,7,"B",green,"center")
    sx=fx+445;seg(sx-9,fy+12,sx-9,fy+fh-34,linecol)
    for j,a in enumerate(matched,1):
        y=fy+fh-40-(j-1)*15.8
        txt(sx,y,f"{j:02}",8,"M",green);txt(sx+20,y,a["id"].split("-")[1],8,"M",clay)
        txt(sx+61,y,types[a["type"]]["label"],9,"R")
    if not matched:txt(sx,fy+fh-42,"Kích thước theo mét.",10)
def section(k,z):
    code=z["sheet"];top(code,z["name"],"Mặt bằng bố trí · kích thước và hệ trục thế giới dùng chung với tờ A00")
    c.bookmarkPage(code);c.addOutlineEntry(code+" · "+z["name"],code)
    box(42,270,687,428,white,linecol);r=bounds(z)
    pad=max(1.1,min(2.8,max(r[2]-r[0],r[3]-r[1])*.12))
    v=View((64,292,637,380),outside(r,pad))
    c.saveState();clip(43,271,685,426);map_content(v,k,grid=2 if max(r[2]-r[0],r[3]-r[1])<30 else 4)
    for rr in z["rectangles_xyxy_m"]:v.rect(rr,None,green,.8,[4,2])
    dimension(v,[r[0],r[1]],[r[2],r[1]],-pad*.64);dimension(v,[r[0],r[1]],[r[0],r[3]],-pad*.64)
    zone_labels(k,v)
    fr=z["focus_xyxy_m"];v.rect(fr,None,clay,.75,[2,2]);X,Y=v.p(fr[2],fr[3])
    tag(X-4,Y+3,"A")
    c.restoreState();compass(706,648);mapkey(58,280,v)
    inset(k,z)
    x=754;labelrow(x,681,"BẢNG KÊ KHU VỰC");txt(x,652,f'{z["instance_count"]} lượt đặt',21,"B")
    txt(W-44,653,f'{len(z["bill_of_materials"])} loại',11,"M",mute,"right")
    yy=621;txt(x,yy,"MÃ",8,"B",mute);txt(x+39,yy,"ASSET",8,"B",mute)
    txt(x+178,yy,"D × R × C (m)",8,"B",mute);txt(W-45,yy,"SL",8,"B",mute,"right")
    for i,(t,n) in enumerate(z["bill_of_materials"].items()):
        y=yy-23-20*i;a=types[t];lst=[it["size_m"] for it in items if it["zone"]==k and it["type"]==t]
        sizes=set(map(tuple,lst)); sz=size(lst[0]) if len(sizes)==1 else "Theo từng vị trí *"
        seg(x,y-6,W-43,y-6,linecol,.45);txt(x,y,t,9,"M",clay)
        txt(x+39,y,a["label"],10,"R");txt(x+178,y,sz,8.5,"M",mute);txt(W-45,y,n,10,"M",green,"right")
    y=yy-28-len(z["bill_of_materials"])*20
    seg(x,y,W-43,y,green,.7);y-=22
    txt(x,y,"BỐ TRÍ VÀ KHOẢNG HỞ",9,"B",green);y-=21
    for i,note in enumerate(z["design_notes"],1):
        txt(x,y,f"{i:02}",8,"M",clay)
        for s in wrap(note,W-x-69,10.5):
            txt(x+23,y,s,10.5);y-=14
        y-=9
    y-=2
    ref_y=y
    for s in wrap("Tọa độ, hướng và vật đỡ của từng mã ở phụ lục B"+code[1:]+". Kích thước có dấu * thay đổi theo bản đặt.",W-43-x,9):
        txt(x,y,s,9,"R",mute);y-=13
    c.linkRect("","B"+code[1:],(x,y,W-42,ref_y+10),relative=0,thickness=0)
    filenames.append(f"{code}-{k}");bottom(code)

def cuts():
    code="A14";top(code,"Mặt cắt và cao độ","Hai mặt cắt và một mặt đứng · đứng tại phía nam và nhìn về bắc")
    c.bookmarkPage(code);c.addOutlineEntry(code+" · Mặt cắt và cao độ",code)
    def cutframe(x,y,w,h,title,extent):
        box(x,y,w,h,white,linecol);txt(x+15,y+h-24,title,13,"B")
        return View((x+23,y+24,w-46,h-64),extent)
    def level(v,x,z,value):
        X,Y=v.p(x,z);seg(X-3,Y,X+16,Y,clay,.7);txt(X+18,Y-2,value,9,"M",clay)
    v=cutframe(42,393,1106,305,"01  /  Nhà lồng chợ · mặt cắt Y = 14,32 m",[-1,-.8,34,6.5])
    v.rect([0,-.12,28,0],pal["surface"],ink)
    for a,b in [(0,12),(16,28)]:v.rect([a,0,b,1.05],pal["structure"],ink)
    for x in [.32,27.68]:v.rect([x-.11,0,x+.11,4.2],pal["structure"],ink)
    for f,t in [((0,4.2),(14,5.1)),((14,5.1),(28,4.2))]:v.line(f,t,green,2.8)
    for x,z0,s in [(28,0,"±0,00"),(28,1.05,"+1,05"),(28,4.20,"+4,20")]:level(v,x,z0,s)
    X,Y=v.p(14,5.1);seg(X,Y+1,X,Y+10,clay,.6);txt(X,Y+13,"+5,10",9,"M",clay,"center")
    dimension(v,[12,0],[16,0],-.50);txt(64,409,"Mái hai dốc, đỉnh tại X thế giới = 26,00 m. Mặt cắt đi qua hai cột mặt tiền; tường lửng ngay phía trước thể hiện bằng hình chiếu.",10,"R",mute)
    v=cutframe(42,79,540,292,"02  /  Sạp rau S01 · Y = 17,20 m",[-2.35,-.3,2.55,1.42])
    v.line((-2.2,0),(2.15,0),ink,.9)
    for x in [-1.12,1.12]:v.rect([x-.04,0,x+.04,.64],pal["furniture"],ink)
    v.rect([-1.2,.64,1.2,.70],pal["furniture"],ink)
    v.rect([-1.94,0,-1.36,.4],pal["container"],ink)
    v.rect([-1.81,.4,-1.49,.76],pal["detail"],ink)
    for x in [-.6,.6]:
        v.rect([x-.42,.7,x+.42,.86],None,ink,1.1)
        v.rect([x-.325,.73,x+.325,.91 if x<0 else .93],pal["goods"],green,.65)
    level(v,1.22,.70,"+0,70");level(v,.98,.93,"+0,93")
    dimension(v,[-1.2,0],[1.2,0],-.13)
    txt(58,98,"Mặt gỗ dày 0,06 m. Lòng rổ bắt đầu tại +0,73 m.",10,"R",mute)
    v=cutframe(601,79,547,292,"03  /  Điểm nước · mặt đứng hướng nam",[-1.45,-.30,1.9,1.5])
    v.line((-1.3,0),(1.5,0),ink,.9);v.rect([-.75,0,.75,1.20],pal["shell"],ink)
    v.rect([-.31,0,.31,.14],pal["container"],ink);v.rect([-.045,.64,.045,.79],pal["detail"],ink)
    level(v,.76,1.20,"+1,20");level(v,.08,.64,"+0,64");level(v,.35,.14,"+0,14")
    txt(617,98,"Đáy vòi ở +0,64 m. Thành chậu thấp 0,14 m.",10,"R",mute)
    filenames.append("A14-mat-cat");bottom(code)
def appendix(k,z):
    code="B"+z["sheet"][1:];ls=[a for a in items if a["zone"]==k]
    for start in range(0,len(ls),28):
        part=f"{start//28+1}/{math.ceil(len(ls)/28)}"
        top(code,z["name"]+" · bản đặt",f'Bảng tọa độ thế giới · tờ bố trí {z["sheet"]} · phần {part} · tâm đáy, mét và độ')
        if start==0:
            c.bookmarkPage(code);c.addOutlineEntry(code+" · "+z["name"],code)
        cols=[43,165,345,448,522,596,669,885,1060]
        box(42,670,W-84,25,cool)
        for x,h in zip(cols,["MÃ BẢN ĐẶT","LOẠI ASSET","CỤM","X","Y","Z","D × R × C (m)","ĐỠ BỞI / MẶT","XOAY Z"]):
            txt(x+4,679,h,9,"B",green)
        for i,a in enumerate(ls[start:start+28]):
            y=655-i*19.25
            if i%2:box(42,y-5,W-84,18.8,"#F0F2E9")
            vals=[a["id"],types[a["type"]]["label"],a.get("group","—"),*[f'{v:.3f}'.rstrip("0").rstrip(".").replace(".",",") for v in a["position_m"]],size(a["size_m"]),
                  a.get("support_id","")+(" / "+{"top":"trên","inside":"đáy","middle":"giữa"}[a["support_plane"]] if "support_plane" in a else "") or (a["mount"]["host_id"]+" / vách" if "mount" in a else "—"),str(a["yaw_deg"])+"°"]
            for j,(x,val) in enumerate(zip(cols,vals)):
                txt(x+4,y,val,9.5 if j!=6 else 9,"R" if j==1 else "M",green if j==0 else ink)
        txt(45,79,"Trục X hướng đông, Y hướng bắc, Z hướng lên. Góc 0° quay mặt trước về nam. Kích thước ghi theo trục cục bộ trước khi xoay.",10,"R",mute)
        bottom(code)

master()
for k,z in zones.items():section(k,z)
cuts()
for k,z in zones.items():appendix(k,z)
c.save()
doc=pymupdf.open(PDF)
for i,label in enumerate(filenames):
    (svgdir/(label+".svg")).write_text(doc[i].get_svg_image(text_as_path=1),encoding="utf8")
print(len(doc),"pages,",len(filenames),"sheets")
