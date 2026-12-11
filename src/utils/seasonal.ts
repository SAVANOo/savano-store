/**
 * Determina se a temporada natalina (1º de dezembro a 6 de janeiro inclusive)
 * está ativa no calendário local.
 */
export function isChristmasSeason(now: Date = new Date()): boolean {
  const month = now.getMonth();
  const day = now.getDate();
  return (month === 11 && day >= 1) || (month === 0 && day <= 6);
}
