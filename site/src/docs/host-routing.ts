/** Absolute URL of a doc page under `base` ('' is the index). */
export const docUrl = (base: string, slug: string): string =>
  slug === '' ? base : `${base.replace(/\/+$/, '')}/${slug}`;

/** Absolute URL of a doc page's markdown mirror under `base`. */
export const docMdUrl = (base: string, slug: string): string =>
  // The index mirror is a host-root route (/docs.md) on both the apex and the docs host.
  slug === '' ? `${new URL(base).origin}/docs.md` : `${docUrl(base, slug)}.md`;
