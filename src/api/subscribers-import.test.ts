import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTestContext } from '@agentage/extension';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { formatReport, importWaitlist } from './subscribers-import.js';

const ctx = createTestContext({ extension: { origin: 'https://next.example.test' }, secrets: {} });
const dir = mkdtempSync(join(tmpdir(), 'waitlist-import-'));
const ID = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;

const dump = (header: string[], rows: string[][]) =>
  [
    '-- PostgreSQL database dump (fixture)',
    `COPY public.waitlist (${header.join(', ')}) FROM stdin;`,
    ...rows.map((row) => row.join('\t')),
    '\\.',
    '',
  ].join('\n');

const HEADER = ['created_at', 'id', 'email', 'tools', 'utm', 'invited_at', 'locale'];
const OLD = {
  a: ['2026-05-01 10:00:00+00', ID(1), 'a@example.test', 'mcp', '{"source":"x"}', '\\N', 'en'],
  b: [
    '2026-05-02 10:00:00+00',
    ID(2),
    '  Bob@Example.test ',
    '\\N',
    '\\N',
    '2026-05-09 08:00:00+00',
    '\\N',
  ],
  bDup: ['2026-05-03 10:00:00+00', ID(3), 'bob@example.test', '\\N', '\\N', '\\N', '\\N'],
  blank: ['2026-05-04 10:00:00+00', ID(4), '   ', '\\N', '\\N', '\\N', '\\N'],
  exists: ['2026-05-05 10:00:00+00', ID(5), 'exists@example.test', '\\N', '\\N', '\\N', 'de'],
};

let n = 0;
const file = (name: string, text: string) => {
  n += 1;
  const path = join(dir, `${name}-${n}.sql`);
  writeFileSync(path, text);
  return path;
};
const run = (dumpPath: string) =>
  importWaitlist({ store: ctx.store, dumpPath, manifestPath: join(dir, `manifest-${n}.json`) });
const manifestOf = (name: number) =>
  JSON.parse(readFileSync(join(dir, `manifest-${name}.json`), 'utf8')) as {
    table: string;
    ids: string[];
  };
const rows = async () =>
  (
    await ctx.store.query<{
      id: string;
      email: string;
      utm: unknown;
      invited_at: Date | null;
      created_at: Date;
    }>('select id, email, utm, invited_at, created_at from subscribers order by email')
  ).rows;

beforeAll(async () => {
  await ctx.store.query('select 1');
});
afterAll(async () => {
  await ctx.close();
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  await ctx.store.query('delete from subscribers');
  await ctx.store.query(
    `insert into subscribers (email, locale) values ('exists@example.test', 'fr')`
  );
});

describe('importWaitlist', () => {
  it('inserts normalized emails, drops tools, keeps invited_at and writes the manifest', async () => {
    const path = file('main', dump(HEADER, [OLD.a, OLD.b]));
    const report = await run(path);
    expect(report.inserted).toHaveLength(2);
    expect(report.refused).toEqual([]);
    const got = await rows();
    expect(got.map((r) => r.email)).toEqual([
      'a@example.test',
      'bob@example.test',
      'exists@example.test',
    ]);
    const bob = got.find((r) => r.email === 'bob@example.test');
    expect(bob?.invited_at).toEqual(new Date('2026-05-09T08:00:00Z'));
    expect(got.find((r) => r.email === 'a@example.test')?.utm).toEqual({ source: 'x' });
    expect(manifestOf(n)).toEqual({ table: 'subscribers', ids: report.inserted });
  });

  it('collapses case duplicates, keeping the earliest, and lists them', async () => {
    const path = file('dup', dump(HEADER, [OLD.b, OLD.bDup]));
    const report = await run(path);
    expect(report.collapsed).toEqual([
      { email: 'bob@example.test', kept: ID(2), dropped: [ID(3)] },
    ]);
    expect(formatReport(report)).toContain(
      `collapsed bob@example.test kept old id ${ID(2)} dropped old id ${ID(3)}`
    );
    expect((await rows()).filter((r) => r.email === 'bob@example.test')).toHaveLength(1);
  });

  it('refuses an email that exists, does not overwrite it, and lists it', async () => {
    const path = file('exists', dump(HEADER, [OLD.exists]));
    const report = await run(path);
    expect(report.refused).toEqual([{ email: 'exists@example.test', id: ID(5) }]);
    expect(report.inserted).toEqual([]);
    const got = await ctx.store.query<{ locale: string }>(
      "select locale from subscribers where email = 'exists@example.test'"
    );
    expect(got.rows[0]?.locale).toBe('fr');
    expect(manifestOf(n).ids).toEqual([]);
  });

  it('lists a row with a blank email as skipped', async () => {
    const report = await run(file('blank', dump(HEADER, [OLD.blank, OLD.a])));
    expect(report.skipped).toEqual([ID(4)]);
    expect(formatReport(report)).toContain(`skipped (no email) old id ${ID(4)}`);
  });

  it('refuses an unknown column and inserts nothing', async () => {
    const path = file('unknown', dump([...HEADER, 'nickname'], [[...OLD.a, 'zed']]));
    await expect(run(path)).rejects.toThrow('unknown waitlist columns: nickname');
    expect(await rows()).toHaveLength(1);
  });

  it('writes the manifest with the ids that landed when a later insert fails', async () => {
    const bad = ['not a time', ID(6), 'z@example.test', '\\N', '\\N', '\\N', '\\N'];
    const path = file('fail', dump(HEADER, [OLD.a, bad]));
    await expect(run(path)).rejects.toThrow();
    const landed = await rows();
    expect(landed.map((r) => r.email)).toEqual(['a@example.test', 'exists@example.test']);
    expect(manifestOf(n).ids).toEqual([landed.find((r) => r.email === 'a@example.test')?.id]);
  });

  it('lets the table default fill created_at when the dump has NULL', async () => {
    const nullTime = ['\\N', ID(7), 'n@example.test', '\\N', '\\N', '\\N', '\\N'];
    await run(file('nulltime', dump(HEADER, [nullTime])));
    const got = await rows();
    expect(got.find((r) => r.email === 'n@example.test')?.created_at).toBeInstanceOf(Date);
  });

  it('keeps the earliest invited_at of a collapsed group on the kept row', async () => {
    const early = ['2026-05-02 10:00:00+00', ID(8), 'c@example.test', '\\N', '\\N', '\\N', '\\N'];
    const late = [
      '2026-05-03 10:00:00+00',
      ID(9),
      'C@example.test',
      '\\N',
      '\\N',
      '2026-05-09 08:00:00+00',
      '\\N',
    ];
    await run(file('invite', dump(HEADER, [early, late])));
    const kept = (await rows()).find((r) => r.email === 'c@example.test');
    expect(kept?.invited_at).toEqual(new Date('2026-05-09T08:00:00Z'));
  });

  it('refuses to run when the manifest path already exists', async () => {
    const path = file('again', dump(HEADER, [OLD.a]));
    const manifestPath = join(dir, `taken-${n}.json`);
    writeFileSync(manifestPath, '{"table":"subscribers","ids":["keep-me"]}\n');
    await expect(
      importWaitlist({ store: ctx.store, dumpPath: path, manifestPath })
    ).rejects.toThrow('refusing to overwrite');
    expect(readFileSync(manifestPath, 'utf8')).toContain('keep-me');
    expect(await rows()).toHaveLength(1);
  });
});
