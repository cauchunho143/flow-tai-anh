// Tên file do công cụ "Thay back only" đặt:
//   bg_replace_<rộng>x<cao>_<tên gốc, ký tự lạ thành _>_<đuôi gốc>_<4 ký tự id>.png
const DEFAULTS = { enabled: true, folder: 'anh da chinh sua', overwrite: true };
const SUFFIX = '_edited';
const UNKNOWN_FOLDER = '_chua ro thu muc';
const TOOL_FILE = /^bg_replace_\d+x\d+_(.+)_[0-9a-f]{4}(?: ?\(\d+\))?\.(png|jpe?g|webp)$/i;
const SOURCE_EXT = /_(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

// Trả về đường dẫn tính từ thư mục Download, hoặc null nếu không phải ảnh của công cụ.
function targetPath(downloadName, folder) {
  const m = TOOL_FILE.exec(downloadName.split(/[\\/]/).pop());
  if (!m) return null;
  const name = m[1].replace(SOURCE_EXT, '');
  const id = /(?:^|_)(\d{10,})_\d+$/.exec(name);
  return `${cleanFolder(folder)}/${id ? id[1] + SUFFIX : UNKNOWN_FOLDER}/${name}${SUFFIX}.${m[2].toLowerCase()}`;
}

// Bỏ ký tự Windows cấm và các đoạn "..", cho phép thư mục con bằng dấu /.
function cleanFolder(folder) {
  const parts = String(folder || '').split(/[\\/]+/)
    .map((p) => p.replace(/[<>:"|?*\x00-\x1f]/g, '').trim().replace(/^\.+|\.+$/g, '').trim())
    .filter(Boolean);
  return parts.join('/') || DEFAULTS.folder;
}
