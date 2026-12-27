# Flow - Tải ảnh đúng tên gốc

Extension cho Cốc Cốc và Chrome. Ảnh tải từ công cụ **Thay back only** trên Google Flow được tự đổi tên và xếp thư mục theo ảnh gốc:

| | Đường dẫn |
|---|---|
| Ảnh gốc | `1234567890123456789/1234567890123456789_3.jpg` |
| Ảnh tải về | `Download/anh da chinh sua/1234567890123456789_edited/1234567890123456789_3_edited.png` |

Tên file ảnh gốc phải có dạng `<mã từ 10 chữ số>_<số thứ tự>` trước khi đưa vào Flow.

## Cài đặt

1. Bấm **Code → Download ZIP** ở trang này rồi giải nén vào một chỗ cố định, ví dụ `D:\flow-tai-anh`.
2. Mở `coccoc://extensions` (hoặc `chrome://extensions`) và bật **Chế độ dành cho nhà phát triển**.
3. Bấm **Tải tiện ích đã giải nén** và chọn thư mục có chứa file `manifest.json`.

Đừng xóa hay di chuyển thư mục này sau khi cài, và để **Chế độ dành cho nhà phát triển** luôn bật. Nếu tắt, trình duyệt sẽ tắt extension.

## Cập nhật

Khi có bản mới, biểu tượng extension hiện chữ **MỚI**. Bấm vào biểu tượng, bấm nút cập nhật màu xanh rồi bấm **Cập nhật ngay**. Lần đầu bạn cần chọn thư mục đã cài extension và cho phép chỉnh sửa. Cài đặt của bạn được giữ nguyên.

## Phát hành bản mới (dành cho chủ kho)

1. Sửa code và tăng `version` trong `manifest.json`.
2. Nếu thêm file mới, ghi tên file vào `files.json`. Các file đều nằm ở thư mục gốc của kho.
3. Đưa tất cả file đã sửa lên nhánh `main` trong **cùng một commit**.

Các máy khác tự kiểm tra bản mới mỗi 6 giờ và mỗi khi mở trình duyệt.
