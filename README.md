# JobFit

A free, privacy-first resume-to-job analyzer. Upload a resume PDF, paste a job description, and JobFit shows which **required** and **preferred** criteria the resume has evidence for. Each criterion gets a status, reasons, and quoted resume lines.

Everything runs in your browser. There's no backend, account, database, analytics, or paid API.

## What it does

1. **Extracts PDF text locally** with a vendored copy of PDF.js (`vendor/pdfjs/`). The extracted text appears in an editable box, so you can fix extraction mistakes or paste text for scanned PDFs.
2. **Finds the job criteria.** It reads headings such as *Requirements*, *Qualifications*, *Preferred*, *Nice to have*, and *Bonus*. It ignores *Responsibilities*, *Benefits*, and *About us*. A line containing "is a plus", "preferred", or similar is treated as preferred. Postings with no headings fall back to recognised terms, labeled *priority assumed*.
3. **Matches deterministically** using a curated dictionary (`js/synonyms.js`):

   * exact terms and listed synonyms (e.g. Postgres = PostgreSQL, k8s = Kubernetes)
   * any-of groups ("Python or R", "Tableau/Power BI")
   * degree level and field ("Bachelor's in CS or related field")
   * explicit "N years" statements
   * key-word overlap for general criteria
4. **Optional semantic suggestions** come from a small pretrained embedding model (`Xenova/all-MiniLM-L6-v2`, about 23 MB, quantized) running on-device through Transformers.js.
5. **Validates and assigns a status:**

|Status|Meaning|
|-|-|
|**Strong**|Every check confirmed by an exact term, a listed synonym, an explicit degree, or an explicit years statement.|
|**Partial**|Some checks confirmed and others not (e.g. the skill is present but years aren't stated).|
|**Review**|Nothing confirmed, but a person should judge something: a *related* (non-equivalent) tool, hedged wording ("familiar with", "learning", Interests section), dated roles without a years statement, a degree in progress, a "related field" call, or a semantic suggestion.|
|**Missing**|No evidence found.|

### Guardrails (by design)

* **Coverage, not scores.** The metrics count strong and partial criteria for required and preferred items separately. They are not a hireability or ATS score.
* **No inference.** Related tools never count as a match. Docker doesn't satisfy Kubernetes, and PostgreSQL doesn't satisfy a plain "SQL" requirement (it goes to Review). AWS usage never implies an AWS certification. Tenure is never calculated from employment dates.
* **The model only suggests.** It runs only for general criteria (soft skills, duties). It can raise Missing to Review. It can never produce Strong or Partial, and it is never used for named tools, certifications, degrees, or years.
* **Nothing is generated.** JobFit only quotes lines from the resume. It doesn't rewrite or invent achievements.

### Fallbacks

* **Scanned or odd PDFs:** paste the text into the resume box. JobFit warns when very little text is extracted.
* **Rule-only mode:** untick *Semantic matching*. Rule-only is also used automatically if the model can't load (offline, blocked CDN, or a 90 s timeout).

## Privacy

Resume and job text never leave the page. Network requests:

|Request|When|Contains your data?|
|-|-|-|
|The site's own files (HTML, JS, PDF.js)|Page load / PDF upload|No|
|`cdn.jsdelivr.net` (Transformers.js 3.8.1 + ONNX runtime)|Only if semantic matching is on|No|
|`huggingface.co` (model weights, cached afterwards)|Only if semantic matching is on|No|

You can check this in DevTools → Network. If you want zero third-party requests, turn semantic matching off or self-host the model (below).

## Project layout

```
index.html            UI
styles.css            black/white responsive styles (follows system dark mode)
js/jobfit.bundle.js   built file loaded by index.html (do not edit; npm run build)
js/app.js             UI wiring
js/samples.js         generated from samples/\*.txt
start-windows.bat, start-mac-linux.sh  one-click local server
js/engine.js          parsing, matching, validation (pure module; runs in Node)
js/synonyms.js        term dictionary + "related" (non-equivalent) map
js/pdf.js             local PDF text extraction
js/embed.js           optional Transformers.js embeddings
vendor/pdfjs/         PDF.js 6.2.108 (Apache-2.0) incl. standard fonts and CMaps
samples/              synthetic resume (.txt + .pdf) and job posting
tests/engine.test.mjs unit tests (Node built-in runner)
tests/e2e.py          browser test (Playwright + Chromium)
tools/make\_sample\_pdf.py  regenerates the sample PDF (reportlab)
```

### Editing the code

`index.html` loads `js/jobfit.bundle.js`, a single classic script built from the `js/\*.js` modules, so it also runs from `file://`. After changing anything in `js/` or `samples/\*.txt`, rebuild:

```bash
npm install      # once; installs esbuild (dev only, not shipped)
npm run build    # regenerates js/samples.js and js/jobfit.bundle.js
```

## Tests

```bash
node --test tests/\*.test.mjs   # 15 engine tests, Node 18+
python3 tests/e2e.py           # needs: pip install playwright \&\& playwright install chromium
```

The e2e test serves the parent folder so the app runs at `/jobfit/`, just like GitHub Pages. It uploads the sample PDF, checks extraction, runs rule-only and semantic analysis, checks the filters, Clear, Load sample, and the mobile width. It then opens `index.html` via `file://` and checks analysis plus PDF upload there. For the PDF step it serves jsDelivr requests from `vendor/pdfjs/`; add `--offline-cdn` to instead check the friendly error when the CDN is unreachable.

## Extending the dictionary

Add entries to `TERMS` in `js/synonyms.js`. Only add **true synonyms** as aliases. Anything merely similar goes in `RELATED`, which produces Review instead of a match. Put ambiguous short tokens (like `R` or `JS`) in `cs` so they match case-sensitively. Then add a test.

## Limitations

* **Dictionary-bound.** Tools and terms missing from `synonyms.js` are only checked by key-word overlap (or the model, for general criteria). Niche or new tools can show as Missing or Partial even when they're present under another name.
* **Heading detection is heuristic.** Unusual postings (one paragraph, tables, criteria spread through prose) can be misclassified. Check the priority column; *priority assumed* marks guesses.
* **PDF extraction:** multi-column layouts can interleave lines, and scanned PDFs have no text layer (there's no OCR). Use the editable text box.
* **Years** count only when stated explicitly and linked to the criterion's skill or topic. Dated roles go to Review.
* **Negation isn't understood** ("no experience with X" still counts as mentioning X). Hedged wording is caught only for listed phrases.
* **English only.** Wording overlap uses simple stemming. Other languages work only through exact terms.
* **Semantic similarity is approximate.** The 0.55 threshold is a judgment call. Suggestions are labeled with their score and always land in Review.
* **The semantic path depends on the jsDelivr and Hugging Face CDNs** unless you self-host. The first load downloads about 23 MB plus the WASM runtime.
* **Opened as `file://`:** PDF reading needs internet (PDF.js comes from jsDelivr) and runs on the main thread. Semantic matching from `file://` hasn't been verified. Use the start scripts or GitHub Pages for the full experience.
* **This is a coverage aid, not advice.** It doesn't predict hiring outcomes.

## License

MIT for JobFit code. PDF.js is Apache-2.0 (`vendor/pdfjs/LICENSE`). The bundled fonts keep their own licenses (`vendor/pdfjs/standard\_fonts/LICENSE\_\*`). Samples are synthetic and describe no real person or company.

