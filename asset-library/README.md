# Thư viện asset dựng map DOG SCAN

Thư viện phục vụ việc chọn và bố trí model cho map Sài Gòn. Asset được tải từ nguồn miễn phí hoặc bản mẫu công khai. Các file tải về giữ nguyên trong `downloads/`, nội dung giải nén và model xuất thêm nằm trong `packs/`.

## Tra cứu cho AI

- Đọc `catalog.json` để tìm model theo tên, `tags`, `source_id`, `format` và `quality_tier`.
- Mọi đường dẫn `path` tính từ thư mục `asset-library/`.
- Ưu tiên GLB trong tier `psx` khi phối với Vietnam Street.
- Các bản GLB, FBX và các tier có thể là nhiều phiên bản của cùng một đồ vật. `model_file_count` đếm file, cần kiểm tra trùng khi chọn model.
- `supplementary` là bộ bổ sung có xuất xứ hoặc kiến trúc ngoài Việt Nam. Chọn lọc và chỉnh sửa theo bối cảnh Sài Gòn 1990.
- `dimensions_xyz` theo glTF Y-up là kích thước trong đơn vị gốc. Kiểm tra tỷ lệ thực tế trước khi đặt vào map. Bounds của GLB gốc được tính từ hộp bao accessor ở tư thế tĩnh.
- `prepared/` chứa GLB do Blender xuất từ FBX hoặc scene gốc. `prepared.json` lưu file gốc, kích thước và thông tin texture. Điểm gốc đặt ở giữa đáy hộp bao.
- `scene_mesh` có thể là mảnh tường, cửa, bảng hiệu hoặc chi tiết của một vật lớn. Xem model và ghép đúng các phần trước khi dùng như một prop hoàn chỉnh.
- Các mesh xuất riêng là bản tĩnh. Animation và rig cần lấy từ model gốc nếu có.
- Vietnamese Streets giữ file Blender gốc cùng texture. Bản xuất `prepared/` giới hạn texture ở 512 px. Các vật liệu procedural hoặc node đặc biệt cần kiểm tra lại sau chuyển sang glTF.

## Nguồn và giấy phép

`sources.json` liệt kê bộ đã tải, nguồn đang yêu cầu đăng nhập và link gốc. `SOURCE.json` trong mỗi pack đi kèm thông tin tác giả/nguồn; các LICENSE và README từ archive được giữ nguyên. Xem `SOURCES.md` để tra cứu nhanh.

Ghi công theo CC Attribution/CC BY khi đưa asset vào game. Tuân thủ LICENSE gốc của từng bộ, bao gồm các giới hạn phân phối lại và sử dụng cho huấn luyện AI. Thư viện dùng cho công việc dựng cảnh; quyền sở hữu vẫn thuộc tác giả.

`packs/` và `downloads/` được bỏ qua bởi Git vì một số bộ chỉ cho dùng trong sản phẩm, có điều khoản hạn chế phát hành lại asset. Các file vẫn nằm đầy đủ trong repo trên máy này.

## Cập nhật catalog

Chạy từ thư mục gốc dự án, với Python có package `requests`.

```powershell
python asset-library/collect.py
```

Script bỏ qua các nguồn đã tải thành công và nguồn yêu cầu đăng nhập. Có thể đặt file tải thủ công vào `packs/<source_id>/` rồi chạy lại để thêm vào catalog.

Để xuất lại các bộ FBX và scene Blender đã chuẩn bị, dùng Blender ở chế độ nền. Lệnh sau phù hợp với vị trí Blender trên máy hiện tại.

```powershell
& D:\blender.exe --background --disable-autoexec --python asset-library/prepare_models.py -- psx-tree-pack buildings-facades streets-lima vietnam-streets
```

Các GLB đã chuẩn bị vẫn cần được xem trực tiếp và kiểm tra collision, vật liệu, tỷ lệ trước khi ghép map.
