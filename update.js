const $ = (id) => document.getElementById(id);
const current = chrome.runtime.getManifest().version;
$('zip').href = `${REPO_PAGE}/archive/refs/heads/main.zip`;

function status(text, isError = false) {
  $('status').textContent = text;
  $('status').className = isError ? 'error' : '';
}

// Nhớ thư mục extension để lần sau không phải chọn lại.
function db(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('update', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('kv');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      try {
        const req = run(open.result.transaction('kv', mode).objectStore('kv'));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (e) { reject(e); }
    };
  });
}

async function writeFile(dir, name, data) {
  const out = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await out.write(data);
  await out.close();
}

// Ghi một file tạm rồi đọc lại qua extension: chỉ khớp khi đúng là thư mục đang chạy.
async function isOwnFolder(dir) {
  try {
    const m = JSON.parse(await (await (await dir.getFileHandle('manifest.json')).getFile()).text());
    if (m.name !== chrome.runtime.getManifest().name) return false;
  } catch { return false; }
  const name = `kiem-tra-${crypto.randomUUID()}.txt`;
  await writeFile(dir, name, name);
  try {
    return await (await fetch(chrome.runtime.getURL(name))).text() === name;
  } catch { return false; } finally { await dir.removeEntry(name); }
}

async function chooseFolder() {
  let dir = await db('readonly', (s) => s.get('dir')).catch(() => null);
  if (dir) {
    try {
      if (await dir.requestPermission({ mode: 'readwrite' }) !== 'granted') {
        throw new Error('Bạn chưa cho phép chỉnh sửa thư mục extension.');
      }
      if (await isOwnFolder(dir)) return dir;
    } catch (e) {
      if (e.name !== 'NotFoundError') throw e; // thư mục đã bị chuyển đi: chọn lại
    }
  }
  dir = await showDirectoryPicker({ id: 'extension', mode: 'readwrite' });
  if (!await isOwnFolder(dir)) {
    throw new Error(`"${dir.name}" không phải thư mục extension đang chạy. Bấm Cập nhật và chọn lại.`);
  }
  await db('readwrite', (s) => s.put(dir, 'dir')).catch(console.warn);
  return dir;
}

async function downloadRelease() {
  // Lấy theo đúng một commit để các file luôn cùng một phiên bản.
  const { sha } = await (await get(`${API}/repos/${REPO}/commits/main`)).json();
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('GitHub trả về dữ liệu lạ.');
  const base = `${RAW}/${REPO}/${sha}`;
  const names = await (await get(`${base}/files.json`)).json();
  if (!Array.isArray(names) || !names.every((n) => /^[A-Za-z0-9][\w.-]*$/.test(n))) {
    throw new Error('Danh sách file của bản mới không hợp lệ.');
  }
  const files = new Map(await Promise.all(
    names.map(async (n) => [n, await (await get(`${base}/${n}`)).arrayBuffer()])));
  const manifest = JSON.parse(new TextDecoder().decode(files.get('manifest.json')));
  if (!isNewer(manifest.version, current)) throw new Error('GitHub chưa có bản mới hơn. Thử lại sau vài phút.');
  return { files, version: manifest.version };
}

$('go').addEventListener('click', async () => {
  $('go').disabled = true;
  try {
    const dir = await chooseFolder();
    status('Đang tải bản mới...');
    const { files, version } = await downloadRelease();
    status(`Đang cài bản ${version}...`);
    // manifest.json ghi sau cùng, để lỡ giữa chừng thì vẫn còn báo có bản mới.
    for (const [name, data] of files) if (name !== 'manifest.json') await writeFile(dir, name, data);
    await writeFile(dir, 'manifest.json', files.get('manifest.json'));
    await chrome.storage.local.set({ updating: true });
    chrome.runtime.reload();
  } catch (e) {
    status(e.name === 'AbortError' ? 'Bạn chưa chọn thư mục extension.' : `Chưa cập nhật được: ${e.message}`, true);
    $('go').disabled = false;
  }
});

if (location.search === '?done') {
  status(`Đã cập nhật xong lên bản ${current}. Hãy tải lại (F5) các trang Flow đang mở, rồi đóng trang này.`);
} else {
  checkForUpdate().then((latest) => {
    status(latest ? `Có bản mới ${latest}. Bạn đang dùng bản ${current}.` : `Bạn đang dùng bản mới nhất (${current}).`);
    $('go').hidden = $('hint').hidden = !latest;
  }).catch((e) => status(`Không kiểm tra được bản mới: ${e.message}`, true));
}
