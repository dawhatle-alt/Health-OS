import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { flag, parseReview, validateReport, validateReview, geneticText, vaultOptions, type GeneticReport } from '../src/lib/genetics';
import { seal, unseal, fingerprint } from '../src/lib/server/genetic-crypto';
import { contextFor, sourceKeys } from '../src/lib/journal';
import { vault } from '../src/lib/vault';
import { zip } from '../src/lib/server/archive';
import type { Snapshot } from '../src/lib/health';

const markdown = `# Health OS genetics review
Source: Private source
Printed: 2024-02-29

## Health predispositions
| Page | Finding | Reported result |
| --- | --- | --- |
| 1 | Marker A | Increased risk |
| 2 | Marker B | Variant detected, not likely at increased risk |
| 3 | Marker C | Complete tasks to view result |
## Wellness
| 4 | Example | Some result |`;
const example = parseReview(markdown);
const report: GeneticReport = { ...example, findings: example.findings.map(f => ({ ...f })),
  id: 'synthetic', hasPdf: true, revision: 1 };
report.findings[0].review = validateReview({ status: 'Discussed', date: '2025-01-03', note: 'private note [[test]]' });
const snapshot: Snapshot = { account: 'dummy', source: 'database', today: '2026-02-01', greeting: '',
  metrics: [], panels: [], workouts: [], documents: [], events: [], vitals: [], supplements: [], medications: [], imports: [] };

test('review format preserves source pages, limited findings and missing results', () => {
  assert.equal(example.dateKind, 'Printed');
  assert.deepEqual(example.findings.map(flag), ['Worth discussing', '', 'Unavailable', '']);
  assert.equal(example.findings[2].page, 3);
  assert.throws(() => parseReview(markdown.replace('2024', '2025')));
  assert.throws(() => parseReview(markdown + '\n| 4 | Example | Some result |'));
  assert.throws(() => parseReview(markdown + '\nBad row'));
  assert.throws(() => parseReview(markdown.replace('## Wellness', '## Unknown')));
});

test('only reviewed fields enter the payload and import files cannot assert a clinical review', () => {
  const clean = validateReport({ ...report, findings: report.findings.slice(0, 1) });
  assert.equal(clean.findings.length, 1);
  assert.equal(clean.findings[0].review, undefined);
  assert.ok(!('id' in clean));
  assert.throws(() => validateReport({ ...report, findings: [] }));
  assert.throws(() => validateReview({ date: '2024-02-30', status: 'Discussed', note: '' }));
  assert.throws(() => validateReview({ date: '2025-01-01', status: 'Unknown', note: '' }));
});

test('encrypted data is bound to its account, record and purpose, with stable per-user duplicate checks', () => {
  const old = process.env.TOKEN_ENCRYPTION_KEY;
  try {
    process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('hex');
    const bytes = Buffer.from(JSON.stringify(example));
    const cipher = seal('a', 'r', 'report', bytes);
    assert.notEqual(cipher, seal('a', 'r', 'report', bytes));
    assert.deepEqual(unseal('a', 'r', 'report', cipher), bytes);
    assert.throws(() => unseal('b', 'r', 'report', cipher));
    assert.throws(() => unseal('a', 'other', 'report', cipher));
    assert.throws(() => unseal('a', 'r', 'pdf', cipher));
    assert.throws(() => unseal('a', 'r', 'report', cipher.slice(0, -8)));
    assert.notEqual(fingerprint('a', example), fingerprint('b', example));
    assert.equal(fingerprint('a', example), fingerprint('a', { ...example, findings: [...example.findings].reverse() }));
    delete process.env.TOKEN_ENCRYPTION_KEY;
    assert.throws(() => seal('a', 'r', 'pdf', bytes));
  } finally {
    if (old === undefined) delete process.env.TOKEN_ENCRYPTION_KEY;
    else process.env.TOKEN_ENCRYPTION_KEY = old;
  }
});

test('Ask excludes genetics from general context and only selected text appears in genetic requests', () => {
  const data = { ...snapshot, genetics: [report] };
  assert.doesNotMatch(contextFor(data, [...sourceKeys], 30), /Marker A|private note/);
  assert.equal(geneticText([]), '');
  const shared = geneticText([{ report, index: 0 }]);
  assert.match(shared, /Marker A.*Increased risk.*Discussed/);
  assert.doesNotMatch(shared, /Marker B|private note|Private source|synthetic/);
});

test('general attachments do not enable genetic data, and PDFs require a second choice', async () => {
  const form = new FormData();
  form.set('files', 'yes');
  form.set('geneticFiles', 'include');
  assert.deepEqual(vaultOptions(null), { genetics: false, geneticFiles: false });
  assert.equal(vaultOptions(form).geneticFiles, false);
  form.set('genetics', 'include');
  assert.equal(vaultOptions(form).geneticFiles, true);
  assert.ok(!vault(snapshot, true).some(e => e.path.includes('Genetics')));
  const files = vault(snapshot, true, [report]);
  const text = files.map(e => e.body).join('\n');
  assert.match(text, /private note/);
  assert.doesNotMatch(text, /\.pdf|\[\[test\]\]/);
  for (const m of text.matchAll(/\[\[([^|\]]+)\|/g))
    assert.ok(files.some(file => file.path === m[1] + '.md'), m[1]);
  assert.ok(vault(snapshot, false, [report], true).some(e => e.body.includes('synthetic.pdf')));
  const chunks = [];
  for await (const chunk of zip(files)) chunks.push(chunk);
  assert.equal(Buffer.concat(chunks).readUInt16LE(-12 + Buffer.concat(chunks).length), files.length);
});
