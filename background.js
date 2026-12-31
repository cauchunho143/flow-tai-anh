importScripts('naming.js', 'locate.js', 'release.js');

const quietCheck = () => checkForUpdate().catch((e) => console.warn('Không kiểm tra được bản mới:', e));
chrome.alarms.get('update').then((a) => {
  if (!a) chrome.alarms.create('update', { delayInMinutes: 1, periodInMinutes: 360 });
});
chrome.alarms.onAlarm.addListener(quietCheck);
chrome.runtime.onStartup.addListener(quietCheck);
// Trang Flow đang mở vẫn chạy bản cũ sau khi cài hay cập nhật: đưa bản mới vào để khỏi phải F5.
async function refreshOpenTabs() {
  for (const { matches, js, world } of chrome.runtime.getManifest().content_scripts) {
    for (const tab of await chrome.tabs.query({ url: matches })) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id }, files: js, world: world || 'ISOLATED', injectImmediately: true,
      }).catch((e) => console.warn('Không đưa được bản mới vào trang đang mở:', e));
    }
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  quietCheck();
  refreshOpenTabs();
  const { updating } = await chrome.storage.local.get('updating');
  if (!updating) return;
  await chrome.storage.local.remove('updating');
  chrome.tabs.create({ url: 'update.html?done' });
});

let logQueue = Promise.resolve();
function addLog(path) {
  logQueue = logQueue.then(async () => {
    const { log = [] } = await chrome.storage.local.get('log');
    await chrome.storage.local.set({ log: [{ path, at: Date.now() }, ...log].slice(0, 100) });
  }).catch(console.error);
}

// Tải xong thì biết chắc thư mục Download nằm ở đâu, nhớ lại để dò ảnh gốc.
const saved = new Map();
chrome.downloads.onChanged.addListener(async ({ id, state }) => {
  if (!saved.has(id) || !state || state.current === 'in_progress') return;
  const suffix = '/' + saved.get(id).split('/').slice(0, -1).join('/');
  saved.delete(id);
  const [item] = await chrome.downloads.search({ id });
  const dir = (item?.filename || '').replace(/[\\/][^\\/]*$/, '');
  if (state.current === 'complete' && dir.replace(/\\/g, '/').normalize('NFC').endsWith(suffix)) {
    await chrome.storage.local.set({ root: dir.normalize('NFC').slice(0, -suffix.length) });
  }
});

// Tên và nơi lưu cho một file; null nếu không phải ảnh của công cụ hoặc đã tắt đổi tên.
async function decideName(downloadName) {
  if (!targetPath(downloadName, DEFAULTS.folder)) return null;
  const s = await chrome.storage.local.get(DEFAULTS);
  if (!s.enabled) return null;
  const source = await findSourceFolder(sourceName(downloadName), cleanFolder(s.folder));
  const filename = targetPath(downloadName, s.folder, source?.name);
  // Không ghi đè khi hai ảnh gốc khác nhau có thể ra cùng một tên.
  const canOverwrite = s.overwrite && !source?.twin && !filename.includes(`/${UNKNOWN_FOLDER}/`);
  return { filename, conflictAction: canOverwrite ? 'overwrite' : 'uniquify' };
}

function remember(id, filename) {
  saved.set(id, filename);
  addLog(filename);
}

// Khi nhiều extension cùng nghe việc đặt tên, trình duyệt chỉ theo extension cài hoặc cập nhật sau cùng,
// kể cả khi extension đó không đặt tên gì (ví dụ TobyFlow): ảnh thành "tải xuống.jpeg".
const letters = (path) => path.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
async function lostName(id, wanted) {
  for (let i = 0; i < 50; i++) {
    const [item] = await chrome.downloads.search({ id });
    if (!item || item.state === 'interrupted') return false;
    if (item.state === 'complete') return !letters(item.filename).includes(letters(wanted.replace(/\.[^.]*$/, '')));
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

// Tự tải lại để thành extension cập nhật sau cùng. Không làm liên tục nếu cách này không có tác dụng.
const RECLAIM_MS = 60000;
let reloading = false;
async function reclaimNaming() {
  const { reclaimed = 0 } = await chrome.storage.local.get('reclaimed');
  if (Date.now() - reclaimed < RECLAIM_MS) return;
  reloading = true;
  await chrome.storage.local.set({ reclaimed: Date.now() });
  setTimeout(() => chrome.runtime.reload(), 200); // chờ gửi xong câu trả lời cho trang
}

// Ảnh do chính extension này tải (jpg.js gửi sang). Làm lần lượt để biết chắc tên nào của file nào.
let current = null;
let saveQueue = Promise.resolve();
async function saveImage(url, name) {
  if (reloading) throw new Error('extension đang tự tải lại');
  const tool = await decideName(name);
  const plain = cleanPart(String(name).split(/[\\/]/).pop()) || 'anh.jpg';
  const choice = tool || { filename: plain, conflictAction: 'uniquify' };
  let named;
  const waiting = new Promise((resolve) => { named = resolve; });
  current = { choice, isTool: !!tool, named };
  try {
    const id = await chrome.downloads.download({ url, saveAs: false, ...choice });
    await Promise.race([waiting, new Promise((resolve) => setTimeout(resolve, 5000))]);
    if (await lostName(id, choice.filename)) {
      await chrome.downloads.removeFile(id);
      await chrome.downloads.erase({ id });
      await reclaimNaming();
      throw new Error('extension khác làm mất tên ảnh');
    }
    if (tool) addLog(choice.filename);
  } finally {
    current = null;
  }
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || typeof msg?.saveImage !== 'string') return;
  const job = saveQueue.then(() => saveImage(msg.saveImage, msg.name));
  saveQueue = job.catch(() => {});
  job.then(() => reply({ ok: true }), (e) => reply({ error: String(e?.message || e) }));
  return true; // trả lời sau
});

// Phần xóa logo: chỉ đọc ảnh từ máy chủ ảnh của Google, theo yêu cầu của trang Flow / Gemini đang mở.
const IMAGE_HOSTS = /^https:\/\/([\w-]+\.)*(googleusercontent\.com|flow-content\.google)\//;

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || typeof msg?.read !== 'string') return;
  (async () => {
    if (!IMAGE_HOSTS.test(msg.read)) throw new Error('địa chỉ không được phép');
    const r = await fetch(msg.read, { credentials: 'include' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const type = r.headers.get('content-type') || '';
    if (!type.startsWith('image/')) throw new Error('không phải ảnh');
    const bytes = new Uint8Array(await r.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    reply({ base64: btoa(s), type });
  })().catch((e) => reply({ error: String(e?.message || e) }));
  return true; // trả lời sau
});

chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  if (item.byExtensionId === chrome.runtime.id) {
    if (!current) return false;
    const { choice, isTool, named } = current;
    suggest(choice);
    if (isTool) saved.set(item.id, choice.filename);
    named();
    return false;
  }
  // Không phải ảnh của công cụ: để trình duyệt tải bình thường.
  if (!targetPath(item.filename, DEFAULTS.folder)) return false;
  decideName(item.filename).then((choice) => {
    if (!choice) return suggest();
    suggest(choice);
    remember(item.id, choice.filename);
  }).catch((e) => { console.error(e); suggest(); });
  return true; // gọi suggest() sau
});