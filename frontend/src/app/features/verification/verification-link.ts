const verificationPath = /^\/verify\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;

export function verificationToken(path: string): string | null {
  return verificationPath.exec(path)?.[1] ?? null;
}

export function shipmentLookupKey(value: string): string | null {
  const trimmed = value.trim();
  if (/^CT-[0-9]{4}-[0-9]{5,19}$/i.test(trimmed)) return trimmed.toUpperCase();
  try {
    const url = new URL(trimmed, location.origin);
    if (url.origin !== location.origin || url.username || url.password) return null;
    return verificationToken(url.pathname);
  } catch {
    return null;
  }
}
