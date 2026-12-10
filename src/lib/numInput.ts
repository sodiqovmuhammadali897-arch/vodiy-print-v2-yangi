// What the shared number field shows while typing (components/ui/NumInput):
// digits grouped by three with a space, one decimal part when allowed.
const NB = " ";

// The typed text → the plain number text ("1 360 000" → "1360000", "2,5" → "2.5").
export function cleanNumber(text: string, decimals: boolean): string {
  let t = String(text ?? "").replace(/[\s  ]/g, "");
  if (decimals) t = t.replace(/,/g, ".");
  t = t.replace(decimals ? /[^\d.]/g : /\D/g, "");
  if (decimals) {
    const i = t.indexOf(".");
    if (i >= 0) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, "");
  }
  t = t.replace(/^0+(?=\d)/, "");
  return t;
}

// Plain number text → what the field shows ("1360000" → "1 360 000", "2.5" → "2,5").
export function showNumber(plain: string): string {
  if (!plain) return "";
  const [int, frac] = plain.split(".");
  const grouped = (int || "0").replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  return frac !== undefined ? `${grouped},${frac}` : grouped;
}

// Where the caret goes after reformatting: after the same count of digits.
export function caretAfter(shown: string, digitsBefore: number): number {
  if (digitsBefore <= 0) return 0;
  let n = 0;
  for (let i = 0; i < shown.length; i++) {
    if (/[\d,]/.test(shown[i])) n++;
    if (n >= digitsBefore) return i + 1;
  }
  return shown.length;
}

export const countDigits = (s: string): number => (s.match(/[\d.,]/g) || []).length;
