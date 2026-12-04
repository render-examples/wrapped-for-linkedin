/**
 * Group daily engagement data into calendar months.
 */

import type { EngagementByDay } from '@utils/excel/types';

export interface MonthPoint {
  // YYYY-MM.
  key: string;
  // For example "Mar".
  short: string;
  // For example "March 2026".
  long: string;
  impressions: number;
  engagements: number;
}

const shortFormatter = new Intl.DateTimeFormat('en-US', { month: 'short' });
const longFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

/**
 * Sum impressions and engagements by month, oldest first, keeping the latest `limit` months.
 * A rolling 365-day export touches 13 months, so the oldest partial month drops off.
 */
export function getMonthlySeries(days: EngagementByDay[] = [], limit = 12): MonthPoint[] {
  // Dates are ISO strings, so the first 7 characters are the month. Do not parse them with
  // new Date(), which reads an ISO date as UTC and can move the 1st into the previous month.
  const months = new Map<string, { impressions: number; engagements: number }>();
  for (const day of days) {
    const key = day.date.slice(0, 7);
    const month = months.get(key) ?? { impressions: 0, engagements: 0 };
    month.impressions += day.impressions ?? 0;
    month.engagements += day.engagement;
    months.set(key, month);
  }

  return [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-limit)
    .map(([key, totals]) => {
      const [year, month] = key.split('-').map(Number);
      const date = new Date(year, month - 1, 1);
      return {
        key,
        short: shortFormatter.format(date),
        long: longFormatter.format(date),
        ...totals,
      };
    });
}
