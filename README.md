# Pawtown — Sau nửa đêm

## Workspace asset 3D

`npm run workspace` dựng GLB và mở [Asset Studio](http://localhost:4173/). Thư viện
local cho phép lọc đạo cụ, xem vật liệu hoặc lưới, đối chiếu ảnh gốc và tải từng
GLB theo đơn vị mét. `npm run workspace:build` tạo bản tĩnh trong `dist-workspace/`.

Danh mục và nguồn ảnh nằm trong `frontend/workspace/catalog.mjs`. Mô hình được
dựng bằng mã trong `frontend/workspace/lib/models.mjs`. Khi thêm mẫu, khai báo cùng
ID ở hai tệp và gắn ảnh tham chiếu có nguồn. Bản build workspace chỉ chứa thư viện
asset, độc lập với lệnh build game bên dưới.

Texture và ánh sáng CC0 của workspace gồm [Fine Grained Wood](https://polyhaven.com/a/fine_grained_wood),
[Hessian 380](https://polyhaven.com/a/hessian_380), [Tatami Mat](https://polyhaven.com/a/tatami_mat),
[Studio Small 08](https://polyhaven.com/a/studio_small_08), [Plastic 013 B](https://ambientcg.com/view?id=Plastic013B)
và [Metal 060 B](https://ambientcg.com/view?id=Metal060B). Bản GLB nhúng các texture PBR.

Game sinh tồn 3D trên trình duyệt với **10 chó chơi được**. Khám phá hẻm neon Threejs-Punk
trong mưa đêm, tìm thức ăn và trở về nơi trú. Trong 8 cư dân NPC có **3 người gác**:
họ chú ý khi bạn đến gần hoặc gây tiếng động, truy đuổi và có thể ném đá hoặc
xô bạn. Những cư dân còn lại có thể chỉ đường và đưa lời khuyên.

Đòn đánh có động tác chuẩn bị và vòng báo trên đất. Rời vòng đó, né quanh vật
cản, nhảy đúng lúc hoặc chạy khỏi tầm nhìn. Bản đồ đánh dấu người gác và các
vùng trú màu xanh. Trong vùng trú, truy đuổi dừng lại và **E** hồi thể lực.
Không có hình ảnh máu hay thương tích trực diện.

Bản hiện tại là mô phỏng một người chơi, không cần database, tài khoản hay API
key. NPC được điều khiển cục bộ; chưa có kết nối người chơi trực tuyến.

## Chơi

1. Chọn Phú Quốc, H’Mông cộc, Corgi, Shiba, Golden, Husky, Labrador, Pug,
   Chihuahua hoặc Bắc Hà, rồi bấm **Bước vào đêm**.
2. Thu thập **3 phần thức ăn** và mang về một trong hai vùng trú.
3. Quan sát người gác. Tiếng sủa và chạy nhanh làm bạn dễ bị phát hiện hơn.

| Điều khiển | Hành động |
| --- | --- |
| WASD / phím mũi tên | Di chuyển theo hướng camera |
| Shift | Chạy nhanh, tiêu hao năng lượng |
| Space | Nhảy; có thể tránh đòn thấp nếu đúng nhịp |
| E | Nghỉ trong vùng trú / uống nước / nghe cư dân thân thiện |
| B | Sủa; có thể thu hút người gác ở gần |
| Kéo chuột | Xoay camera |
| Cuộn chuột | Zoom camera |
| Esc | Tạm dừng / tiếp tục |

Có 3 mức thể lực, khoảng miễn sát thương ngắn sau khi trúng đòn và nút thử lại
khi bị dồn vào góc. Thử lại đưa chó về mái hiên, hồi thể lực và xóa các đòn ném
cũ. Có thể nghỉ lại sau 8 giây. Màn hình cảnh báo giúp phân biệt đang bị chú ý,
bị truy đuổi và chuẩn bị trúng đòn.

Điện thoại có joystick và các nút chạy, nhảy, sủa, tương tác. Menu tạm dừng cho
phép đổi chó. Lựa chọn được nhớ bằng localStorage nếu trình duyệt cho phép;
URL `?dog=corgi` mở Corgi được chọn sẵn.

## Docker

```sh
docker build -t dog-motion-lab:latest .
docker run --rm --name dog-motion-lab -p 127.0.0.1:18081:8080 dog-motion-lab:latest
```

Mở **http://localhost:18081**. Image chạy bằng user không phải root, cổng trong
container là 8080, health check là `/healthz`. Nếu container cùng tên đang chạy,
dừng nó trước bằng `docker stop dog-motion-lab`.

Nếu có Docker Compose, chạy `docker compose up --build -d`. Cấu hình Compose dùng
filesystem chỉ đọc. Trên Mac dùng Colima, chạy `colima start` nếu Docker chưa bật.

## Chạy trực tiếp

Node.js 24 LTS hoặc Node.js 22.12+:

Lệnh build đọc map từ Git submodule `threejs-conference/`, được ghim tại một
commit cụ thể. Chạy lệnh khởi tạo submodule sau khi clone, trước khi build local
hoặc với Docker. Vercel tự lấy submodule công khai qua HTTPS khi build từ GitHub.

```sh
git submodule update --init --recursive
npm ci
npm test
npm run build
npm start
```

Mở **http://localhost:18080**. Sau khi sửa `frontend/src/`, build lại rồi tải lại trang.
Biến `PORT` đổi cổng cho server chạy trực tiếp.

## Vercel

Import repository GitHub, dùng Root Directory mặc định và framework **Other**:

- Install Command: `npm ci --omit=dev`
- Build Command: `npm run build`
- Output Directory: `dist`

`vercel.json` cung cấp cấu hình build và cache. Vercel phục vụ game tĩnh từ `dist/`;
Docker đóng gói cùng game đó để chạy local hoặc tự host. Không cần biến môi trường.

Map sử dụng mô hình thành phố, xe, lưới giới hạn đi bộ và vật liệu mặt đường
của Threejs-Punk (Anderson Mancini và Sunag). Bản build chép những tệp được dùng
từ `threejs-conference/public/` vào `dist/conference/`. Xem mục **License and assets**
trong `threejs-conference/README.md` để kiểm tra quyền sử dụng từng asset khi phân phối.

## Cấu trúc thư mục

| Thư mục | Nội dung |
| --- | --- |
| `frontend/src/` | Giao diện chọn chó, HUD và mô phỏng Three.js trong `game/`. |
| `frontend/public/` | Model, texture và thông báo nguồn được đóng gói cùng game. |
| `frontend/scripts/` và `frontend/tests/` | Build, xuất và kiểm tra model, kiểm thử giao diện và logic game. |
| `frontend/desktop/` | Ứng dụng Panda3D cũ cùng launcher, công cụ authoring và bộ test Python. |
| `backend/` | Máy chủ HTTP trong `server.mjs` phục vụ `dist/`. Kiểm thử HTTP nằm trong `tests/`. |
| `database/` | Ba catalog JSON. `catalog.json` chứa 10 chó cho web. `dog_catalog.json` và `custom_catalog.json` phục vụ desktop và công cụ xuất model. |

Chạy các lệnh npm, Docker và Vercel từ thư mục gốc. Khi build, chỉ
`database/catalog.json` được chép vào `dist/catalog.json` để trình duyệt đọc qua
`/catalog.json`. Game hiện dùng dữ liệu tĩnh nên không cần khởi động dịch vụ cơ sở dữ liệu.

## Model và dữ liệu cũ

10 model web sử dụng Meshopt, hoạt ảnh đã tối ưu và texture WebP 1024px; tổng
khoảng **34 MB**. Game tải chó đang chọn và hai
chó đi dạo, thay vì tải cả bộ sưu tập. Gait được blend theo tốc độ và chiều cao,
cùng pha bước chân; các clip không dùng được tắt để giảm việc cập nhật skeleton.
Mô phỏng chạy ở 60 Hz, còn render và animation theo nhịp màn hình. HUD cập nhật
khoảng 12 lần/giây để giảm tạo object và thao tác DOM. Three.js và decoder đều được phục vụ từ
chính ứng dụng.

Bộ 294 model gốc và 23 model tùy chỉnh của ứng dụng desktop vẫn giữ trên máy
trong `frontend/desktop/assets/`. Thư mục `frontend/desktop/Textures/` giữ đầu vào authoring. Những đầu vào này không nằm
trong Git và không cần để build/chạy game. Các bản web không dùng được chuyển
sang `artifacts/web-model-archive/` cục bộ và không đưa vào bản triển khai.

Ứng dụng Panda3D và các công cụ authoring Python cũ được giữ lại. Chúng cần bộ
model gốc để chạy; một checkout Git mới chỉ có 10 model dùng cho game web.

Nếu nâng cấp một checkout đã có dữ liệu authoring cục bộ, chuyển các model trong
`assets/` và bộ `Textures/` cũ tới các thư mục tương ứng trong `frontend/desktop/`.
Các launcher macOS tiếp tục dùng môi trường Python ở `.venv/` tại gốc dự án.

Để tạo lại model web trên máy có đầu vào gốc:

```sh
npm run models:prepare
node frontend/scripts/check-web-models.mjs
npm run build
```

Thông báo nguồn và điều kiện sử dụng model được giữ trong `frontend/public/licenses/`.

## Kiểm tra

```sh
npm test
npm run build
node frontend/scripts/check-web-models.mjs
```

Các test Node kiểm tra roster, chuyển động, va chạm, năng lượng, blend animation,
phát hiện/truy đuổi, khóa mục tiêu, nơi trú, đòn ném và server HTTP. Bộ kiểm tra model
giải nén cả 10 file và xác nhận skeleton 80 khớp, các clip di chuyển và dữ liệu mesh.

Trên máy authoring vẫn có thể chạy test Python cho dữ liệu gốc:

```sh
cd frontend/desktop
../../.venv/bin/python -B -m unittest discover -s tests -v
```
