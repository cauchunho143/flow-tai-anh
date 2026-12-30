// Cầu nối cho logo-page.js: đưa cài đặt vào trang, và nhờ phần nền đọc hộ ảnh mà trang không được phép đọc.
{
  const LOGO_DEFAULTS = { logoDown: true, logoUp: true };
  const show = (s) => {
    const root = document.documentElement;
    if (!root) return;
    root.dataset.xlgDown = s.logoDown ? '1' : '0';
    root.dataset.xlgUp = s.logoUp ? '1' : '0';
  };
  const refresh = () => chrome.storage.local.get(LOGO_DEFAULTS).then(show).catch(() => {});
  refresh();
  chrome.storage.onChanged.addListener((c) => { if (c.logoDown || c.logoUp) refresh(); });

  window.addEventListener('message', async (event) => {
    const { xlgRead: id, url } = event.data || {};
    if (event.source !== window || !id || typeof url !== 'string') return;
    // Bản cũ còn sót lại trong trang sau khi cập nhật: để bản mới trả lời.
    if (!chrome.runtime?.id) return;
    try {
      const r = await chrome.runtime.sendMessage({ read: url });
      if (!r?.base64) throw new Error(r?.error || 'không đọc được ảnh');
      const bytes = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
      window.postMessage({ xlgReply: id, blob: new Blob([bytes], { type: r.type }) }, location.origin);
    } catch (e) {
      window.postMessage({ xlgReply: id, error: String(e?.message || e) }, location.origin);
    }
  });
}
