// Đọc và ghi file ZIP đơn giản (không hỗ trợ ZIP64 và ZIP có mật khẩu: báo lỗi để giữ file gốc).
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function readZip(blob) {
  const buf = await blob.arrayBuffer();
  const view = new DataView(buf);
  let end = buf.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('không phải file ZIP');
  const count = view.getUint16(end + 10, true);
  let p = view.getUint32(end + 16, true);
  if (count === 0xffff || p === 0xffffffff) throw new Error('chưa hỗ trợ ZIP64');
  const files = [];
  for (let i = 0; i < count; i++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP bị hỏng');
    const flags = view.getUint16(p + 8, true), method = view.getUint16(p + 10, true);
    const time = view.getUint32(p + 12, true), crc = view.getUint32(p + 16, true);
    const size = view.getUint32(p + 20, true), nameSize = view.getUint16(p + 28, true);
    const local = view.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nameSize));
    if (flags & 1 || (method !== 0 && method !== 8)) throw new Error('kiểu ZIP chưa hỗ trợ');
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    let data = new Uint8Array(buf, start, size);
    if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (crc32(data) !== crc) throw new Error('ZIP bị hỏng');
    files.push({ name, time, data });
    p += 46 + nameSize + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return files;
}

// Ghi không nén, vì ảnh JPG và PNG vốn đã nén sẵn.
function writeZip(files) {
  const parts = [], central = [];
  let offset = 0, centralSize = 0;
  for (const { name, time, data } of files) {
    const nameBytes = new TextEncoder().encode(name), crc = crc32(data);
    const common = (v, at) => {
      v.setUint16(at, 20, true);
      v.setUint16(at + 2, 0x800, true); // tên file dạng UTF-8
      v.setUint32(at + 6, time, true);
      v.setUint32(at + 10, crc, true);
      v.setUint32(at + 14, data.length, true);
      v.setUint32(at + 18, data.length, true);
      v.setUint16(at + 22, nameBytes.length, true);
    };
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    common(head, 4);
    parts.push(head, nameBytes, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    common(entry, 6);
    entry.setUint32(42, offset, true);
    central.push(entry, nameBytes);
    offset += 30 + nameBytes.length + data.length;
    centralSize += 46 + nameBytes.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}
