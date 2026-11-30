"""Compose the dimensioned market design in Blender coordinates."""
from collections import Counter
from pathlib import Path
import json
import math

OUT = Path(__file__).resolve().parents[1]
ROOT = OUT.parents[2]
OUT.mkdir(exist_ok=True)
catalog = json.loads((ROOT / "asset-library/catalog.json").read_text(encoding="utf8"))["models"]
types, zones, items, routes, markers = {}, {}, [], [], []


def typ(code, label, size, layer, brief, source=None, planes=None):
    definition = dict(label=label, nominal_size_m=size, layer=layer, build_brief=brief)
    if source:
        pack, name = source.split("/")
        matches = [m for m in catalog if m["source_id"] == pack and m["name"] == name
                   and m["format"] == "glb"]
        matches.sort(key=lambda m: (m.get("quality_tier") != "psx", m["path"]))
        entry = matches[0]
        path = "asset-library/" + entry["path"]
        assert (ROOT / path).is_file(), path
        definition["sourcing"] = dict(mode="reuse_candidate", repo_path=path,
                                      catalog_id=entry["id"], source=entry["source_url"], license=entry["license"])
    else:
        definition["sourcing"] = dict(mode="create")
    definition["support_planes_m"] = planes or {}
    types[code] = definition


typ("NEN","Mảng nền",[1,1,.12],"surface","Hộp đặc, UV lặp theo mét. Mặt trên Z=0, mép các ô nối khít. Vật liệu theo từng bản đặt.")
typ("TU","Tường lửng",[12,.2,1.05],"structure","Gạch tô vôi cũ, đỉnh phẳng, hai đầu đặc. Chiều dài chính xác lấy theo bản đặt.")
typ("CO","Cột thép",[.22,.22,4.2],"structure","Thép vuông rỉ nâu ở chân; đầu cột cao 4,20 m dưới mép mái.")
typ("MA","Nửa mái chợ",[14,20,.9],"overhead","Tôn sóng một dốc, dày 0,08 m; mép âm X cục bộ ở đáy, mép dương X lên đỉnh 0,90 m. Hai tấm gặp nhau ở sống mái X=26.")
typ("BR","Bàn sạp rau",[2.4,1,.70],"furniture","Gỗ sẫm ghép nan, mặt dày 0,06 m, bốn chân góc 0,08 m. Chừa rỗng bên dưới, cao lọt lòng 0,64 m.")
typ("RO","Rổ tre nông",[.84,.68,.16],"container","Đan tre, miệng bầu dục. Đáy trong cao 0,03 m, miệng hở để đặt cụm rau.",planes={"inside":.03})
typ("RA","Mớ rau muống",[.65,.44,.18],"goods","Một mesh gồm 3 bó rau muống đặt song song, lá xanh sẫm, cọng dài có dây lạt. Tính một cụm cho mỗi rổ.")
typ("BC","Cụm bắp cải",[.65,.44,.20],"goods","Một mesh gồm 3 bắp cải xanh nhạt cụm tam giác, lá ngoài lớn. Tính một cụm cho mỗi rổ.")
typ("CA","Cụm cà chua",[.65,.44,.14],"goods","Một mesh gồm 7 quả chín đỏ xếp thành hai lớp. Tính một cụm cho mỗi rổ.")
typ("BI","Cụm bí đao",[.65,.44,.19],"goods","Một mesh gồm 2 trái bí đao xanh phấn, đặt dọc trục X của rổ.")
typ("TH","Thùng gỗ",[.58,.42,.40],"container","Thùng gỗ chở rau có nắp nằm ngang; khi làm đế cân, mặt đỡ phẳng.","free-misc-3d-props/crate_wood")
typ("GH","Ghế đẩu",[.32,.32,.34],"furniture","Ghế nhựa đỏ thấp, hướng mặt ghế theo quầy.","vietnam-street-sample/stool_red")
typ("CN","Cân đồng hồ",[.32,.28,.36],"detail","Cân cơ sơn xanh, đĩa inox ngang, mặt số xoay về phía khách theo hướng trước của asset.")
typ("BT","Bàn thịt cá",[2.4,1,.84],"furniture","Bốn chân, mặt inox xước dày 0,06 m, mép lật xuống. Mặt bán hàng hướng lối đi.")
typ("KM","Khay nhôm",[.86,.62,.10],"container","Khay nhôm nông có gờ, đáy trong cao 0,02 m.",planes={"inside":.02})
typ("FI","Mẻ cá chợ",[.72,.50,.12],"goods","Một mesh gồm 4 con cá bạc đặt so le trên lớp đá vụn; hướng đầu cá xen kẽ.")
typ("TT","Phần thịt heo",[.72,.5,.16],"goods","Một mesh gồm 3 miếng thịt heo trên lá chuối, viền mỡ sáng, vật liệu màu lì.")
typ("DT","Thớt gỗ",[.42,.42,.09],"detail","Thớt tròn bằng gỗ sẫm, vết cắt nông trên mặt.")
typ("CH","Thau nhôm",[.52,.52,.23],"container","Thau tròn, đáy phẳng, miệng mở; dùng đựng nước rửa sạp.")
typ("RG","Vỉ thoát sàn",[.60,.30,.025],"detail","Vỉ gang phẳng, khe song song. Mặt trên bằng mặt đi lại.")
typ("QF","Quầy bếp",[2.5,.85,.84],"furniture","Quầy gạch bọc tôn, bếp bên trái, mặt kệ bên phải; dầu ám màu quanh bếp.")
typ("NO","Nồi nước lèo",[.55,.55,.65],"detail","Nồi nhôm hình trụ, nắp chóp thấp có quai; tâm nồi nằm trên mặt quầy.")
typ("AM","Ấm nhôm",[.26,.20,.25],"detail","Ấm nhỏ, quai xách phía trên.","food-kitchen-props/kettle")
typ("BA","Bàn nhựa",[.86,.64,.65],"furniture","Bàn ăn nhựa vuông cạnh bo, mặt ngang, chân có khoảng trống.","vietnam-street-sample/table_plastic")
typ("TO","Tô phở",[.20,.20,.10],"goods","Một tô đã bày trên bàn, lòng tô có nước dùng.","food-kitchen-props/pho_bowl")
typ("HI","Mái hiên quán",[8,5,.35],"overhead","Tôn xanh một dốc, cao ở phía nam, hạ về bắc; không dựng vách kín trước quán. Cột đỡ tách riêng.")
typ("CT","Cột hiên",[.14,.14,2.8],"structure","Cột thép vuông xám, đầu cột chạm đáy mái.")
typ("CY","Cây bóng mát",[2.6,2.6,4.5],"landscape","Cây tán tròn, tâm thân trùng pivot, thân Ø0,22 m; cành thấp nhất cao 2 m.","psx-tree-pack/tree04")
typ("BD","Biển tên chợ",[4,.20,.65],"overhead","Biển tôn sơn chữ CHỢ, mặt chữ quay về đường, hai đầu tựa trên cột biển.")
typ("CB","Cột biển",[.18,.18,3.1],"structure","Hai cột thép xanh đỡ biển cổng, lối giữa hai cột thông suốt.")
typ("NH","Nhà dân một tầng",[5.8,7.8,3.7],"shell","Vỏ nhà ống, mặt trước ở âm Y cục bộ, một cửa giữa rộng 1,40 m cao 2,10 m, trạng thái mở. Tường 0,15 m, mái tôn, sàn dùng nền khu. Không tạo collider đặc toàn khối.")
typ("DK","Đôn chậu kiểng",[.55,.55,.75],"landscape","Một prefab gồm đôn gạch, chậu đất nung và bụi lá; chân đôn tại nền.")
typ("XD","Xe đạp dựng",[1.65,.52,1.04],"furniture","Xe đạp khung sắt dựng chân chống; chiều dài theo X cục bộ.","free-misc-3d-props/bicycle")
typ("LU","Lu nước",[.65,.65,.80],"furniture","Một lu sành nâu có nắp, đặt gần cửa trong nhà.")
typ("DS","Đèn đầu hẻm",[.32,.32,3.0],"structure","Một trụ đèn tán nhỏ, đèn vàng ấm. Chân cột hẹp hơn chao đèn.")
typ("TR","Nhà trú nhỏ",[6.4,5.8,2.6],"shell","Tường gạch 0,12 m, mái tôn. Hai cửa đối diện ở giữa mặt bắc/nam, mỗi cửa 1,40 × 1,30 m, mở từ nền. Sàn dùng nền khu; giữ thông giữa hai cửa.")
typ("NE","Chiếu cói",[1.50,.85,.035],"detail","Chiếu lát thấp, màu mật ong; dùng làm chỗ nghỉ trên nền trong nhà trú.")
typ("PH","Tấm phên tre",[1.5,.10,.80],"furniture","Tấm đan tre thấp dựng đứng chia góc nghỉ, chân đế gọn trong footprint.")
typ("KH","Vỏ nhà kho",[10,7.4,3.8],"shell","Tường dày 0,18 m, mái tôn, cửa trượt giữa mặt nam 3,00 × 2,80 m và mặt đông 2,00 × 2,80 m, để mở. Gộp tường và mái; collider theo vách.")
typ("KE","Kệ kho",[2.6,.8,1.8],"furniture","Kệ gỗ 3 tầng. Mặt kệ tại Z cục bộ 0,20 / 0,95 / 1,75 m; khung cao 1,80 m.",planes={"middle":.95})
typ("PB","Bao bố gạo",[.80,.46,.32],"goods","Một bao bố khâu miệng, đặt nằm, đã ép phẳng đáy.")
typ("PL","Pa-lét gỗ",[1.20,1,.16],"furniture","Pa-lét xám, mặt ván phẳng dùng đỡ thùng hoặc bao.")
typ("XE","Xe kéo giao hàng",[2.15,.95,1.05],"furniture","Xe kéo tay hai bánh, càng nằm trong chiều dài X. Dựng cạnh ô dỡ hàng.","free-misc-3d-props/wooden_cart")
typ("VG","Vạch ô dỡ hàng",[4.0,2.5,.004],"marking","Viền chữ nhật màu vôi trắng bạc, rộng nét 0,05 m, decal trên nền. Lòng ô trong suốt.")
typ("TX","Thùng rác",[.70,.70,.95],"container","Thùng trụ có nắp, chân sát nền; ba thùng thành một hàng.","free-misc-3d-props/trash_can")
typ("GC","Giỏ gom rau",[.95,.72,.50],"container","Giỏ tre sâu, quai ép xuống, đáy trong cao 0,05 m.",planes={"inside":.05})
typ("VU","Cụm rau bỏ",[.76,.53,.26],"goods","Một mesh gồm lá cải già và thân rau vụn; mặt trên tiếp cận được từ phía sân.")
typ("VA","Vách vòi nước",[1.50,.16,1.20],"structure","Tường gạch ốp men trắng; mặt vòi quay âm Y, có bệ bắt ống.")
typ("VO","Vòi đồng",[.09,.18,.15],"detail","Vòi khóa vặn gắn vào mặt nam của vách, tâm đầu xả trên chậu.")
typ("BO","Chậu nước uống",[.62,.48,.14],"container","Chậu nhôm chữ nhật thấp có nước, chân tại nền, thành cao 0,14 m.")
typ("XM","Xe máy đỗ",[1.85,.64,1.04],"furniture","Xe số dáng cũ, dựng nghiêng, chiều dài theo X cục bộ.","free-misc-3d-props/motorbike")
typ("CD","Cột điện phố",[.40,.40,5.5],"structure","Trụ bê tông cũ có sứ cách điện, chân Ø0,30 m, xà ngang gọn; đặt trên dải lề.")


def zone(k, title, rects, material, focus, focus_text, notes):
    i = len(zones) + 1
    zones[k] = dict(sheet=f"A{i:02}", name=title, rectangles_xyxy_m=rects,
                    focus_xyxy_m=focus, focus_title=focus_text, design_notes=notes)
    if material:
        for r in rects:
            x,y,X,Y=r
            put(k, "NEN", (x+X)/2, (y+Y)/2, -.12, size=[X-x,Y-y,.12], variant=material)


def put(k, t, x, y, z=0, yaw=0, size=None, group=None, on=None, plane=None, variant=None):
    id_ = f"{k}-{t}{sum(a['zone']==k and a['type']==t for a in items)+1:02}"
    a = dict(id=id_, zone=k, type=t, position_m=[round(v,3) for v in [x,y,z]],
             yaw_deg=yaw, size_m=size or types[t]["nominal_size_m"])
    if group: a["group"]=group
    if on: a.update(support_id=on, support_plane=plane or "top")
    if variant: a["variant"]=variant
    items.append(a)
    return id_


def lane(k, name, r, text, min_h=2):
    routes.append(dict(id=f"{k}-L{1+sum(a['zone']==k for a in routes):02}",zone=k,name=name,
                       rect_xyxy_m=r, clear_height_m=min_h, note=text))


def mark(k,name,x,y,kind):
    markers.append(dict(zone=k,name=name,position_m=[x,y,0],kind=kind))


zone("NC","Nhà lồng chợ",[[12,14,40,34]],"Xi măng xám mài",
     [22.6,13,29.4,18.5],"Cửa chính nhìn từ sân",
     ["Bốn cửa luôn mở. Cửa trước và sau rộng 4,00 m, hai cửa bên rộng 3,00 m.",
      "Hai mái tôn gặp nhau ở X=26. Cao mép mái 4,20 m, đỉnh mái 5,10 m.",
      "Dãy rau ở phía tây, thịt cá ở phía đông. Nền và kết cấu của cả hai dãy kê tại tờ này."])
for y in [14.1,33.9]:
    for x in [18,34]: put("NC","TU",x,y)
for x in [12.1,39.9]:
    for y in [18.35,29.65]: put("NC","TU",x,y,yaw=90,size=[8.3,.2,1.05])
for x in [12.32,39.68]:
    for y in [14.32,21.9,26.1,33.68]: put("NC","CO",x,y)
for x,yaw in [(19,0),(33,180)]: put("NC","MA",x,24,4.2,yaw)
lane("NC","Trục cổng trước – sau",[24,14,28,34],"Lối xuyên nhà lồng rộng 4,00 m.")
lane("NC","Lối ngang hai hẻm",[12,22.5,40,25.5],"Lối ngang rộng 3,00 m tại hai cửa.")

zone("RA","Hàng rau",[[12.2,14.2,24,33.8]],None,[13.25,15.8,17.55,18.6],"Sạp S01 · rổ rau và bắp cải",
     ["8 bàn thành hai cột, bốn hàng. Tâm hai cột cách 5,40 m. Hai hàng trong một cụm cách tâm 3,20 m.",
      "Mỗi bàn có hai rổ cách tâm 1,20 m, hở mép 0,36 m. Mỗi rổ chứa một cụm rau riêng.",
      "Thùng cách mép bàn 0,16 m; ghế sau bàn hở mép 0,25 m. Cân ở các sạp cột tây."])
zone("TC","Hàng thịt và cá",[[28,14.2,39.8,33.8]],None,[29.3,15.8,33.7,18.6],"Sạp S01 · khay cá và cân",
     ["8 bàn chia đều thành hai cột. Bốn bàn phía nam bán cá, bốn bàn phía bắc bán thịt.",
      "Mặt bàn cao 0,84 m. Tâm hai khay cách 1,20 m. Cột tây có cân, cột đông có thớt.",
      "Thau đặt sau bàn, hở mép 0,19 m. Các vỉ thoát sàn đặt về phía hẻm đông."])
for i,y in enumerate([17.2,20.4,27.5,30.7]):
    for j in [0,1]:
        n=i*2+j+1
        yaw = 0 if i%2==0 else 180
        d=1 if yaw==0 else -1
        g=f"S{n:02}"
        x=[15.4,20.8][j]
        br=put("RA","BR",x,y,yaw=yaw,group=g)
        for a,dx in enumerate([-.6,.6]):
            xx=x+dx*d
            ro=put("RA","RO",xx,y,.7,yaw,group=g,on=br)
            crop=[("RA","BC"),("CA","BI"),("BI","RA"),("BC","CA")][(i+j)%4][a]
            put("RA",crop,xx,y,.73,yaw,group=g,on=ro,plane="inside")
        xx=x-1.65*d
        th=put("RA","TH",xx,y,yaw=yaw,group=g)
        if j==0: put("RA","CN",xx,y,.4,yaw,group=g,on=th)
        put("RA","GH",x,y+.91*d,yaw=yaw,group=g)
        x=[31.5,36.9][j]
        bt=put("TC","BT",x,y,yaw=yaw,group=g)
        for dx in [-.6,.6]:
            xx=x+dx*d
            km=put("TC","KM",xx,y,.84,yaw,group=g,on=bt)
            put("TC",("FI" if i<2 else "TT"),xx,y,.86,yaw,group=g,on=km,plane="inside")
        xx=x-1.65*d
        th=put("TC","TH",xx,y,yaw=yaw,group=g)
        put("TC","CN" if j==0 else "DT",xx,y,.4,yaw,group=g,on=th)
        put("TC","CH",x,y+.95*d,group=g)
for y in [18.8,29.1]: put("TC","RG",39.1,y,-.025)
lane("RA","Lối giữa hai cột rau",[17.65,14.45,18.75,33.55],"Dải liên tục dành 1,10 m theo trục bắc – nam.")
lane("TC","Lối giữa hai cột thịt cá",[33.55,14.45,34.85,33.55],"Dải liên tục dành 1,30 m theo trục bắc – nam.")
mark("RA","Rau rơi",17.0,17.9,"forage")
mark("TC","Cá vụn",33.25,16.7,"forage")

zone("QA","Hai quán ăn",[[12,6,20,11],[32,6,40,11]],"Gạch bông cũ",
     [14.55,7.65,17.65,10.25],"Quán tây · một bàn khách",
     ["Hai quán dùng cùng mô-đun 8,00 × 5,00 m. Mép trong hai quán cách nhau 12,00 m.",
      "Mỗi quán có hai bàn khách, mỗi bàn hai ghế và hai tô. Khoảng hở bàn – ghế 0,23 m.",
      "Mái hiên cao 2,80 m. Quầy bếp ở đầu tây, bàn khách nhìn ra sân phía bắc."])
for ix,base in enumerate([12,32],1):
    g=f"Q{ix:02}"
    put("QA","HI",base+4,8.5,2.8,group=g)
    for xx in [.22,7.78]:
        for yy in [6.22,10.78]: put("QA","CT",base+xx,yy,group=g)
    q=put("QA","QF",base+1.65,7.08,group=g)
    put("QA","NO",base+.95,7.08,.84,group=g,on=q)
    put("QA","AM",base+2.4,7.08,.84,group=g,on=q)
    for a,xx in enumerate([3.9,6.5],1):
        gg=f"{g}-B{a}"
        b=put("QA","BA",base+xx,8.98,group=gg)
        for d in [-1,1]:
            put("QA","TO",base+xx+d*.20,8.98,.65,group=gg,on=b)
            put("QA","GH",base+xx,8.98+d*.71,yaw=180 if d<0 else 0,group=gg)
    lane("QA","Thông phía sân "+str(ix),[base+.40,10,base+7.6,10.75],"Lối phục vụ sâu 0,75 m dọc mép bắc.")
zone("SC","Sân và cổng chợ",[[0,5,48,6],[0,6,12,11],[20,6,32,11],[40,6,48,11],[0,11,48,14]],
     "Bê tông quét chổi",[22,8,30,13],"Cổng biển tôn · khoảng lọt giữa cột",
     ["Cổng thẳng với trục X=26 của nhà lồng. Tâm hai cột cách 3,80 m; lọt giữa cột 3,62 m.",
      "Hai cây ở sân tây cách tâm 4,00 m; tán rộng 2,60 m. Dành sân trống phía trước quán.",
      "Dải lát ngang sâu 2,00 m nối lối hẻm tây và đông với sảnh chợ."])
for x in [4,8]: put("SC","CY",x,8.7)
for x in [24.1,27.9]: put("SC","CB",x,10)
put("SC","BD",26,10,3.1)
lane("SC","Lối vào qua biển",[24.3,5,27.7,14],"Giữ 3,40 m ở chính giữa cổng.")
lane("SC","Sân ngang",[7,11.6,44,13.6],"Rộng 2,00 m, nối vòng ngoài.")
zone("DC","Dãy nhà dân",[[0,14,8,34]],"Xi măng sân nhà",
     [4.0,14.5,9.0,19.7],"Nhà số 1 · mặt cửa ra hẻm",
     ["Ba căn một tầng quay cửa sang đông, tâm cửa tại Y=17,10 / 24,00 / 30,90 m.",
      "Mỗi vỏ nhà rộng mặt tiền 5,80 m, sâu 7,80 m. Lọt cửa 1,40 m, mở về hẻm.",
      "Xe đạp, lu và chậu ở trong nhà, dạt về hai bên cửa để giữ lối đi từ hẻm."])
for i,y in enumerate([17.1,24,30.9],1):
    g=f"N{i:02}"
    put("DC","NH",4,y,yaw=90,group=g)
    put("DC","DK",7.18,y+1.65,group=g)
    put("DC","LU",6.32,y+1.68,group=g)
    put("DC","XD",6.67,y-1.69,yaw=0,group=g)
    lane("DC","Cửa căn "+str(i),[6.5,y-.62,8,y+.62],"Dải vào nhà rộng 1,24 m tại cửa.")
zone("HE","Hẻm vòng và lối sau",[[8,14,12,34],[40,14,44,34],[44,19,48,34],[0,34,48,38],[10,38,12,48]],
     "Xi măng hẻm loang cũ",[38.8,31,47.7,38.4],"Góc hẻm đông · lối sang sân sau",
     ["Hẻm phía tây rộng 4,00 m. Lối sau nhà lồng sâu 4,00 m, nối cả hai hẻm.",
      "Đèn đặt sát mép ngoài, dải lưu thông giữ tối thiểu 2,00 m. Gốc cây nằm ngoài dải này.",
      "Lối sau tiếp cận chỗ trú, kho, bãi giao và gom rác từ phía nam."])
for x,y in [(8.5,15),(8.5,32.8),(40.4,33.4),(1,34.45)]: put("HE","DS",x,y)
for x,y in [(45,29.5),(46.3,33)]: put("HE","CY",x,y)
lane("HE","Hẻm nhà dân",[9.25,14,11.25,38],"Rộng 2,00 m, liên tục từ sân lên hậu chợ.")
lane("HE","Hẻm phía đông",[41,14,43,38],"Rộng 2,00 m, đi qua điểm nước.")
lane("HE","Lối ngang hậu chợ",[0,35.1,48,37.1],"Rộng 2,00 m giữa các lối vào sân sau.")
zone("TR","Nhà trú và sân nghỉ",[[0,38,10,48]],"Đất nện",
     [1.3,41.0,8.6,46.0],"Hai góc chiếu và hành lang giữa",
     ["Cửa nam và bắc thẳng trục X=5. Mỗi cửa rộng 1,40 m, cao 1,30 m.",
      "Hai chiếu hai bên lối giữa; mỗi chiếu cách vách bên ít nhất 0,50 m.",
      "Hai phên che góc nghỉ, chừa lối thoát thẳng ra sân phía bắc."])
put("TR","TR",5,43.1)
for x in [3.15,6.85]:
    put("TR","NE",x,43.4)
    put("TR","PH",x,42.45)
lane("TR","Đường xuyên chỗ trú",[4.38,38,5.62,48],"Lọt thiết kế 1,24 m, dưới hai cửa thấp.",1.25)
mark("TR","Góc nghỉ",3.15,43.4,"rest")
zone("KH","Kho hàng",[[12,38,25,48]],"Xi măng kho",
     [13.25,43.6,22.4,47.4],"Dãy kệ · thùng và bao trên tầng giữa",
     ["Kho có cửa chính hướng nam và cửa giao hàng hướng đông. Hai cửa mở trong trạng thái dựng mặc định.",
      "Hai kệ cách mép 0,80 m. Thùng và bao ở tầng giữa, đáy cao 0,95 m so với nền.",
      "Lối đẩy hàng gấp góc từ cửa nam sang đông rộng 1,80 m."])
put("KH","KH",18.5,43)
for x in [15.4,18.8]:
    ke=put("KH","KE",x,45.65)
    put("KH","TH",x-.64,45.65,.95,on=ke,plane="middle")
    put("KH","PB",x+.56,45.65,.95,on=ke,plane="middle")
for x in [15.1,21.85]:
    p=put("KH","PL",x,40.65)
    put("KH","PB",x,40.65,.16,on=p)
lane("KH","Lối vào kho",[17.6,38,19.4,43.9],"Giữ 1,80 m từ cửa nam tới trục cửa giao.")
lane("KH","Lối xuất kho",[18.4,42.1,25,43.9],"Giữ 1,80 m xuyên cửa đông.")
zone("GH","Bãi giao hàng",[[25,38,40,48]],"Bê tông sân giao",
     [30,42,39.8,47.5],"Hai ô pa-lét và xe kéo",
     ["Hai ô pa-lét có tâm cách 4,60 m. Mỗi pa-lét mang hai thùng gỗ xếp cạnh nhau.",
      "Vạch vôi chỉ giới ô dỡ hàng 4,00 × 2,50 m. Đặt hàng ở nửa bắc bãi.",
      "Dải đẩy hàng rộng 2,20 m thông từ cửa kho sang sân gom; xe kéo quay ngang."])
for x in [28,32.6]:
    put("GH","VG",x,45.15)
    p=put("GH","PL",x,45.15,.004)
    for dy in [-.245,.245]: put("GH","TH",x,45.15+dy,.164,on=p)
put("GH","XE",37.35,45.0)
lane("GH","Dải xe kéo",[25,41.9,40,44.1],"Dải ngang 2,20 m kết nối cửa kho với sân gom.")
lane("GH","Lối vào bãi",[35,38,37,43],"Rộng 2,00 m cho xe kéo từ lối sau.")
zone("RC","Sân gom rác",[[40,38,48,48]],"Bê tông sẫm",
     [40.3,43.6,47.8,47.5],"Dãy thùng và giỏ phế phẩm",
     ["Ba thùng có nắp cùng một hàng, cách tâm 1,50 m; hở mép hai thùng 0,80 m.",
      "Giỏ rau bỏ nằm riêng ở đông bắc. Chừa 1,20 m dọc cạnh nam để tiếp cận giỏ.",
      "Một vỉ thu nước ở phía tây nam; lối từ bãi giao và lối sau gặp nhau ở giữa sân."])
for x in [41.45,42.95,44.45]: put("RC","TX",x,45.8)
p=put("RC","GC",46.6,45.7)
put("RC","VU",46.6,45.7,.05,on=p,plane="inside")
put("RC","RG",41.15,39.05,-.025)
lane("RC","Tiếp cận giỏ",[40,43.2,47.5,44.4],"Dải ngang 1,20 m ở trước giỏ.")
lane("RC","Lối vào sân gom",[42,38,44,44.3],"Rộng 2,00 m từ lối sau.")
mark("RC","Rau bỏ cuối phiên",46.6,45.05,"forage")
zone("NU","Điểm nước",[[44,14,48,19]],"Gạch tàu chống trơn",
     [44.8,16.4,47.7,18.9],"Chậu thấp và cụm vòi gắn vách",
     ["Chậu cao 0,14 m sát vách; mép sau chậu cách mặt vách 0,05 m.",
      "Đáy vòi cao 0,64 m. Miệng thoát nước nằm về tây nam của chậu.",
      "Hướng tiếp cận chính từ hẻm tây của điểm nước. Giữ khoảng trống 1,20 m trước chậu."])
put("NU","VA",46.45,18.25)
wall=items[-1]["id"]
tap=put("NU","VO",46.45,18.08,.64)
items[-1]["mount"]={"host_id":wall,"face":"south","contact_y_m":18.17}
put("NU","BO",46.45,17.88)
put("NU","RG",45.4,17.1,-.025)
lane("NU","Dải tiếp cận chậu",[44,16.3,47.65,17.5],"Sâu 1,20 m trước chậu nước.")
mark("NU","Uống nước",46.45,17.35,"drink")
zone("DP","Đường phố và lề",[[0,0,48,3.8],[0,3.8,48,5]],None,
     [1.5,2.0,13.3,5.8],"Lề phố · vị trí đỗ xe",
     ["Lòng đường rộng 3,80 m và dải lề sâu 1,20 m. Hai mảng đồng cao để chó qua đường.",
      "Hai xe máy đỗ dọc phố. Xe và cột điện cách xa trục vào chợ X=26.",
      "Phần lòng đường dành cho chuyển động ngang; cổng chợ mở ở lề bắc."])
put("DP","NEN",24,1.9,-.12,size=[48,3.8,.12],variant="Mặt nhựa đường vá cũ")
put("DP","NEN",24,4.4,-.12,size=[48,1.2,.12],variant="Lề bê tông")
for x in [8.6,37.9]: put("DP","XM",x,4.42)
for x in [3.2,45.7]: put("DP","CD",x,4.45)
lane("DP","Dải mặt đường",[0,.25,48,3.5],"Dải chuyển động ngang rộng 3,25 m.")
lane("DP","Nối cổng chợ",[24.3,3.5,27.7,5],"Lối qua lề tới sân rộng 3,40 m.")

for k,z in zones.items():
    z["bill_of_materials"]=dict(sorted(Counter(a["type"] for a in items if a["zone"]==k).items()))
    z["instance_count"]=sum(z["bill_of_materials"].values())

# Each segment is an actual model-space measurement between the two witnesses.
dimensions={
    "NC":[([24,14],[28,14],-0.75),([12,22.5],[12,25.5],-1.3)],
    "RA":[([14.2,16.7],[16.6,16.7],-.35),([15.22,17.54],[15.58,17.54],.31)],
    "TC":[([30.3,16.7],[32.7,16.7],-.35),([31.5,17.7],[31.5,17.89],1.55)],
    "QA":[([15.47,8.66],[16.33,8.66],-.85),([15.9,9.3],[15.9,9.53],.7)],
    "SC":[([24.19,10.09],[27.81,10.09],.8)],
    "DC":[([7.9,16.4],[7.9,17.8],.65)],
    "HE":[([41,35.1],[41,37.1],.5)],
    "TR":[([4.30,40.2],[5.70,40.2],-.5),([2.4,43.825],[3.9,43.825],.45)],
    "KH":[([16.7,45.25],[17.5,45.25],-.65)],
    "GH":[([32.0,44.65],[32.0,45.65],-.25),([28,45.15],[32.6,45.15],-1.55)],
    "RC":[([41.8,45.45],[42.6,45.45],-.48)],
    "NU":[([46.14,17.64],[46.76,17.64],-.27),([46.45,18.12],[46.45,18.17],.68)],
    "DP":[([7.675,4.1],[9.525,4.1],-.45),([3.2,3.8],[3.2,5],-.55)]}
for k,ds in dimensions.items():
    zones[k]["detail_dimensions"]=[dict(from_xy_m=p,to_xy_m=q,offset_m=o) for p,q,o in ds]

for t,gaps,thick,roof_base in [
        ("NH",[("y-",1.4,2.1)],.15,3.1),
        ("TR",[("y-",1.4,1.3),("y+",1.4,1.3)],.12,2.30),
        ("KH",[("y-",3,2.8),("x+",2,2.8)],.18,3.2)]:
    types[t]["shell_geometry"]={"wall_thickness_m":thick,"roof_base_m":roof_base,
        "openings":[dict(local_face=face,along_face_offset_from_center_m=0,
                         width_m=w,sill_z_m=0,clear_height_m=h,state="open") for face,w,h in gaps]}
types["BR"]["under_table"]={"top_thickness_m":.06,"clear_height_m":.64,"leg_count":4,"leg_square_m":.08}
types["MA"]["roof_profile_local_xz_m"]=[[-7,0],[7,.9]]
types["CY"]["trunk_diameter_m"]=.22
types["CY"]["clear_height_below_canopy_m"]=2
for t in ["RG","VG"]:
    types[t]["collision"]="flush_or_decal"

index={a["id"]:a for a in items}
def footprint(a):
    x,y,_=a["position_m"];w,h,_=a["size_m"]
    if a["yaw_deg"]%180:w,h=h,w
    return x-w/2,y-h/2,x+w/2,y+h/2
for a in items:
    p=a["position_m"];layer=types[a["type"]]["layer"]
    if "support_id" in a:
        parent=index[a["support_id"]];px,py,pz=parent["position_m"]
        angle=math.radians(parent["yaw_deg"]);dx=p[0]-px;dy=p[1]-py
        x=round(dx*math.cos(angle)+dy*math.sin(angle),3);y=round(-dx*math.sin(angle)+dy*math.cos(angle),3)
        a["support_offset_local_m"]=[x,y,round(p[2]-pz,3)]
        pw,ph,_=parent["size_m"];w,h,_=a["size_m"]
        if (a["yaw_deg"]-parent["yaw_deg"])%180:w,h=h,w
        a["support_edge_margins_m"]=[round(v,3) for v in (pw/2+x-w/2,pw/2-x-w/2,ph/2+y-h/2,ph/2-y-h/2)]
    if layer in ("surface","shell","marking","overhead") or a["type"]=="RG" or "mount" in a:continue
    l,b,r,t=footprint(a);peers=[]
    for other in items:
        if other is a or other["zone"]!=a["zone"] or other.get("support_id")!=a.get("support_id"):continue
        if abs(other["position_m"][2]-p[2])>.001 or types[other["type"]]["layer"] in ("surface","shell","marking","overhead"):continue
        if other["type"]=="RG" or "mount" in other:continue
        L,B,R,T=footprint(other);gap=math.hypot(max(0,L-r,l-R),max(0,B-t,b-T))
        peers.append((round(gap,3),other["id"]))
    if peers:
        gap,ref=min(peers);a["nearest_peer"]={"id":ref,"footprint_gap_m":gap}

data=dict(revision="2.0",title="Chợ Sài Gòn · Hồ sơ bố trí",setting="Chợ dân sinh Sài Gòn thập niên 1990, PSX; bố cục hư cấu cho DOG SCAN.",
    site_size_m=[48,48],axes={"units":"m","system":"Blender right-handed, Z up","origin":"Góc tây nam, mặt hoàn thiện Z=0",
    "x":"+X đông","y":"+Y bắc","z":"+Z lên","pivot":"Tâm đáy hộp bao cục bộ","size_m":"Kích thước cục bộ X,Y,Z trước khi xoay",
    "yaw_deg":"Xoay ngược chiều kim đồng hồ quanh +Z khi nhìn từ trên; 0° nhìn -Y, 90° nhìn +X",
    "positions":"Tất cả position_m là tọa độ thế giới kể cả khi có support_id hoặc mount.",
    "rect_xyxy_m":"[x_min, y_min, x_max, y_max] trong hệ thế giới."},
    assembly={"style":"Bảng màu vôi ngà, tôn bạc, xanh ve chai, gạch tàu; chữ Việt sơn tay; bề mặt nhám và texture pixel nhất quán.",
    "order":["surface","structure / shell","overhead","furniture / landscape","container","detail / goods / marking"],
    "supports":"Quan hệ đỡ ưu tiên trước thứ tự lớp. Mặt top lấy chiều cao thực của bản đặt. Các mặt có tên dùng support_planes_m của loại. Không cộng tọa độ cha lần nữa.",
    "instances":"Mỗi instance là một lượt đặt. Kích thước bản đặt được ưu tiên so với nominal_size_m. Căn trục model nguồn, đưa gốc về tâm đáy và chỉnh đúng kích thước trước khi đặt.",
    "spacing":"nearest_peer đo khoảng hở ngắn nhất giữa hai hộp bao chiếu bằng cùng khu, cùng vật đỡ và cao độ đáy. Loại trừ nền, vỏ nhà, mái, decal, vỉ âm sàn và vật gắn vách. support_edge_margins_m ghi [mép -X, +X, -Y, +Y] theo vật đỡ. Đơn vị mét.",
    "embedded":"Vỉ RG khoét âm 0,025 m vào lớp lát, mặt vỉ bằng nền. VG là decal mặt nền. Khoét tất cả openings của shell và dùng collider theo vách.",
    "routes":"Giữ trống các hình chữ nhật route tới clear_height_m. Lối có thể xuyên qua cửa rỗng của shell hoặc dưới biển. Nền, vỉ âm sàn và decal không chặn lối.",
    "sourcing":"reuse_candidate là GLB tham chiếu trong kho cục bộ. Kiểm tra dáng, trục, tỷ lệ và giấy phép khi nhập. create là brief dựng mới, kể cả mô-đun hình học.",
    "sheets":"Tờ khu thể hiện lớp cắt nhìn từ trên. Nét đứt là hình chiếu mái. Tờ RA và TC dùng chung nền của NC. Không tạo sàn riêng theo biên vùng nghiệp vụ.",
    "markers":"Điểm tương tác logic; không sinh thêm mesh và không cộng vào bảng kê."},
    zones=zones,asset_types=types,instances=items,clear_routes=routes,gameplay_markers=markers)
(OUT/"bo-tri.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
print(len(items),len(types),len(zones))
