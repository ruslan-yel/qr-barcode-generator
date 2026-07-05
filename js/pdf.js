// Builds print-ready vector PDFs matching the notebooks' output: pure CMYK
// black (0/0/0/100) codes, with an optional CMYK white (0/0/0/0) background
// fill in place of the notebooks' default transparency.

const MM_TO_PT = 72 / 25.4;

const BARCODE_SPEC = {
  barHeightMm: 15,
  barWidthMm: 0.3, // width of the narrowest bar/space unit
};

const QR_SPEC = {
  defaultSizeMm: 42.5, // intrinsic code size used when no manual size is given
};

// White background: constant margin on every side, so the frame is the same
// thickness on all four edges regardless of the code's aspect ratio (a wide,
// short barcode and a square QR code both get an even, matching frame).
const FRAME_MARGIN_MM = 3.75;

function drawBackgroundIfNeeded(page, widthPt, heightPt, whiteBackground) {
  if (!whiteBackground) return;
  page.drawRectangle({
    x: 0,
    y: 0,
    width: widthPt,
    height: heightPt,
    color: PDFLib.cmyk(0, 0, 0, 0),
  });
}

async function buildBarcodePdf(code, whiteBackground, heightMm, widthMm) {
  const widths = Code128.encode(code);
  const totalUnits = widths.reduce((a, b) => a + b, 0);
  const margin = FRAME_MARGIN_MM * MM_TO_PT;

  // Height/width, manual or default, always mean the code's own size when
  // transparent (there's no artboard to speak of, just the ink itself), or
  // the artboard size when there's a white background — in which case the
  // code shrinks by the fixed margin so it fits inside that artboard.
  let barHeight;
  if (heightMm) {
    barHeight = whiteBackground ? heightMm * MM_TO_PT - 2 * margin : heightMm * MM_TO_PT;
  } else {
    barHeight = BARCODE_SPEC.barHeightMm * MM_TO_PT;
  }
  const pageH = whiteBackground ? barHeight + 2 * margin : barHeight;

  let unitWidth;
  if (widthMm) {
    // Bar thickness adapts to the code's length so any code fits that width
    // (dense bars for long codes).
    const targetWidth = whiteBackground ? widthMm * MM_TO_PT - 2 * margin : widthMm * MM_TO_PT;
    unitWidth = targetWidth / totalUnits;
  } else {
    unitWidth = BARCODE_SPEC.barWidthMm * MM_TO_PT;
  }
  const barcodeWidth = totalUnits * unitWidth;
  const pageW = whiteBackground ? barcodeWidth + 2 * margin : barcodeWidth;

  const originX = (pageW - barcodeWidth) / 2;
  const originY = (pageH - barHeight) / 2;

  const doc = await PDFLib.PDFDocument.create();
  const page = doc.addPage([pageW, pageH]);

  drawBackgroundIfNeeded(page, pageW, pageH, whiteBackground);

  let x = originX;
  let isBar = true;
  for (const units of widths) {
    const w = units * unitWidth;
    if (isBar) {
      page.drawRectangle({
        x,
        y: originY,
        width: w,
        height: barHeight,
        color: PDFLib.cmyk(0, 0, 0, 1),
      });
    }
    x += w;
    isBar = !isBar;
  }

  return doc.save();
}

async function buildQrPdf(code, whiteBackground, sizeMm) {
  const matrix = getQrMatrix(code);
  const n = matrix.length;
  const margin = FRAME_MARGIN_MM * MM_TO_PT;

  // Manual or default size always means the code's own size when transparent,
  // or the artboard size when there's a white background — in which case the
  // code shrinks by the fixed margin so it fits inside that artboard.
  let qrSize;
  if (sizeMm) {
    qrSize = whiteBackground ? sizeMm * MM_TO_PT - 2 * margin : sizeMm * MM_TO_PT;
  } else {
    qrSize = QR_SPEC.defaultSizeMm * MM_TO_PT;
  }
  const pageSize = whiteBackground ? qrSize + 2 * margin : qrSize;

  const pageW = pageSize;
  const pageH = pageSize;
  const moduleSize = qrSize / n;
  const originX = (pageW - qrSize) / 2;
  const originY = (pageH - qrSize) / 2;

  const doc = await PDFLib.PDFDocument.create();
  const page = doc.addPage([pageW, pageH]);

  drawBackgroundIfNeeded(page, pageW, pageH, whiteBackground);

  const black = PDFLib.cmyk(0, 0, 0, 1);
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (!matrix[row][col]) continue;
      const x = originX + col * moduleSize;
      // PDF y-axis is bottom-up, so flip the row like the notebook does.
      const y = originY + (n - 1 - row) * moduleSize;
      page.drawRectangle({ x, y, width: moduleSize, height: moduleSize, color: black });
    }
  }

  return doc.save();
}

window.buildBarcodePdf = buildBarcodePdf;
window.buildQrPdf = buildQrPdf;
