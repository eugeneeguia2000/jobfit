import { analyze } from './engine.js';
import { extractPdfText, pdfSourceNote } from './pdf.js';
import { SAMPLE_RESUME, SAMPLE_JOB } from './samples.js';
import { loadEmbedder } from './embed.js';

const $ = (id) => document.getElementById(id);
const els = {
  pdf: $('pdf'), drop: $('drop'), pdfName: $('pdfName'), resume: $('resume'), jd: $('jd'),
  semantic: $('semantic'), analyze: $('analyze'), sample: $('sample'), clear: $('clear'),
  status: $('status'), results: $('results'), summary: $('summary'), warnings: $('warnings'), list: $('list'),
};
let lastResult = null;
let filter = 'all';
let busy = false;

function setStatus(msg, isError = false) {
  els.status.textContent = msg;
  els.status.classList.toggle('is-error', isError);
}

function setBusy(on) {
  busy = on;
  for (const b of [els.analyze, els.sample, els.clear]) b.disabled = on;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- PDF ----------

async function handlePdf(file) {
  if (!file) return;
  if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) { setStatus('That file is not a PDF. Paste the resume text instead.', true); return; }
  if (file.size > 10 * 1024 * 1024) { setStatus('PDF is larger than 10 MB. Paste the resume text instead.', true); return; }
  els.pdfName.textContent = file.name;
  setStatus('Extracting text from PDF on this device…');
  try {
    const { text, pages } = await extractPdfText(file);
    els.resume.value = text;
    if (text.replace(/\s/g, '').length < 150) {
      setStatus(`Extracted very little text from ${pages} page(s). This may be a scanned PDF; paste the text instead.`, true);
    } else {
      setStatus(`Extracted text from ${pages} page(s). Check it below, then analyze.`);
    }
  } catch (e) {
    console.error(e);
    setStatus(pdfSourceNote()
      ? 'Could not load the PDF reader. When index.html is opened directly it needs internet; or run start-windows.bat / start-mac-linux.sh. You can also paste the resume text.'
      : 'Could not read this PDF (it may be encrypted or damaged). Paste the resume text instead.', true);
  }
}

els.pdf.addEventListener('change', () => handlePdf(els.pdf.files[0]));
['dragenter', 'dragover'].forEach((t) => els.drop.addEventListener(t, (e) => { e.preventDefault(); els.drop.classList.add('is-over'); }));
['dragleave', 'drop'].forEach((t) => els.drop.addEventListener(t, (e) => { e.preventDefault(); els.drop.classList.remove('is-over'); }));
els.drop.addEventListener('drop', (e) => handlePdf(e.dataTransfer.files[0]));
// Stop the browser from opening a PDF dropped slightly outside the zone.
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());

// ---------- actions ----------

els.sample.addEventListener('click', () => {
  els.resume.value = SAMPLE_RESUME;
  els.jd.value = SAMPLE_JOB;
  els.pdfName.textContent = 'Sample loaded (synthetic data)';
  setStatus('Synthetic sample loaded. Press Analyze.');
});

if (pdfSourceNote()) {
  els.pdfName.textContent = pdfSourceNote();
}

els.clear.addEventListener('click', () => {
  els.resume.value = '';
  els.jd.value = '';
  els.pdf.value = '';
  els.pdfName.textContent = pdfSourceNote() || 'Text is extracted locally with PDF.js';
  els.results.hidden = true;
  lastResult = null;
  setStatus('Cleared.');
});

els.analyze.addEventListener('click', run);

async function run() {
  if (busy) return;
  const resume = els.resume.value.trim();
  const jd = els.jd.value.trim();
  if (!resume) { setStatus('Add a resume first: choose a PDF or paste the text.', true); els.resume.focus(); return; }
  if (!jd) { setStatus('Paste a job description first.', true); els.jd.focus(); return; }

  setBusy(true);
  let embed = null;
  let modelNote = '';
  try {
    if (els.semantic.checked) {
      setStatus('Loading semantic model (first time only; it is cached by your browser)…');
      try {
        embed = await withTimeout(loadEmbedder(onProgress), 90000);
      } catch (e) {
        console.warn('Semantic model unavailable:', e);
        modelNote = 'Semantic model could not load (offline or blocked), so this is a rule-only analysis.';
      }
    }
    setStatus('Analyzing…');
    lastResult = await analyze(resume, jd, { embed });
    if (modelNote) lastResult.warnings.unshift(modelNote);
    render(lastResult);
    const s = lastResult.summary.required;
    setStatus(`Done. ${lastResult.results.length} criteria checked (${lastResult.mode}). Required: ${s.strong}/${s.total} strong.`);
    els.results.hidden = false;
    els.results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    console.error(e);
    setStatus('Something went wrong during analysis: ' + (e.message || e), true);
  } finally {
    setBusy(false);
  }
}

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

function onProgress(p) {
  if (p && p.status === 'progress' && p.file && typeof p.progress === 'number') {
    setStatus(`Downloading model file ${p.file.split('/').pop()}: ${Math.round(p.progress)}%`);
  }
}

// ---------- rendering ----------

const ORDER = ['Strong', 'Partial', 'Review', 'Missing'];

function coverageBlock(title, s) {
  if (!s.total) return `<div class="cov"><h3>${title}</h3><p class="empty">No ${title.toLowerCase()} criteria found in the posting.</p></div>`;
  const segs = ORDER.map((k) => {
    const n = s[k.toLowerCase()];
    return n ? `<span class="seg-${k}" style="width:${(n / s.total) * 100}%" title="${k}: ${n}"></span>` : '';
  }).join('');
  return `<div class="cov">
    <h3>${title} coverage</h3>
    <div class="cov-big">${s.strong} / ${s.total} <small>strong (${s.strongPct}%) · ${s.strong + s.partial} with some evidence</small></div>
    <div class="bar" role="img" aria-label="${ORDER.map((k) => `${k} ${s[k.toLowerCase()]}`).join(', ')}">${segs}</div>
    <ul class="counts">${ORDER.map((k) => `<li><i class="seg-${k}"></i>${k} ${s[k.toLowerCase()]}</li>`).join('')}</ul>
  </div>`;
}

function render(res) {
  els.summary.innerHTML = coverageBlock('Required', res.summary.required) + coverageBlock('Preferred', res.summary.preferred) +
    `<p class="mode">Mode: ${res.mode === 'semantic' ? 'rules + on-device semantic suggestions' : 'rule-only'} · ${res.stats.resumeLines} resume lines scanned</p>`;
  els.warnings.innerHTML = res.warnings.map((w) => `<p class="warn">${esc(w)}</p>`).join('');
  renderList();
}

function renderList() {
  if (!lastResult) return;
  const html = [];
  for (const pr of ['required', 'preferred']) {
    const items = lastResult.results.filter((r) => r.priority === pr && (filter === 'all' || r.status === filter));
    html.push(`<h3 class="group-title">${pr === 'required' ? 'Required' : 'Preferred'}</h3>`);
    if (!items.length) { html.push('<p class="empty">Nothing to show.</p>'); continue; }
    items.sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
    for (const r of items) {
      html.push(`<article class="item">
        <span class="badge badge-${r.status}">${r.status}</span>
        <div>
          <p class="item-text">${esc(r.text)}${r.assumedPriority ? '<span class="item-meta">priority assumed</span>' : ''}</p>
          <ul class="reasons">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          ${r.evidence.length ? `<ul class="evidence">${r.evidence.map((e) =>
            `<li><span class="via">${esc(e.via)}${e.score ? ' ' + e.score : ''}</span>“${esc(e.line)}”</li>`).join('')}</ul>` : ''}
        </div>
      </article>`);
    }
  }
  els.list.innerHTML = html.join('');
}

document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
  filter = c.dataset.filter;
  document.querySelectorAll('.chip').forEach((x) => x.classList.toggle('is-on', x === c));
  renderList();
}));

els.jd.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); });
