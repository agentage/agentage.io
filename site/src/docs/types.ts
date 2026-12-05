// Content model for the docs pages. Pages are authored as plain, serializable
// data (no JSX / functions) so a server component can pass them straight to the
// client renderer - enhancing a page means editing data, not markup.

export type CalloutVariant = 'info' | 'warning' | 'success';

export interface CodeTab {
  /** Tab label, e.g. "npm", "Claude Code". */
  label: string;
  code: string;
  /** Code-block language chip. */
  language?: string;
  /** Optional one-line caption under the code. */
  caption?: string;
}

export interface Step {
  title: string;
  /** Markdown - inline links / `code` / **bold** supported. */
  body?: string;
  code?: string;
  language?: string;
}

export interface ClientTab {
  /** Client name, e.g. "VS Code", "ChatGPT". */
  label: string;
  /** Markdown body - supports one-click links, numbered steps, fenced code. */
  md: string;
}

/** Badge color bucket for an MCP tool, mapped from its verb semantics. */
export type ToolBadgeColor = 'read' | 'write' | 'edit' | 'delete';

export interface ToolArg {
  /** Argument key, e.g. `query` or `old_str`. */
  name: string;
  /** Type + constraints, e.g. "string", "integer, 1-50". */
  type: string;
  /** Requiredness + default, e.g. "required", "optional, default 20". */
  required: string;
  description: string;
}

export interface ToolContract {
  /** Full tool key, e.g. `memory_search`. */
  name: string;
  /** Short verb shown on the badge, e.g. "search". */
  verb: string;
  /** Badge color bucket. */
  color: ToolBadgeColor;
  /** One-line summary shown on the collapsed row. */
  summary: string;
  description: string;
  /** One-line behavior note, shown when it clarifies a non-obvious contract. */
  behavior?: string;
  args: ToolArg[];
  /** Example input JSON. */
  input: string;
  /** Result JSON. */
  result: string;
}

export interface ToolGroup {
  /** Group heading, e.g. "Read", "Write". */
  group: string;
  items: ToolContract[];
}

export type DocBlock =
  | { type: 'p'; md: string }
  | { type: 'code'; code: string; language?: string; caption?: string }
  | { type: 'tabs'; tabs: CodeTab[] }
  | { type: 'clienttabs'; tabs: ClientTab[] }
  | { type: 'callout'; variant: CalloutVariant; title?: string; md: string }
  | { type: 'steps'; steps: Step[] }
  | { type: 'tools'; groups: ToolGroup[] }
  | { type: 'diagram'; name?: 'memory-map' | 'mcp-auth-flow' };

export interface DocSection {
  /** Anchor id - also the table-of-contents target. */
  id: string;
  /** H2 heading + TOC label. */
  title: string;
  blocks: DocBlock[];
}

export interface DocPage {
  /** URL slug. '' is the index ('/'). */
  slug: string;
  title: string;
  /** One-line intro under the H1. */
  lede: string;
  /** Page-specific SEO keywords (merged with the shared docs keywords). */
  keywords?: string[];
  sections: DocSection[];
}

export interface DocNavItem {
  label: string;
  /** Slug of a real page, or undefined for a not-yet-written stub. */
  slug?: string;
  comingSoon?: boolean;
  /** Nested leaves under this item, e.g. the per-client pages under "Connect a client". */
  items?: DocNavItem[];
  /** Start the nested list collapsed (long or secondary lists). */
  defaultCollapsed?: boolean;
}

export interface DocNavGroup {
  title: string;
  items: DocNavItem[];
  /** Start the group collapsed (secondary areas). */
  defaultCollapsed?: boolean;
}
