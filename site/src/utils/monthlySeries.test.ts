import { afterEach, describe, expect, it, vi } from 'vitest';
import { getMonthlySeries } from './monthlySeries';

describe('getMonthlySeries', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sums impressions and engagements by month, oldest first', () => {
    expect(
      getMonthlySeries([
        { date: '2026-02-03', engagement: 4, impressions: 300 },
        { date: '2026-01-10', engagement: 1, impressions: 100 },
        { date: '2026-01-20', engagement: 2 },
      ]),
    ).toEqual([
      { key: '2026-01', short: 'Jan', long: 'January 2026', impressions: 100, engagements: 3 },
      { key: '2026-02', short: 'Feb', long: 'February 2026', impressions: 300, engagements: 4 },
    ]);
  });

  it('keeps the latest months when a rolling export touches 13', () => {
    const days = Array.from({ length: 13 }, (_, i) => {
      const month = ((11 + i) % 12) + 1;
      const year = i === 0 ? 2025 : 2026;
      return { date: `${year}-${String(month).padStart(2, '0')}-15`, engagement: 1 };
    });
    const series = getMonthlySeries(days);
    expect(series).toHaveLength(12);
    expect(series[0].key).toBe('2026-01');
    expect(series[11].key).toBe('2026-12');
  });

  it('counts the 1st of a month toward that month west of UTC', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');
    expect(getMonthlySeries([{ date: '2026-03-01', engagement: 5 }])[0].key).toBe('2026-03');
  });

  it('returns nothing without data', () => {
    expect(getMonthlySeries()).toEqual([]);
  });
});
