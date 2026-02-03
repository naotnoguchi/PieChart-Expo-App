// Utility to map template order index to alphabet letters (A, B, C, ..., Z, AA, AB, ...)
export function indexToLetters(index: number): string {
  if (index < 0) return '';
  // Excel-like base-26 letters with A=1, but our index is 0-based
  let n = index + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function letterForTemplateId(templates: { id: string }[], templateId: string): string {
  const idx = templates.findIndex(t => t.id === templateId);
  return idx >= 0 ? indexToLetters(idx) : '?';
}

// Shared color mapping for template letters based on their index
// Keep in sync across screens to reflect the "alphabet-assigned" color consistently
export const LETTER_PASTEL_COLORS: string[] = [
  '#FDE2E4', // soft pink
  '#E2F0CB', // light green
  '#CDE7F0', // light blue
  '#FFF1BA', // light yellow
  '#EBD4EF', // lavender
  '#DFF3E3', // mint
  '#FBE7C6', // peach
  '#E7F0FF', // very light blue
  '#FFE5EC', // blush
  '#E6F7F2', // aqua mint
];

export function letterColorForIndex(index: number): string {
  if (index < 0 || LETTER_PASTEL_COLORS.length === 0) return '#C7C7CC';
  return LETTER_PASTEL_COLORS[index % LETTER_PASTEL_COLORS.length];
}

export function letterColorForTemplateId(templates: { id: string }[], templateId: string): string | undefined {
  const idx = templates.findIndex(t => t.id === templateId);
  return idx >= 0 ? letterColorForIndex(idx) : undefined;
}
