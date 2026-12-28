// Chạy chung môi trường với trang Flow. Flow tải ảnh bằng một link không gắn vào trang, nên jpg.js
// không nghe được lúc bấm. Ở đây gắn tạm link vào trang; không đổi gì khác.
{
  const watched = new WeakSet();

  function attach(link) {
    link.style.display = 'none';
    document.body.append(link);
    setTimeout(() => link.remove(), 60000);
  }

  // Flow gỡ link ngay sau khi bấm, còn TobyFlow lại bấm link đó lần nữa sau khi xử lý xong.
  function onClick(event) {
    if (this.isConnected || !document.body) return;
    event.preventDefault();
    attach(this);
    this.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }

  // Đặt ở HTMLAnchorElement để không đụng tới hàm click mà TobyFlow thay ở HTMLElement.
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute('download') && /^(blob|data):/.test(this.href) && document.body) {
      if (!watched.has(this)) {
        watched.add(this);
        this.addEventListener('click', onClick);
      }
      if (!this.isConnected && !this.parentNode) attach(this);
    }
    return HTMLElement.prototype.click.call(this);
  };
}
