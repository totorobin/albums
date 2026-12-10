// Dates normalisées par api.php : YYYY-MM-DD, YYYY-MM, YYYY-SS (saison ISO 8601) ou YYYY.
const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

// Codes de saison ISO 8601 : mois de référence pour le tri, libellé pour l'affichage
const SEASONS: Record<string, { month: number; label: string }> = {
  "21": { month: 4, label: "printemps" },
  "22": { month: 7, label: "été" },
  "23": { month: 10, label: "automne" },
  "24": { month: 1, label: "hiver" },
};

interface DateParts {
  year: number;
  month?: number;
  day?: number;
  season?: string;
}

function parseDate(date: string | null): DateParts | null {
  const m = date?.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/);
  if (!m) return null;
  const year = Number(m[1]);
  if (!m[2]) return { year };
  const season = SEASONS[m[2]];
  if (season) return { year, month: season.month, season: season.label };
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  if (!m[3]) return { year, month };
  return { year, month, day: Number(m[3]) };
}

// Clé de tri textuelle (AAAA-MM-JJ, champs absents à 00). Date non reconnue : clé vide, donc en dernier.
function sortKey(date: string | null): string {
  const p = parseDate(date);
  if (!p) return "";
  const pad = (n = 0) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

// Tri du plus récent au plus ancien
export function compareDatesDesc(a: string | null, b: string | null): number {
  return sortKey(b).localeCompare(sortKey(a));
}

// Affichage en français : "26 novembre 2024", "novembre 2024", "printemps 2023", "2023".
// Une date non reconnue est affichée telle quelle.
export function formatDate(date: string | null): string | null {
  if (!date) return null;
  const p = parseDate(date);
  if (!p) return date;
  if (p.season) return `${p.season} ${p.year}`;
  if (p.month === undefined) return String(p.year);
  const monthName = MONTHS[p.month - 1];
  return p.day ? `${p.day} ${monthName} ${p.year}` : `${monthName} ${p.year}`;
}
