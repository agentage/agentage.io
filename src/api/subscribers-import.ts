import { readFileSync, writeFileSync } from 'node:fs';
import { type Store } from '@agentage/extension';
import { type DumpRow, normalizeEmail, parseWaitlistDump, timeOf } from './waitlist-dump.js';

// Old columns that map to subscribers; `tools` and the old `id` are dropped on purpose.
const TARGET = [
  'referrer',
  'utm',
  'locale',
  'timezone',
  'page',
  'ip',
  'user_agent',
  'created_at',
  'invited_at',
];
const DROPPED = ['id', 'tools'];
const KNOWN = ['email', ...TARGET, ...DROPPED];

export type Collapsed = { email: string; kept: string; dropped: string[] };
export type Refused = { email: string; id: string };
export type ImportReport = {
  inserted: string[];
  refused: Refused[];
  collapsed: Collapsed[];
  skipped: string[];
};

const assertColumns = (columns: string[]) => {
  const unknown = columns.filter((c) => !KNOWN.includes(c));
  if (unknown.length > 0) throw new Error(`unknown waitlist columns: ${unknown.join(', ')}`);
  if (!columns.includes('email')) throw new Error('waitlist has no email column');
};

// Groups by the normalized email; the earliest created_at is kept, the rest are listed.
const pickRows = (rows: DumpRow[]) => {
  const groups = new Map<string, DumpRow[]>();
  const skipped: string[] = [];
  for (const row of rows) {
    const email = normalizeEmail(row['email'] ?? null);
    if (email === null) {
      skipped.push(String(row['id'] ?? ''));
      continue;
    }
    groups.set(email, [...(groups.get(email) ?? []), { ...row, email }]);
  }
  const keep: DumpRow[] = [];
  const collapsed: Collapsed[] = [];
  for (const [email, group] of groups) {
    const [first, ...rest] = group.toSorted(
      (a, b) => timeOf(a['created_at']) - timeOf(b['created_at'])
    );
    if (!first) continue;
    keep.push(first);
    if (rest.length > 0) {
      collapsed.push({
        email,
        kept: String(first['id']),
        dropped: rest.map((r) => String(r['id'])),
      });
    }
  }
  return { keep, collapsed, skipped };
};

const exists = async (store: Store, email: string) =>
  (await store.query('select 1 from subscribers where email = $1', [email])).rows.length > 0;

// Null columns are left out so the table default applies (created_at is not null).
const insertRow = async (store: Store, row: DumpRow) => {
  const cols = ['email', ...TARGET.filter((c) => row[c] != null)];
  const values = cols.map((c) => row[c] ?? null);
  const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
  const sql = `insert into subscribers (${cols.join(', ')}) values (${placeholders}) returning id`;
  const [out] = (await store.query<{ id: string }>(sql, values)).rows;
  if (!out) throw new Error(`insert returned no id for ${String(row['email'])}`);
  return out.id;
};

export const importWaitlist = async (options: {
  store: Store;
  dumpPath: string;
  manifestPath: string;
}): Promise<ImportReport> => {
  const dump = parseWaitlistDump(readFileSync(options.dumpPath, 'utf8'));
  assertColumns(dump.columns);
  const { keep, collapsed, skipped } = pickRows(dump.rows);
  const report: ImportReport = { inserted: [], refused: [], collapsed, skipped };
  try {
    for (const row of keep) {
      const email = String(row['email']);
      if (await exists(options.store, email)) {
        report.refused.push({ email, id: String(row['id']) });
        continue;
      }
      report.inserted.push(await insertRow(options.store, row));
    }
  } finally {
    // Written even after a failed insert, so the rows that did land can be deleted.
    writeFileSync(
      options.manifestPath,
      `${JSON.stringify({ table: 'subscribers', ids: report.inserted }, null, 2)}\n`
    );
  }
  return report;
};

export const formatReport = (report: ImportReport): string =>
  [
    `inserted ${report.inserted.length}`,
    ...report.refused.map((r) => `refused (exists) ${r.email} old id ${r.id}`),
    ...report.collapsed.map(
      (c) => `collapsed ${c.email} kept old id ${c.kept} dropped old id ${c.dropped.join(', ')}`
    ),
    ...report.skipped.map((id) => `skipped (no email) old id ${id}`),
  ].join('\n');
