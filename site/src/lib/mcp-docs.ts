// Single source of truth for "how to connect" content, shared by the docs
// page, llms.txt, llms-full.txt, and the /docs.md mirror.
import { docUrl } from '../docs/host-routing';

export const MCP_ENDPOINT = 'platform.agentage.io/mcp/memory';
export const MCP_ENDPOINT_URL = `https://${MCP_ENDPOINT}`;

// OAuth AS host the client opens on first connect (fixed service, same in every
// environment - not derived from the landing site's FQDN).
export const MCP_AUTH_ORIGIN = 'auth.agentage.io';

// The old address is a live alias of the endpoint.
export const MCP_LEGACY_NOTE = `The earlier address https://memory.agentage.io/mcp still works as an alias.`;

export const MCP_AUTH_NOTE =
  'OAuth 2.1 with PKCE and dynamic client registration - sign in once in the browser, no API key.';

// --- CLI (@agentage/cli) --------------------------------------------------
// Single source of truth for the CLI facts documented at /docs/cli.
export const CLI_PACKAGE = '@agentage/cli';
export const CLI_INSTALL_COMMAND = `npm install -g ${CLI_PACKAGE}`;
// One-line remote installer (serves public/install.sh) - the primary install path.
export const INSTALL_SCRIPT_COMMAND = 'curl -fsSL https://agentage.io/install.sh | bash';

// One-line positioning, shared by the docs page header + the markdown mirrors. Leads with
// the differentiator: cross-vendor (names the clients) + files-first ownership.
export const DOCS_INTRO =
  'Connect any MCP client to one shared markdown memory through a single endpoint. Sign in with OAuth and Claude, ChatGPT, Cursor, and your other AI tools read and write the same notes - plain markdown you own and can export anytime.';

// What the tools do NOT do: they fire only on memory-relevant requests, never on ordinary
// questions. Documents the negative behavior reviewers probe (no spurious tool calls).
export const TOOL_SCOPE_NOTE =
  'The memory tools run only when your request is about your notes - everyday questions like facts, math, or writing are answered normally, without touching your memory.';

export const MCP_TOOLS: ReadonlyArray<readonly [string, string]> = [
  ['memory_search', 'Find notes by keyword across the whole memory.'],
  ['memory_read', 'Read a note by path.'],
  ['memory_write', 'Create or replace a note.'],
  ['memory_edit', 'Apply a targeted edit to a note.'],
  ['memory_list', 'Browse the folder tree - subfolders with file counts, two levels deep.'],
  ['memory_delete', 'Remove a note.'],
];

export const EXAMPLE_PROMPTS: ReadonlyArray<{
  prompt: string;
  outcome: string;
  tools: string;
}> = [
  {
    prompt: 'Search my memory for "postgres" and read the top result.',
    outcome:
      'Ranks notes mentioning postgres by match count, then returns the top note in full (frontmatter + markdown body).',
    tools: 'memory_search -> memory_read',
  },
  {
    prompt: 'Save a note at projects/acme/stack.md: we use Postgres for full-text search.',
    outcome:
      'Creates (or fully replaces) that note. It persists server-side and is readable from every AI you connect to the same account.',
    tools: 'memory_write',
  },
  {
    prompt: 'List everything under projects/ and tag the roadmap note as launched.',
    outcome:
      'Shows the folder tree under projects/ (subfolders with file counts + notes), then shallow-merges a launched tag into the roadmap note frontmatter without rewriting the body.',
    tools: 'memory_list -> memory_edit',
  },
];

export const LIMITATIONS: readonly string[] = [
  'Notes are plain markdown addressed by path (e.g. work/tasks/foo.md), not by title or ID.',
  'Search is literal keyword/substring matching - not semantic or vector search; search one distinctive keyword, not a phrase.',
  'search returns ranked paths + snippets, never full bodies - use read for the whole note.',
  'list shows the folder tree two levels deep, up to 100 entries per folder - call it again with a subfolder to browse deeper.',
  'edit shallow-merges top-level frontmatter keys and cannot remove a key; use write to fully replace a note.',
  'delete is a recoverable soft-delete (kept in history), not a hard wipe.',
  'One memory per account; connect the same account in each client to share it. Data is stored in the EU and exportable anytime.',
];

export const CLAUDE_CODE_COMMAND = `claude mcp add --transport http agentage-memory ${MCP_ENDPOINT_URL}`;

// Project-scoped .mcp.json variant (checked into the repo root). Same shape as
// the generic MCP config; Claude Code accepts `type: http` here.
export const CLAUDE_CODE_MCP_JSON = `{
  "mcpServers": {
    "agentage-memory": {
      "type": "http",
      "url": "${MCP_ENDPOINT_URL}"
    }
  }
}`;

export const CLAUDE_CONNECTORS_URL =
  'https://claude.ai/customize/connectors?modal=add-custom-connector';
export const CHATGPT_CONNECTORS_URL = 'https://chatgpt.com/#settings/Connectors';

export const VSCODE_MCP_JSON = `{
  "servers": {
    "agentage-memory": {
      "type": "http",
      "url": "${MCP_ENDPOINT_URL}"
    }
  }
}`;

// Cursor's ~/.cursor/mcp.json - the mcpServers map, url only (no type needed).
export const CURSOR_MCP_JSON = `{
  "mcpServers": {
    "agentage-memory": {
      "url": "${MCP_ENDPOINT_URL}"
    }
  }
}`;

// One-click "Add to <client>" deeplinks - prefill the server, then the user
// confirms and signs in (one step shorter than the manual paste).
export const CLAUDE_ADD_URL = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(
  'Agentage Memory'
)}&connectorUrl=${encodeURIComponent(MCP_ENDPOINT_URL)}`;

export const VSCODE_ADD_URL = `vscode:mcp/install?${encodeURIComponent(
  JSON.stringify({ name: 'agentage-memory', type: 'http', url: MCP_ENDPOINT_URL })
)}`;

// Cursor encodes the server config as base64 JSON in its deeplink.
const CURSOR_CONFIG_B64 =
  typeof Buffer !== 'undefined'
    ? Buffer.from(JSON.stringify({ url: MCP_ENDPOINT_URL })).toString('base64')
    : btoa(JSON.stringify({ url: MCP_ENDPOINT_URL }));
export const CURSOR_ADD_URL = `cursor://anysphere.cursor-deeplink/mcp/install?name=agentage-memory&config=${CURSOR_CONFIG_B64}`;

export const CLIENT_GUIDES: ReadonlyArray<{
  client: string;
  steps: readonly string[];
}> = [
  {
    client: 'Claude Code',
    steps: [
      `Run \`${CLAUDE_CODE_COMMAND}\``,
      'Run `/mcp` and complete the OAuth sign-in.',
      'A connector you add in Claude.ai also syncs here automatically.',
    ],
  },
  {
    client: 'Claude (claude.ai & Desktop)',
    steps: [
      `One-click: [Add to Claude](${CLAUDE_ADD_URL}) - opens with the server prefilled; review, confirm, and sign in.`,
      `Or manually: Settings > Connectors > Add custom connector, paste \`${MCP_ENDPOINT_URL}\`.`,
    ],
  },
  {
    client: 'VS Code',
    steps: [
      `One-click: [Install in VS Code](${VSCODE_ADD_URL}).`,
      'Or add the server to `.vscode/mcp.json` (or run the `MCP: Add Server` command):',
      `\`\`\`json\n${VSCODE_MCP_JSON}\n\`\`\``,
      'VS Code opens the browser for the OAuth sign-in on first use.',
    ],
  },
  {
    client: 'Cursor',
    steps: [
      `One-click: [Add to Cursor](${CURSOR_ADD_URL}), then sign in when prompted.`,
      'Or add the server to `~/.cursor/mcp.json`:',
      `\`\`\`json\n${CURSOR_MCP_JSON}\n\`\`\``,
    ],
  },
  {
    client: 'ChatGPT',
    steps: [
      `Open [Settings > Apps & Connectors](${CHATGPT_CONNECTORS_URL}) > Advanced settings > enable Developer Mode > Create (paid plans, not Free; ChatGPT has no one-click link, so add it by hand).`,
      `Paste \`${MCP_ENDPOINT_URL}\` and sign in when prompted.`,
    ],
  },
];

// `docsBase` is the docs origin (docs.<fqdn> in prod, <site>/docs locally).
export function getDocsMarkdown(docsBase: string): string {
  const guides = CLIENT_GUIDES.map(({ client, steps }) => {
    // Indent continuation lines (e.g. fenced code blocks) so they stay inside
    // the numbered list item.
    const list = steps.map((s, i) => `${i + 1}. ${s.split('\n').join('\n   ')}`).join('\n');
    return `### ${client}\n\n${list}`;
  }).join('\n\n');

  const tools = MCP_TOOLS.map(([name, desc]) => `- \`${name}\`: ${desc}`).join('\n');

  const examples = EXAMPLE_PROMPTS.map(
    ({ prompt, outcome, tools: t }) => `- "${prompt}"\n  - Outcome: ${outcome} (\`${t}\`)`
  ).join('\n');

  const limitations = LIMITATIONS.map((l) => `- ${l}`).join('\n');

  return `# Agentage Memory - Docs

${DOCS_INTRO}

## Connect

- MCP endpoint: \`${MCP_ENDPOINT_URL}\` (Streamable HTTP)
- ${MCP_LEGACY_NOTE}
- Auth: ${MCP_AUTH_NOTE}

${guides}

## MCP tools

Once connected, every client gets six memory operations:

${tools}

## Example prompts

${examples}

${TOOL_SCOPE_NOTE}

## Limitations

${limitations}

HTML version: ${docUrl(docsBase, '')}
`;
}
