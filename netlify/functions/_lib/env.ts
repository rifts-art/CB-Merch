interface NetlifyGlobal {
  Netlify?: {
    env?: {
      get?: (name: string) => string | undefined;
    };
  };
}

export function hasServerEnv(name: string): boolean {
  if (
    typeof process !== 'undefined' &&
    process.env &&
    typeof process.env[name] === 'string'
  ) {
    return true;
  }
  const fromNetlify = (globalThis as NetlifyGlobal).Netlify?.env?.get?.(name);
  return typeof fromNetlify === 'string';
}

/**
 * Reads server-side environment variables across Node.js (`process.env`)
 * and Netlify Functions v2 (`Netlify.env.get`) without exposing values.
 */
export function getServerEnv(name: string): string {
  const fromProcess = typeof process !== 'undefined' && process.env ? process.env[name] : undefined;
  if (typeof fromProcess === 'string' && fromProcess.trim().length > 0) {
    return fromProcess;
  }

  const fromNetlify = (globalThis as NetlifyGlobal).Netlify?.env?.get?.(name);
  if (typeof fromNetlify === 'string' && fromNetlify.trim().length > 0) {
    return fromNetlify;
  }

  return '';
}

export function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}
