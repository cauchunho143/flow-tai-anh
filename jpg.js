// Chạy trong trang Flow: đổi mọi ảnh sang JPG ngay trước khi trình duyệt tải về, cả ảnh trong file ZIP.
// Nghe click ở window (không sửa hàm của trang) nên chạy được cùng extension khác như TobyFlow.
const JPG_QUALITY = 0.95;
const CONVERTIBLE = /\.(png|webp|avif|bmp)$/i;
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

// Nhờ phần nền của extension này tải hộ: TobyFlow bỏ qua file do extension khác tải, nên không tranh đặt tên.
async function saveImage(blob, name) {
  try {
    if (blob.size > 40e6) throw new Error('ảnh quá lớn để chuyển cho phần nền');
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    const r = await chrome.runtime.sendMessage({ saveImage: url, name });
    if (!r?.ok) throw new Error(r?.error || 'phần nền không trả lời');
  } catch (e) {
    console.warn('Tải theo cách thường:', e);
    // Phần nền có thể đang tự tải lại (xem reclaimNaming): chờ nó chạy lại để đặt tên cho lần tải này.
    await new Promise((resolve) => setTimeout(resolve, 2500));
    saveBlob(blob, name);
  }
}

async function toJpg(blob) {
  const head = new Uint8Array(await blob.slice(0, 3).arrayBuffer());
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return blob; // đã là JPG, chỉ sai đuôi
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

async function zipToJpg(blob) {
  const files = await XlgZip.read(blob);
  const names = new Set(files.map((f) => f.name));
  let changed = 0;
  for (const file of files) {
    if (!CONVERTIBLE.test(file.name)) continue;
    try {
      const jpg = await toJpg(new Blob([file.data]));
      const stem = file.name.replace(CONVERTIBLE, '');
      let name = `${stem}.jpg`;
      for (let n = 1; names.has(name); n++) name = `${stem} (${n}).jpg`;
      names.add(name);
      file.data = new Uint8Array(await jpg.arrayBuffer());
      file.name = name;
      changed++;
    } catch (e) {
      console.warn('Giữ nguyên ảnh trong ZIP:', file.name, e);
    }
  }
  return changed ? XlgZip.write(files) : blob;
}

// Nghe ở bước cuối để extension khác xử lý trước; họ chặn lại thì ở đây sẽ nghe lần tải của họ.
window.addEventListener('click', (event) => {
  // Bản cũ còn sót lại trong trang sau khi cập nhật: để bản mới làm.
  if (!chrome.runtime?.id) return;
  if (event.defaultPrevented) return;
  const link = event.composedPath().find((el) => el instanceof HTMLAnchorElement && el.download);
  if (!link || ownLinks.has(link)) return;
  const { href, download: name } = link;
  const isZip = /\.zip$/i.test(name);
  const isImage = CONVERTIBLE.test(name) || /\.jpe?g$/i.test(name);
  if (!/^(blob|data):/.test(href) || !(isImage || (isZip && settings.jpg))) return;
  event.preventDefault();
  // Phải đọc ngay: trang thu hồi địa chỉ blob liền sau khi bấm.
  const reading = fetch(href).then((r) => r.blob());
  (async () => {
    let blob;
    try {
      blob = await reading;
      if (isZip) saveBlob(await zipToJpg(blob), name);
      else if (settings.jpg) await saveImage(await toJpg(blob), name.replace(CONVERTIBLE, '.jpg'));
      else await saveImage(blob, name);
    } catch (e) {
      console.warn('Không chuyển được sang JPG, tải file gốc:', e);
      if (blob) saveBlob(blob, name); else save(href, name);
    }
  })();
});
