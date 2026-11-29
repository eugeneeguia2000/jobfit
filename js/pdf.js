// PDF text extraction in the browser. The file is read locally and never uploaded.
//
// Served over http(s) (GitHub Pages, local server): uses the vendored PDF.js in vendor/pdfjs/.
// Opened as file:// (double-clicked index.html): browsers block loading local module files,
// so PDF.js code is fetched from jsDelivr instead. Only library code is downloaded; the PDF stays on the device.

const IS_FILE = typeof location !== 'undefined' && location.protocol === 'file:';
const CDN_BASE = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/';

function assetBase() {
  return IS_FILE ? CDN_BASE + 'build/' : new URL('vendor/pdfjs/', document.baseURI).href;
}
function dataBase() {
  return IS_FILE ? CDN_BASE : new URL('vendor/pdfjs/', document.baseURI).href;
}

let pdfjsPromise = null;

function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const base = assetBase();
      const libUrl = base + 'pdf.min.mjs';
      const workerUrl = base + 'pdf.worker.min.mjs';
      const pdfjs = await import(/* webpackIgnore: true */ libUrl);
      if (IS_FILE) {
        // file:// pages cannot start module workers (cross-origin or blob:), so load the worker
        // code into the page; PDF.js then parses on the main thread. Fine for resume-sized PDFs.
        globalThis.pdfjsWorker = await import(/* webpackIgnore: true */ workerUrl);
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      } else {
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      }
      return pdfjs;
    })();
    pdfjsPromise.catch(() => { pdfjsPromise = null; });
  }
  return pdfjsPromise;
}

export function pdfSourceNote() {
  return IS_FILE ? 'Opened as a local file: PDF.js is loaded from jsDelivr (needs internet). Your PDF stays on this device.' : '';
}

/** Rebuild lines from positioned text items. */
export function itemsToText(items) {
  let out = '';
  let lastY = null;
  let lastEnd = null;
  for (const it of items) {
    if (typeof it.str !== 'string') continue;
    const x = it.transform ? it.transform[4] : 0;
    const y = it.transform ? it.transform[5] : 0;
    const h = Math.abs(it.transform ? it.transform[3] : 10) || 10;
    if (lastY !== null && Math.abs(y - lastY) > h * 0.5) {
      out = out.replace(/[ ]+$/, '') + '\n';
      lastEnd = null;
    } else if (lastEnd !== null && x - lastEnd > h * 0.15 && !/\s$/.test(out) && !/^\s/.test(it.str)) {
      out += ' ';
    }
    out += it.str;
    if (it.str.length) { lastY = y; lastEnd = x + (it.width || 0); }
    if (it.hasEOL) { out = out.replace(/[ ]+$/, '') + '\n'; lastEnd = null; }
  }
  return out;
}

/**
 * Extract text from a PDF File/Blob entirely in the browser.
 * @returns {Promise<{text: string, pages: number}>}
 */
export async function extractPdfText(file, { maxPages = 15 } = {}) {
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const base = dataBase();
  const task = pdfjs.getDocument({
    data,
    isEvalSupported: false,
    disableFontFace: true,
    standardFontDataUrl: base + 'standard_fonts/',
    cMapUrl: base + 'cmaps/',
    cMapPacked: true,
  });
  const doc = await task.promise;
  const pages = Math.min(doc.numPages, maxPages);
  const parts = [];
  for (let p = 1; p <= pages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    parts.push(itemsToText(content.items));
    page.cleanup();
  }
  await task.destroy();
  const text = parts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  return { text, pages: doc.numPages };
}
