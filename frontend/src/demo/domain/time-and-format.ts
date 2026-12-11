export const DAY = 864e5;
export const rel = (d: number, h = 0, m = 0) => new Date(Date.now() + d * DAY + h * 36e5 + m * 6e4).toISOString();
export const nowIso = () => new Date().toISOString();
export const pad4 = (n: number) => String(n).padStart(4, '0');
export const pad = (n: number) => String(n).padStart(2, '0');
export const daysTo = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / DAY);
