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

chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  // Không phải ảnh của công cụ: để trình duyệt tải bình thường.
  if (!targetPath(item.filename, DEFAULTS.folder)) return false;
  chrome.storage.local.get(DEFAULTS).then(async (s) => {
    if (!s.enabled) return suggest();
    const source = await findSourceFolder(sourceName(item.filename), cleanFolder(s.folder));
    const filename = targetPath(item.filename, s.folder, source?.name);
    saved.set(item.id, filename);
    // Không ghi đè khi hai ảnh gốc khác nhau có thể ra cùng một tên.
    const canOverwrite = s.overwrite && !source?.twin && !filename.includes(`/${UNKNOWN_FOLDER}/`);
    suggest({ filename, conflictAction: canOverwrite ? 'overwrite' : 'uniquify' });
    addLog(filename);
  }).catch((e) => { console.error(e); suggest(); });
  return true; // gọi suggest() sau
});
