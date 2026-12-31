// Tên file do các công cụ "Thay back only", "Chỉ thay mỗi Background", "Thay back + thay bàn tay" đặt:
//   bg_replace_<rộng>x<cao>_<tên gốc, ký tự lạ thành _>_<đuôi gốc>_<4 ký tự id>.png
const DEFAULTS = { enabled: true, folder: 'anh da chinh sua', overwrite: true, jpg: true, logoDown: true, logoUp: true };
const SUFFIX = '_edited';
const UNKNOWN_FOLDER = '_chua ro thu muc';
const TOOL_FILE = /^bg_replace_\d+x\d+_(.+)_[0-9a-f]{4}(?: ?\(\d+\))?\.(png|jpe?g|webp)$/i;
const SOURCE_EXT = /_(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

// Tên ảnh gốc theo cách công cụ viết (còn đuôi, ví dụ abc_jpg), hoặc null nếu không phải ảnh của công cụ.
function sourceName(downloadName) {
  const m = TOOL_FILE.exec(downloadName.split(/[\\/]/).pop());
  return m && m[1].toLowerCase();
}

// Trả về đường dẫn tính từ thư mục Download, hoặc null nếu không phải ảnh của công cụ.
// sourceFolder: tên thư mục chứa ảnh gốc nếu tìm thấy; không có thì dùng mã sản phẩm trong tên ảnh.
function targetPath(downloadName, folder, sourceFolder) {
  const m = TOOL_FILE.exec(downloadName.split(/[\\/]/).pop());
  if (!m) return null;
  const name = m[1].replace(SOURCE_EXT, '');
  const id = /(?:^|_)(\d{10,})_\d+$/.exec(name);
  const source = (sourceFolder && cleanPart(sourceFolder)) || (id && id[1]);
  return `${cleanFolder(folder)}/${source ? source + SUFFIX : UNKNOWN_FOLDER}/${name}${SUFFIX}.${m[2].toLowerCase()}`;
}

function cleanPart(part) {
  return part.normalize('NFC').replace(/[<>:"|?*\x00-\x1f]/g, '').trim().replace(/^\.+|\.+$/g, '').trim();
}

// Bỏ ký tự Windows cấm và các đoạn "..", cho phép thư mục con bằng dấu /.
function cleanFolder(folder) {
  const parts = String(folder || '').split(/[\\/]+/)
    .map(cleanPart)
    .filter(Boolean);
  return parts.join('/') || DEFAULTS.folder;
}
