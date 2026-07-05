const textInput = document.getElementById("codes-text");
const csvInput = document.getElementById("csv-file");
const csvFileName = document.getElementById("csv-filename");
const codeCount = document.getElementById("code-count");
const qrCheckbox = document.getElementById("gen-qr");
const barcodeCheckbox = document.getElementById("gen-barcode");
const bgToggle = document.getElementById("bg-toggle");
const generateBtn = document.getElementById("generate-btn");
const statusEl = document.getElementById("status");
const manualSizeToggle = document.getElementById("manual-size-toggle");
const manualSizePanel = document.getElementById("manual-size-panel");
const qrSizeInput = document.getElementById("qr-size");
const barcodeHeightInput = document.getElementById("barcode-height");
const barcodeWidthInput = document.getElementById("barcode-width");
const qrSizeRow = document.getElementById("qr-size-row");
const barcodeSizeRow = document.getElementById("barcode-size-row");

let csvCodes = [];

function sanitizeFilename(code) {
  return code.replace(/[\\/:*?"<>|]/g, "_");
}

function parseTextareaCodes() {
  return textInput.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function getCombinedCodes() {
  const textCodes = parseTextareaCodes();
  const combined = [...textCodes, ...csvCodes];
  const seen = new Set();
  const codes = [];
  let duplicates = 0;
  for (const code of combined) {
    if (seen.has(code)) {
      duplicates++;
    } else {
      seen.add(code);
      codes.push(code);
    }
  }
  return { codes, duplicates };
}

function updateCodeCount() {
  const n = getCombinedCodes().codes.length;
  codeCount.textContent = n === 1 ? "1 code detected" : `${n} codes detected`;
}

textInput.addEventListener("input", updateCodeCount);

csvInput.addEventListener("change", () => {
  const file = csvInput.files[0];
  if (!file) {
    csvCodes = [];
    csvFileName.textContent = "";
    updateCodeCount();
    return;
  }
  csvFileName.textContent = file.name;
  Papa.parse(file, {
    header: true,
    skipEmptyLines: true,
    complete: (results) => {
      const firstColumn = results.meta.fields ? results.meta.fields[0] : null;
      const rows = results.data;
      csvCodes = rows
        .map((row) => (firstColumn ? row[firstColumn] : ""))
        .map((v) => (v === undefined || v === null ? "" : String(v).trim()))
        .filter((v) => v.length > 0);
      updateCodeCount();
    },
  });
});

function enforceAtLeastOneChecked(other) {
  // Unchecking the last remaining checkbox swaps selection to the other type
  // instead of just snapping itself back on.
  if (!qrCheckbox.checked && !barcodeCheckbox.checked) {
    other.checked = true;
  }
}

function updateSizeRowsVisibility() {
  qrSizeRow.style.display = qrCheckbox.checked ? "" : "none";
  barcodeSizeRow.style.display = barcodeCheckbox.checked ? "" : "none";
}

qrCheckbox.addEventListener("change", () => {
  enforceAtLeastOneChecked(barcodeCheckbox);
  updateSizeRowsVisibility();
});
barcodeCheckbox.addEventListener("change", () => {
  enforceAtLeastOneChecked(qrCheckbox);
  updateSizeRowsVisibility();
});

manualSizeToggle.addEventListener("click", () => {
  const isManual = manualSizePanel.classList.toggle("visible");
  if (isManual) {
    manualSizeToggle.textContent = "Auto size";
  } else {
    qrSizeInput.value = "";
    barcodeHeightInput.value = "";
    barcodeWidthInput.value = "";
    manualSizeToggle.textContent = "Manual size";
  }
});

function parsePositiveNumber(input) {
  const value = parseFloat(input.value);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("status-error", isError);
}

async function generateAndDownload() {
  const { codes, duplicates } = getCombinedCodes();
  if (codes.length === 0) {
    setStatus("Enter at least one code or upload a CSV.", true);
    return;
  }

  const wantQr = qrCheckbox.checked;
  const wantBarcode = barcodeCheckbox.checked;
  const whiteBackground = bgToggle.checked;
  const bothTypes = wantQr && wantBarcode;

  const qrSizeMm = parsePositiveNumber(qrSizeInput);
  const barcodeHeightMm = parsePositiveNumber(barcodeHeightInput);
  const barcodeWidthMm = parsePositiveNumber(barcodeWidthInput);

  generateBtn.disabled = true;
  const zip = new JSZip();
  let qrSuccess = 0;
  let barcodeSuccess = 0;
  const failed = [];

  for (const code of codes) {
    const safeName = sanitizeFilename(code);
    if (wantQr) {
      try {
        const bytes = await buildQrPdf(code, whiteBackground, qrSizeMm);
        zip.file(bothTypes ? `QR-codes/${safeName}.pdf` : `${safeName}.pdf`, bytes);
        qrSuccess++;
      } catch (e) {
        console.error("QR failed for", code, e);
        failed.push(`${code} (QR)`);
      }
    }
    if (wantBarcode) {
      try {
        const bytes = await buildBarcodePdf(code, whiteBackground, barcodeHeightMm, barcodeWidthMm);
        zip.file(bothTypes ? `Barcodes/${safeName}.pdf` : `${safeName}.pdf`, bytes);
        barcodeSuccess++;
      } catch (e) {
        console.error("Barcode failed for", code, e);
        failed.push(`${code} (barcode)`);
      }
    }
    setStatus(`Generating... ${qrSuccess + barcodeSuccess + failed.length} of ${codes.length * (bothTypes ? 2 : 1)}`);
  }

  const success = qrSuccess + barcodeSuccess;
  if (success === 0) {
    setStatus("Nothing was generated — check the console for errors.", true);
    generateBtn.disabled = false;
    return;
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Codes.zip";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  const pluralize = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;
  const parts = [];
  if (wantQr) parts.push(pluralize(qrSuccess, "QR code", "QR codes"));
  if (wantBarcode) parts.push(pluralize(barcodeSuccess, "barcode", "barcodes"));

  let message = `${parts.join(" and ")} generated`;
  if (duplicates > 0) {
    message += `. ${pluralize(duplicates, "duplicate", "duplicates")} skipped`;
  }
  if (failed.length > 0) {
    const shown = failed.slice(0, 5).join(", ");
    const rest = failed.length > 5 ? ` and ${failed.length - 5} more` : "";
    message += `. Failed: ${shown}${rest}`;
  }

  setStatus(message, failed.length > 0);
  generateBtn.disabled = false;
}

generateBtn.addEventListener("click", generateAndDownload);

updateCodeCount();
updateSizeRowsVisibility();
