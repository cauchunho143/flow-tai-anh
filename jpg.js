// Chạy trong trang Flow: đổi ảnh của công cụ sang JPG ngay trước khi trình duyệt tải về.
// Nghe click ở window (không sửa hàm của trang) nên chạy được cùng extension khác như TobyFlow.
const JPG_QUALITY = 0.95;
let settings = DEFAULTS;
chrome.storage.local.get(DEFAULTS).then((s) => { settings = s; }).catch(console.error);
chrome.storage.onChanged.addListener((changes) => {
  settings = { ...settings };
  for (const key of Object.keys(DEFAULTS)) if (changes[key]) settings[key] = changes[key].newValue ?? DEFAULTS[key];
});

const ownLinks = new WeakSet();

function save(href, name) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.setAttribute('data-toby-passthrough', '1'); // TobyFlow đã xử lý ảnh rồi, không cần làm lại
  a.style.display = 'none';
  document.body.append(a);
  ownLinks.add(a);
  a.click();
  a.remove();
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  save(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function toJpg(blob) {
  const image = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // JPG không có nền trong suốt
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  image.close();
  const jpg = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPG_QUALITY));
  if (!jpg) throw new Error('không tạo được JPG');
  return jpg;
}

window.addEventListener('click', (event) => {
  const link = event.composedPath().find((el) => el instanceof HTMLAnchorElement && el.download);
  if (!link || ownLinks.has(link) || !settings.enabled || !settings.jpg) return;
  const { href, download: name } = link;
  if (!/^(blob|data):/.test(href) || !TOOL_FILE.test(name) || /\.jpe?g$/i.test(name)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  // Phải đọc ngay: trang thu hồi địa chỉ blob liền sau khi bấm.
  const reading = fetch(href).then((r) => r.blob());
  (async () => {
    let blob;
    try {
      blob = await reading;
      saveBlob(await toJpg(blob), name.replace(/\.\w+$/, '.jpg'));
    } catch (e) {
      console.warn('Không chuyển được sang JPG, tải ảnh gốc:', e);
      if (blob) saveBlob(blob, name); else save(href, name);
    }
  })();
}, true);
