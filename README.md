# Flow - Tải ảnh đúng tên gốc

Extension cho Cốc Cốc và Chrome. Ảnh tải từ các công cụ **Thay back only**, **Chỉ thay mỗi Background** và **Thay back + thay bàn tay** trên Google Flow được tự đổi tên và xếp thư mục theo ảnh gốc:

| | Đường dẫn |
|---|---|
| Ảnh gốc | `1234567890123456789/1234567890123456789_3.jpg` |
| Ảnh tải về | `Download/anh da chinh sua/1234567890123456789_edited/1234567890123456789_3_edited.jpg` |

Thư mục mới có tên của thư mục chứa ảnh gốc, thêm `_edited`. Ví dụ ảnh gốc ở `Download/mau moi` thì ảnh tải về nằm ở `Download/anh da chinh sua/mau moi_edited`.

Để biết thư mục đó, extension đọc danh sách tên file trong thư mục Download (tối đa 4 cấp thư mục con) ngay trên máy, không gửi đi đâu. Ảnh gốc cần nằm trong một thư mục con của Download và không đổi tên sau khi đưa vào Flow. Nếu không tìm thấy, hoặc nhiều thư mục có ảnh cùng tên, extension dùng mã sản phẩm trong tên ảnh (dạng `<mã từ 10 chữ số>_<số thứ tự>`); không có mã thì lưu vào `_chua ro thu muc`.

Mọi ảnh tải từ trang Flow được chuyển sang JPG (chất lượng 95%), kể cả ảnh trong file ZIP của nút tải hàng loạt. Ảnh không phải của ba công cụ trên giữ nguyên tên và nơi lưu. Muốn giữ PNG, bấm biểu tượng extension và bỏ chọn **Chuyển mọi ảnh tải từ Flow sang JPG**.

Nếu extension khác (như TobyFlow) làm ảnh bị lưu thành `tải xuống.jpeg`, từ bản 1.6.2 extension tự nhận ra, khởi động lại chính nó và lưu lại ảnh đúng tên. Lần đó ảnh về chậm hơn vài giây.

## Xóa logo Gemini và nhãn AI

Logo ngôi sao Gemini và nhãn "AI" ở góc dưới phải ảnh được tự xóa, trên Flow và gemini.google.com:

- **Tải xuống**: ảnh lưu về máy không còn logo, kể cả ảnh trong file ZIP.
- **Tải lên**: chọn file, kéo thả hoặc dán ảnh có logo thì logo được xóa trước rồi mới tải lên.

Ảnh được xử lý ngay trên máy, không gửi đi đâu. Ảnh không có logo không bị thay đổi ở bước này. Bật hoặc tắt từng phần khi bấm biểu tượng extension. Phần này không xóa SynthID (dấu ẩn của Google), không xử lý video, HEIC và GIF, và không xử lý khi kéo thả cả thư mục.

Nếu đang dùng extension riêng **Xóa logo Gemini - Flow & Gemini**, hãy tắt nó đi.

## Cài đặt

1. Bấm **Code → Download ZIP** ở trang này rồi giải nén vào một chỗ cố định, ví dụ `D:\flow-tai-anh`.
2. Mở `coccoc://extensions` (hoặc `chrome://extensions`) và bật **Chế độ dành cho nhà phát triển**.
3. Bấm **Tải tiện ích đã giải nén** và chọn thư mục có chứa file `manifest.json`.

Nếu bấm biểu tượng extension thấy báo chưa dò được thư mục, vào **Chi tiết** của extension và bật **Cho phép truy cập vào URL tệp**.

Đừng xóa hay di chuyển thư mục này sau khi cài, và để **Chế độ dành cho nhà phát triển** luôn bật. Nếu tắt, trình duyệt sẽ tắt extension.

## Cập nhật

Khi có bản mới, biểu tượng extension hiện chữ **MỚI**. Bấm vào biểu tượng, bấm nút cập nhật màu xanh rồi làm theo trang hiện ra: tải file ZIP, giải nén, chép đè lên thư mục đã cài extension, rồi bấm **Đã chép xong, tải lại extension**. Cài đặt của bạn được giữ nguyên.

Từ bản 1.6.1, extension không còn tự ghi đè file của mình, vì Windows Defender báo nhầm phần đó là virus.

## Phát hành bản mới (dành cho chủ kho)

1. Sửa code và tăng `version` trong `manifest.json`.
2. Nếu thêm file mới, ghi tên file vào `files.json` (các bản từ 1.6.0 trở về trước dùng danh sách này để cập nhật). Các file đều nằm ở thư mục gốc của kho.
3. Đưa tất cả file đã sửa lên nhánh `main` trong **cùng một commit**.

Các máy khác tự kiểm tra bản mới mỗi 6 giờ và mỗi khi mở trình duyệt.
