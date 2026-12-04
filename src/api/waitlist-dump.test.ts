import { describe, expect, it } from 'vitest';
import { decodeField, normalizeEmail, parseWaitlistDump, timeOf } from './waitlist-dump.js';

const dump = (header: string, rows: string[][]) =>
  [
    '--',
    '-- PostgreSQL database dump (fixture)',
    '',
    `COPY public.waitlist (${header}) FROM stdin;`,
    ...rows.map((row) => row.join('\t')),
    '\\.',
    '',
    "SELECT pg_catalog.setval('public.waitlist_seq', 1, false);",
  ].join('\n');

describe('parseWaitlistDump', () => {
  it('reads the column order from the header, not from a fixed order', () => {
    const text = dump('created_at, email, id, tools', [
      ['2026-05-01 10:00:00+00', 'a@example.test', '11111111-1111-1111-1111-111111111111', 'x'],
    ]);
    const parsed = parseWaitlistDump(text);
    expect(parsed.columns).toEqual(['created_at', 'email', 'id', 'tools']);
    expect(parsed.rows).toEqual([
      {
        created_at: '2026-05-01 10:00:00+00',
        email: 'a@example.test',
        id: '11111111-1111-1111-1111-111111111111',
        tools: 'x',
      },
    ]);
  });

  it('decodes NULL and the COPY escapes', () => {
    const text = dump('email, page', [
      ['b@example.test', 'a\\tb\\\\c'],
      ['c@example.test', '\\N'],
    ]);
    const { rows } = parseWaitlistDump(text);
    expect(rows[0]?.['page']).toBe('a\tb\\c');
    expect(rows[1]?.['page']).toBeNull();
  });

  it('reads a block with no rows', () => {
    expect(parseWaitlistDump(dump('email', [])).rows).toEqual([]);
  });

  it('refuses a dump with no waitlist block or with two', () => {
    expect(() => parseWaitlistDump('SELECT 1;\n')).toThrow('found 0');
    const two = dump('email', []) + '\n' + dump('email', []);
    expect(() => parseWaitlistDump(two)).toThrow('found 2');
  });

  it('refuses a row whose field count differs from the header', () => {
    const text = dump('email, id', [['d@example.test']]);
    expect(() => parseWaitlistDump(text)).toThrow('line 5: 1 fields for 2 columns');
  });

  it('refuses a block with no end marker', () => {
    const text = 'COPY public.waitlist (email) FROM stdin;\nf@example.test';
    expect(() => parseWaitlistDump(text)).toThrow('no end marker');
  });
});

describe('decodeField', () => {
  it('maps \\N to null and drops the backslash of other escapes', () => {
    expect(decodeField('\\N')).toBeNull();
    expect(decodeField('\\N\\x')).toBe('Nx');
    expect(decodeField('line\\nnext')).toBe('line\nnext');
  });
});

describe('normalizeEmail', () => {
  it('trims spaces and lower-cases, as lower(btrim(email))', () => {
    expect(normalizeEmail('  Alice@Example.TEST ')).toBe('alice@example.test');
  });

  it('reads null and blank as no email', () => {
    expect(normalizeEmail(null)).toBeNull();
    expect(normalizeEmail('   ')).toBeNull();
  });
});

describe('timeOf', () => {
  it('orders Postgres timestamps and sorts a missing value last', () => {
    const early = timeOf('2026-05-01 10:00:00.123456+00');
    const late = timeOf('2026-05-01 11:00:00+00');
    expect(early).toBeLessThan(late);
    expect(timeOf(null)).toBe(Number.POSITIVE_INFINITY);
    expect(timeOf('not a time')).toBe(Number.POSITIVE_INFINITY);
  });
});
