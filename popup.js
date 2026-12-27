const $ = (id) => document.getElementById(id);

function showExample() {
  $('example').textContent = 'Ví dụ: ' +
    targetPath('bg_replace_1080x1920_1234567890123456789_1_jpg_ab12.png', $('folder').value);
}
function showLog(log = []) {
  $('count').textContent = log.length ? `Đã xếp gần đây (${log.length})` : 'Chưa tải ảnh nào';
  $('clear').hidden = !log.length;
  $('log').replaceChildren(...log.map(({ path }) => {
    const li = document.createElement('li');
    li.textContent = path;
    return li;
  }));
}

chrome.storage.local.get({ ...DEFAULTS, log: [] }).then((s) => {
  $('enabled').checked = s.enabled;
  $('overwrite').checked = s.overwrite;
  $('folder').value = s.folder;
  showExample();
  showLog(s.log);
});
for (const key of ['enabled', 'overwrite']) {
  $(key).addEventListener('change', (e) => chrome.storage.local.set({ [key]: e.target.checked }));
}
$('folder').addEventListener('input', () => {
  showExample();
  chrome.storage.local.set({ folder: cleanFolder($('folder').value) });
});
$('clear').addEventListener('click', () => chrome.storage.local.set({ log: [] }));
chrome.storage.onChanged.addListener((c) => { if (c.log) showLog(c.log.newValue); });

function showUpdate(latest) {
  $('update').hidden = !latest;
  $('update').textContent = `Có bản mới ${latest}: bấm để cập nhật`;
}
$('version').textContent = `Phiên bản ${chrome.runtime.getManifest().version}`;
$('update').addEventListener('click', () => chrome.tabs.create({ url: 'update.html' }));
$('check').addEventListener('click', async () => {
  $('check').textContent = 'Đang kiểm tra...';
  try {
    const latest = await checkForUpdate();
    showUpdate(latest);
    $('check').textContent = latest ? 'Có bản mới' : 'Đang là bản mới nhất';
  } catch (e) {
    $('check').textContent = `Không kiểm tra được: ${e.message}`;
  }
});
chrome.storage.local.get('latest').then(({ latest }) =>
  showUpdate(latest && isNewer(latest, chrome.runtime.getManifest().version) ? latest : null));
