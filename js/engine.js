// JobFit matching engine. Pure ES module: no DOM, no network. Runs in browsers and Node.
//
// Pipeline: normalize → parse job criteria → deterministic checks (exact / synonym /
// related / degree / years / wording overlap) → optional semantic suggestions → status.
//
// Design rule: the semantic (ML) step can only turn "Missing" into "Review" for
// general criteria (soft skills, duties). It can never produce Strong or Partial, and
// it is never used for named technologies, certifications, degrees or years.

import { TERMS, RELATED, TERM_BY_ID } from './synonyms.js';

export const SEMANTIC_THRESHOLD = 0.55;
const MAX_JD = 20000;
const MAX_RESUME = 60000;

// ---------- text utilities ----------

export function normalizeText(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[   \t]/g, ' ')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬀ/g, 'ff')
    .replace(/­/g, '')
    .replace(/[ ]{2,}/g, ' ');
}

const BULLET_RE = /^[\s]*(?:[-*>+•▪●◦·‣⁃■□✓✔o]\s+|\d{1,2}[.)]\s+)/;

function stripBullet(line) {
  return line.replace(BULLET_RE, '').replace(/^[•▪●◦·]\s*/, '').trim();
}

/** Split resume text into evidence lines (lines, bullets, and sentences). */
export function splitLines(text) {
  const out = [];
  for (const raw of normalizeText(text).split('\n')) {
    for (const part of raw.split(/\s[•▪●◦·|]\s/)) {
      for (const s of part.split(/(?<=[a-z]{3}[.!?])\s+(?=[A-Z])/)) {
        const line = stripBullet(s).trim();
        if (line.length > 1) out.push(line);
      }
    }
  }
  return out;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PRE = '(?<![A-Za-z0-9+#])';
const POST = '(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])';

function aliasPattern(alias) {
  return escapeRe(alias).replace(/(?:\\-|\s)+/g, '[\\s\\-]+');
}

const MATCHERS = TERMS.map((t) => {
  const not = t.not && t.not.length ? `(?![\\s\\-]+(?:${t.not.map(escapeRe).join('|')})\\b)` : '';
  const ci = t.aliases.length
    ? new RegExp(`${PRE}(?:${t.aliases.map(aliasPattern).join('|')})${POST}${not}`, 'gi')
    : null;
  const cs = t.cs && t.cs.length
    ? new RegExp(`${PRE}(?:${t.cs.map(aliasPattern).join('|')})${POST}(?!&)${not}`, 'g')
    : null;
  return { id: t.id, ci, cs };
});

/** Find dictionary terms in text. Overlapping matches keep the longest span. */
export function findTerms(text) {
  const hits = [];
  for (const m of MATCHERS) {
    for (const re of [m.ci, m.cs]) {
      if (!re) continue;
      re.lastIndex = 0;
      let r;
      while ((r = re.exec(text))) {
        hits.push({ id: m.id, start: r.index, end: r.index + r[0].length, text: r[0] });
        if (r[0].length === 0) re.lastIndex++;
      }
    }
  }
  hits.sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start);
  const kept = [];
  for (const h of hits) {
    if (!kept.some((k) => h.start < k.end && k.start < h.end)) kept.push(h);
  }
  return kept.sort((a, b) => a.start - b.start);
}

const STOP = new Set(('a an and or the of to in on for with by at as from into via is are be been being this that these those ' +
  'you your we our us their they it its will would should can could may must have has had do does ' +
  'who what which when where how all any both each other such than then also etc e.g i.e per within across ' +
  'experience experienced strong excellent ability able skills skill proven knowledge understanding work working ' +
  'demonstrated solid good great familiarity proficiency proficient plus preferred required requirement requirements ' +
  'years year minimum least relevant related professional similar equivalent including include includes ideally ' +
  'candidate candidates role roles team teams new using use used well highly very more most').split(' '));

function stem(w) {
  if (w.length > 5 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function contentWords(text) {
  const words = normalizeText(text).toLowerCase().match(/[a-z][a-z0-9+#'-]*/g) || [];
  const out = [];
  for (const w of words) {
    const clean = w.replace(/'s$/, '').replace(/^-+|-+$/g, '');
    if (clean.length < 3 || STOP.has(clean)) continue;
    const s = stem(clean);
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

// ---------- years of experience ----------

const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const YEARS_RE = /(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*\(\d{1,2}\))?\s*(?:\+|plus)?\s*(?:(?:-|to)\s*(\d{1,2})\s*)?(?:\+\s*)?(?:years?|yrs?)(?![A-Za-z-])/gi;

export function findYears(text) {
  const out = [];
  YEARS_RE.lastIndex = 0;
  let m;
  while ((m = YEARS_RE.exec(text))) {
    const n = /\d/.test(m[1]) ? parseInt(m[1], 10) : NUMW[m[1].toLowerCase()];
    if (n > 0 && n <= 50) out.push({ years: n, text: m[0] });
  }
  return out;
}

const DATE_RANGE_RE = /\b(?:19|20)\d{2}\b\s*(?:-|to)\s*(?:present|current|now|(?:\w{3,9}\.?\s+)?(?:19|20)\d{2}\b)/i;

// ---------- degrees ----------

const L = '(?<![A-Za-z])';
const R = '(?![A-Za-z])';
const DEGREES = [
  { level: 4, label: 'Doctorate', re: new RegExp(`${L}(?:ph\\.?\\s?d\\.?|doctorate|doctoral degree)${R}`, 'i') },
  { level: 3, label: "Master's", re: new RegExp(`${L}(?:master'?s|masters|master of|m\\.s\\.|m\\.sc\\.?|msc|mba|m\\.a\\.|ms in|ma in|m\\.eng\\.?|meng)${R}`, 'i') },
  { level: 2, label: "Bachelor's", re: new RegExp(`${L}(?:bachelor'?s|bachelors|bachelor of|b\\.s\\.|b\\.sc\\.?|bsc|b\\.a\\.|bs in|ba in|b\\.?tech|beng|b\\.eng\\.?|bscs|undergraduate degree|college degree|university degree|4-year degree|four-year degree)${R}`, 'i') },
  { level: 1, label: "Associate's", re: new RegExp(`${L}(?:associate'?s degree|associate degree|associate of)${R}`, 'i') },
];
const GENERIC_DEGREE_RE = /\bdegree\b/i;
const IN_PROGRESS_RE = /\b(expected|candidate|pursuing|in progress|ongoing|currently enrolled|anticipated|undergraduate student)\b/i;
const FIELD_ALIASES = { 'computer science': [/\bcomputer science\b/i, /\bCS\b/], 'information technology': [/\binformation technology\b/i, /\bIT\b/] };

function degreeLevel(text) {
  let best = null;
  for (const d of DEGREES) if (d.re.test(text) && (!best || d.level > best.level)) best = d;
  return best;
}

function parseDegreeRequirement(text) {
  const found = DEGREES.filter((d) => d.re.test(text));
  if (!found.length && !GENERIC_DEGREE_RE.test(text)) return null;
  if (!found.length && !/\b(degree in|degree required|degree or|college|university|diploma)\b/i.test(text)) return null;
  const minD = found.length ? found.reduce((a, b) => (a.level <= b.level ? a : b)) : { level: 1, label: 'Degree' };
  const allowEquivalent = /\bor\s+(?:\w+\s+){0,2}equivalent\b|\bequivalent (?:practical |work |professional )?experience\b/i.test(text);
  const fields = [];
  let relatedOk = false;
  const fm = text.match(/\bin\s+([^.;()]+)/i);
  if (fm) {
    for (let f of fm[1].split(/,|\bor\b|\band\b|\//i)) {
      f = f.trim().replace(/^(a|an|the)\s+/i, '').replace(/\s+(field|fields|discipline)s?$/i, '').trim();
      if (!f) continue;
      if (/\b(related|similar|equivalent|relevant|quantitative|technical)\b/i.test(f)) { relatedOk = true; continue; }
      if (/\b(experience|years?)\b/i.test(f)) continue;
      if (f.split(/\s+/).length <= 4 && /^[A-Za-z &-]+$/.test(f)) fields.push(f);
    }
  }
  return { level: minD.level, label: minD.label, fields, relatedOk, allowEquivalent };
}

function fieldMatches(field, text) {
  const key = field.toLowerCase();
  const pats = FIELD_ALIASES[key] || [new RegExp(`\\b${escapeRe(field).replace(/\s+/g, '\\s+')}\\b`, 'i')];
  return pats.some((p) => p.test(text));
}

// ---------- job description parsing ----------

const KNOWN_HEADINGS = new Set([
  'requirements', 'requirement', 'qualifications', 'qualification', 'minimum qualifications', 'basic qualifications',
  'required qualifications', 'preferred qualifications', 'desired qualifications', 'required skills', 'preferred skills',
  'desired skills', 'skills', 'skills and experience', 'experience', 'education', 'nice to have', 'nice to haves',
  'nice-to-have', 'nice-to-haves', 'bonus', 'bonus points', 'pluses', 'must have', 'must haves', 'must-haves', 'must-have',
  'what you need', "what you'll need", 'what you will need', 'what we are looking for', "what we're looking for",
  'who you are', 'you have', 'you bring', "what you'll bring", 'what you bring', 'responsibilities', 'key responsibilities',
  'duties', 'what you will do', "what you'll do", 'about the role', 'about us', 'about the company', 'the role',
  'benefits', 'perks', 'compensation', 'why join us', 'how to apply', 'job summary', 'summary', 'overview', 'role overview',
  'job description', 'location', 'salary',
]);

const H_PREF = /\b(preferred|nice[\s-]to[\s-]haves?|bonus|desired|desirable|good[\s-]to[\s-]have|pluses|extra credit|optional)\b/i;
const H_REQ = /\b(requirements?|required|qualifications?|must[\s-]haves?|what you('ll| will)? (need|bring)|looking for|minimum|basic|who you are|you have|you bring|skills|experience|education)\b/i;
const H_IGNORE = /\b(responsibilit\w*|what you('ll| will)? do|duties|about|benefits|perks|compensation|salary|why join|how to apply|the role|overview|summary|location|job description|equal opportunity|day[\s-]to[\s-]day)\b/i;

const PREF_CUE = /\b(preferred|nice[\s-]to[\s-]have|(?:is|are|would be|as) a (?:big |huge )?plus|bonus|ideally|desirable|desired|an advantage|advantageous|good[\s-]to[\s-]have|optional)\b/i;
const REQ_CUE = /\b(required|must|mandatory|essential|minimum of|at least)\b/i;

function classifyHeading(raw) {
  const line = raw.trim();
  if (!line || BULLET_RE.test(raw)) return null;
  const md = /^#{1,6}\s+/.test(line);
  let body = line.replace(/^#{1,6}\s+/, '').replace(/\*\*/g, '').trim();
  let inline = '';
  const colon = body.indexOf(':');
  if (colon > 0) {
    inline = body.slice(colon + 1).trim();
    body = body.slice(0, colon).trim();
  }
  const words = body.split(/\s+/).length;
  if (words > 7 || body.length > 60) return null;
  const key = body.toLowerCase().replace(/[^a-z' -]/g, '').trim();
  const styled = (body === body.toUpperCase() && /[A-Z]{3}/.test(body)) ||
    body.split(/\s+/).every((w) => w.length < 4 || /^[A-Z&(]/.test(w));
  const headingNoun = /(requirements?|qualifications?|skills|experience|responsibilities|haves?|benefits|perks|education|bonus|points|duties|role|us|overview|summary|looking for|need|bring)$/i;
  const looksHeading = md || colon > 0 || KNOWN_HEADINGS.has(key) || (styled && words <= 4 && headingNoun.test(body));
  if (!looksHeading) return null;
  // Colon-lines whose prefix is not heading-like (e.g. "Note: ...") are ordinary text.
  if (colon > 0 && !md && !KNOWN_HEADINGS.has(key) && !H_PREF.test(body) && !H_REQ.test(body) && !H_IGNORE.test(body)) return null;
  let section = 'other';
  if (H_PREF.test(body)) section = 'preferred';
  else if (H_IGNORE.test(body) && !/qualification|requirement/i.test(body)) section = 'ignore';
  else if (H_REQ.test(body)) section = 'required';
  return { section, title: body, inline };
}

function buildGroups(text) {
  const tokens = text.split(/(;|,|\band\b|\s&\s)/i);
  const chunks = [];
  for (let i = 0; i < tokens.length; i += 2) chunks.push({ text: tokens[i] || '', sep: tokens[i - 1] || '' });
  const groups = [];
  let run = []; // comma-separated single-term chunks that may join a trailing "or" chunk
  for (const c of chunks) {
    const ids = [...new Set(findTerms(c.text).map((h) => h.id))];
    if (c.sep === ';') run = [];
    if (!ids.length) {
      // "Python, R, or Julia": an unknown final alternative still makes the list any-of.
      if (/^\s*or\b/i.test(c.text) && run.length > 1 && !/\b(equivalent|similar|other|related)\b/i.test(c.text)) {
        const merged = [...new Set(run.flat())];
        for (const g of run) groups.splice(groups.indexOf(g), 1);
        groups.push(merged);
      }
      run = [];
      continue;
    }
    const orish = /\bor\b|\//i.test(c.text.replace(/\b[A-Za-z]{1,3}\/[A-Za-z]{1,3}\b/g, ' '));
    if (/^\s*or\b/i.test(c.text) && run.length) {
      const merged = [...new Set([...run.flatMap((g) => g), ...ids])];
      for (const g of run) groups.splice(groups.indexOf(g), 1);
      groups.push(merged);
      run = [];
    } else if (ids.length > 1 && orish) {
      groups.push(ids);
      run = [];
    } else {
      for (const id of ids) {
        const g = [id];
        groups.push(g);
        if (c.sep === ',' || c.sep === '' || /,/.test(c.sep)) run.push(g); else run = [g];
      }
    }
  }
  // de-duplicate identical groups
  const seen = new Set();
  return groups.filter((g) => { const k = [...g].sort().join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
}

function makeCriterion(text, priority, assumed, idx) {
  const yrs = findYears(text);
  const degree = parseDegreeRequirement(text);
  // Field names in a degree clause ("in Statistics or related") are checked by the degree check, not as skills.
  const groups = buildGroups(degree ? text.replace(/\bin\s+[^.;()]+/i, ' ') : text);
  const years = yrs.length ? { min: Math.min(...yrs.map((y) => y.years)), text: yrs[0].text } : null;
  const topicText = text.replace(YEARS_RE, ' ');
  const topicWords = groups.length || degree ? [] : contentWords(topicText);
  let kind = 'general';
  if (groups.some((g) => g.every((id) => TERM_BY_ID[id].cat === 'certification'))) kind = 'certification';
  else if (groups.length) kind = 'skill';
  else if (degree) kind = 'education';
  else if (years) kind = 'experience';
  return { id: `c${idx}`, text, priority, assumedPriority: assumed, kind, groups, years, degree, topicWords };
}

/** Parse a job description into required / preferred criteria. */
export function parseJobDescription(jdText) {
  const text = normalizeText(jdText).slice(0, MAX_JD);
  const lines = text.split('\n');
  const items = [];
  let section = 'intro';
  let sawSection = false;
  for (const raw of lines) {
    if (!raw.trim()) continue;
    const h = classifyHeading(raw);
    if (h) {
      section = h.section;
      if (h.section === 'required' || h.section === 'preferred') sawSection = true;
      if (h.inline) pushItem(h.inline, section);
      continue;
    }
    pushItem(stripBullet(raw), section);
  }

  function pushItem(line, sec) {
    const t = line.replace(/\*\*/g, '').trim();
    if (t.length < 3) return;
    const prefCue = PREF_CUE.test(t);
    if (sec === 'required' || sec === 'preferred') {
      items.push({ text: t, priority: prefCue ? 'preferred' : sec, assumed: false });
    } else if (prefCue) {
      items.push({ text: t, priority: 'preferred', assumed: false });
    } else if (REQ_CUE.test(t) || (findYears(t).length && /experience/i.test(t))) {
      items.push({ text: t, priority: 'required', assumed: false });
    }
  }

  const warnings = [];
  let criteria = [];
  const seen = new Set();
  for (const it of items) {
    const key = it.text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    criteria.push(makeCriterion(it.text, it.priority, it.assumed, criteria.length + 1));
  }

  if (!sawSection) {
    // Unstructured posting: fall back to every recognised term as its own criterion.
    const already = new Set(criteria.flatMap((c) => c.groups.flat()));
    const ids = [...new Set(findTerms(text).map((h) => h.id))].filter((id) => !already.has(id));
    for (const id of ids) {
      const c = makeCriterion(TERM_BY_ID[id].label, 'required', true, criteria.length + 1);
      c.text = `${TERM_BY_ID[id].label} (mentioned in posting)`;
      criteria.push(c);
    }
    if (criteria.length) warnings.push('No "Requirements" or "Preferred" headings were found. Unlabeled criteria are treated as required; check the priority column.');
    for (const c of criteria) if (c.priority === 'required' && !REQ_CUE.test(c.text)) c.assumedPriority = true;
  }
  criteria = criteria.filter((c) => c.groups.length || c.degree || c.years || c.topicWords.length);
  if (!criteria.length) warnings.push('No job criteria could be identified. Add a "Requirements" section with one requirement per line.');
  return { criteria, warnings };
}

// ---------- resume indexing ----------

const HEDGE_RE = /\b(learning|currently (?:learning|studying|taking)|familiar(?:ity)? with|exposure to|basic knowledge|beginner|coursework|introductory|interested in|aspiring|want to learn|self[\s-]study|studying)\b/i;
const RESUME_SECTION_RE = /^(summary|profile|objective|skills|technical skills|core skills|experience|work experience|professional experience|employment|education|projects|certifications?|licenses|awards|interests|hobbies|activities|volunteer\w*|languages|references)\s*:?\s*$/i;

export function indexResume(resumeText) {
  const text = normalizeText(resumeText).slice(0, MAX_RESUME);
  const raw = splitLines(text);
  let section = '';
  const lines = raw.map((line) => {
    const inline = line.match(/^(interests|hobbies)\s*:/i);
    if (RESUME_SECTION_RE.test(line)) { section = line.replace(/:$/, '').trim().toLowerCase(); }
    const hedged = HEDGE_RE.test(line) || /^(interests|hobbies)$/.test(section) || !!inline;
    return { text: line, section, hedged, terms: findTerms(line), years: findYears(line), degree: degreeLevel(line), words: contentWords(line) };
  });
  return { text, lines, hasDateRanges: DATE_RANGE_RE.test(text) };
}

// ---------- checks ----------

function surface(s) { return s.toLowerCase().replace(/[\s-]+/g, ' ').trim(); }

function checkGroup(group, crit, resume, jdText) {
  const jdHits = findTerms(jdText);
  const found = [];
  for (const id of group) {
    for (const ln of resume.lines) {
      const h = ln.terms.find((t) => t.id === id);
      if (h) found.push({ id, line: ln, hit: h });
    }
  }
  const labels = group.map((id) => TERM_BY_ID[id].label);
  const name = labels.length > 1 ? `any of ${labels.join(' / ')}` : labels[0];
  const solid = found.filter((f) => !f.line.hedged);
  if (solid.length) {
    const f = solid[0];
    const jdForm = jdHits.find((h) => h.id === f.id);
    const exact = surface(f.hit.text) === surface(TERM_BY_ID[f.id].label) || (jdForm && surface(jdForm.text) === surface(f.hit.text));
    const via = exact ? 'exact' : 'synonym';
    return {
      status: 'met',
      reason: exact ? `"${TERM_BY_ID[f.id].label}" found.` : `"${f.hit.text}" found (synonym of ${TERM_BY_ID[f.id].label}).`,
      evidence: solid.slice(0, 2).map((s) => ({ line: s.line.text, via, term: TERM_BY_ID[s.id].label })),
    };
  }
  if (found.length) {
    return {
      status: 'review',
      reason: `${name} appears only with hedged wording (e.g. learning, familiar with, coursework, interests). Confirm the level yourself.`,
      evidence: found.slice(0, 2).map((s) => ({ line: s.line.text, via: 'hedged', term: TERM_BY_ID[s.id].label })),
    };
  }
  const relIds = [...new Set(group.flatMap((id) => RELATED[id] || []))].filter((r) => !group.includes(r));
  const rel = [];
  for (const ln of resume.lines) for (const t of ln.terms) if (relIds.includes(t.id)) rel.push({ line: ln, id: t.id });
  if (rel.length) {
    const relLabels = [...new Set(rel.map((r) => TERM_BY_ID[r.id].label))];
    return {
      status: 'review',
      reason: `${name} is not stated. Related item${relLabels.length > 1 ? 's' : ''} found: ${relLabels.join(', ')}. JobFit does not treat related tools as equivalent.`,
      evidence: rel.slice(0, 2).map((r) => ({ line: r.line.text, via: 'related', term: TERM_BY_ID[r.id].label })),
    };
  }
  return { status: 'unmet', reason: `${name} not found in resume.`, evidence: [] };
}

function checkYears(crit, resume) {
  const min = crit.years.min;
  const termIds = new Set(crit.groups.flat());
  const topic = contentWords(crit.text.replace(YEARS_RE, ' ')).filter((w) => !/^(year|experience)$/.test(w));
  const statements = resume.lines.filter((l) => l.years.length);
  const linked = statements.filter((l) =>
    termIds.size ? l.terms.some((t) => termIds.has(t.id)) : l.words.some((w) => topic.includes(w)));
  if (linked.length) {
    const best = linked.reduce((a, b) => (Math.max(...b.years.map((y) => y.years)) > Math.max(...a.years.map((y) => y.years)) ? b : a));
    const n = Math.max(...best.years.map((y) => y.years));
    const ev = [{ line: best.text, via: 'years' }];
    if (n >= min) return { status: 'met', reason: `Resume explicitly states ${n} year${n > 1 ? 's' : ''}; ${min}+ asked.`, evidence: ev };
    return { status: 'partial', reason: `Resume explicitly states ${n} year${n > 1 ? 's' : ''}; ${min}+ asked.`, evidence: ev };
  }
  if (statements.length) {
    return {
      status: 'review',
      reason: `Asks for ${min}+ years. The resume mentions years of experience, but not clearly for this requirement.`,
      evidence: statements.slice(0, 1).map((l) => ({ line: l.text, via: 'years' })),
    };
  }
  if (resume.hasDateRanges) {
    return { status: 'review', reason: `Asks for ${min}+ years. The resume lists dated roles but no explicit years statement; JobFit does not calculate tenure from dates.`, evidence: [] };
  }
  return { status: 'unmet', reason: `Asks for ${min}+ years; no years of experience stated in resume.`, evidence: [] };
}

function checkDegree(crit, resume) {
  const req = crit.degree;
  const degLines = resume.lines.map((l, i) => ({ l, i })).filter(({ l }) => l.degree);
  const best = degLines.filter(({ l }) => l.degree.level >= req.level);
  if (!best.length) {
    if (degLines.length) {
      const top = degLines[0].l;
      return {
        status: req.allowEquivalent ? 'review' : 'unmet',
        reason: `Asks for ${req.label} or higher; resume shows ${top.degree.label}.${req.allowEquivalent ? ' Posting accepts equivalent experience; review manually.' : ''}`,
        evidence: [{ line: top.text, via: 'degree' }],
      };
    }
    return {
      status: req.allowEquivalent ? 'review' : 'unmet',
      reason: `No degree found in resume.${req.allowEquivalent ? ' Posting accepts equivalent experience; review manually.' : ''}`,
      evidence: [],
    };
  }
  const { l, i } = best[0];
  const context = [l.text, resume.lines[i + 1]?.text || ''].join(' ');
  if (IN_PROGRESS_RE.test(context)) {
    return { status: 'review', reason: `${l.degree.label} appears to be in progress or expected. Confirm completion.`, evidence: [{ line: l.text, via: 'degree' }] };
  }
  if (!req.fields.length) return { status: 'met', reason: `${l.degree.label} found; ${req.label} asked.`, evidence: [{ line: l.text, via: 'degree' }] };
  const hit = req.fields.find((f) => fieldMatches(f, context) || best.some(({ l: bl, i: bi }) => fieldMatches(f, bl.text + ' ' + (resume.lines[bi + 1]?.text || ''))));
  if (hit) return { status: 'met', reason: `${l.degree.label} in ${hit} found.`, evidence: [{ line: l.text, via: 'degree' }] };
  if (req.relatedOk) {
    return { status: 'review', reason: `${l.degree.label} found, but not in ${req.fields.join(' / ')}. Posting accepts related fields; you decide if it counts.`, evidence: [{ line: l.text, via: 'degree' }] };
  }
  return { status: 'partial', reason: `${l.degree.label} found, but field does not match ${req.fields.join(' / ')}.`, evidence: [{ line: l.text, via: 'degree' }] };
}

function unstem(stems, text) {
  const words = normalizeText(text).toLowerCase().match(/[a-z][a-z0-9+#'-]*/g) || [];
  return stems.map((st) => words.find((w) => stem(w.replace(/'s$/, '')) === st) || st);
}

function checkTopic(crit, resume) {
  const words = crit.topicWords;
  let best = null;
  for (const ln of resume.lines) {
    const shared = words.filter((w) => ln.words.includes(w));
    if (shared.length && (!best || shared.length > best.shared.length)) best = { ln, shared };
  }
  if (!best) return { status: 'unmet', reason: 'No matching wording found.', evidence: [] };
  const ratio = best.shared.length / words.length;
  const shown = unstem(best.shared, crit.text).join(', ');
  const all = unstem(words, crit.text).join(', ');
  const ev = [{ line: best.ln.text, via: 'wording', term: shown }];
  if (ratio >= 0.999 && words.length >= 1 && !best.ln.hedged) {
    return { status: 'met', reason: `All key words found in one line (${shown}). This confirms the wording, not the skill level.`, evidence: ev };
  }
  if (ratio >= 0.5) return { status: 'partial', reason: `Some key words found: ${shown} (of ${all}).`, evidence: ev };
  return { status: 'unmet', reason: `Only weak wording overlap (${shown}).`, evidence: [] };
}

function decide(checks) {
  const s = checks.map((c) => c.status);
  if (s.length && s.every((x) => x === 'met')) return 'Strong';
  if (s.some((x) => x === 'met' || x === 'partial')) return 'Partial';
  if (s.some((x) => x === 'review')) return 'Review';
  return 'Missing';
}

function cosine(a, b) {
  let d = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? d / Math.sqrt(na * nb) : 0;
}

function summarize(results, priority) {
  const rs = results.filter((r) => r.priority === priority);
  const count = (st) => rs.filter((r) => r.status === st).length;
  const total = rs.length;
  const strong = count('Strong'), partial = count('Partial');
  return {
    total, strong, partial, review: count('Review'), missing: count('Missing'),
    strongPct: total ? Math.round((strong / total) * 100) : null,
    evidencedPct: total ? Math.round(((strong + partial) / total) * 100) : null,
  };
}

/**
 * Analyze a resume against a job description.
 * @param {string} resumeText
 * @param {string} jdText
 * @param {{ embed?: (texts: string[]) => Promise<number[][]>, threshold?: number }} [opts]
 *   `embed` is optional. Without it the analysis is rule-only.
 */
export async function analyze(resumeText, jdText, opts = {}) {
  const threshold = opts.threshold ?? SEMANTIC_THRESHOLD;
  const jd = normalizeText(jdText);
  const { criteria, warnings } = parseJobDescription(jd);
  const resume = indexResume(resumeText);
  if (resume.text.replace(/\s/g, '').length < 150) {
    warnings.push('Very little resume text was found. If this is a scanned/image PDF, paste the resume text instead.');
  }

  const results = criteria.map((crit) => {
    const checks = [];
    for (const g of crit.groups) checks.push({ type: 'term', ...checkGroup(g, crit, resume, crit.text) });
    if (crit.degree) checks.push({ type: 'degree', ...checkDegree(crit, resume) });
    if (crit.years) checks.push({ type: 'years', ...checkYears(crit, resume) });
    if (crit.topicWords.length && !crit.groups.length && !crit.degree) checks.push({ type: 'wording', ...checkTopic(crit, resume) });
    const status = decide(checks);
    return {
      id: crit.id, text: crit.text, priority: crit.priority, assumedPriority: crit.assumedPriority, kind: crit.kind,
      status, checks,
      reasons: checks.map((c) => c.reason),
      evidence: dedupeEvidence(checks.flatMap((c) => c.evidence)),
    };
  });

  let semanticUsed = false;
  let semanticError = null;
  const eligible = results.filter((r) => r.kind === 'general' && r.status !== 'Strong');
  if (opts.embed && eligible.length && resume.lines.length) {
    try {
      const lineTexts = resume.lines.map((l) => l.text);
      const vecs = await opts.embed([...eligible.map((r) => r.text), ...lineTexts]);
      const cVecs = vecs.slice(0, eligible.length);
      const lVecs = vecs.slice(eligible.length);
      eligible.forEach((r, i) => {
        let bestJ = -1, bestS = -1;
        lVecs.forEach((v, j) => { const s = cosine(cVecs[i], v); if (s > bestS) { bestS = s; bestJ = j; } });
        if (bestJ >= 0 && bestS >= threshold) {
          const score = Math.round(bestS * 100) / 100;
          r.evidence.push({ line: lineTexts[bestJ], via: 'semantic', score });
          r.evidence = dedupeEvidence(r.evidence);
          if (r.status === 'Missing') {
            r.status = 'Review';
            r.reasons.push(`Semantic model found a similar line (similarity ${score}). Wording differs, so this is a suggestion only. Verify it yourself.`);
          } else {
            r.reasons.push(`Semantic model also points to a similar line (similarity ${score}).`);
          }
        }
      });
      semanticUsed = true;
    } catch (e) {
      semanticError = String(e && e.message ? e.message : e);
      warnings.push('Semantic matching failed; results are rule-only.');
    }
  }

  return {
    mode: semanticUsed ? 'semantic' : 'rule-only',
    semanticError,
    warnings,
    results,
    summary: { required: summarize(results, 'required'), preferred: summarize(results, 'preferred') },
    stats: { resumeLines: resume.lines.length, criteria: results.length },
  };
}

function dedupeEvidence(list) {
  const seen = new Set();
  return list.filter((e) => { const k = e.line + '|' + e.via; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 4);
}
