import React, { useId, useMemo, useState } from 'react';
import { calculateBestMonth } from '@utils/bestMonthCalculator';
import { formatDate, formatNumber, getWrappedYear } from '@utils/formatters';
import { getMonthlySeries, type MonthPoint } from '@utils/monthlySeries';
import type { EngagementByDay } from '@utils/excel/types';
import type { DiscoveryData } from '@types';
import '@styles/YearSummary.css';

interface YearSummaryProps {
  discovery: DiscoveryData;
  engagementByDay?: EngagementByDay[];
}

type Metric = 'impressions' | 'engagements';

type Kpi = [label: string, value: string];

const METRICS: { id: Metric; label: string }[] = [
  { id: 'impressions', label: 'Impressions' },
  { id: 'engagements', label: 'Engagements' },
];

// Round tick steps for the value axis: 1, 2, or 5 times a power of ten.
function ticksFor(max: number): number[] {
  if (max <= 0) return [0];
  const rough = max / 3;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? power * 10;
  const ticks = [];
  for (let t = 0; t <= max + step * 0.001; t += step) ticks.push(t);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

/** Months as columns. The best month takes the accent; the rest stay neutral. */
const MonthChart: React.FC<{ months: MonthPoint[]; metric: Metric }> = ({ months, metric }) => {
  const values = months.map((month) => month[metric]);
  const max = Math.max(...values);
  const ticks = ticksFor(max);
  const top = ticks[ticks.length - 1] || 1;
  const best = values.indexOf(max);
  return (
    // The key remounts the chart when the metric changes, so the bars grow in again.
    <div className="month-chart" key={metric}>
      <div className="month-chart-axis" aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick} style={{ bottom: `${(tick / top) * 100}%` }}>
            {formatNumber(tick)}
          </span>
        ))}
      </div>
      <ol className="month-chart-columns">
        {months.map((month, index) => (
          <li
            key={month.key}
            className={index === best ? 'is-best' : undefined}
            style={{ '--i': index } as React.CSSProperties}
          >
            <span className="month-chart-plot">
              <span
                className="month-chart-bar"
                style={{ height: `${(values[index] / top) * 100}%` }}
              >
                <span className="month-chart-value">{formatNumber(values[index])}</span>
              </span>
            </span>
            <span className="month-chart-label">
              <span aria-hidden="true">{month.short}</span>
              <span className="visually-hidden">
                {month.long}: {values[index].toLocaleString('en-US')} {metric}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export const YearSummary: React.FC<YearSummaryProps> = ({ discovery, engagementByDay }) => {
  const year = getWrappedYear(discovery);
  const bestMonth = engagementByDay?.length ? calculateBestMonth(engagementByDay) : null;
  const months = useMemo(() => getMonthlySeries(engagementByDay), [engagementByDay]);
  const [metric, setMetric] = useState<Metric>('impressions');
  // A unique name keeps the radios in one group per instance.
  const metricGroup = useId();

  const metrics: Kpi[] = [
    ['Total impressions', formatNumber(discovery.total_impressions || 0)],
    ['People reached', formatNumber(discovery.members_reached || 0)],
    ['New followers', formatNumber(discovery.new_followers || 0)],
    ['Total engagements', formatNumber(discovery.total_engagements || 0)],
    ...(bestMonth ? [['Best month', bestMonth.monthYear] satisfies Kpi] : []),
    ['Median daily impressions', formatNumber(discovery.median_daily_impressions || 0)],
  ];

  return (
    <section className="container wrapped-section year-section" aria-labelledby="year-title">
      <div className="section-head">
        <h2 className="section-title" id="year-title">
          Your {year}, month by month
        </h2>
        {discovery.start_date && discovery.end_date && (
          <p className="section-lede">
            {formatDate(discovery.start_date)} to {formatDate(discovery.end_date)}.
          </p>
        )}
      </div>

      <dl className="kpi-band">
        {metrics.map(([label, value]) => (
          <div key={label} className="kpi">
            <dt>{label}</dt>
            <dd className="kpi-value">{value}</dd>
          </div>
        ))}
      </dl>

      {months.length > 1 && (
        <figure className="year-figure">
          <div className="year-toolbar">
            <fieldset className="segmented">
              <legend className="visually-hidden">Measure</legend>
              {METRICS.map(({ id, label }) => (
                <label key={id}>
                  <input
                    type="radio"
                    name={metricGroup}
                    className="visually-hidden"
                    value={id}
                    checked={metric === id}
                    onChange={() => setMetric(id)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <figcaption className="year-caption">
              {METRICS.find((m) => m.id === metric)?.label} by month, {months[0].long} to{' '}
              {months[months.length - 1].long}
            </figcaption>
          </div>
          <MonthChart months={months} metric={metric} />
        </figure>
      )}
    </section>
  );
};
