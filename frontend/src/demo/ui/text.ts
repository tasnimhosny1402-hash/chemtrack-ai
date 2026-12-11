export function toText(value: unknown): string {
  return value == null ? '' : String(value);
}
