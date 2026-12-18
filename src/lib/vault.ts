import { measures, measureKeys, type Snapshot } from './health';
import { clockLabel } from './blood-pressure';
import type { GeneticReport } from './genetics';
import { totals } from './journal';

const root = 'Health OS/';
const safeId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '_');
const inline = (value: string) => value.replace(/\s+/g, ' ').replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/([\\[\]|!*_~#`{}])/g, '\\$1');
const link = (path: string, label: string) => '[[' + root + path + '|' + inline(label).replaceAll('|', '-') + ']]';
const dayLink = (date: string) => link('Daily/' + date, date);
const home = link('Start here', 'Health OS');
const notes = (value?: string) => value ? '\n\n' + value.split(/\r?\n/).map(s => '> ' + inline(s)).join('\n') : '';
export const filePath = (id: string, mime: string) => 'Attachments/' + safeId(id) + (mime === 'image/jpeg' ? '.jpg' : '.pdf');

export const geneticPath = (id: string) => 'Genetics/Source reports/' + safeId(id) + '.pdf';
export function vault(data: Snapshot, includeFiles: boolean, genetic: GeneticReport[] = [], includeGeneticFiles = false) {
  const files: { path: string; body: string }[] = [];
  const days = new Map<string, string[]>();
  const sections = new Map<string, string[]>();
  const docIds = new Set(data.documents.filter(d => d.downloadable).map(d => d.id));
  const attachment = (id?: string) => includeFiles && id && docIds.has(id) ?
    '\n\n' + link(filePath(id, data.documents.find(d => d.id === id)!.mimeType), 'Open attachment') : '';
  function day(date: string) {
    if (!days.has(date)) days.set(date, []);
    return days.get(date)!;
  }
  function write(path: string, kind: string, title: string, body: string, date?: string) {
    const yaml = '---\ntype: ' + kind + '\n' + (date ? 'date: ' + date + '\n' : '') + 'tags: [health-os]\n---\n\n';
    files.push({ path: root + path + '.md', body: yaml + '# ' + inline(title) + '\n\n' +
      (kind === 'index' ? '' : home + (date && kind !== 'daily' ? ' · ' + dayLink(date) : '') + '\n\n') + body + '\n' });
  }
  function record(section: string, id: string, date: string, title: string, body: string) {
    const path = section + '/' + date + ' ' + safeId(id);
    const item = link(path, title);
    day(date).push('- ' + section + ' · ' + item);
    if (!sections.has(section)) sections.set(section, []);
    sections.get(section)!.push('- ' + dayLink(date) + ' · ' + item);
    write(path, section.toLowerCase(), title, body, date);
    return item;
  }
  for (const row of data.metrics) {
    if (row.steps != null) day(row.date).push('- Steps · ' + row.steps);
    if (row.caloriesActive != null) day(row.date).push('- Active energy · ' + row.caloriesActive + ' kcal');
    for (const k of measureKeys) if (row[k] != null)
      day(row.date).push('- ' + measures[k][0] + (k === 'systolicBp' || k === 'diastolicBp' ? ' (daily)' : '') +
        ' · ' + Number(row[k].toFixed(2)) + ' ' + measures[k][1]);
  }
  for (const v of data.vitals) {
    const values = [clockLabel(v.bpTime), v.cuffPulseBpm != null && 'Cuff pulse ' + v.cuffPulseBpm + ' bpm',
      v.weightLb != null && v.weightLb + ' lb', v.systolicBp != null && v.systolicBp + '/' + (v.diastolicBp ?? '—') + ' mmHg',
      v.bodyFatPct != null && v.bodyFatPct + '% body fat', v.waistIn != null && v.waistIn + ' in waist',
      v.sleepHours != null && v.sleepHours + ' h sleep', v.restingHeartRateBpm != null && v.restingHeartRateBpm + ' bpm'];
    day(v.measuredAt).push((v.bpImported ? '- BP monitor · ' : '- Manual · ') + values.filter(Boolean).join(' · ') + notes(v.dailyNotes));
  }
  const trends = new Map<string, string[]>();
  for (const panel of data.panels) {
    const table = ['| Marker | Result | Unit | Reference | Flag |', '| --- | ---: | --- | --- | --- |',
      ...panel.results.map(r => '| ' + [r.testName, String(r.value), r.unit, r.referenceRange, r.status].map(inline).join(' | ') + ' |')];
    const item = record('Labs', panel.id, panel.labDate, panel.panelName, inline(panel.provider) + '\n\n' +
      table.join('\n') + notes(panel.notes) + attachment(panel.documentId));
    for (const r of panel.results) {
      const key = r.testName + ' (' + r.unit + ')';
      if (!trends.has(key)) trends.set(key, []);
      trends.get(key)!.push('- ' + dayLink(panel.labDate) + ' · ' + r.value + ' ' + inline(r.unit) + ' · ' + inline(r.status) + ' · ' + item);
    }
  }
  if (trends.size) write('Lab history', 'markers', 'Lab history', [...trends].map(([name, rows]) =>
    '## ' + inline(name) + '\n\n' + rows.join('\n')).join('\n\n'));
  for (const w of data.workouts) record('Workouts', w.id, w.workoutAt, w.type,
    w.durationMin + ' minutes · ' + inline(w.intensity) + (w.calories != null ? ' · ' + w.calories + ' kcal' : '') +
    (w.recoveryScore != null ? ' · Recovery ' + w.recoveryScore : '') + notes(w.notes) + attachment(w.photoId));
  for (const m of data.meals ?? []) record('Food', m.id, m.date, m.meal + ' · ' + m.summary, inline(m.portion) + '\n\n' +
    totals([m]).map(t => '- ' + t.label + ' · ' + (t.total == null ? 'Unknown' : t.total + ' ' + t.unit)).join('\n') + notes(m.notes));
  for (const kind of ['medications', 'supplements'] as const) for (const item of data[kind]) {
    const entry = record(kind === 'medications' ? 'Medications' : 'Supplements', item.id, item.startDate, item.name,
      [item.dosage, item.frequency, item.purpose].filter(Boolean).map(inline).join(' · ') +
      (item.endDate ? '\n\nEnded ' + dayLink(item.endDate) : '') + notes(item.notes) + notes(item.sideEffects));
    if (item.endDate) day(item.endDate).push('- Stopped ' + entry);
  }
  for (const e of data.events) record('Notes', e.id, e.eventAt, e.title, inline(e.type) + notes(e.description));
  for (const d of data.documents) record('Documents', d.id, d.uploadedAt, d.title,
    inline(d.category + ' · ' + d.fileName) + notes(d.notes) + attachment(d.id));
  if (genetic.length) {
    const overview = ['These are reported findings with limited test coverage. Review status is user-entered.'];
    const overviewLink = link('Genetics/Overview', 'Genetics');
    for (const report of genetic) {
      const id = safeId(report.id);
      const sourcePath = 'Genetics/Source reports/' + id;
      const sourceLink = link(sourcePath, report.source);
      const stamp = report.dateKind + ' ' + report.date;
      overview.push('## ' + inline(stamp), sourceLink);
      day(report.date).push('- Genetics · ' + sourceLink + ' · ' + inline(report.dateKind));
      const findings: string[] = [];
      report.findings.forEach((f, i) => {
        const key = id + '-' + (i + 1);
        const path = 'Genetics/' + f.group + '/' + key;
        const item = link(path, f.name);
        const review = f.review;
        const rows = [overviewLink + ' · ' + sourceLink + ' · Page ' + f.page,
          '**Reported result**  ' + inline(f.result),
          'Review status · ' + inline(review?.status ?? 'Unreviewed')];
        if (trends.size) rows.push(link('Lab history', 'Compare lab history'));
        if (review) {
          const reviewPath = 'Genetics/Clinical review/' + key;
          rows.push(link(reviewPath, 'Clinical review'));
          write(reviewPath, 'genetic-review', f.name, item + ' · ' + sourceLink + '\n\n' +
            inline(review.status) + notes(review.note), review.date);
          day(review.date).push('- Clinical review · ' + link(reviewPath, f.name));
        }
        write(path, 'genetic-finding', f.name, rows.join('\n\n'), report.date);
        findings.push('- ' + inline(f.group) + ' · ' + item);
      });
      write(sourcePath, 'genetic-source', report.source, [overviewLink, inline(stamp),
        includeGeneticFiles && report.hasPdf ? link(geneticPath(id), 'Original PDF') : 'No PDF included.',
        findings.join('\n')].join('\n\n'), report.date);
      overview.push(findings.join('\n'));
    }
    write('Genetics/Overview', 'genetics', 'Genetics', overview.join('\n\n'));
  }
  const dates = [...days.keys()].sort().reverse();
  for (const date of dates) write('Daily/' + date, 'daily', date, day(date).join('\n'), date);
  write('Calendar', 'calendar', 'Calendar', dates.map(date => '- ' + dayLink(date)).join('\n') || 'No entries yet.');
  const index = [link('Calendar', 'Calendar'), ...(trends.size ? [link('Lab history', 'Lab history')] : [])];
  if (genetic.length) index.push(link('Genetics/Overview', 'Genetics'));
  for (const [section, entries] of sections) {
    write(section + '/Index', 'section', section, entries.sort().reverse().join('\n'));
    index.push(link(section + '/Index', section));
  }
  write('Start here', 'index', 'Health OS', 'Snapshot through ' + data.today + '. Keep this folder private.\n\n' +
    index.map(item => '- ' + item).join('\n') + '\n\n## Add your own notes\n\nCreate a sibling folder named Personal. ' +
    'Use [[Health OS/Calendar|Calendar]] to find a date and link it from your note. Changes stay in Obsidian. ' +
    'Back up your vault before replacing the generated Health OS folder.\n\n' +
    (includeFiles ? 'Includes available general attachments.' : 'General attachments omitted. Document details are included.'));
  return files;
}
