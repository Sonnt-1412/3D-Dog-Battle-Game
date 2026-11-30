# Chợ Sài Gòn · Hồ sơ dựng map

[Mở bộ bản vẽ A3](output/pdf/cho-sai-gon.pdf) · [Xem mặt bằng tổng thể](ban-ve/A00-tong-the.svg) · [Đọc dữ liệu bố trí](bo-tri.json)

Khu chợ dân sinh hư cấu cho DOG SCAN được thiết kế trên ô đất **48 × 48 m**. Nhà lồng chiếm 28 × 20 m. Từ đường phố phía nam, chó có thể qua sân tới cổng chợ, xuyên nhà lồng rồi rẽ ra hai hẻm hoặc tiếp tục tới sân sau. Khu rau và khu thịt cá dùng chung nền và kết cấu nhà lồng.

| Tờ | Khu vực | Lượt đặt |
|---|---|---:|
| [A01](ban-ve/A01-NC.svg) | Nhà lồng chợ | 19 |
| [A02](ban-ve/A02-RA.svg) | Hàng rau | 60 |
| [A03](ban-ve/A03-TC.svg) | Hàng thịt và cá | 66 |
| [A04](ban-ve/A04-QA.svg) | Hai quán ăn | 38 |
| [A05](ban-ve/A05-SC.svg) | Sân và cổng chợ | 10 |
| [A06](ban-ve/A06-DC.svg) | Dãy nhà dân | 13 |
| [A07](ban-ve/A07-HE.svg) | Hẻm vòng và lối sau | 11 |
| [A08](ban-ve/A08-TR.svg) | Nhà trú và sân nghỉ | 6 |
| [A09](ban-ve/A09-KH.svg) | Kho hàng | 12 |
| [A10](ban-ve/A10-GH.svg) | Bãi giao hàng | 10 |
| [A11](ban-ve/A11-RC.svg) | Sân gom rác | 7 |
| [A12](ban-ve/A12-NU.svg) | Điểm nước | 5 |
| [A13](ban-ve/A13-DP.svg) | Đường phố và lề | 6 |
| [A14](ban-ve/A14-mat-cat.svg) | Mặt cắt nhà lồng, sạp rau và mặt đứng điểm nước | — |

Phụ lục B01–B13 trong PDF liệt kê đủ **263 lượt đặt thuộc 52 loại**. Mã trên tờ khu được rút gọn theo tiền tố khu. Chẳng hạn `BR01` trên A02 tương ứng với `RA-BR01` trong B02 và trong JSON. Với các dãy sạp lặp lại, ký hiệu S01–S08 liên kết với trường `group`.

## Dựng từ JSON

1. Đặt hệ Blender theo mét, với gốc ở góc tây nam, X hướng đông, Y hướng bắc, Z hướng lên. Mặt lát ở Z = 0. Nhập đúng **một object hoặc prefab cho mỗi dòng** trong `instances`.
2. Tra `asset_types[type]` để lấy mô tả chế tác, vật liệu và nguồn. Có 10 loại kèm đường dẫn đến GLB trong kho của repo để thử dùng, 42 loại có mô tả để dựng. Đường dẫn `repo_path` tính từ gốc repo. Một cụm rau là một prefab, số bó hoặc quả bên trong ghi ở `build_brief`.
3. Căn model về hướng chuẩn nhìn về nam (−Y), pivot ở tâm đáy. Điều chỉnh kích thước cục bộ theo `size_m`, xoay quanh Z theo `yaw_deg`, rồi đưa pivot tới `position_m`. Góc dương xoay ngược chiều kim đồng hồ khi nhìn từ trên xuống.
4. Dùng `support_id` và `support_plane` để lắp theo thứ tự vật đỡ trước, đồ bày sau. Tọa độ của cả hai đều là tọa độ thế giới. Khi dùng parenting, giữ nguyên ma trận thế giới. `support_offset_local_m` cho phép dựng bằng tọa độ tương đối nếu cần.
5. Dùng `nearest_peer.footprint_gap_m` để đối chiếu khoảng hở giữa hai asset cùng cao độ. `support_edge_margins_m` ghi khoảng lùi vào bốn mép vật đỡ. Các kích thước chỉ dẫn trên hình phóng to nằm trong `zones[...].detail_dimensions`.
6. Giữ trống thể tích trong `clear_routes`. Các cửa của vỏ nhà có kích thước và hướng mở thông trong `shell_geometry.openings`. Dùng collider theo vách và chừa cửa. `gameplay_markers` là các điểm logic để gắn hành vi ăn, uống và nghỉ.

## Ví dụ dựng sạp rau S01

Đặt bàn `RA-BR01` tại **(15,40; 17,20; 0,00) m**, rộng 2,40 m, sâu 1,00 m, cao 0,70 m. Tâm hai rổ ở X = 14,80 và 16,00 m, cùng Y = 17,20 m. Hai rổ rộng 0,84 m nên hở mép **0,36 m**. Đáy rổ ở Z = 0,70 m. Mớ rau muống và cụm bắp cải nằm trên đáy trong ở Z = 0,73 m. Thùng cân ở X = 13,75 m, hở 0,16 m so với cạnh trái của bàn. Ghế ở Y = 18,11 m, hở 0,25 m sau bàn.

Mặt bằng và cao độ là thông số đề xuất cho nguyên mẫu. Độ lọt thực tế dưới bàn và cảm giác chạy qua sạp cần được thử với collider, camera và các giống chó trong game.

## Hiệu chỉnh bản thiết kế

Thư mục `nguon/` chứa mã nguồn để chỉnh tiếp bộ hồ sơ trên Windows. `lap_bo_tri.py` lập lại JSON từ thông số thiết kế và catalog cục bộ. `ve_ho_so.py` đọc JSON để xuất PDF và SVG; hình mặt cắt A14 được khai triển riêng trong hàm `cuts()`. `kiem_tra.py` đối chiếu mã, bảng kê, khoảng hở, mặt đỡ và khả năng tiếp cận trên lưới. Nếu đã sửa trực tiếp JSON, chạy bước vẽ và bước kiểm tra để giữ các thay đổi đó. Các công cụ dùng Python, ReportLab, PyMuPDF, Pillow và font Arial/Consolas.
