export type CalendarPreference = 'AD' | 'BS' | 'BOTH';

export function formatDualDate(dateAd: Date, dateBs?: string, preference: CalendarPreference = 'BOTH') {
  const ad = dateAd.toISOString().slice(0, 10);
  if (preference === 'AD') return ad;
  if (preference === 'BS') return dateBs ?? ad;
  return `${ad}${dateBs ? ` / ${dateBs} B.S.` : ''}`;
}
