// Kod QR generowany lokalnie (qrcode-generator, MIT).
import qrcode from '../vendor/qrcode/qrcode.mjs';

export function drawQR(canvas, text, { dark = '#311031', light = '#f6eaf8', margin = 2 } = {}) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const size = n + margin * 2;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = dark;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(c + margin, r + margin, 1, 1);
    }
  }
}
