export type SeasonId =
  | 'christmas'
  | 'new-year'
  | 'carnival'
  | 'easter'
  | 'junina'
  | 'halloween';

const VALID_SEASONS: ReadonlySet<string> = new Set<SeasonId>([
  'christmas',
  'new-year',
  'carnival',
  'easter',
  'junina',
  'halloween',
]);

/**
 * Calcula a data da Páscoa no calendário gregoriano (algoritmo anônimo de Meeus/Jones/Butcher).
 */
export function getEasterDate(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day);
}

function toDayIndex(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

/**
 * Retorna a temporada sazonal ativa (6 datas anuais com expiração automática)
 * ou `null` fora das janelas. Suporta override via query string `?season=...`.
 */
export function getActiveSeason(
  now: Date = new Date(),
  search: string = typeof window !== 'undefined' && typeof window.location !== 'undefined'
    ? window.location.search
    : ''
): SeasonId | null {
  if (typeof search === 'string' && search.length > 0) {
    const params = new URLSearchParams(search);
    const override = params.get('season');
    if (override === 'off') return null;
    if (override && VALID_SEASONS.has(override)) {
      return override as SeasonId;
    }
  }

  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  // Janelas fixas no calendário local
  if (month === 11 && day >= 1 && day <= 29) return 'christmas';
  if ((month === 11 && day >= 30) || (month === 0 && day <= 6)) return 'new-year';
  if (month === 5 && day >= 12 && day <= 29) return 'junina';
  if ((month === 9 && day >= 25) || (month === 10 && day <= 2)) return 'halloween';

  // Janelas móveis baseadas na Páscoa
  const dayIdx = toDayIndex(now);
  const easterIdx = toDayIndex(getEasterDate(year));

  if (dayIdx >= easterIdx - 51 && dayIdx <= easterIdx - 46) return 'carnival';
  if (dayIdx >= easterIdx - 3 && dayIdx <= easterIdx + 1) return 'easter';

  return null;
}

export function isChristmasSeason(
  now: Date = new Date(),
  search: string = ''
): boolean {
  return getActiveSeason(now, search) === 'christmas';
}
