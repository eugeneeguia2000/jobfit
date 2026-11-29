// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, parseJobDescription, findTerms, findYears, splitLines } from '../js/engine.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const RESUME = read('../samples/sample-resume.txt');
const JOB = read('../samples/sample-job.txt');
const byText = (res, needle) => res.results.find((r) => r.text === needle) || res.results.find((r) => r.text.includes(needle));

test('term matching respects tech boundaries', () => {
  const ids = (s) => findTerms(s).map((h) => h.id);
  assert.deepEqual(ids('JavaScript developer'), ['javascript']);
  assert.ok(!ids('JavaScript developer').includes('java'));
  assert.deepEqual(ids('C++ and C# experience'), ['cpp', 'csharp']);
  assert.deepEqual(ids('React Native apps'), ['reactnative']);
  assert.deepEqual(ids('PostgreSQL'), ['postgresql'], 'SQL must not match inside PostgreSQL');
  assert.deepEqual(ids('Python or R'), ['python', 'r']);
  assert.deepEqual(ids('R&D budget'), [], 'R&D is not the R language');
  assert.deepEqual(ids('Kubernetes (k8s)'), ['kubernetes', 'kubernetes']);
  assert.deepEqual(ids('AWS Certified Solutions Architect'), ['aws-saa'], 'longest span wins');
  assert.deepEqual(ids('CI/CD pipelines'), ['cicd']);
});

test('years parsing', () => {
  assert.equal(findYears('3+ years of experience')[0].years, 3);
  assert.equal(findYears('minimum of five years')[0].years, 5);
  assert.equal(findYears('3-5 years in analytics')[0].years, 3);
  assert.equal(findYears('two (2) years')[0].years, 2);
  assert.equal(findYears('a 4-year degree').length, 0, '"4-year degree" is not a years requirement');
});

test('splitLines keeps degree abbreviations intact', () => {
  const lines = splitLines('B.S. Computer Science, Example University\n• Built dashboards. Led a team.');
  assert.equal(lines[0], 'B.S. Computer Science, Example University');
  assert.deepEqual(lines.slice(1), ['Built dashboards.', 'Led a team.']);
});

test('JD sections: required vs preferred, responsibilities ignored, inline "a plus" is preferred', () => {
  const { criteria } = parseJobDescription(JOB);
  const req = criteria.filter((c) => c.priority === 'required').map((c) => c.text);
  const pref = criteria.filter((c) => c.priority === 'preferred').map((c) => c.text);
  assert.equal(req.length, 6);
  assert.equal(pref.length, 4);
  assert.ok(pref.includes('Docker experience is a plus'));
  assert.ok(!criteria.some((c) => /dashboards for sales leadership/.test(c.text)), 'responsibilities are not criteria');
});

test('OR groups: any one term satisfies', () => {
  const { criteria } = parseJobDescription('Requirements\n- Python, R, or Julia\n- Python, SQL, and Tableau or Power BI');
  assert.deepEqual(criteria[0].groups, [['python', 'r']]);
  assert.deepEqual(criteria[1].groups, [['python'], ['sql'], ['tableau', 'powerbi']]);
});

test('sample: expected statuses (rule-only)', async () => {
  const res = await analyze(RESUME, JOB);
  assert.equal(res.mode, 'rule-only');
  assert.equal(byText(res, 'SQL skills').status, 'Strong');
  assert.equal(byText(res, 'Python or R').status, 'Strong');
  assert.equal(byText(res, 'Tableau or Power BI').status, 'Strong');
  assert.equal(byText(res, '3+ years').status, 'Strong');
  assert.equal(byText(res, "Bachelor's").status, 'Strong');
  assert.equal(byText(res, 'communication').status, 'Partial');
  assert.equal(byText(res, 'Airflow').status, 'Review', '"Learning Airflow" under Interests is hedged');
  assert.equal(byText(res, 'Docker').status, 'Review', '"Familiar with Docker" is hedged');
  assert.equal(byText(res, 'AWS or Google Cloud').status, 'Missing');
  assert.equal(byText(res, 'A/B').status, 'Strong');
  assert.equal(res.summary.required.total, 6);
  assert.equal(res.summary.required.strong, 5);
  for (const r of res.results.filter((x) => x.status === 'Strong' || x.status === 'Partial')) {
    assert.ok(r.evidence.length > 0, `${r.text} must cite evidence`);
    for (const e of r.evidence) assert.ok(RESUME.includes(e.line.slice(0, 20)), 'evidence must quote the resume');
  }
});

test('synonyms count; related tools only trigger Review', async () => {
  const jd = 'Requirements\n- PostgreSQL\n- SQL\n- Kubernetes';
  const res = await analyze('Built services on Postgres.\nDeployed containers with Docker.', jd);
  const pg = byText(res, 'PostgreSQL');
  assert.equal(pg.status, 'Strong');
  assert.equal(pg.evidence[0].via, 'synonym');
  assert.equal(byText(res, 'SQL').status, 'Review', 'Postgres is related to SQL, not proof of it');
  assert.equal(byText(res, 'Kubernetes').status, 'Review', 'Docker is related, never equivalent');
});

test('never infers certifications from skills', async () => {
  const res = await analyze('Five years building on AWS (EC2, S3, Lambda).', 'Requirements\n- AWS Certified Solutions Architect');
  assert.notEqual(res.results[0].status, 'Strong');
  assert.notEqual(res.results[0].status, 'Partial');
});

test('never computes tenure from dates', async () => {
  const res = await analyze('Python Developer, Example Co | 2015 - Present\n- Built APIs in Python', 'Requirements\n- 5+ years of Python experience');
  const r = res.results[0];
  assert.equal(r.status, 'Partial');
  assert.ok(r.reasons.some((x) => /does not calculate tenure/.test(x)));
});

test('explicit but insufficient years is Partial, not Strong', async () => {
  const res = await analyze('2 years of Python experience', 'Requirements\n- 5+ years of Python experience');
  assert.equal(res.results[0].status, 'Partial');
});

test('degree checks: level, field, related field, in-progress, equivalent', async () => {
  const jd = "Requirements\n- Bachelor's degree in Computer Science or related field";
  assert.equal((await analyze('B.S. in Computer Science, Example U', jd)).results[0].status, 'Strong');
  assert.equal((await analyze('Master of Science in Physics, Example U', jd)).results[0].status, 'Review');
  assert.equal((await analyze('BS in Computer Science (Expected 2027)', jd)).results[0].status, 'Review');
  assert.equal((await analyze('High school diploma', jd)).results[0].status, 'Missing');
  const eq = "Requirements\n- Bachelor's degree or equivalent experience";
  assert.equal((await analyze('Self-taught developer', eq)).results[0].status, 'Review');
});

test('unstructured JD falls back to term criteria marked as assumed', async () => {
  const res = await analyze('Python and SQL', 'We use Python, SQL and Snowflake every day.');
  assert.ok(res.results.length >= 3);
  assert.ok(res.results.every((r) => r.assumedPriority));
  assert.ok(res.warnings.some((w) => /No "Requirements"/.test(w)));
});

test('empty / garbage inputs do not throw', async () => {
  const a = await analyze('', '');
  assert.equal(a.results.length, 0);
  assert.ok(a.warnings.length >= 1);
  const b = await analyze('x', 'Requirements\n- SQL');
  assert.equal(b.results[0].status, 'Missing');
});

test('semantic step: only lifts general Missing to Review, never Strong, never for named tools', async () => {
  // Fake embedder: vector [1,0] for texts mentioning "communicat" or "presented", else [0,1].
  const embed = async (texts) => texts.map((t) => (/communicat|presented|kubernetes|docker/i.test(t) ? [1, 0] : [0, 1]));
  const jd = 'Requirements\n- Excellent communication\n- Kubernetes';
  const res = await analyze('Presented findings to executives.\nUsed Docker daily.', jd, { embed });
  assert.equal(res.mode, 'semantic');
  const comm = byText(res, 'communication');
  assert.equal(comm.status, 'Review');
  assert.ok(comm.evidence.some((e) => e.via === 'semantic'));
  const k8s = byText(res, 'Kubernetes');
  assert.ok(!k8s.evidence.some((e) => e.via === 'semantic'), 'ML never used for named technologies');
});

test('semantic failure falls back to rule-only', async () => {
  const res = await analyze('Presented findings.', 'Requirements\n- Excellent communication', { embed: async () => { throw new Error('offline'); } });
  assert.equal(res.mode, 'rule-only');
  assert.ok(res.warnings.some((w) => /rule-only/.test(w)));
});
