importScripts('naming.js', 'release.js');

const quietCheck = () => checkForUpdate().catch((e) => console.warn('Không kiểm tra được bản mới:', e));
chrome.alarms.get('update').then((a) => {
  if (!a) chrome.alarms.create('update', { delayInMinutes: 1, periodInMinutes: 360 });
});
chrome.alarms.onAlarm.addListener(quietCheck);
chrome.runtime.onStartup.addListener(quietCheck);
chrome.runtime.onInstalled.addListener(async () => {
  quietCheck();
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

chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  // Không phải ảnh của công cụ: để trình duyệt tải bình thường.
  if (!targetPath(item.filename, DEFAULTS.folder)) return false;
  chrome.storage.local.get(DEFAULTS).then((s) => {
    if (!s.enabled) return suggest();
    const filename = targetPath(item.filename, s.folder);
    // Tên như 03.jpg có thể trùng giữa nhiều sản phẩm, nên không bao giờ ghi đè nhóm này.
    const canOverwrite = s.overwrite && !filename.includes(`/${UNKNOWN_FOLDER}/`);
    suggest({ filename, conflictAction: canOverwrite ? 'overwrite' : 'uniquify' });
    addLog(filename);
  }).catch((e) => { console.error(e); suggest(); });
  return true; // gọi suggest() sau
});
