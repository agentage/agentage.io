import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createTestContext, startTestServer, type Log } from '@agentage/extension';
import { createLog, readManifest } from '@agentage/extension/internal';
import { describe, expect, it } from 'vitest';
import { create } from './index.js';

type Reader = (pkg: unknown, env: Record<string, string>, log: Log) => Record<string, string>;

// The kit exports no settings reader, so the real one is loaded by file URL.
const reader = async (): Promise<Reader> => {
  const root = dirname(createRequire(import.meta.url).resolve('@agentage/extension/package.json'));
  const mod = (await import(pathToFileURL(join(root, 'dist/context/settings.js')).href)) as {
    settingsFromEnv: Reader;
  };
  return mod.settingsFromEnv;
};

const CORE = 'https://core.example.test';
const ORIGINS = ['platform', 'market', 'cloud'] as const;

describe('the {core} installation value', () => {
  it('declares platform, market and cloud as settings', async () => {
    const pkg = await readManifest(process.cwd());
    for (const key of ORIGINS) expect(pkg.agentage.settings?.[key]?.type).toBe('string');
  });

  it('serves the core address in agentage.json and never a literal {core}', async () => {
    const pkg = await readManifest(process.cwd());
    const env = {
      AGENTAGE_CORE_URL: CORE,
      AGENTAGE_SETTINGS: JSON.stringify({ platform: '{core}', market: '{core}', cloud: '{core}' }),
    };
    const settings = (await reader())(pkg, env, createLog({ extension: 'root', part: 'api' }));
    const ctx = createTestContext({ store: false, settings });
    const server = await startTestServer({ create, ctx });
    const text = await (await server.fetch('/.well-known/agentage.json')).text();
    await server.close();
    expect(text).not.toContain('{core}');
    expect(JSON.parse(text)).toMatchObject({ platform: CORE, markets: [CORE], cloud: CORE });
  });
});
