// Reads the one `COPY public.waitlist` block of a plain-format Postgres dump.

export type DumpRow = Record<string, string | null>;
export type WaitlistDump = { columns: string[]; rows: DumpRow[] };

const HEADER = /^COPY public\.waitlist \((.+)\) FROM stdin;$/;
const TERMINATOR = '\\.';
const ESCAPES: Record<string, string> = {
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
  v: '\v',
};

const columnsOf = (list: string) => list.split(',').map((c) => c.trim().replace(/^"(.*)"$/, '$1'));

// COPY text format: \N is NULL, a backslash escapes the next character.
export const decodeField = (raw: string): string | null =>
  raw === '\\N' ? null : raw.replace(/\\(.)/g, (_, c: string) => ESCAPES[c] ?? c);

const rowOf = (columns: string[], line: string, lineNo: number): DumpRow => {
  const fields = line.split('\t');
  if (fields.length !== columns.length) {
    throw new Error(`line ${lineNo}: ${fields.length} fields for ${columns.length} columns`);
  }
  return Object.fromEntries(columns.map((col, i) => [col, decodeField(fields[i] ?? '')]));
};

export const parseWaitlistDump = (text: string): WaitlistDump => {
  const lines = text.split('\n');
  const starts = lines.flatMap((line, i) => (HEADER.test(line) ? [i] : []));
  if (starts.length !== 1) {
    throw new Error(`expected one COPY public.waitlist block, found ${starts.length}`);
  }
  const start = starts[0] ?? 0;
  const columns = columnsOf(HEADER.exec(lines[start] ?? '')?.[1] ?? '');
  const end = lines.indexOf(TERMINATOR, start);
  if (end < 0) throw new Error('COPY public.waitlist block has no end marker');
  const rows = lines.slice(start + 1, end).map((line, i) => rowOf(columns, line, start + 2 + i));
  return { columns, rows };
};

// Matches Postgres btrim(), which trims spaces only.
export const normalizeEmail = (raw: string | null): string | null => {
  const trimmed = raw?.replace(/^ +| +$/g, '') ?? '';
  return trimmed === '' ? null : trimmed.toLowerCase();
};

// Sort key for a timestamp of the dump; a missing or unreadable value sorts last.
export const timeOf = (raw: string | null | undefined): number => {
  if (!raw) return Number.POSITIVE_INFINITY;
  const iso = raw
    .replace(' ', 'T')
    .replace(/\.(\d{3})\d+/, '.$1')
    .replace(/([+-]\d{2})$/, '$1:00');
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
};
