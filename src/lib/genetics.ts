export const groups = ['Health predispositions', 'Carrier status', 'Wellness', 'Ancestry', 'Traits'] as const;
export type Group = typeof groups[number];
export const statuses = ['Unreviewed', 'Discuss with clinician', 'Discussed', 'Clinically confirmed', 'Not confirmed'] as const;
export type ClinicalReview = { status: typeof statuses[number]; date: string; note: string };
export type Finding = { group: Group; name: string; result: string; page: number; review?: ClinicalReview };
export type GeneticData = {
  source: string;
  date: string;
  dateKind: 'Printed' | 'Reported';
  findings: Finding[];
};
export type GeneticReport = GeneticData & { id: string; revision: number; hasPdf: boolean };
export type SelectedFinding = { report: GeneticReport; index: number };

function validDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01') return false;
  const d = new Date(value);
  return Number.isFinite(d.valueOf()) && d.toISOString().slice(0, 10) === value;
}

function field(value: unknown, limit: number) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit ||
      /[\r\n\u2028\u2029]/.test(value) || value.includes('\0')) throw Error('Check the text and lengths of the report fields.');
  return value.trim();
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid record.');
  return value as Record<string, unknown>;
}

// Rebuild from an allowlist. Imported files can never set a clinician review, owner or database ID.
export function validateReport(value: unknown): GeneticData {
  const r = record(value);
  if (!validDay(r.date) || (r.dateKind !== 'Printed' && r.dateKind !== 'Reported')) throw Error('Check the source date.');
  if (!Array.isArray(r.findings) || !r.findings.length || r.findings.length > 300) throw Error('Choose 1 to 300 findings.');
  const source = field(r.source, 120);
  const seen = new Set<string>();
  const findings = r.findings.map(item => {
    const row = record(item);
    const group = groups.find(g => g === row.group);
    const name = field(row.name, 180);
    const result = field(row.result, 300);
    const page = row.page;
    if (!group || typeof page !== 'number' || !Number.isInteger(page) || page < 1 || page > 9999)
      throw Error('Check the section and source page.');
    const key = JSON.stringify([group, name.toLowerCase(), result.toLowerCase()]);
    if (seen.has(key)) throw Error('Duplicate finding. Check the review file.');
    seen.add(key);
    return { group, name, result, page };
  });
  return { source, date: r.date, dateKind: r.dateKind, findings };
}

export function validateReview(value: unknown): ClinicalReview {
  const r = record(value);
  const status = statuses.find(s => s === r.status);
  if (!status || !validDay(r.date) || typeof r.note !== 'string' || r.note.length > 600 || r.note.includes('\0'))
    throw Error('Check review fields.');
  return { status, date: r.date, note: r.note.trim() };
}

// Read a small, explicit Markdown format locally. Never render Markdown or execute HTML.
export function parseReview(markdown: string): GeneticData {
  if (markdown.length > 220000) throw Error('Review file is too large.');
  const lines = markdown.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.shift() !== '# Health OS genetics review') throw Error('Choose a Health OS genetics review (.md) file.');
  const source = lines.shift()?.match(/^Source: (.+)$/)?.[1];
  const stamp = lines.shift()?.match(/^(Printed|Reported): (.+)$/);
  const findings: Finding[] = [];
  let group: Group | undefined;
  for (const line of lines) {
    if (line.startsWith('## ')) {
      group = groups.find(g => g === line.slice(3));
      if (!group) throw Error('Unknown report section.');
      continue;
    }
    if (line === '| Page | Finding | Reported result |' || line === '| --- | --- | --- |') continue;
    const row = line.match(/^\|\s*(\d+)\s*\|([^|]+)\|([^|]+)\|$/);
    if (!group || !row) throw Error('Unexpected line. Check the review file against the original.');
    findings.push({ group, page: Number(row[1]), name: row[2].trim(), result: row[3].trim() });
  }
  return validateReport({ source, dateKind: stamp?.[1], date: stamp?.[2], findings });
}

export function flag(f: Finding) {
  if (/^(complete tasks|unavailable|not available|not reported|pending|inconclusive)/i.test(f.result)) return 'Unavailable';
  if (f.group === 'Health predispositions' && /^(increased risk|increased likelihood|slightly increased risk)\b/i.test(f.result))
    return 'Worth discussing';
  return '';
}

export function geneticText(selected: SelectedFinding[]) {
  if (!selected.length) return '';
  return ['Selected genetic findings. Limited test coverage. Clinical status is user-entered.',
    ...selected.map(({ report, index }) => {
      const f = report.findings[index];
      return [report.dateKind + ' ' + report.date, 'p. ' + f.page, f.group, f.name, f.result,
        f.review?.status ?? 'Unreviewed'].join(' · ');
    })].join('\n');
}

export function vaultOptions(form: FormData | null) {
  const genetics = form?.get('genetics') === 'include';
  return { genetics, geneticFiles: genetics && form?.get('geneticFiles') === 'include' };
}
