export const WARMUP_MAX_ITEMS = 20;
export const WARMUP_MAX_LENGTH = 100;

/** Warm-up items from the template's stored text: one per line, trimmed, blanks dropped, capped. */
export function parseWarmup(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim().slice(0, WARMUP_MAX_LENGTH))
    .filter(Boolean)
    .slice(0, WARMUP_MAX_ITEMS);
}
