// Tìm ảnh gốc nằm ở thư mục nào trong Download. Flow chỉ cho biết tên ảnh, nên extension
// tự đọc danh sách file (chỉ đọc tên, không đọc nội dung ảnh).
const IMAGE_FILE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;
const MAX_DEPTH = 4, MAX_FOLDERS = 2000, SEARCH_MS = 8000, RESCAN_MS = 5000;

// Cùng cách công cụ đổi tên ảnh gốc: ký tự lạ thành _, chữ thường.
const toolName = (name) => name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
const fileUrl = (path) => 'file://' + path.replace(/\\/g, '/').replace(/^(?!\/)/, '/')
  .split('/').map(encodeURIComponent).join('/').replace(/^\/([A-Za-z])%3A/, '/$1:');

async function listFolder(url) {
  const html = await (await fetch(url)).text();
  return [...html.matchAll(/addRow\(("(?:[^"\\]|\\.)*"),("(?:[^"\\]|\\.)*"),([01]),/g)]
    .map((m) => ({ name: JSON.parse(m[1]), url: `${url}/${JSON.parse(m[2])}`, isFolder: m[3] === '1' }))
    .filter((e) => !e.name.startsWith('.'));
}

// Trả về Map: tên theo kiểu công cụ -> các thư mục có ảnh đó.
async function scan(root, outputFolder) {
  const index = new Map();
  const skip = `/${outputFolder}`.normalize('NFC').toLowerCase();
  let level = [{ url: fileUrl(root), path: '', name: '' }], count = 0;
  for (let depth = 0; depth <= MAX_DEPTH && level.length && count < MAX_FOLDERS; depth++) {
    const next = [];
    for (let i = 0; i < level.length && count < MAX_FOLDERS; i += 16) {
      const group = level.slice(i, i + 16);
      count += group.length;
      const lists = await Promise.all(group.map((d) => listFolder(d.url).catch(() => [])));
      lists.forEach((list, k) => {
        const dir = group[k];
        for (const e of list) {
          if (e.isFolder) {
            const path = `${dir.path}/${e.name}`;
            if (path.normalize('NFC').toLowerCase() !== skip) next.push({ url: e.url, path, name: e.name });
          } else if (dir.path && IMAGE_FILE.test(e.name)) {
            // Mac có thể lưu dấu tiếng Việt theo hai kiểu, công cụ đổi ra hai tên khác nhau.
            for (const key of new Set([e.name, e.name.normalize('NFC'), e.name.normalize('NFD')].map(toolName))) {
              if (!index.has(key)) index.set(key, new Map());
              index.get(key).set(dir.path, dir.name);
            }
          }
        }
      });
    }
    level = next;
  }
  return index;
}

// Thư mục Download: lấy từ lần tải trước của extension, nếu chưa có thì đoán theo lịch sử tải.
async function downloadRoot() {
  const { root } = await chrome.storage.local.get('root');
  if (root) return root;
  const items = await chrome.downloads.search({ orderBy: ['-startTime'], limit: 200 });
  for (const { filename } of items) {
    const m = /^(.*[\\/](?:downloads?|tải xuống|tải về))[\\/]/i.exec((filename || '').normalize('NFC'));
    if (m) return m[1];
  }
  return null;
}

let cache = null, scanning = null;
async function getIndex(root, outputFolder, fresh) {
  const key = `${root}|${outputFolder}`;
  if (cache && cache.key === key && (!fresh || Date.now() - cache.at < RESCAN_MS)) return cache.index;
  scanning ??= scan(root, outputFolder)
    .then((index) => { cache = { key, index, at: Date.now() }; })
    .finally(() => { scanning = null; });
  await scanning;
  return cache.index;
}

// Trả về { name, twin } của thư mục chứa ảnh gốc, hoặc null nếu không thấy hay có ở nhiều nơi.
// twin: cùng thư mục còn ảnh trùng tên khác đuôi (a.png và a.jpg).
async function findSourceFolder(name, outputFolder) {
  const search = (async () => {
    if (!await chrome.extension.isAllowedFileSchemeAccess()) return null;
    const root = await downloadRoot();
    if (!root) return null;
    // Danh sách cũ quá 1 phút có thể sai vì ảnh đã được chuyển chỗ.
    const stale = !cache || Date.now() - cache.at > 60000;
    let index = await getIndex(root, outputFolder, stale);
    if (!index.has(name)) index = await getIndex(root, outputFolder, true);
    const found = index.get(name);
    if (found?.size !== 1) return null;
    const [path, folder] = [...found][0];
    const stem = name.replace(SOURCE_EXT, '');
    const twin = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif', 'heic', 'heif']
      .some((ext) => `${stem}_${ext}` !== name && index.get(`${stem}_${ext}`)?.has(path));
    return { name: folder, twin };
  })();
  const timeout = new Promise((resolve) => setTimeout(resolve, SEARCH_MS, null));
  return Promise.race([search, timeout]).catch((e) => { console.warn('Không dò được thư mục ảnh gốc:', e); return null; });
}
