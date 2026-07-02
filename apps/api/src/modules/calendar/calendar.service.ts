import { Injectable } from '@nestjs/common';

@Injectable()
export class CalendarService {
  toDisplayDate(dateAd: Date, dateBs?: string | null, preference: 'AD' | 'BS' | 'BOTH' = 'BOTH') {
    const ad = dateAd.toISOString().slice(0, 10);
    if (preference === 'AD') return { ad };
    if (preference === 'BS') return { bs: dateBs ?? null };
    return { ad, bs: dateBs ?? null };
  }

  fiscalYearLabel(startBs: string, endBs: string) {
    return `${startBs.slice(0, 4)}/${endBs.slice(2, 4)}`;
  }
}
