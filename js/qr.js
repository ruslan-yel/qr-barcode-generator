// Thin wrapper around qrcode-generator (lib/qrcode-generator.js) that mirrors
// the notebook's qrcode.QRCode(...).get_matrix() — returns a square boolean
// matrix where true = dark module.

function getQrMatrix(text) {
  // typeNumber 0 lets the library auto-pick the smallest version that fits,
  // same as qrcode.QRCode(fit=True) in the notebook.
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();

  const n = qr.getModuleCount();
  const matrix = [];
  for (let row = 0; row < n; row++) {
    const rowValues = [];
    for (let col = 0; col < n; col++) {
      rowValues.push(qr.isDark(row, col));
    }
    matrix.push(rowValues);
  }
  return matrix;
}

window.getQrMatrix = getQrMatrix;
