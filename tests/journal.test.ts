import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync, crc32 } from 'node:zlib';
import { totals, contextFor } from '../src/lib/journal';
import { timeline, type Snapshot, type Meal } from '../src/lib/health';
import { supportedFile, wrongOrigin } from '../src/lib/server/attachments';
import { vault } from '../src/lib/vault';
import { zip } from '../src/lib/server/archive';

const meal: Meal = { id: 'm1', date: '2025-02-01', meal: 'Lunch', summary: 'Soup', notes: 'private note',
  portion: 'one bowl', calories: 180, proteinG: 8.5, fatG: 0 };
const data: Snapshot = {
  today: meal.date, source: 'database', account: 'private-account', greeting: '', meals: [meal],
  metrics: [{ date: '2025-01-01', hrvMs: 21 }, { date: meal.date, hrvMs: 46 }],
  panels: [{ id: 'test', panelName: 'Example', labDate: '2024-02-01', provider: 'private doctor', notes: '',
    results: [{ testName: 'Marker A', unit: 'units', value: 11, referenceRange: '9–12', status: '' }] }],
  medications: [], supplements: [], workouts: [{ id: 'w1', type: 'Walk', workoutAt: meal.date, durationMin: 15,
    intensity: 'Low', notes: '![unsafe](https://example.org)', photoId: 'image' }],
  documents: [{ id: 'image', mimeType: 'image/jpeg', fileName: '../private.jpg', sizeBytes: 4, downloadable: true,
    category: 'OTHER', title: 'Walk', notes: '', uploadedAt: meal.date }], events: [], imports: [], vitals: []
};

test('nutrients distinguish missing data, partial totals, and zero', () => {
  const result = totals([meal, { ...meal, calories: null, proteinG: 0.7 }]);
  assert.deepEqual(result.map(x => [x.total, x.missing]), [[180, 1], [9.2, 0], [null, 2], [0, 0]]);
  assert.ok(totals([]).every(x => x.total == null));
  assert.ok(timeline(data).some(e => e.type === 'Food' && e.eventAt === meal.date));
});

test('only selected data is sent for review and notes stay out', () => {
  assert.equal(contextFor(data, [], 7), '');
  const text = contextFor(data, ['meals', 'metrics'], 7);
  assert.match(text, /Soup/);
  assert.match(text, /HRV.*46/);
  assert.doesNotMatch(text, /private|Marker A|Walk|2025-01-01/);
  const labs = contextFor(data, ['panels'], 7);
  assert.match(labs, /Marker A 11 units/);
  assert.doesNotMatch(labs, /private|Soup/);
});

test('archives link to existing notes, avoid arbitrary paths and omit account details', async () => {
  const entries = vault(data, false);
  const combined = entries.map(f => f.body).join('\n');
  assert.doesNotMatch(combined, /private-account|Attachments\/|!\[unsafe\]/);
  assert.match(combined, /private note/);
  assert.ok(entries.some(e => e.path === 'Health OS/Daily/2025-01-01.md'));
  for (const match of combined.matchAll(/\[\[([^|\]]+)\|/g))
    assert.ok(entries.some(e => e.path === match[1] + '.md'), match[1]);
  assert.ok(vault(data, true).some(f => f.body.includes('Attachments/image.jpg')));
  const chunks = [];
  for await (const chunk of zip(entries)) chunks.push(chunk);
  const archive = Buffer.concat(chunks);
  assert.equal(archive.readUInt32LE(0), 0x04034b50);
  assert.equal(archive.readUInt16LE(archive.length - 12), entries.length);
  const start = 30 + archive.readUInt16LE(26);
  const first = inflateRawSync(archive.subarray(start, start + archive.readUInt32LE(18)));
  assert.equal(crc32(first), archive.readUInt32LE(14));
  assert.equal(first.toString(), entries[0].body);
  await assert.rejects(zip([{ path: '../file', body: 'x' }]).next());
});

test('file signatures, size limits and origins', () => {
  assert.ok(supportedFile(Buffer.from('%PDF-1.7'), 'application/pdf'));
  assert.ok(!supportedFile(Buffer.from('<html>'), 'image/jpeg'));
  assert.ok(!supportedFile(Buffer.alloc(3000001), 'application/pdf'));
  assert.ok(wrongOrigin(new Request('https://example.org/api', { headers: { origin: 'https://elsewhere.example' } })));
  assert.ok(!wrongOrigin(new Request('https://example.org/api', { headers: { origin: 'https://example.org' } })));
});
