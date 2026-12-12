// «1 360 000» — digits in groups of three with a space, the same in every
// browser (2026-12-10, the owner: «130 000, 13 000 000 shunaqa stilda ajrab
// tursin»; the browser's "uz-UZ" came out as «1,036,585» on some computers).
export const groupDigits = (n: number | null | undefined, decimals = 0): string => {
  const v = Number(n ?? 0);
  if (!Number.isFinite(v)) return "0";
  const fixed = Math.abs(v).toFixed(decimals);
  const [int, frac] = fixed.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  const trimmed = frac ? frac.replace(/0+$/, "") : "";
  return (v < 0 && Number(fixed) !== 0 ? "−" : "") + grouped + (trimmed ? "," + trimmed : "");
};

export const formatMoney = (n: number | null | undefined): string => groupDigits(Math.round(Number(n ?? 0))) + " so'm";

// «1,36 mln so'm» under a big typed sum — to catch a missing or extra zero.
export const sumHint = (n: number | null | undefined): string => {
  const v = Math.abs(Number(n ?? 0));
  if (!Number.isFinite(v) || v < 1_000_000) return "";
  const [d, unit] = v >= 1_000_000_000 ? [1_000_000_000, "mlrd"] : [1_000_000, "mln"];
  const x = v / d;
  const t = (x >= 100 ? Math.round(x) : x >= 10 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100).toString().replace(".", ",");
  return `${t} ${unit} so'm`;
};

export const formatMoneyShort = (n: number | null | undefined): string => {
  const v = Number(n ?? 0);
  const sign = v < 0 ? "−" : "";
  const a = Math.abs(v);
  if (a >= 1_000_000_000) return sign + (a / 1_000_000_000).toFixed(1) + " mlrd";
  if (a >= 1_000_000) return sign + (a / 1_000_000).toFixed(1) + " mln";
  if (a >= 1_000) return sign + (a / 1_000).toFixed(1) + " ming";
  return sign + Math.round(a).toString();
};

// "05.10.2026" — the browser's own "uz-UZ" format came out as
// "2026 M10 05", which also went onto customer price sheets.
const pad2 = (n: number) => String(n).padStart(2, "0");
// Times are always shown in Tashkent time (UTC+5, no summer time), whatever
// the computer's own time zone (2026-12-12, the owner: «Muhammadiyor 9:35da
// tel qilgan, sen esa 7:35 yozgansan» — a computer set to UTC+3 showed every
// time 2 hours early).
const TASHKENT_MS = 5 * 3600e3;
const tashkent = (d: Date) => new Date(d.getTime() + TASHKENT_MS);
const dayOf = (iso: string): string | null => {
  // A plain date is a calendar day already, not a UTC midnight.
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (plain) return `${plain[3]}.${plain[2]}.${plain[1]}`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const t = tashkent(d);
  return `${pad2(t.getUTCDate())}.${pad2(t.getUTCMonth() + 1)}.${t.getUTCFullYear()}`;
};

export const formatDate = (iso: string | null | undefined): string => (iso && dayOf(iso)) || "-";

export const formatDateTime = (iso: string | null | undefined): string => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const t = tashkent(d);
  return `${dayOf(iso)} ${pad2(t.getUTCHours())}:${pad2(t.getUTCMinutes())}`;
};

const UZ_MONTHS = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentyabr",
  "Oktyabr",
  "Noyabr",
  "Dekabr",
];

export const monthNameUz = (month: number): string =>
  UZ_MONTHS[Math.max(0, Math.min(11, month - 1))];

export const formatDuration = (totalSeconds: number): string => {
  const minutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours === 0) return `${remainingMinutes} daqiqa`;
  return `${hours} soat ${remainingMinutes} daqiqa`;
};

// Strips everything but digits so "+998 90 123 45 67", "998901234567"
// and "90 123 45 67" all compare equal for duplicate-phone lookups.
export const normalizePhone = (phone: string): string => phone.replace(/\D/g, "").slice(-9);

export const initialsOf = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};
