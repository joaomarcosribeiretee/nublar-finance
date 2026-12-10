type OriginCallback = (error: Error | null, allow?: boolean) => void;

/**
 * Browser origins allowed to call the API.
 *
 * - DESKTOP_ORIGIN: comma-separated exact origins (production site, local dev).
 * - PREVIEW_ORIGIN_SUFFIX: optional host suffix for per-PR previews, e.g.
 *   "-nublar-finance.jmribeirete.workers.dev". Only https origins match.
 *
 * CORS is not the security boundary (every private route checks the Supabase
 * token); this only keeps unknown sites from using a signed-in browser.
 */
export function corsOrigin(env: NodeJS.ProcessEnv = process.env) {
  const exact = (env.DESKTOP_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const previewSuffix = env.PREVIEW_ORIGIN_SUFFIX?.trim();

  return (origin: string | undefined, callback: OriginCallback) => {
    callback(null, isAllowed(origin, exact, previewSuffix));
  };
}

export function isAllowed(
  origin: string | undefined,
  exact: string[],
  previewSuffix?: string,
): boolean {
  // Same-origin, server-to-server and Electron file:// requests send no Origin.
  if (!origin) return true;
  if (exact.includes(origin)) return true;
  if (!previewSuffix) return false;

  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    url.host.endsWith(previewSuffix) &&
    url.host.length > previewSuffix.length
  );
}
