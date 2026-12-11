const verificationPath = /^\/verify\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;

export function verificationToken(path: string): string | null {
  return verificationPath.exec(path)?.[1] ?? null;
}

export function localVerificationToken(value: string): string | null {
  try {
    const url = new URL(value.trim(), location.origin);
    if (url.origin !== location.origin || url.username || url.password) return null;
    return verificationToken(url.pathname);
  } catch {
    return null;
  }
}
