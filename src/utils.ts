// Dates normalisées par api.php : YYYY-MM-DD, YYYY-MM, YYYY-MM-S (saison) ou YYYY.
const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

// Lettres de saison : libellé pour l'affichage
const SEASON_LABELS: Record<string, string> = {
  H: "hiver",
  P: "printemps",
  E: "été",
  A: "automne",
};

interface DateParts {
  year: number;
  month?: number;
  day?: number;
  season?: string;
}

function parseDate(date: string | null): DateParts | null {
  const m = date?.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}|[HPEA]))?)?$/);
  if (!m) return null;
  const year = Number(m[1]);
  if (!m[2]) return { year };
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  if (!m[3]) return { year, month };
  if (m[3] in SEASON_LABELS) return { year, month, season: SEASON_LABELS[m[3]] };
  return { year, month, day: Number(m[3]) };
}

// Clé de tri textuelle (AAAA-MM-JJ, champs absents à 00). Date non reconnue : clé vide, donc en dernier.
// Une saison a le jour 00 : elle est classée au mois de référence, avant les jours de ce mois.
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
